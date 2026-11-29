import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { DataSourceLabel, VerificationStatus } from '@sahaye/common';

@Schema({ _id: false })
export class AmbGeoLocation {
  @Prop({ type: String, enum: ['Point'], default: 'Point' })
  type!: string;

  @Prop({ type: [Number], required: true })
  coordinates!: number[]; // [lng, lat]
}

@Schema({ timestamps: true, collection: 'ambulances' })
export class Ambulance extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  providerUserId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  providerName!: string;

  @Prop({ required: true, trim: true })
  driverName!: string;

  @Prop({ required: true, trim: true })
  driverPhone!: string;

  @Prop({ required: true, unique: true, uppercase: true, trim: true, index: true })
  vehicleNumber!: string;

  @Prop({
    required: true,
    enum: ['ALS', 'BLS', 'CARDIAC', 'PATIENT_TRANSPORT'],
    default: 'BLS',
    index: true,
  })
  vehicleType!: string;

  @Prop({ type: [String], default: [] })
  equipment!: string[];

  @Prop({ type: MongooseSchema.Types.ObjectId, index: true })
  hospitalId?: Types.ObjectId;

  @Prop({ trim: true })
  hospitalName?: string;

  @Prop({ default: true, index: true })
  driverAvailable!: boolean;

  @Prop({ default: true, index: true })
  vehicleAvailable!: boolean;

  @Prop({ type: AmbGeoLocation, required: true })
  currentLocation!: AmbGeoLocation;

  @Prop({
    enum: ['LIVE_GPS', 'API_MANUAL', 'DEV_SIMULATOR'],
    default: 'API_MANUAL',
  })
  locationSource!: string;

  @Prop({ default: () => new Date() })
  locationUpdatedAt!: Date;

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

export const AmbulanceSchema = SchemaFactory.createForClass(Ambulance);
AmbulanceSchema.index({ currentLocation: '2dsphere' });

@Schema({ timestamps: true, collection: 'ambulance_trips' })
export class AmbulanceTrip extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  emergencyId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Ambulance.name, required: true, index: true })
  ambulanceId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  providerUserId!: Types.ObjectId;

  @Prop({ type: Object, required: true })
  pickupLocation!: { lat: number; lng: number; address?: string };

  @Prop({ type: MongooseSchema.Types.ObjectId })
  destinationHospitalId?: Types.ObjectId;

  @Prop()
  destinationHospitalName?: string;

  @Prop({ type: Object })
  destinationLocation?: { lat: number; lng: number };

  @Prop({
    enum: [
      'REQUESTED',
      'ACCEPTED',
      'EN_ROUTE_PICKUP',
      'AT_PICKUP',
      'EN_ROUTE_HOSPITAL',
      'ARRIVED',
      'COMPLETED',
      'REJECTED',
      'CANCELLED',
    ],
    default: 'REQUESTED',
    index: true,
  })
  status!: string;

  @Prop({ default: 10 })
  etaMinutes!: number;

  @Prop({ default: true })
  etaIsSimulated!: boolean;

  @Prop()
  rejectionReason?: string;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;
}

export const AmbulanceTripSchema = SchemaFactory.createForClass(AmbulanceTrip);
