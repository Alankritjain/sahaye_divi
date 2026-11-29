import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import {
  EmergencyCategory,
  EmergencyStatus,
  TransportMode,
} from '@sahaye/common';

@Schema({ _id: false })
export class MatchedHospitalSnapshot {
  @Prop({ required: true })
  hospitalId!: string;

  @Prop({ required: true })
  hospitalName!: string;

  @Prop({ required: true })
  hospitalOwnerUserId!: string;

  @Prop({ required: true })
  distanceKm!: number;

  @Prop({ required: true })
  etaMinutes!: number;

  @Prop({ default: true })
  isSimulatedRoute!: boolean;

  @Prop({ required: true })
  score!: number;

  @Prop({ type: [String], default: [] })
  matchReasons!: string[];

  @Prop({ default: false })
  isDispatchEligible!: boolean;

  @Prop()
  verificationStatus!: string;

  @Prop()
  dataSource!: string;

  @Prop()
  availableBeds?: number;

  @Prop()
  icuAvailable?: number;

  @Prop({ default: false })
  bedsRecentlyUpdated!: boolean;

  @Prop({ type: Object })
  location?: { lat: number; lng: number };
}

@Schema({ timestamps: true, collection: 'emergencies' })
export class Emergency extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  patientUserId!: Types.ObjectId;

  @Prop({ required: true })
  patientName!: string;

  @Prop()
  patientPhone?: string;

  @Prop({
    required: true,
    enum: Object.values(EmergencyCategory),
    index: true,
  })
  category!: EmergencyCategory;

  @Prop({ trim: true })
  description?: string;

  @Prop({ default: false })
  requiresIcu!: boolean;

  @Prop({
    required: true,
    enum: Object.values(TransportMode),
    default: TransportMode.AMBULANCE,
  })
  transportMode!: TransportMode;

  @Prop({ type: Object, required: true })
  patientLocation!: { lat?: number; lng?: number; address?: string };

  @Prop({
    required: true,
    enum: Object.values(EmergencyStatus),
    default: EmergencyStatus.REQUESTED,
    index: true,
  })
  status!: EmergencyStatus;

  @Prop({ type: [MatchedHospitalSnapshot], default: [] })
  matchedHospitals!: MatchedHospitalSnapshot[];

  @Prop({ type: MongooseSchema.Types.ObjectId, index: true })
  selectedHospitalId?: Types.ObjectId;

  @Prop()
  selectedHospitalName?: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, index: true })
  hospitalOwnerUserId?: Types.ObjectId;

  @Prop()
  hospitalAcceptedAt?: Date;

  @Prop()
  hospitalRejectedReason?: string;

  @Prop({ type: MongooseSchema.Types.ObjectId })
  assignedAmbulanceId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId })
  assignedTripId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, index: true })
  ambulanceProviderUserId?: Types.ObjectId;

  @Prop()
  ambulanceDriverName?: string;

  @Prop()
  ambulanceDriverPhone?: string;

  @Prop()
  ambulanceVehicleNumber?: string;

  @Prop()
  ambulanceEtaMinutes?: number;

  @Prop({ type: Object })
  routeSummary?: {
    distanceKm: number;
    durationMinutes: number;
    isSimulated: boolean;
    provider: string;
    disclaimer?: string;
  };

  @Prop()
  completedAt?: Date;

  @Prop()
  cancelledAt?: Date;

  @Prop()
  cancelReason?: string;
}

export const EmergencySchema = SchemaFactory.createForClass(Emergency);

@Schema({ timestamps: true, collection: 'emergency_events' })
export class EmergencyEvent extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Emergency.name, required: true, index: true })
  emergencyId!: Types.ObjectId;

  @Prop()
  fromStatus?: string;

  @Prop({ required: true })
  toStatus!: string;

  @Prop({ required: true })
  actorUserId!: string;

  @Prop({ required: true })
  actorRole!: string;

  @Prop()
  note?: string;

  @Prop({ type: Object })
  metadata?: Record<string, unknown>;
}

export const EmergencyEventSchema = SchemaFactory.createForClass(EmergencyEvent);
