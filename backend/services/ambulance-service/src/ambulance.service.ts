import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuthUser,
  DataSourceLabel,
  DomainEvents,
  EventBusService,
  Role,
  VerificationStatus,
  estimateRoute,
  haversineDistanceKm,
  parsePagination,
} from '@sahaye/common';
import {
  CreateAmbulanceDto,
  RequestTripDto,
  RespondTripDto,
  SimulateStepDto,
  UpdateAvailabilityDto,
  UpdateLocationDto,
  VerifyAmbulanceDto,
} from './dto/ambulance.dto';
import { Ambulance, AmbulanceTrip } from './schemas/ambulance.schema';

@Injectable()
export class AmbulanceService {
  constructor(
    @InjectModel(Ambulance.name) private readonly ambulanceModel: Model<Ambulance>,
    @InjectModel(AmbulanceTrip.name) private readonly tripModel: Model<AmbulanceTrip>,
    private readonly eventBus: EventBusService,
  ) {}

  private ensureOwnership(amb: Ambulance, user: AuthUser) {
    if (user.role === Role.ADMIN) return;
    if (String(amb.providerUserId) !== user.sub) {
      throw new ForbiddenException('You do not own this ambulance record');
    }
  }

  async create(user: AuthUser, dto: CreateAmbulanceDto) {
    const existing = await this.ambulanceModel.findOne({
      vehicleNumber: dto.vehicleNumber.toUpperCase().trim(),
    });
    if (existing) {
      throw new ConflictException('An ambulance with this vehicle number already exists');
    }

    const ambulance = await this.ambulanceModel.create({
      providerUserId: new Types.ObjectId(user.sub),
      providerName: dto.providerName.trim(),
      driverName: dto.driverName.trim(),
      driverPhone: dto.driverPhone.trim(),
      vehicleNumber: dto.vehicleNumber.toUpperCase().trim(),
      vehicleType: dto.vehicleType,
      equipment: dto.equipment || [],
      hospitalId: dto.hospitalId && Types.ObjectId.isValid(dto.hospitalId)
        ? new Types.ObjectId(dto.hospitalId)
        : undefined,
      hospitalName: dto.hospitalName,
      currentLocation: { type: 'Point', coordinates: [dto.lng, dto.lat] },
      locationSource: 'API_MANUAL',
      locationUpdatedAt: new Date(),
      driverAvailable: false,
      vehicleAvailable: false,
      verificationStatus:
        user.role === Role.ADMIN ? VerificationStatus.VERIFIED : VerificationStatus.PENDING,
      dataSource:
        user.role === Role.ADMIN ? DataSourceLabel.VERIFIED : DataSourceLabel.HOSPITAL_REPORTED,
    });

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: user.sub,
      action: 'AMBULANCE_REGISTERED',
      targetType: 'Ambulance',
      targetId: String(ambulance._id),
    });

    return ambulance;
  }

  async findAll(query: {
    lat?: string;
    lng?: string;
    availableOnly?: string;
    vehicleType?: string;
    verifiedOnly?: string;
    verificationStatus?: string;
    page?: string;
    limit?: string;
  }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = { deletedAt: null };
    if (query.availableOnly === 'true') {
      filter.driverAvailable = true;
      filter.vehicleAvailable = true;
    }
    if (query.vehicleType) filter.vehicleType = query.vehicleType;
    if (query.verifiedOnly === 'true') filter.verificationStatus = VerificationStatus.VERIFIED;
    if (Object.values(VerificationStatus).includes(query.verificationStatus as VerificationStatus)) {
      filter.verificationStatus = query.verificationStatus;
    }

    const [items, total] = await Promise.all([
      this.ambulanceModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.ambulanceModel.countDocuments(filter),
    ]);

    const lat = query.lat ? Number(query.lat) : undefined;
    const lng = query.lng ? Number(query.lng) : undefined;

    const mapped = items.map((a) => {
      const obj = a.toObject();
      let distanceKm: number | undefined;
      if (lat !== undefined && lng !== undefined && a.currentLocation?.coordinates?.length === 2) {
        distanceKm = haversineDistanceKm(
          { lat, lng },
          { lat: a.currentLocation.coordinates[1], lng: a.currentLocation.coordinates[0] },
        );
      }
      return {
        ...obj,
        distanceKm,
        isDemo: obj.dataSource === DataSourceLabel.DEMO,
      };
    });

    if (lat !== undefined && lng !== undefined) {
      mapped.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }

    return {
      items: mapped,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async findMine(user: AuthUser) {
    return this.ambulanceModel.find({
      providerUserId: new Types.ObjectId(user.sub),
      deletedAt: null,
    });
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid ambulance ID');
    const amb = await this.ambulanceModel.findOne({ _id: id, deletedAt: null });
    if (!amb) throw new NotFoundException('Ambulance not found');
    return amb;
  }

  async updateAvailability(id: string, user: AuthUser, dto: UpdateAvailabilityDto) {
    const amb = await this.findOne(id);
    this.ensureOwnership(amb, user);
    if (dto.driverAvailable !== undefined) amb.driverAvailable = dto.driverAvailable;
    if (dto.vehicleAvailable !== undefined) amb.vehicleAvailable = dto.vehicleAvailable;
    await amb.save();
    return amb;
  }

  async updateLocation(id: string, user: AuthUser, dto: UpdateLocationDto) {
    const amb = await this.findOne(id);
    this.ensureOwnership(amb, user);
    amb.currentLocation = { type: 'Point', coordinates: [dto.lng, dto.lat] };
    amb.locationSource = dto.locationSource || 'API_MANUAL';
    amb.locationUpdatedAt = new Date();
    await amb.save();
    return amb;
  }

  async simulateStep(id: string, user: AuthUser, dto: SimulateStepDto) {
    const amb = await this.findOne(id);
    this.ensureOwnership(amb, user);
    const [curLng, curLat] = amb.currentLocation.coordinates;
    // Move 35% closer to target per step — explicitly marked DEV_SIMULATOR
    const nextLat = curLat + (dto.targetLat - curLat) * 0.35;
    const nextLng = curLng + (dto.targetLng - curLng) * 0.35;
    amb.currentLocation = { type: 'Point', coordinates: [nextLng, nextLat] };
    amb.locationSource = 'DEV_SIMULATOR';
    amb.locationUpdatedAt = new Date();
    await amb.save();
    return {
      ambulance: amb,
      simulatedNotice: 'Development location simulator step applied (not live GPS hardware).',
    };
  }

  async verify(id: string, admin: AuthUser, dto: VerifyAmbulanceDto) {
    const amb = await this.findOne(id);
    amb.verificationStatus = dto.verificationStatus;
    if (dto.verificationStatus === VerificationStatus.VERIFIED && amb.dataSource !== DataSourceLabel.DEMO) {
      amb.dataSource = DataSourceLabel.VERIFIED;
    }
    await amb.save();
    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: admin.sub,
      action: 'AMBULANCE_VERIFIED',
      targetType: 'Ambulance',
      targetId: String(amb._id),
      details: { verificationStatus: dto.verificationStatus },
    });
    return amb;
  }

  async requestTrip(dto: RequestTripDto) {
    const amb = await this.findOne(dto.ambulanceId);
    if (!amb.driverAvailable || !amb.vehicleAvailable) {
      throw new BadRequestException('Selected ambulance is currently unavailable');
    }
    const [ambLng, ambLat] = amb.currentLocation.coordinates;
    const route = await estimateRoute(
      { lat: ambLat, lng: ambLng },
      { lat: dto.pickupLat, lng: dto.pickupLng },
    );

    const trip = await this.tripModel.create({
      emergencyId: new Types.ObjectId(dto.emergencyId),
      ambulanceId: amb._id,
      providerUserId: amb.providerUserId,
      pickupLocation: { lat: dto.pickupLat, lng: dto.pickupLng, address: dto.pickupAddress },
      destinationHospitalId:
        dto.destinationHospitalId && Types.ObjectId.isValid(dto.destinationHospitalId)
          ? new Types.ObjectId(dto.destinationHospitalId)
          : undefined,
      destinationHospitalName: dto.destinationHospitalName,
      destinationLocation:
        dto.destinationLat !== undefined && dto.destinationLng !== undefined
          ? { lat: dto.destinationLat, lng: dto.destinationLng }
          : undefined,
      status: 'REQUESTED',
      etaMinutes: route.durationMinutes,
      etaIsSimulated: route.isSimulated,
    });

    await this.eventBus.publish(DomainEvents.AMBULANCE_REQUESTED, {
      tripId: String(trip._id),
      emergencyId: dto.emergencyId,
      ambulanceId: String(amb._id),
      providerUserId: String(amb.providerUserId),
      driverName: amb.driverName,
      vehicleNumber: amb.vehicleNumber,
      etaMinutes: route.durationMinutes,
    });

    return trip;
  }

  async respondTrip(tripId: string, user: AuthUser, dto: RespondTripDto) {
    if (!Types.ObjectId.isValid(tripId)) throw new BadRequestException('Invalid trip ID');
    const trip = await this.tripModel.findById(tripId);
    if (!trip) throw new NotFoundException('Trip not found');

    if (user.role !== Role.ADMIN && String(trip.providerUserId) !== user.sub) {
      throw new ForbiddenException('Not authorized to respond to this trip');
    }
    if (trip.status !== 'REQUESTED') {
      throw new BadRequestException(`Cannot respond to trip in status ${trip.status}`);
    }

    const amb = await this.findOne(String(trip.ambulanceId));

    if (dto.accept) {
      trip.status = 'ACCEPTED';
      trip.startedAt = new Date();
      amb.vehicleAvailable = false;
      await amb.save();
      await trip.save();

      await this.eventBus.publish(DomainEvents.AMBULANCE_ASSIGNED, {
        tripId: String(trip._id),
        emergencyId: String(trip.emergencyId),
        ambulanceId: String(amb._id),
        driverName: amb.driverName,
        driverPhone: amb.driverPhone,
        vehicleNumber: amb.vehicleNumber,
        etaMinutes: trip.etaMinutes,
      });
    } else {
      trip.status = 'REJECTED';
      trip.rejectionReason = dto.rejectionReason || 'Provider declined assignment';
      await trip.save();

      await this.eventBus.publish(DomainEvents.AMBULANCE_REJECTED, {
        tripId: String(trip._id),
        emergencyId: String(trip.emergencyId),
        ambulanceId: String(amb._id),
        reason: trip.rejectionReason,
      });
    }

    return trip;
  }

  async updateTripStatus(tripId: string, user: AuthUser, status: string) {
    if (!Types.ObjectId.isValid(tripId)) throw new BadRequestException('Invalid trip ID');
    const trip = await this.tripModel.findById(tripId);
    if (!trip) throw new NotFoundException('Trip not found');

    if (user.role !== Role.ADMIN && String(trip.providerUserId) !== user.sub) {
      throw new ForbiddenException('Not authorized to update this trip');
    }

    trip.status = status;
    if (status === 'COMPLETED' || status === 'CANCELLED') {
      trip.completedAt = new Date();
      await this.ambulanceModel.findByIdAndUpdate(trip.ambulanceId, {
        $set: { vehicleAvailable: true },
      });
    }
    await trip.save();

    await this.eventBus.publish(DomainEvents.AMBULANCE_STATUS_UPDATED, {
      tripId: String(trip._id),
      emergencyId: String(trip.emergencyId),
      ambulanceId: String(trip.ambulanceId),
      status: trip.status,
    });

    return trip;
  }

  async listMyTrips(user: AuthUser) {
    return this.tripModel
      .find({ providerUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }
}
