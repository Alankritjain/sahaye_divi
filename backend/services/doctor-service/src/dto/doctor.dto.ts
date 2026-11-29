import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { VerificationStatus } from '@sahaye/common';

export class OpdSlotDto {
  @IsString()
  day!: string;

  @IsString()
  startTime!: string;

  @IsString()
  endTime!: string;

  @IsOptional()
  @IsInt()
  slotDurationMinutes?: number;
}

export class CreateDoctorDto {
  @IsString()
  name!: string;

  @IsString()
  qualification!: string;

  @IsString()
  speciality!: string;

  @IsString()
  registrationNumber!: string;

  @IsString()
  hospitalId!: string;

  @IsOptional()
  @IsString()
  hospitalName?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  consultationFee?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  experienceYears?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpdSlotDto)
  opdSchedule?: OpdSlotDto[];

  @IsOptional()
  @IsBoolean()
  availableForOpd?: boolean;

  @IsOptional()
  @IsBoolean()
  availableForEmergency?: boolean;
}

export class UpdateDoctorAvailabilityDto {
  @IsOptional()
  @IsBoolean()
  availableForOpd?: boolean;

  @IsOptional()
  @IsBoolean()
  availableForEmergency?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpdSlotDto)
  opdSchedule?: OpdSlotDto[];
}

export class VerifyDoctorDto {
  @IsEnum(VerificationStatus)
  verificationStatus!: VerificationStatus;
}

export class CreateAppointmentDto {
  @IsString()
  doctorId!: string;

  @IsString()
  scheduledDate!: string;

  @IsString()
  timeSlot!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateAppointmentStatusDto {
  @IsEnum(['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'])
  status!: string;
}
