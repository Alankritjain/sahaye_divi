import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { DataSourceLabel, VerificationStatus } from '@sahaye/common';

@Schema({ _id: false })
export class OpdSlot {
  @Prop({ required: true })
  day!: string;

  @Prop({ required: true })
  startTime!: string;

  @Prop({ required: true })
  endTime!: string;

  @Prop({ default: 15 })
  slotDurationMinutes!: number;
}

@Schema({ timestamps: true, collection: 'doctors' })
export class Doctor extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true, index: true })
  name!: string;

  @Prop({ required: true, trim: true })
  qualification!: string;

  @Prop({ required: true, trim: true, index: true })
  speciality!: string;

  @Prop({ required: true, unique: true, trim: true, index: true })
  registrationNumber!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  hospitalId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  hospitalName!: string;

  @Prop({ min: 0, default: 500 })
  consultationFee!: number;

  @Prop({ min: 0, default: 1 })
  experienceYears!: number;

  @Prop({ type: [OpdSlot], default: [] })
  opdSchedule!: OpdSlot[];

  @Prop({ default: true, index: true })
  availableForOpd!: boolean;

  @Prop({ default: false, index: true })
  availableForEmergency!: boolean;

  @Prop({ min: 0, max: 5, default: 4.5 })
  rating!: number;

  @Prop({
    required: true,
    enum: Object.values(VerificationStatus),
    default: VerificationStatus.PENDING,
    index: true,
  })
  verificationStatus!: VerificationStatus;

  @Prop({
    required: true,
    enum: Object.values(DataSourceLabel),
    default: DataSourceLabel.HOSPITAL_REPORTED,
  })
  dataSource!: DataSourceLabel;

  @Prop({ default: null })
  deletedAt?: Date;
}

export const DoctorSchema = SchemaFactory.createForClass(Doctor);

@Schema({ timestamps: true, collection: 'appointments' })
export class Appointment extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  patientUserId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  patientName!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Doctor.name, required: true, index: true })
  doctorId!: Types.ObjectId;

  @Prop({ required: true })
  doctorName!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  hospitalId!: Types.ObjectId;

  @Prop({ required: true })
  hospitalName!: string;

  @Prop({ required: true })
  scheduledDate!: string;

  @Prop({ required: true })
  timeSlot!: string;

  @Prop({ unique: true, sparse: true })
  slotKey?: string;

  @Prop({ trim: true })
  reason?: string;

  @Prop({
    enum: ['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'],
    default: 'REQUESTED',
    index: true,
  })
  status!: string;
}

export const AppointmentSchema = SchemaFactory.createForClass(Appointment);
