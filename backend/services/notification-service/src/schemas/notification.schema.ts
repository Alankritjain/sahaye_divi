import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true, collection: 'notifications' })
export class Notification extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, index: true })
  recipientUserId?: Types.ObjectId;

  @Prop({ index: true })
  recipientRole?: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  message!: string;

  @Prop({
    enum: ['EMERGENCY', 'AMBULANCE', 'HOSPITAL', 'BLOOD_BANK', 'SYSTEM'],
    default: 'SYSTEM',
    index: true,
  })
  category!: string;

  @Prop({ enum: ['INFO', 'WARNING', 'CRITICAL'], default: 'INFO' })
  severity!: string;

  @Prop()
  entityType?: string;

  @Prop()
  entityId?: string;

  @Prop({ default: false, index: true })
  read!: boolean;

  @Prop({ default: null })
  readAt?: Date;

  @Prop({ type: Object, default: {} })
  deliveryStatus!: Record<string, string>;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);

@Schema({ timestamps: true, collection: 'auditlogs' })
export class AuditLog extends Document {
  @Prop({ required: true, index: true })
  actorId!: string;

  @Prop()
  actorRole?: string;

  @Prop({ required: true, index: true })
  action!: string;

  @Prop({ required: true })
  targetType!: string;

  @Prop({ required: true })
  targetId!: string;

  @Prop({ type: Object })
  details?: Record<string, unknown>;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

@Schema({ timestamps: true, collection: 'complaints' })
export class Complaint extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, index: true })
  reporterUserId!: Types.ObjectId;

  @Prop({ required: true })
  reporterName!: string;

  @Prop({ required: true })
  subject!: string;

  @Prop({ default: 'GENERAL' })
  category!: string;

  @Prop({ required: true })
  description!: string;

  @Prop()
  targetEntityId?: string;

  @Prop({
    enum: ['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'],
    default: 'OPEN',
    index: true,
  })
  status!: string;

  @Prop()
  adminResponse?: string;
}

export const ComplaintSchema = SchemaFactory.createForClass(Complaint);

@Schema({ timestamps: true, collection: 'platformconfigs' })
export class PlatformConfig extends Document {
  @Prop({ required: true, unique: true, index: true })
  key!: string;

  @Prop({ type: Object, required: true })
  value!: Record<string, unknown>;

  @Prop()
  updatedBy?: string;
}

export const PlatformConfigSchema = SchemaFactory.createForClass(PlatformConfig);

@Schema({ timestamps: true, collection: 'processed_events' })
export class ProcessedEvent extends Document {
  @Prop({ required: true, unique: true, index: true })
  eventId!: string;

  @Prop({ required: true })
  eventName!: string;
}

export const ProcessedEventSchema = SchemaFactory.createForClass(ProcessedEvent);
