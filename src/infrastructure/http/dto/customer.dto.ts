import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Customer } from '../../../domain/customer';
import { Normalize, Trim } from './transforms';

export class CreateCustomerRequest {
  @ApiProperty({ example: 'Ana Gómez' })
  @Trim()
  @IsString()
  @Length(3, 120)
  fullName: string;

  @ApiProperty({ example: 'ana@example.com' })
  @Normalize(/^\s+|\s+$/g)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: '+573001234567' })
  @Normalize(/[\s()-]/g)
  @Matches(/^\+?\d{7,15}$/, { message: 'phone must be a valid phone number' })
  phone: string;
}

export class UpdateCustomerRequest extends PartialType(CreateCustomerRequest, {
  skipNullProperties: false,
}) {}

const maskEmail = (email: string): string => email.replace(/^(.)[^@]*/, '$1***');

const maskPhone = (phone: string): string => `***${phone.slice(-4)}`;

export class CustomerResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string;

  static from({ id, fullName, email, phone }: Customer): CustomerResponse {
    return { id, fullName, email: maskEmail(email), phone: maskPhone(phone) };
  }
}
