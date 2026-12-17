import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { Account, AccountRole } from '../../../domain/account';
import { Normalize } from './transforms';

export class LoginRequest {
  @ApiProperty({ example: 'cliente@nodo.test' })
  @Normalize(/^\s+|\s+$/g)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ format: 'password' })
  @IsString()
  @Length(1, 128)
  password: string;
}

export class AccountResponse {
  id: string;
  email: string;
  fullName: string;

  @ApiProperty({ enum: ['CUSTOMER', 'PREMIUM', 'ADMIN'] })
  role: AccountRole;
}

export class SessionResponse {
  @ApiProperty({ type: AccountResponse, nullable: true })
  account: AccountResponse | null;

  static from(account: Account | null): SessionResponse {
    if (!account) return { account: null };
    const { id, email, fullName, role } = account;
    return { account: { id, email, fullName, role } };
  }
}
