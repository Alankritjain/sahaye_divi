import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { VerificationStatus } from '@sahaye/common';

export class CreateHospitalDto {
  @IsString()
  name!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsString()
  phone!: string;

  @IsOptional()
  @IsString()
  emergencyPhone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  registrationNumber?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specialities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  emergencyFacilities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  equipment?: string[];

  @IsOptional()
  @IsString()
  operatingHours?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  totalBeds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  availableBeds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  icuTotal?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  icuAvailable?: number;
}

export class UpdateHospitalDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  emergencyPhone?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specialities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  emergencyFacilities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  equipment?: string[];

  @IsOptional()
  @IsString()
  operatingHours?: string;
}

export class UpdateReadinessDto {
  @IsBoolean()
  emergencyReady!: boolean;

  @IsOptional()
  @IsBoolean()
  acceptingEmergencies?: boolean;
}

export class UpdateBedsDto {
  @IsInt()
  @Min(0)
  availableBeds!: number;

  @IsInt()
  @Min(0)
  icuAvailable!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  totalBeds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  icuTotal?: number;
}

export class VerifyHospitalDto {
  @IsEnum(VerificationStatus)
  verificationStatus!: VerificationStatus;

  @IsOptional()
  @IsString()
  verificationNotes?: string;
}
