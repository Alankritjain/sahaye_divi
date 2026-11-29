import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as crypto from 'crypto';
import { Model, Types } from 'mongoose';
import { AuthUser, DomainEvents, EventBusService, Role } from '@sahaye/common';
import { UpdateConsentDto, UpdatePatientProfileDto } from './dto/patient.dto';
import { Patient } from './schemas/patient.schema';

@Injectable()
export class PatientService {
  constructor(
    @InjectModel(Patient.name) private readonly patientModel: Model<Patient>,
    private readonly eventBus: EventBusService,
  ) {}

  private generateQrToken(): string {
    return `SHY-${crypto.randomBytes(32).toString('hex')}`;
  }

  async getOrCreateMyProfile(user: AuthUser) {
    if (!Types.ObjectId.isValid(user.sub)) {
      throw new BadRequestException('Invalid user ID');
    }
    const uid = new Types.ObjectId(user.sub);
    let profile = await this.patientModel.findOne({ userId: uid, deletedAt: null });
    if (!profile) {
      profile = await this.patientModel.findOneAndUpdate({ userId: uid, deletedAt: null }, {
        $setOnInsert: {
          userId: uid,
          fullName: user.name || 'SAHAYE Patient',
          email: user.email,
          healthQrToken: this.generateQrToken(),
        },
      }, { upsert: true, new: true, setDefaultsOnInsert: true });
    }
    return profile!;
  }

  async updateMyProfile(user: AuthUser, dto: UpdatePatientProfileDto) {
    const profile = await this.getOrCreateMyProfile(user);
    Object.assign(profile, {
      ...dto,
      ...(dto.dateOfBirth ? { dateOfBirth: new Date(dto.dateOfBirth) } : {}),
    });
    await profile.save();
    return profile;
  }

  async updateConsent(user: AuthUser, dto: UpdateConsentDto) {
    const profile = await this.getOrCreateMyProfile(user);
    profile.consent = {
      shareMedicalOnSos: dto.shareMedicalOnSos ?? profile.consent.shareMedicalOnSos,
      allowHospitalAccessDuringEmergency:
        dto.allowHospitalAccessDuringEmergency ?? profile.consent.allowHospitalAccessDuringEmergency,
      allowAmbulanceBasicVitals:
        dto.allowAmbulanceBasicVitals ?? profile.consent.allowAmbulanceBasicVitals,
      allowQrEmergencyLookup:
        dto.allowQrEmergencyLookup ?? profile.consent.allowQrEmergencyLookup,
      updatedAt: new Date(),
    };
    await profile.save();
    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: user.sub,
      action: 'PATIENT_CONSENT_UPDATED',
      targetType: 'Patient',
      targetId: String(profile._id),
      details: profile.consent,
    });
    return profile;
  }

  async regenerateQr(user: AuthUser) {
    const profile = await this.getOrCreateMyProfile(user);
    profile.healthQrToken = this.generateQrToken();
    await profile.save();
    return { healthQrToken: profile.healthQrToken };
  }

  async getEmergencyInfo(targetIdOrUserId: string, requester: AuthUser) {
    if (![Role.PATIENT, Role.GUARDIAN, Role.ADMIN].includes(requester.role)) {
      throw new ForbiddenException('Assignment-scoped access is not yet enabled; use an authorized Health QR lookup');
    }
    if (!Types.ObjectId.isValid(targetIdOrUserId)) {
      throw new BadRequestException('Invalid patient ID');
    }
    const oid = new Types.ObjectId(targetIdOrUserId);
    const patient = await this.patientModel.findOne({
      $or: [{ _id: oid }, { userId: oid }],
      deletedAt: null,
    });
    if (!patient) {
      throw new NotFoundException('Patient profile not found');
    }

    const isOwner = String(patient.userId) === requester.sub;
    const isMedicalResponder = [Role.HOSPITAL, Role.DOCTOR, Role.AMBULANCE, Role.ADMIN].includes(
      requester.role,
    );

    if (!isOwner && !isMedicalResponder) {
      throw new ForbiddenException('Not authorized to access patient emergency records');
    }

    // Role registration is not authorization to browse arbitrary patient records.
    // Assignment-scoped responder access is a subsequent emergency milestone.
    if (!isOwner && requester.role !== Role.ADMIN) {
      throw new ForbiddenException('Assignment-scoped access is not yet enabled; use an authorized Health QR lookup');
    }

    if (!isOwner && requester.role !== Role.ADMIN) {
      if (!patient.consent?.shareMedicalOnSos) {
        throw new ForbiddenException('Patient has disabled emergency medical record sharing');
      }
      if (
        (requester.role === Role.HOSPITAL || requester.role === Role.DOCTOR) &&
        !patient.consent.allowHospitalAccessDuringEmergency
      ) {
        throw new ForbiddenException('Patient has restricted hospital access to medical records');
      }
      if (requester.role === Role.AMBULANCE && !patient.consent.allowAmbulanceBasicVitals) {
        throw new ForbiddenException('Patient has restricted ambulance access to medical records');
      }
    }

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: requester.sub,
      actorRole: requester.role,
      action: 'PATIENT_EMERGENCY_INFO_ACCESSED',
      targetType: 'Patient',
      targetId: String(patient._id),
    });

    if (requester.role === Role.AMBULANCE && !isOwner) {
      return {
        patientId: String(patient._id),
        userId: String(patient.userId),
        fullName: patient.fullName,
        age: patient.age,
        bloodGroup: patient.bloodGroup,
        allergies: patient.allergies,
        emergencyContacts: patient.emergencyContacts,
      };
    }

    return {
      patientId: String(patient._id),
      userId: String(patient.userId),
      fullName: patient.fullName,
      age: patient.age,
      gender: patient.gender,
      phone: patient.phone,
      bloodGroup: patient.bloodGroup,
      allergies: patient.allergies,
      medicalConditions: patient.medicalConditions,
      medications: patient.medications,
      emergencyContacts: patient.emergencyContacts,
      insuranceProvider: patient.insuranceProvider,
    };
  }

  async lookupByQr(healthQrToken: string, requester: AuthUser) {
    const allowed = [Role.HOSPITAL, Role.DOCTOR, Role.AMBULANCE, Role.ADMIN];
    if (!allowed.includes(requester.role)) {
      throw new ForbiddenException('Only authorized medical responders can scan Health QR profiles');
    }
    if (requester.role !== Role.ADMIN && requester.status !== 'ACTIVE') {
      throw new ForbiddenException('Responder account verification is required');
    }

    const patient = await this.patientModel.findOne({ healthQrToken, deletedAt: null });
    if (!patient) {
      throw new NotFoundException('No patient profile matches this Health QR identifier');
    }

    if (requester.role !== Role.ADMIN && !patient.consent?.allowQrEmergencyLookup) {
      throw new ForbiddenException('Patient has disabled Health QR emergency lookup');
    }

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: requester.sub,
      actorRole: requester.role,
      action: 'PATIENT_QR_SCANNED',
      targetType: 'Patient',
      targetId: String(patient._id),
    });

    return {
      healthQrToken: patient.healthQrToken,
      fullName: patient.fullName,
      age: patient.age,
      bloodGroup: patient.bloodGroup,
      allergies: patient.allergies,
      medicalConditions: requester.role === Role.AMBULANCE ? undefined : patient.medicalConditions,
      medications: requester.role === Role.AMBULANCE ? undefined : patient.medications,
      emergencyContacts: patient.emergencyContacts,
      consentNotice: 'Accessed under authorized emergency responder role and logged for audit.',
    };
  }
}
