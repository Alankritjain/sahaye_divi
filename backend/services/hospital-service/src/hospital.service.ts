import {
  BadRequestException,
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
  haversineDistanceKm,
  parsePagination,
} from '@sahaye/common';
import {
  CreateHospitalDto,
  UpdateBedsDto,
  UpdateHospitalDto,
  UpdateReadinessDto,
  VerifyHospitalDto,
} from './dto/hospital.dto';
import { Hospital } from './schemas/hospital.schema';

@Injectable()
export class HospitalService {
  constructor(
    @InjectModel(Hospital.name) private readonly hospitalModel: Model<Hospital>,
    private readonly eventBus: EventBusService,
  ) {}

  private ensureOwnership(hospital: Hospital, user: AuthUser) {
    if (user.role === Role.ADMIN) return;
    if (String(hospital.ownerUserId) !== user.sub) {
      throw new ForbiddenException('You do not own this hospital record');
    }
  }

  async create(user: AuthUser, dto: CreateHospitalDto) {
    const hospital = await this.hospitalModel.create({
      ownerUserId: new Types.ObjectId(user.sub),
      name: dto.name.trim(),
      address: dto.address.trim(),
      city: dto.city || 'Greater Noida',
      district: dto.district || 'Gautam Buddha Nagar',
      state: dto.state || 'Uttar Pradesh',
      location: { type: 'Point', coordinates: [dto.lng, dto.lat] },
      phone: dto.phone,
      emergencyPhone: dto.emergencyPhone,
      email: dto.email,
      registrationNumber: dto.registrationNumber,
      specialities: dto.specialities || [],
      emergencyFacilities: dto.emergencyFacilities || [],
      equipment: dto.equipment || [],
      operatingHours: dto.operatingHours || '24/7 Emergency',
      totalBeds: dto.totalBeds ?? 0,
      availableBeds: dto.availableBeds ?? 0,
      icuTotal: dto.icuTotal ?? 0,
      icuAvailable: dto.icuAvailable ?? 0,
      bedsLastUpdatedAt: new Date(),
      emergencyReady: false,
      acceptingEmergencies: false,
      verificationStatus:
        user.role === Role.ADMIN ? VerificationStatus.VERIFIED : VerificationStatus.PENDING,
      dataSource:
        user.role === Role.ADMIN ? DataSourceLabel.VERIFIED : DataSourceLabel.HOSPITAL_REPORTED,
    });

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: user.sub,
      action: 'HOSPITAL_CREATED',
      targetType: 'Hospital',
      targetId: String(hospital._id),
    });

    return hospital;
  }

  async findAll(query: {
    lat?: string;
    lng?: string;
    radiusKm?: string;
    speciality?: string;
    emergencyReady?: string;
    verifiedOnly?: string;
    verificationStatus?: string;
    search?: string;
    page?: string;
    limit?: string;
  }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = { deletedAt: null };

    if (query.speciality) {
      filter.specialities = { $regex: new RegExp(query.speciality, 'i') };
    }
    if (query.emergencyReady === 'true') {
      filter.emergencyReady = true;
    }
    if (query.verifiedOnly === 'true') {
      filter.verificationStatus = VerificationStatus.VERIFIED;
    }
    if (Object.values(VerificationStatus).includes(query.verificationStatus as VerificationStatus)) {
      filter.verificationStatus = query.verificationStatus;
    }
    if (query.search) {
      const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { city: rx }, { address: rx }, { specialities: rx }];
    }

    const lat = query.lat ? Number(query.lat) : undefined;
    const lng = query.lng ? Number(query.lng) : undefined;
    const radiusKm = query.radiusKm ? Number(query.radiusKm) : 30;

    if (lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      filter.location = {
        $geoWithin: {
          $centerSphere: [[lng, lat], radiusKm / 6378.1],
        },
      };
    }

    const [items, total] = await Promise.all([
      this.hospitalModel.find(filter).sort({ verificationStatus: 1, createdAt: -1 }).skip(skip).limit(limit),
      this.hospitalModel.countDocuments(filter),
    ]);

    const mapped = items.map((h) => {
      const obj = h.toObject();
      let distanceKm: number | undefined;
      if (lat !== undefined && lng !== undefined && h.location?.coordinates?.length === 2) {
        distanceKm = haversineDistanceKm(
          { lat, lng },
          { lat: h.location.coordinates[1], lng: h.location.coordinates[0] },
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
    return this.hospitalModel.find({
      ownerUserId: new Types.ObjectId(user.sub),
      deletedAt: null,
    });
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid hospital ID');
    }
    const hospital = await this.hospitalModel.findOne({ _id: id, deletedAt: null });
    if (!hospital) {
      throw new NotFoundException('Hospital not found');
    }
    return hospital;
  }

  async update(id: string, user: AuthUser, dto: UpdateHospitalDto) {
    const hospital = await this.findOne(id);
    this.ensureOwnership(hospital, user);

    if (dto.lat !== undefined && dto.lng !== undefined) {
      hospital.location = { type: 'Point', coordinates: [dto.lng, dto.lat] };
    }
    if (dto.name !== undefined) hospital.name = dto.name.trim();
    if (dto.address !== undefined) hospital.address = dto.address.trim();
    if (dto.city !== undefined) hospital.city = dto.city;
    if (dto.district !== undefined) hospital.district = dto.district;
    if (dto.phone !== undefined) hospital.phone = dto.phone;
    if (dto.emergencyPhone !== undefined) hospital.emergencyPhone = dto.emergencyPhone;
    if (dto.specialities !== undefined) hospital.specialities = dto.specialities;
    if (dto.emergencyFacilities !== undefined) hospital.emergencyFacilities = dto.emergencyFacilities;
    if (dto.equipment !== undefined) hospital.equipment = dto.equipment;
    if (dto.operatingHours !== undefined) hospital.operatingHours = dto.operatingHours;

    await hospital.save();
    return hospital;
  }

  async updateReadiness(id: string, user: AuthUser, dto: UpdateReadinessDto) {
    const hospital = await this.findOne(id);
    this.ensureOwnership(hospital, user);
    if (dto.emergencyReady && hospital.verificationStatus === VerificationStatus.REJECTED) {
      throw new ForbiddenException('Rejected hospitals cannot enable emergency readiness');
    }
    hospital.emergencyReady = dto.emergencyReady;
    hospital.acceptingEmergencies = dto.acceptingEmergencies ?? dto.emergencyReady;
    await hospital.save();
    return hospital;
  }

  async updateBeds(id: string, user: AuthUser, dto: UpdateBedsDto) {
    const hospital = await this.findOne(id);
    this.ensureOwnership(hospital, user);
    if (dto.totalBeds !== undefined) hospital.totalBeds = dto.totalBeds;
    if (dto.icuTotal !== undefined) hospital.icuTotal = dto.icuTotal;
    hospital.availableBeds = dto.availableBeds;
    hospital.icuAvailable = dto.icuAvailable;
    hospital.bedsLastUpdatedAt = new Date();
    if (hospital.dataSource !== DataSourceLabel.VERIFIED && hospital.dataSource !== DataSourceLabel.DEMO) {
      hospital.dataSource = DataSourceLabel.HOSPITAL_REPORTED;
    }
    await hospital.save();
    return hospital;
  }

  async verify(id: string, admin: AuthUser, dto: VerifyHospitalDto) {
    const hospital = await this.findOne(id);
    hospital.verificationStatus = dto.verificationStatus;
    hospital.verificationNotes = dto.verificationNotes;
    if (dto.verificationStatus === VerificationStatus.VERIFIED && hospital.dataSource !== DataSourceLabel.DEMO) {
      hospital.dataSource = DataSourceLabel.VERIFIED;
    }
    await hospital.save();

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: admin.sub,
      action: 'HOSPITAL_VERIFIED',
      targetType: 'Hospital',
      targetId: String(hospital._id),
      details: { verificationStatus: dto.verificationStatus },
    });

    return hospital;
  }
}
