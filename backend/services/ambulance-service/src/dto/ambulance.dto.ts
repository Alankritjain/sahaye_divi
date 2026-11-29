import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { VerificationStatus } from '@sahaye/common';

export class CreateAmbulanceDto {
  @IsString()
  providerName!: string;

  @IsString()
  driverName!: string;

  @IsString()
  driverPhone!: string;

  @IsString()
  vehicleNumber!: string;

  @IsEnum(['ALS', 'BLS', 'CARDIAC', 'PATIENT_TRANSPORT'])
  vehicleType!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  equipment?: string[];

  @IsOptional()
  @IsString()
  hospitalId?: string;

  @IsOptional()
  @IsString()
  hospitalName?: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;
}

export class UpdateAvailabilityDto {
  @IsOptional()
  @IsBoolean()
  driverAvailable?: boolean;

  @IsOptional()
  @IsBoolean()
  vehicleAvailable?: boolean;
}

export class UpdateLocationDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsOptional()
  @IsEnum(['LIVE_GPS', 'API_MANUAL', 'DEV_SIMULATOR'])
  locationSource?: string;
}

export class SimulateStepDto {
  @IsNumber()
  targetLat!: number;

  @IsNumber()
  targetLng!: number;
}

export class RequestTripDto {
  @IsString()
  emergencyId!: string;

  @IsString()
  ambulanceId!: string;

  @IsNumber()
  pickupLat!: number;

  @IsNumber()
  pickupLng!: number;

  @IsOptional()
  @IsString()
  pickupAddress?: string;

  @IsOptional()
  @IsString()
  destinationHospitalId?: string;

  @IsOptional()
  @IsString()
  destinationHospitalName?: string;

  @IsOptional()
  @IsNumber()
  destinationLat?: number;

  @IsOptional()
  @IsNumber()
  destinationLng?: number;
}

export class RespondTripDto {
  @IsBoolean()
  accept!: boolean;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class UpdateTripStatusDto {
  @IsEnum(['EN_ROUTE_PICKUP', 'AT_PICKUP', 'EN_ROUTE_HOSPITAL', 'ARRIVED', 'COMPLETED', 'CANCELLED'])
  status!: string;
}

export class VerifyAmbulanceDto {
  @IsEnum(VerificationStatus)
  verificationStatus!: VerificationStatus;
}
