import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { DataSourceLabel, VerificationStatus } from '@sahaye/common';

@Schema({ _id: false })
export class BloodGeoLocation {
  @Prop({ type: String, enum: ['Point'], default: 'Point' })
  type!: string;

  @Prop({ type: [Number], required: true })
  coordinates!: number[];
}

@Schema({ timestamps: true, collection: 'bloodbanks' })
export class BloodBank extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  ownerUserId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, index: true })
  hospitalId?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  address!: string;

  @Prop({ default: 'Greater Noida' })
  city!: string;

  @Prop({ default: 'Gautam Buddha Nagar' })
  district!: string;

  @Prop({ type: BloodGeoLocation, required: true })
  location!: BloodGeoLocation;

  @Prop({ required: true })
  phone!: string;

  @Prop({ default: '24/7' })
  operatingHours!: string;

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

export const BloodBankSchema = SchemaFactory.createForClass(BloodBank);
BloodBankSchema.index({ location: '2dsphere' });

@Schema({ timestamps: true, collection: 'bloodinventories' })
export class BloodInventory extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: BloodBank.name, required: true, index: true })
  bloodBankId!: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    index: true,
  })
  bloodGroup!: string;

  @Prop({
    required: true,
    enum: ['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP'],
    default: 'WHOLE_BLOOD',
  })
  componentType!: string;

  @Prop({ required: true, min: 0, default: 0 })
  unitsAvailable!: number;

  @Prop({ min: 0, default: 3 })
  lowStockThreshold!: number;

  @Prop({ default: () => new Date(), index: true })
  lastStockUpdatedAt!: Date;

  @Prop({ enum: ['AVAILABLE', 'LOW', 'OUT_OF_STOCK'], default: 'AVAILABLE' })
  status!: string;
}

export const BloodInventorySchema = SchemaFactory.createForClass(BloodInventory);
BloodInventorySchema.index({ bloodBankId: 1, bloodGroup: 1, componentType: 1 }, { unique: true });

@Schema({ timestamps: true, collection: 'bloodrequests' })
export class BloodRequest extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  requesterUserId!: Types.ObjectId;

  @Prop({ required: true })
  requesterName!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: BloodBank.name, required: true, index: true })
  bloodBankId!: Types.ObjectId;

  @Prop({ required: true })
  bloodBankName!: string;

  @Prop({ required: true, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] })
  bloodGroup!: string;

  @Prop({ required: true, enum: ['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP'], default: 'WHOLE_BLOOD' })
  componentType!: string;

  @Prop({ required: true, min: 1, max: 10 })
  unitsRequested!: number;

  @Prop({ enum: ['ROUTINE', 'URGENT', 'EMERGENCY'], default: 'URGENT' })
  urgency!: string;

  @Prop({ enum: ['PENDING', 'APPROVED', 'FULFILLED', 'REJECTED', 'CANCELLED'], default: 'PENDING' })
  status!: string;

  @Prop()
  notes?: string;
}

export const BloodRequestSchema = SchemaFactory.createForClass(BloodRequest);
