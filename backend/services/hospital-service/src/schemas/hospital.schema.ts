import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { DataSourceLabel, VerificationStatus } from '@sahaye/common';

@Schema({ _id: false })
export class GeoLocation {
  @Prop({ type: String, enum: ['Point'], default: 'Point' })
  type!: string;

  // [longitude, latitude]
  @Prop({ type: [Number], required: true })
  coordinates!: number[];
}

@Schema({ timestamps: true, collection: 'hospitals' })
export class Hospital extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  ownerUserId!: Types.ObjectId;

  @Prop({ required: true, trim: true, index: true })
  name!: string;

  @Prop({ required: true, trim: true })
  address!: string;

  @Prop({ required: true, trim: true, default: 'Greater Noida' })
  city!: string;

  @Prop({ required: true, trim: true, default: 'Gautam Buddha Nagar' })
  district!: string;

  @Prop({ required: true, trim: true, default: 'Uttar Pradesh' })
  state!: string;

  @Prop({ type: GeoLocation, required: true })
  location!: GeoLocation;

  @Prop({ required: true, trim: true })
  phone!: string;

  @Prop({ trim: true })
  emergencyPhone?: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ trim: true })
  registrationNumber?: string;

  @Prop({ type: [String], default: [] })
  specialities!: string[];

  @Prop({ type: [String], default: [] })
  emergencyFacilities!: string[];

  @Prop({ type: [String], default: [] })
  equipment!: string[];

  @Prop({ default: '24/7 Emergency' })
  operatingHours!: string;

  @Prop({ min: 0, default: 0 })
  totalBeds!: number;

  @Prop({ min: 0, default: 0 })
  availableBeds!: number;

  @Prop({ min: 0, default: 0 })
  icuTotal!: number;

  @Prop({ min: 0, default: 0 })
  icuAvailable!: number;

  @Prop({ default: null })
  bedsLastUpdatedAt?: Date;

  @Prop({ default: false, index: true })
  emergencyReady!: boolean;

  @Prop({ default: false })
  acceptingEmergencies!: boolean;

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
    index: true,
  })
  dataSource!: DataSourceLabel;

  @Prop({ trim: true })
  verificationNotes?: string;

  @Prop({ default: null })
  deletedAt?: Date;
}

export const HospitalSchema = SchemaFactory.createForClass(Hospital);
HospitalSchema.index({ location: '2dsphere' });
