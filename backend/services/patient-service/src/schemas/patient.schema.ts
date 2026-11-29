import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';

@Schema({ _id: false })
export class EmergencyContact {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  relationship!: string;

  @Prop({ required: true, trim: true })
  phone!: string;

  @Prop({ default: false })
  isPrimary!: boolean;
}

@Schema({ _id: false })
export class MedicalHistoryEntry {
  @Prop({ required: true, trim: true })
  condition!: string;

  @Prop({ trim: true })
  notes?: string;

  @Prop()
  diagnosedYear?: number;
}

@Schema({ _id: false })
export class PatientConsent {
  @Prop({ default: false })
  shareMedicalOnSos!: boolean;

  @Prop({ default: false })
  allowHospitalAccessDuringEmergency!: boolean;

  @Prop({ default: false })
  allowAmbulanceBasicVitals!: boolean;

  @Prop({ default: false })
  allowQrEmergencyLookup!: boolean;

  @Prop({ default: () => new Date() })
  updatedAt!: Date;
}

@Schema({ timestamps: true, collection: 'patients' })
export class Patient extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, unique: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop()
  dateOfBirth?: Date;

  @Prop({ min: 0, max: 130 })
  age?: number;

  @Prop({ trim: true })
  gender?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'],
    default: 'UNKNOWN',
  })
  bloodGroup!: string;

  @Prop({ type: [EmergencyContact], default: [] })
  emergencyContacts!: EmergencyContact[];

  @Prop({ type: [String], default: [] })
  allergies!: string[];

  @Prop({ type: [String], default: [] })
  medicalConditions!: string[];

  @Prop({ type: [String], default: [] })
  medications!: string[];

  @Prop({ type: [MedicalHistoryEntry], default: [] })
  medicalHistory!: MedicalHistoryEntry[];

  @Prop({ trim: true })
  insuranceProvider?: string;

  @Prop({ trim: true })
  insuranceId?: string;

  @Prop({ trim: true })
  city?: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({ required: true, unique: true, index: true })
  healthQrToken!: string;

  @Prop({ type: PatientConsent, default: () => ({}) })
  consent!: PatientConsent;

  @Prop({ default: null })
  deletedAt?: Date;
}

export const PatientSchema = SchemaFactory.createForClass(Patient);
