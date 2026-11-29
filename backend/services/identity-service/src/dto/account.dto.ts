import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,72}$/;
export const PASSWORD_MESSAGE = 'Use 10–72 characters with uppercase, lowercase, a number and a symbol';
export const normalizePhone = (value: unknown) => {
  if (typeof value !== 'string') return value;
  const digits = value.replace(/[\s-]/g, '');
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : digits;
};

export class UpdateAccountDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @Transform(({ value }) => normalizePhone(value))
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, { message: 'Use an Indian mobile number or international number with country code' })
  phone!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  currentPassword!: string;

  @IsString()
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  newPassword!: string;
}

export class SessionDto {
  @IsString()
  @MaxLength(4096)
  accessToken!: string;
}
