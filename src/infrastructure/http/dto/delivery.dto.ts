import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Delivery, DeliveryStatus } from '../../../domain/delivery';
import { Trim } from './transforms';

export class DeliveryAddressRequest {
  @ApiProperty({ example: 'Calle 93 # 11 - 27, apto 301' })
  @Trim()
  @IsString()
  @Length(5, 160)
  addressLine: string;

  @ApiProperty({ example: 'Bogotá' })
  @Trim()
  @IsString()
  @Length(2, 80)
  city: string;

  @ApiProperty({ example: 'Cundinamarca' })
  @Trim()
  @IsString()
  @Length(2, 80)
  region: string;

  @ApiProperty({ example: '110221', required: false, nullable: true, type: String })
  @IsOptional()
  @Trim()
  @Matches(/^\d{4,10}$/, { message: 'postalCode must contain 4 to 10 digits' })
  postalCode?: string | null;

  @ApiProperty({ example: 'Dejar en portería', required: false, nullable: true, type: String })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  notes?: string | null;
}

export class UpdateDeliveryRequest extends PartialType(DeliveryAddressRequest, {
  skipNullProperties: false,
}) {}

export class DeliveryResponse {
  id: string;
  transactionId: string;
  productId: string | null;

  @ApiProperty({ enum: ['PENDING', 'ASSIGNED', 'CANCELLED'] })
  status: DeliveryStatus;

  addressLine: string;
  city: string;
  region: string;
  postalCode: string | null;
  notes: string | null;

  static from(delivery: Delivery): DeliveryResponse {
    return {
      id: delivery.id,
      transactionId: delivery.transactionId,
      productId: delivery.productId,
      status: delivery.status,
      addressLine: delivery.addressLine,
      city: delivery.city,
      region: delivery.region,
      postalCode: delivery.postalCode,
      notes: delivery.notes,
    };
  }
}
