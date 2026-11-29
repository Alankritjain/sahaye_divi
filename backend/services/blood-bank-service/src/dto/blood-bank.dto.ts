import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { VerificationStatus } from '@sahaye/common';

export class CreateBloodBankDto {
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
  hospitalId?: string;

  @IsOptional()
  @IsString()
  operatingHours?: string;
}

export class InventoryItemDto {
  @IsEnum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
  bloodGroup!: string;

  @IsOptional()
  @IsEnum(['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP'])
  componentType?: string;

  @IsInt()
  @Min(0)
  unitsAvailable!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;
}

export class UpdateInventoryDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InventoryItemDto)
  items!: InventoryItemDto[];
}

export class VerifyBloodBankDto {
  @IsEnum(VerificationStatus)
  verificationStatus!: VerificationStatus;
}

export class CreateBloodRequestDto {
  @IsEnum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
  bloodGroup!: string;

  @IsOptional()
  @IsEnum(['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP'])
  componentType?: string;

  @IsInt()
  @Min(1)
  @Max(10)
  unitsRequested!: number;

  @IsOptional()
  @IsEnum(['ROUTINE', 'URGENT', 'EMERGENCY'])
  urgency?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateBloodRequestStatusDto {
  @IsEnum(['PENDING', 'APPROVED', 'FULFILLED', 'REJECTED', 'CANCELLED'])
  status!: string;
}
