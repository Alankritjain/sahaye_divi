import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { AccountStatus, Role } from '@sahaye/common';

@Schema({ timestamps: true, collection: 'users' })
export class User extends Document {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 120 })
  name!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true, index: true })
  email!: string;

  @Prop({ trim: true, unique: true, index: true, sparse: true })
  phone?: string;

  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({ required: true, enum: Object.values(Role), index: true })
  role!: Role;

  @Prop({ required: true, enum: Object.values(AccountStatus), default: AccountStatus.ACTIVE, index: true })
  status!: AccountStatus;

  @Prop({ default: false })
  emailVerified!: boolean;

  @Prop()
  termsAcceptedAt?: Date;

  @Prop()
  termsVersion?: string;

  @Prop({ default: 0 })
  tokenVersion!: number;

  @Prop({ select: false })
  emailVerificationTokenHash?: string;

  @Prop({ default: null })
  deletedAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

@Schema({ timestamps: true, collection: 'refreshtokens' })
export class RefreshToken extends Document {
  @Prop({ index: true, unique: true, sparse: true })
  accessJti?: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true, index: true })
  tokenHash!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ default: null })
  revokedAt?: Date;

  @Prop({ default: null })
  replacedByTokenHash?: string;
}

export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

@Schema({ timestamps: true, collection: 'passwordresets' })
export class PasswordReset extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true, index: true })
  tokenHash!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ default: null })
  usedAt?: Date;
}

export const PasswordResetSchema = SchemaFactory.createForClass(PasswordReset);
