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
  CATEGORY_SPECIALTY_MAP,
  DataSourceLabel,
  DomainEvents,
  EmergencyCategory,
  EmergencyStatus,
  EventBusService,
  Role,
  TransportMode,
  VerificationStatus,
  buildForwardHeaders,
  canTransitionEmergency,
  createInternalClient,
  estimateRoute,
  getServiceUrls,
  haversineDistanceKm,
  parsePagination,
} from '@sahaye/common';
import {
  AmbulanceResponseDto,
  AssignAmbulanceDto,
  CreateEmergencyDto,
  HospitalResponseDto,
  SelectHospitalDto,
  UpdateEmergencyStatusDto,
} from './dto/emergency.dto';
import {
  Emergency,
  EmergencyEvent,
  MatchedHospitalSnapshot,
} from './schemas/emergency.schema';

interface RawHospital {
  _id: string;
  ownerUserId: string;
  name: string;
  location: { coordinates: [number, number] };
  specialities?: string[];
  emergencyFacilities: string[];
  emergencyReady: boolean;
  acceptingEmergencies: boolean;
  verificationStatus: string;
  dataSource: string;
  availableBeds: number;
  icuAvailable: number;
  bedsLastUpdatedAt?: string;
}

interface RawDoctor {
  hospitalId: string;
  speciality: string;
  availableForEmergency: boolean;
  verificationStatus: string;
}

@Injectable()
export class EmergencyService {
  constructor(
    @InjectModel(Emergency.name) private readonly emergencyModel: Model<Emergency>,
    @InjectModel(EmergencyEvent.name) private readonly eventModel: Model<EmergencyEvent>,
    private readonly eventBus: EventBusService,
  ) {}

  private isEligibleForEmergency(
    hospital: RawHospital,
    category: EmergencyCategory,
    requiresIcu: boolean,
    emergencyDocs: RawDoctor[],
  ) {
    const bedsFresh = Boolean(hospital.bedsLastUpdatedAt) &&
      Date.now() - new Date(hospital.bedsLastUpdatedAt as string).getTime() < 24 * 60 * 60 * 1000;
    const hasCapacity = bedsFresh && (requiresIcu ? hospital.icuAvailable > 0 : hospital.availableBeds > 0);
    const targetSpecs = CATEGORY_SPECIALTY_MAP[category] || [];
    const hasSpeciality = hospital.specialities?.some((speciality) =>
      targetSpecs.some((target) => speciality.toLowerCase().includes(target.toLowerCase()) || target.toLowerCase().includes(speciality.toLowerCase())),
    ) ?? false;
    const hasVerifiedEmergencyDoctor = emergencyDocs.some((doctor) =>
      String(doctor.hospitalId) === String(hospital._id) &&
      doctor.verificationStatus === VerificationStatus.VERIFIED &&
      doctor.availableForEmergency,
    );

    return hospital.verificationStatus === VerificationStatus.VERIFIED &&
      hospital.dataSource === DataSourceLabel.VERIFIED &&
      hospital.emergencyReady && hospital.acceptingEmergencies &&
      Boolean(hasCapacity) && (hasSpeciality || hasVerifiedEmergencyDoctor);
  }

  private async recordEvent(
    emergencyId: Types.ObjectId,
    fromStatus: string | undefined,
    toStatus: string,
    actor: AuthUser,
    note?: string,
    metadata?: Record<string, unknown>,
  ) {
    await this.eventModel.create({
      emergencyId,
      fromStatus,
      toStatus,
      actorUserId: actor.sub,
      actorRole: actor.role,
      note,
      metadata,
    });
  }

  private async matchHospitals(
    lat: number,
    lng: number,
    category: EmergencyCategory,
    requiresIcu: boolean,
  ): Promise<MatchedHospitalSnapshot[]> {
    const urls = getServiceUrls();
    const hospitalClient = createInternalClient(urls.hospital);
    const doctorClient = createInternalClient(urls.doctor);

    const [hospRes, docRes] = await Promise.all([
      hospitalClient.get('/hospitals', { params: { lat, lng, radiusKm: 50, limit: 50 } }),
      doctorClient.get('/doctors', { params: { availableForEmergency: 'true', limit: 100 } }).catch(() => ({ data: { items: [] } })),
    ]);

    const hospitals: RawHospital[] = hospRes.data?.items || [];
    const emergencyDocs: RawDoctor[] = docRes.data?.items || [];
    const targetSpecs = CATEGORY_SPECIALTY_MAP[category] || [];
    const now = Date.now();

    const scored: MatchedHospitalSnapshot[] = [];

    for (const h of hospitals) {
      const [hLng, hLat] = h.location?.coordinates || [lng, lat];
      const distKm = haversineDistanceKm({ lat, lng }, { lat: hLat, lng: hLng });
      const route = await estimateRoute({ lat, lng }, { lat: hLat, lng: hLng });
      const reasons: string[] = [];
      let score = Math.max(0, 50 - distKm * 2.5);

      if (h.verificationStatus === VerificationStatus.VERIFIED) {
        score += 25;
        reasons.push('Verified SAHAYE partner hospital');
      } else {
        reasons.push(`Status: ${h.verificationStatus} (${h.dataSource})`);
      }

      if (h.emergencyReady && h.acceptingEmergencies) {
        score += 30;
        reasons.push('Marked emergency-ready and accepting SOS');
      } else {
        score -= 20;
        reasons.push('Emergency readiness not currently confirmed');
      }

      const specMatch = h.specialities?.some((s) =>
        targetSpecs.some((t) => s.toLowerCase().includes(t.toLowerCase()) || t.toLowerCase().includes(s.toLowerCase())),
      );
      if (specMatch) {
        score += 20;
        reasons.push(`Matches ${category} speciality`);
      }

      const verifiedEmergencyDoc = emergencyDocs.find(
        (d) =>
          String(d.hospitalId) === String(h._id) &&
          d.verificationStatus === VerificationStatus.VERIFIED &&
          d.availableForEmergency,
      );
      if (verifiedEmergencyDoc) {
        score += 15;
        reasons.push(`Verified emergency doctor on roster (${verifiedEmergencyDoc.speciality})`);
      }

      const bedsFresh =
        Boolean(h.bedsLastUpdatedAt) && now - new Date(h.bedsLastUpdatedAt as string).getTime() < 24 * 60 * 60 * 1000;
      if (bedsFresh) {
        if (requiresIcu && h.icuAvailable > 0) {
          score += 18;
          reasons.push(`${h.icuAvailable} ICU beds recently reported`);
        } else if (h.availableBeds > 0) {
          score += 10;
          reasons.push(`${h.availableBeds} beds recently reported`);
        }
      } else {
        reasons.push('Bed availability not recently updated — requires hospital confirmation');
      }

      const isDispatchEligible = this.isEligibleForEmergency(h, category, requiresIcu, emergencyDocs);
      if (!isDispatchEligible) {
        reasons.push('Not eligible for automatic notification: verification, readiness, capability, or fresh capacity is missing');
      }

      reasons.push(
        route.isSimulated
          ? `~${distKm} km away (est. ${route.durationMinutes} min, simulated routing)`
          : `${route.distanceKm} km away (ETA ${route.durationMinutes} min)`,
      );

      scored.push({
        hospitalId: String(h._id),
        hospitalName: h.name,
        hospitalOwnerUserId: String(h.ownerUserId),
        distanceKm: distKm,
        etaMinutes: route.durationMinutes,
        isSimulatedRoute: route.isSimulated,
        score: Math.round(score),
        matchReasons: reasons,
        isDispatchEligible,
        verificationStatus: h.verificationStatus,
        dataSource: h.dataSource,
        availableBeds: bedsFresh ? h.availableBeds : undefined,
        icuAvailable: bedsFresh ? h.icuAvailable : undefined,
        bedsRecentlyUpdated: bedsFresh,
        location: { lat: hLat, lng: hLng },
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 6);
  }

  async createSos(user: AuthUser, dto: CreateEmergencyDto) {
    const hasCoordinates = dto.lat != null && dto.lng != null;
    if ((dto.lat != null) !== (dto.lng != null)) throw new BadRequestException('Provide both latitude and longitude');
    if (!hasCoordinates && (!dto.address || dto.address.trim().length < 5)) {
      throw new BadRequestException('Provide your location coordinates or a clear pickup address');
    }
    const matched = hasCoordinates ? await this.matchHospitals(
      dto.lat!,
      dto.lng!,
      dto.category,
      Boolean(dto.requiresIcu),
    ) : [];

    let chosen = matched.find((hospital) => hospital.isDispatchEligible);
    if (dto.preferredHospitalId) {
      const explicit = matched.find((m) => m.hospitalId === dto.preferredHospitalId && m.isDispatchEligible);
      if (explicit) chosen = explicit;
    }

    const initialRoute = chosen?.location
      ? await estimateRoute({ lat: dto.lat!, lng: dto.lng! }, chosen.location)
      : undefined;

    const emergency = await this.emergencyModel.create({
      patientUserId: new Types.ObjectId(user.sub),
      patientName: user.name || 'Patient',
      patientPhone: dto.patientPhone,
      category: dto.category,
      description: dto.description,
      requiresIcu: Boolean(dto.requiresIcu),
      transportMode: dto.transportMode || TransportMode.AMBULANCE,
      patientLocation: { lat: dto.lat, lng: dto.lng, address: dto.address },
      status: chosen ? EmergencyStatus.HOSPITAL_NOTIFIED : EmergencyStatus.MATCHING,
      matchedHospitals: matched,
      selectedHospitalId: chosen ? new Types.ObjectId(chosen.hospitalId) : undefined,
      selectedHospitalName: chosen?.hospitalName,
      hospitalOwnerUserId: chosen ? new Types.ObjectId(chosen.hospitalOwnerUserId) : undefined,
      routeSummary: initialRoute,
    });

    await this.recordEvent(
      emergency._id as Types.ObjectId,
      EmergencyStatus.REQUESTED,
      emergency.status,
      user,
      chosen
        ? `SOS created and matched to ${chosen.hospitalName}`
        : 'SOS created; awaiting suitable hospital match',
    );

    await this.eventBus.publish(DomainEvents.EMERGENCY_CREATED, {
      emergencyId: String(emergency._id),
      patientUserId: user.sub,
      patientName: emergency.patientName,
      category: emergency.category,
      transportMode: emergency.transportMode,
      selectedHospitalId: chosen?.hospitalId,
      hospitalOwnerUserId: chosen?.hospitalOwnerUserId,
    });

    if (chosen) {
      await this.eventBus.publish(DomainEvents.EMERGENCY_HOSPITAL_NOTIFIED, {
        emergencyId: String(emergency._id),
        hospitalId: chosen.hospitalId,
        hospitalName: chosen.hospitalName,
        hospitalOwnerUserId: chosen.hospitalOwnerUserId,
        patientUserId: user.sub,
        category: emergency.category,
      });
    }

    return this.getById(String(emergency._id), user);
  }

  async selectHospital(id: string, user: AuthUser, dto: SelectHospitalDto) {
    const emergency = await this.loadEmergency(id);
    if (emergency.patientLocation.lat == null || emergency.patientLocation.lng == null) {
      throw new BadRequestException('Coordinates must be confirmed before distance-based hospital selection');
    }
    if (String(emergency.patientUserId) !== user.sub && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only the patient or admin can switch hospital selection');
    }

    if (
      ![
        EmergencyStatus.REQUESTED,
        EmergencyStatus.MATCHING,
        EmergencyStatus.HOSPITAL_NOTIFIED,
        EmergencyStatus.REJECTED,
      ].includes(emergency.status)
    ) {
      throw new BadRequestException(`Cannot switch hospital from status ${emergency.status}`);
    }

    const hospitalRes = await createInternalClient(getServiceUrls().hospital).get(
      `/hospitals/${dto.hospitalId}`,
    );
    const h = hospitalRes.data as RawHospital;
    const doctorRes = await createInternalClient(getServiceUrls().doctor)
      .get('/doctors', { params: { availableForEmergency: 'true', limit: 100 } })
      .catch(() => ({ data: { items: [] } }));
    const emergencyDocs: RawDoctor[] = doctorRes.data?.items || [];
    if (!this.isEligibleForEmergency(h, emergency.category, emergency.requiresIcu, emergencyDocs)) {
      throw new BadRequestException('Hospital is not verified, accepting, capable, and current for this emergency');
    }
    const [hLng, hLat] = h.location.coordinates;
    const route = await estimateRoute(
      { lat: emergency.patientLocation.lat, lng: emergency.patientLocation.lng },
      { lat: hLat, lng: hLng },
    );

    const prevStatus = emergency.status;
    emergency.selectedHospitalId = new Types.ObjectId(h._id);
    emergency.selectedHospitalName = h.name;
    emergency.hospitalOwnerUserId = new Types.ObjectId(h.ownerUserId);
    emergency.status = EmergencyStatus.HOSPITAL_NOTIFIED;
    emergency.routeSummary = route;
    await emergency.save();

    await this.recordEvent(
      emergency._id as Types.ObjectId,
      prevStatus,
      EmergencyStatus.HOSPITAL_NOTIFIED,
      user,
      `Selected hospital ${h.name}`,
    );

    await this.eventBus.publish(DomainEvents.EMERGENCY_HOSPITAL_NOTIFIED, {
      emergencyId: String(emergency._id),
      hospitalId: String(h._id),
      hospitalName: h.name,
      hospitalOwnerUserId: String(h.ownerUserId),
      patientUserId: String(emergency.patientUserId),
      category: emergency.category,
    });

    return this.getById(id, user);
  }

  async hospitalRespond(id: string, user: AuthUser, dto: HospitalResponseDto) {
    const emergency = await this.loadEmergency(id);
    if (
      user.role !== Role.ADMIN &&
      String(emergency.hospitalOwnerUserId) !== user.sub
    ) {
      throw new ForbiddenException('Not authorized for this hospital emergency request');
    }

    const targetStatus = dto.accept
      ? EmergencyStatus.HOSPITAL_ACCEPTED
      : EmergencyStatus.REJECTED;

    if (!canTransitionEmergency(emergency.status, targetStatus)) {
      throw new BadRequestException(
        `Invalid emergency transition from ${emergency.status} to ${targetStatus}`,
      );
    }

    const prev = emergency.status;
    emergency.status = targetStatus;
    if (dto.accept) {
      emergency.hospitalAcceptedAt = new Date();
    } else {
      emergency.hospitalRejectedReason = dto.reason || 'Hospital unable to accept';
    }
    await emergency.save();

    await this.recordEvent(
      emergency._id as Types.ObjectId,
      prev,
      targetStatus,
      user,
      dto.accept
        ? `Hospital ${emergency.selectedHospitalName} accepted emergency`
        : `Hospital rejected emergency: ${emergency.hospitalRejectedReason}`,
    );

    await this.eventBus.publish(
      dto.accept ? DomainEvents.EMERGENCY_HOSPITAL_ACCEPTED : DomainEvents.EMERGENCY_HOSPITAL_REJECTED,
      {
        emergencyId: String(emergency._id),
        patientUserId: String(emergency.patientUserId),
        hospitalId: String(emergency.selectedHospitalId),
        hospitalName: emergency.selectedHospitalName,
        hospitalOwnerUserId: String(emergency.hospitalOwnerUserId),
        reason: emergency.hospitalRejectedReason,
      },
    );

    return this.getById(id, user);
  }

  async assignAmbulance(id: string, user: AuthUser, dto: AssignAmbulanceDto) {
    const emergency = await this.loadEmergency(id);
    if (emergency.patientLocation.lat == null || emergency.patientLocation.lng == null) {
      throw new BadRequestException('Coordinates must be confirmed before ambulance matching');
    }
    if (
      user.role !== Role.ADMIN &&
      String(emergency.patientUserId) !== user.sub &&
      String(emergency.hospitalOwnerUserId) !== user.sub
    ) {
      throw new ForbiddenException('Not authorized to request an ambulance for this emergency');
    }

    if (!canTransitionEmergency(emergency.status, EmergencyStatus.AMBULANCE_REQUESTED)) {
      throw new BadRequestException(
        `Cannot request ambulance when emergency is in status ${emergency.status}`,
      );
    }

    const ambClient = createInternalClient(getServiceUrls().ambulance);
    let chosenAmbulanceId = dto.ambulanceId;

    if (!chosenAmbulanceId) {
      const listRes = await ambClient.get('/ambulances', {
        params: {
          lat: emergency.patientLocation.lat,
          lng: emergency.patientLocation.lng,
          availableOnly: 'true',
          limit: 10,
        },
      });
      const available = listRes.data?.items || [];
      if (available.length === 0) {
        throw new NotFoundException('No available ambulances found nearby');
      }
      chosenAmbulanceId = String(available[0]._id);
    }

    const hospitalMatch = emergency.matchedHospitals.find(
      (m) => m.hospitalId === String(emergency.selectedHospitalId),
    );

    const tripRes = await ambClient.post('/ambulances/trips/request', {
      emergencyId: String(emergency._id),
      ambulanceId: chosenAmbulanceId,
      pickupLat: emergency.patientLocation.lat,
      pickupLng: emergency.patientLocation.lng,
      pickupAddress: emergency.patientLocation.address,
      destinationHospitalId: emergency.selectedHospitalId
        ? String(emergency.selectedHospitalId)
        : undefined,
      destinationHospitalName: emergency.selectedHospitalName,
      destinationLat: hospitalMatch?.location?.lat,
      destinationLng: hospitalMatch?.location?.lng,
    });

    const trip = tripRes.data;
    const ambDetail = (await ambClient.get(`/ambulances/${chosenAmbulanceId}`)).data;

    const prev = emergency.status;
    emergency.status = EmergencyStatus.AMBULANCE_REQUESTED;
    emergency.assignedAmbulanceId = new Types.ObjectId(chosenAmbulanceId);
    emergency.assignedTripId = new Types.ObjectId(trip._id);
    emergency.ambulanceProviderUserId = new Types.ObjectId(ambDetail.providerUserId);
    emergency.ambulanceDriverName = ambDetail.driverName;
    emergency.ambulanceDriverPhone = ambDetail.driverPhone;
    emergency.ambulanceVehicleNumber = ambDetail.vehicleNumber;
    emergency.ambulanceEtaMinutes = trip.etaMinutes;
    await emergency.save();

    await this.recordEvent(
      emergency._id as Types.ObjectId,
      prev,
      EmergencyStatus.AMBULANCE_REQUESTED,
      user,
      `Ambulance ${ambDetail.vehicleNumber} requested (awaiting explicit provider acceptance)`,
    );

    return this.getById(id, user);
  }

  async ambulanceRespond(id: string, user: AuthUser, dto: AmbulanceResponseDto) {
    const emergency = await this.loadEmergency(id);
    if (
      user.role !== Role.ADMIN &&
      String(emergency.ambulanceProviderUserId) !== user.sub
    ) {
      throw new ForbiddenException('Not authorized to respond as ambulance provider');
    }

    if (!emergency.assignedTripId) {
      throw new BadRequestException('No ambulance trip has been requested for this emergency');
    }

    const targetStatus = dto.accept
      ? EmergencyStatus.AMBULANCE_ASSIGNED
      : EmergencyStatus.REJECTED;

    if (!canTransitionEmergency(emergency.status, targetStatus)) {
      throw new BadRequestException(
        `Invalid emergency transition from ${emergency.status} to ${targetStatus}`,
      );
    }

    const ambClient = createInternalClient(getServiceUrls().ambulance);
    await ambClient.post(
      `/ambulances/trips/${String(emergency.assignedTripId)}/respond`,
      { accept: dto.accept, rejectionReason: dto.reason },
      { headers: buildForwardHeaders(user) },
    );

    const prev = emergency.status;
    emergency.status = targetStatus;
    if (!dto.accept) {
      emergency.assignedAmbulanceId = undefined;
      emergency.assignedTripId = undefined;
    }
    await emergency.save();

    await this.recordEvent(
      emergency._id as Types.ObjectId,
      prev,
      targetStatus,
      user,
      dto.accept
        ? `Ambulance ${emergency.ambulanceVehicleNumber} accepted dispatch`
        : `Ambulance rejected dispatch: ${dto.reason || 'Unavailable'}`,
    );

    return this.getById(id, user);
  }

  async updateStatus(id: string, user: AuthUser, dto: UpdateEmergencyStatusDto) {
    const emergency = await this.loadEmergency(id);

    const isParticipant =
      user.role === Role.ADMIN ||
      String(emergency.patientUserId) === user.sub ||
      String(emergency.hospitalOwnerUserId) === user.sub ||
      String(emergency.ambulanceProviderUserId) === user.sub;

    if (!isParticipant) {
      throw new ForbiddenException('Not authorized to update this emergency');
    }

    if (
      (user.role === Role.PATIENT || user.role === Role.GUARDIAN) &&
      dto.status !== EmergencyStatus.CANCELLED
    ) {
      throw new ForbiddenException('Patients may only cancel an active emergency');
    }

    if (!canTransitionEmergency(emergency.status, dto.status)) {
      throw new BadRequestException(
        `Invalid emergency transition from ${emergency.status} to ${dto.status}`,
      );
    }

    const prev = emergency.status;
    emergency.status = dto.status;
    if (dto.status === EmergencyStatus.COMPLETED) emergency.completedAt = new Date();
    if (dto.status === EmergencyStatus.CANCELLED) {
      emergency.cancelledAt = new Date();
      emergency.cancelReason = dto.note;
    }
    await emergency.save();

    if (emergency.assignedTripId && [EmergencyStatus.EN_ROUTE, EmergencyStatus.ARRIVED, EmergencyStatus.COMPLETED, EmergencyStatus.CANCELLED].includes(dto.status)) {
      const tripStatusMap: Record<string, string> = {
        [EmergencyStatus.EN_ROUTE]: 'EN_ROUTE_HOSPITAL',
        [EmergencyStatus.ARRIVED]: 'ARRIVED',
        [EmergencyStatus.COMPLETED]: 'COMPLETED',
        [EmergencyStatus.CANCELLED]: 'CANCELLED',
      };
      try {
        await createInternalClient(getServiceUrls().ambulance).patch(
          `/ambulances/trips/${String(emergency.assignedTripId)}/status`,
          { status: tripStatusMap[dto.status] },
          { headers: buildForwardHeaders({ ...user, role: Role.ADMIN }) },
        );
      } catch {
        // Trip sync best-effort if ambulance already updated
      }
    }

    await this.recordEvent(
      emergency._id as Types.ObjectId,
      prev,
      dto.status,
      user,
      dto.note || `Status updated to ${dto.status}`,
    );

    if (dto.status === EmergencyStatus.COMPLETED) {
      await this.eventBus.publish(DomainEvents.EMERGENCY_COMPLETED, {
        emergencyId: String(emergency._id),
        patientUserId: String(emergency.patientUserId),
        hospitalOwnerUserId: emergency.hospitalOwnerUserId
          ? String(emergency.hospitalOwnerUserId)
          : undefined,
      });
    } else if (dto.status === EmergencyStatus.CANCELLED) {
      await this.eventBus.publish(DomainEvents.EMERGENCY_CANCELLED, {
        emergencyId: String(emergency._id),
        patientUserId: String(emergency.patientUserId),
        hospitalOwnerUserId: emergency.hospitalOwnerUserId
          ? String(emergency.hospitalOwnerUserId)
          : undefined,
      });
    } else {
      await this.eventBus.publish(DomainEvents.AMBULANCE_STATUS_UPDATED, {
        emergencyId: String(emergency._id),
        patientUserId: String(emergency.patientUserId),
        hospitalOwnerUserId: emergency.hospitalOwnerUserId
          ? String(emergency.hospitalOwnerUserId)
          : undefined,
        status: dto.status,
      });
    }

    return this.getById(id, user);
  }

  private async loadEmergency(id: string): Promise<Emergency> {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid emergency ID');
    const emergency = await this.emergencyModel.findById(id);
    if (!emergency) throw new NotFoundException('Emergency not found');
    return emergency;
  }

  async getById(id: string, user: AuthUser) {
    const emergency = await this.loadEmergency(id);
    const isAuthorized =
      user.role === Role.ADMIN ||
      String(emergency.patientUserId) === user.sub ||
      String(emergency.hospitalOwnerUserId) === user.sub ||
      String(emergency.ambulanceProviderUserId) === user.sub;

    if (!isAuthorized) {
      throw new ForbiddenException('Not authorized to view this emergency');
    }

    const timeline = await this.eventModel
      .find({ emergencyId: emergency._id })
      .sort({ createdAt: 1 });

    return {
      ...emergency.toObject(),
      timeline,
    };
  }

  async listMy(user: AuthUser) {
    return this.emergencyModel
      .find({ patientUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }

  async listForHospital(user: AuthUser) {
    return this.emergencyModel
      .find({ hospitalOwnerUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }

  async listForAmbulance(user: AuthUser) {
    return this.emergencyModel
      .find({ ambulanceProviderUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }

  async listAll(query: { status?: string; page?: string; limit?: string }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      this.emergencyModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.emergencyModel.countDocuments(filter),
    ]);

    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }
}
