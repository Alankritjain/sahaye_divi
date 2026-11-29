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
  createInternalClient,
  getServiceUrls,
  parsePagination,
} from '@sahaye/common';
import {
  CreateAppointmentDto,
  CreateDoctorDto,
  UpdateDoctorAvailabilityDto,
  VerifyDoctorDto,
} from './dto/doctor.dto';
import { Appointment, Doctor } from './schemas/doctor.schema';

@Injectable()
export class DoctorService {
  constructor(
    @InjectModel(Doctor.name) private readonly doctorModel: Model<Doctor>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    private readonly eventBus: EventBusService,
  ) {}

  async create(user: AuthUser, dto: CreateDoctorDto) {
    if (!Types.ObjectId.isValid(dto.hospitalId)) {
      throw new BadRequestException('Invalid hospitalId');
    }

    const existing = await this.doctorModel.findOne({ registrationNumber: dto.registrationNumber.trim() });
    if (existing) {
      throw new ConflictException('A doctor with this registration number already exists');
    }

    let hospitalName = dto.hospitalName;
    if (!hospitalName) {
      try {
        const hospitalClient = createInternalClient(getServiceUrls().hospital);
        const res = await hospitalClient.get(`/hospitals/${dto.hospitalId}`);
        hospitalName = res.data?.name || 'Associated Hospital';
      } catch {
        hospitalName = 'Associated Hospital';
      }
    }

    const doctor = await this.doctorModel.create({
      userId: new Types.ObjectId(user.sub),
      name: dto.name.trim(),
      qualification: dto.qualification.trim(),
      speciality: dto.speciality.trim(),
      registrationNumber: dto.registrationNumber.trim(),
      hospitalId: new Types.ObjectId(dto.hospitalId),
      hospitalName,
      consultationFee: dto.consultationFee ?? 500,
      experienceYears: dto.experienceYears ?? 1,
      opdSchedule: dto.opdSchedule || [],
      availableForOpd: dto.availableForOpd ?? true,
      availableForEmergency: dto.availableForEmergency ?? false,
      verificationStatus:
        user.role === Role.ADMIN ? VerificationStatus.VERIFIED : VerificationStatus.PENDING,
      dataSource:
        user.role === Role.ADMIN ? DataSourceLabel.VERIFIED : DataSourceLabel.HOSPITAL_REPORTED,
    });

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: user.sub,
      action: 'DOCTOR_REGISTERED',
      targetType: 'Doctor',
      targetId: String(doctor._id),
    });

    return doctor;
  }

  async findAll(query: {
    speciality?: string;
    hospitalId?: string;
    availableForEmergency?: string;
    availableForOpd?: string;
    verifiedOnly?: string;
    verificationStatus?: string;
    search?: string;
    page?: string;
    limit?: string;
  }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = { deletedAt: null };

    if (query.speciality) filter.speciality = { $regex: new RegExp(query.speciality, 'i') };
    if (query.hospitalId && Types.ObjectId.isValid(query.hospitalId)) {
      filter.hospitalId = new Types.ObjectId(query.hospitalId);
    }
    if (query.availableForEmergency === 'true') filter.availableForEmergency = true;
    if (query.availableForOpd === 'true') filter.availableForOpd = true;
    if (query.verifiedOnly === 'true') filter.verificationStatus = VerificationStatus.VERIFIED;
    if (Object.values(VerificationStatus).includes(query.verificationStatus as VerificationStatus)) {
      filter.verificationStatus = query.verificationStatus;
    }
    if (query.search) {
      const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { speciality: rx }, { hospitalName: rx }];
    }

    const [items, total] = await Promise.all([
      this.doctorModel.find(filter).sort({ verificationStatus: 1, createdAt: -1 }).skip(skip).limit(limit),
      this.doctorModel.countDocuments(filter),
    ]);

    return {
      items: items.map((d) => ({ ...d.toObject(), isDemo: d.dataSource === DataSourceLabel.DEMO })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async findMine(user: AuthUser) {
    return this.doctorModel.find({ userId: new Types.ObjectId(user.sub), deletedAt: null });
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid doctor ID');
    }
    const doctor = await this.doctorModel.findOne({ _id: id, deletedAt: null });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return doctor;
  }

  async updateAvailability(id: string, user: AuthUser, dto: UpdateDoctorAvailabilityDto) {
    const doctor = await this.findOne(id);
    if (
      user.role !== Role.ADMIN &&
      user.role !== Role.HOSPITAL &&
      String(doctor.userId) !== user.sub
    ) {
      throw new ForbiddenException('Not authorized to update this doctor profile');
    }

    if (dto.availableForOpd !== undefined) doctor.availableForOpd = dto.availableForOpd;
    if (dto.availableForEmergency !== undefined) {
      doctor.availableForEmergency = dto.availableForEmergency;
    }
    if (dto.opdSchedule !== undefined) {
      // DTO makes slotDurationMinutes optional; the schema requires it (default 15 min).
      doctor.opdSchedule = dto.opdSchedule.map((slot) => ({
        ...slot,
        slotDurationMinutes: slot.slotDurationMinutes ?? 15,
      }));
    }
    await doctor.save();
    return doctor;
  }

  async verify(id: string, admin: AuthUser, dto: VerifyDoctorDto) {
    const doctor = await this.findOne(id);
    doctor.verificationStatus = dto.verificationStatus;
    if (dto.verificationStatus === VerificationStatus.VERIFIED && doctor.dataSource !== DataSourceLabel.DEMO) {
      doctor.dataSource = DataSourceLabel.VERIFIED;
    }
    await doctor.save();

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: admin.sub,
      action: 'DOCTOR_VERIFIED',
      targetType: 'Doctor',
      targetId: String(doctor._id),
      details: { verificationStatus: dto.verificationStatus },
    });
    return doctor;
  }

  async createAppointment(user: AuthUser, dto: CreateAppointmentDto) {
    const doctor = await this.findOne(dto.doctorId);
    if (!doctor.availableForOpd || doctor.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new BadRequestException('Selected doctor is not verified and available for OPD booking');
    }
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const scheduledDate = new Date(`${dto.scheduledDate}T00:00:00.000Z`);
    const today = new Date().toISOString().slice(0, 10);
    if (!datePattern.test(dto.scheduledDate) || Number.isNaN(scheduledDate.getTime()) ||
      scheduledDate.toISOString().slice(0, 10) !== dto.scheduledDate || dto.scheduledDate < today) {
      throw new BadRequestException('Choose a valid future appointment date');
    }

    const timeToMinutes = (value: string) => {
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
      const [hour, minute] = value.split(':').map(Number);
      return hour * 60 + minute;
    };
    const requestedMinute = timeToMinutes(dto.timeSlot);
    const weekday = scheduledDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    const validSlot = requestedMinute !== undefined && doctor.opdSchedule.some((slot) => {
      if (slot.day.toLowerCase() !== weekday.toLowerCase()) return false;
      const start = timeToMinutes(slot.startTime);
      const end = timeToMinutes(slot.endTime);
      const duration = slot.slotDurationMinutes ?? 15;
      return start !== undefined && end !== undefined && Number.isInteger(duration) && duration > 0 &&
        requestedMinute >= start && requestedMinute + duration <= end && (requestedMinute - start) % duration === 0;
    });
    if (!validSlot) throw new BadRequestException('Choose a time within the doctor\'s published OPD schedule');

    let appointment: Appointment;
    try {
      appointment = await this.appointmentModel.create({
        patientUserId: new Types.ObjectId(user.sub),
        patientName: user.name || 'Patient',
        doctorId: doctor._id,
        doctorName: doctor.name,
        hospitalId: doctor.hospitalId,
        hospitalName: doctor.hospitalName,
        scheduledDate: dto.scheduledDate,
        timeSlot: dto.timeSlot,
        slotKey: `${String(doctor._id)}:${dto.scheduledDate}:${dto.timeSlot}`,
        reason: dto.reason,
        status: 'REQUESTED',
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('That OPD slot was just booked. Choose another time.');
      }
      throw error;
    }

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: user.sub,
      action: 'APPOINTMENT_CREATED',
      targetType: 'Appointment',
      targetId: String(appointment._id),
      details: { doctorId: String(doctor._id), scheduledDate: dto.scheduledDate },
    });

    return appointment;
  }

  async listMyAppointments(user: AuthUser) {
    return this.appointmentModel
      .find({ patientUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }

  async listDoctorAppointments(user: AuthUser) {
    const docs = await this.doctorModel.find({ userId: new Types.ObjectId(user.sub) });
    const docIds = docs.map((d) => d._id);
    return this.appointmentModel.find({ doctorId: { $in: docIds } }).sort({ createdAt: -1 });
  }

  async listHospitalAppointments(hospitalId: string, user: AuthUser) {
    if (!Types.ObjectId.isValid(hospitalId)) {
      throw new BadRequestException('Invalid hospitalId');
    }
    if (user.role !== Role.ADMIN) {
      const response = await createInternalClient(getServiceUrls().hospital).get(`/hospitals/${hospitalId}`);
      if (String(response.data.ownerUserId) !== user.sub) {
        throw new ForbiddenException('Not authorized to view these hospital appointments');
      }
    }
    return this.appointmentModel
      .find({ hospitalId: new Types.ObjectId(hospitalId) })
      .sort({ createdAt: -1 });
  }

  async updateAppointmentStatus(id: string, user: AuthUser, status: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid appointment ID');
    }
    const appt = await this.appointmentModel.findById(id);
    if (!appt) throw new NotFoundException('Appointment not found');

    if (user.role === Role.PATIENT || user.role === Role.GUARDIAN) {
      if (String(appt.patientUserId) !== user.sub || status !== 'CANCELLED') {
        throw new ForbiddenException('Patients can only cancel their own appointments');
      }
    } else if (user.role === Role.DOCTOR) {
      const doctor = await this.doctorModel.findOne({ _id: appt.doctorId, userId: new Types.ObjectId(user.sub) });
      if (!doctor) throw new ForbiddenException('Not authorized to update this appointment');
    } else if (user.role === Role.HOSPITAL) {
      const response = await createInternalClient(getServiceUrls().hospital).get(`/hospitals/${String(appt.hospitalId)}`);
      if (String(response.data.ownerUserId) !== user.sub) {
        throw new ForbiddenException('Not authorized to update this appointment');
      }
    } else if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Not authorized to update this appointment');
    }

    appt.status = status;
    if (status === 'CANCELLED') appt.slotKey = undefined;
    await appt.save();
    return appt;
  }
}
