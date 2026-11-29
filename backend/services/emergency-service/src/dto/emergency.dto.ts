import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import {
  EmergencyCategory,
  EmergencyStatus,
  TransportMode,
} from '@sahaye/common';

export class CreateEmergencyDto {
  @IsEnum(EmergencyCategory)
  category!: EmergencyCategory;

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
  address?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  requiresIcu?: boolean;

  @IsOptional()
  @IsEnum(TransportMode)
  transportMode?: TransportMode;

  @IsOptional()
  @IsString()
  preferredHospitalId?: string;

  @IsOptional()
  @IsString()
  patientPhone?: string;
}

export class SelectHospitalDto {
  @IsString()
  hospitalId!: string;
}

export class HospitalResponseDto {
  @IsBoolean()
  accept!: boolean;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class AssignAmbulanceDto {
  @IsOptional()
  @IsString()
  ambulanceId?: string;
}

export class AmbulanceResponseDto {
  @IsBoolean()
  accept!: boolean;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateEmergencyStatusDto {
  @IsEnum(EmergencyStatus)
  status!: EmergencyStatus;

  @IsOptional()
  @IsString()
  note?: string;
}
