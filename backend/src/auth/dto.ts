import { IsNotEmpty, IsObject, IsString, MaxLength } from 'class-validator';
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';

export class InviteTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;
}

export class RegisterVerifyDto extends InviteTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  flowId: string;

  /** Checked by the WebAuthn library, not here. */
  @IsObject()
  response: RegistrationResponseJSON;
}

export class LoginVerifyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  flowId: string;

  @IsObject()
  response: AuthenticationResponseJSON;
}
