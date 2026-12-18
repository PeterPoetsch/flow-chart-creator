import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';

export class CreateUserDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString()
  @MaxLength(254)
  @IsEmail({}, { message: 'Enter a valid email address' })
  email: string;
}

export class TransferDrawingDto {
  /** The new owner; `null` keeps the drawing for the admin only. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  ownerId: string | null;
}
