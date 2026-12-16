import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDefined,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Checkout } from '../../../domain/checkout';
import { PaymentStatus } from '../../../domain/payment';
import { DeliveryAddressRequest, DeliveryResponse } from './delivery.dto';
import { ProductResponse } from './product.dto';

export class CreateTransactionRequest {
  @ApiProperty({ example: '3f0c8a52-6d1e-4b7a-9c35-1a2b3c4d5e01' })
  @IsUUID()
  productId: string;

  @IsUUID()
  customerId: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;

  @IsDefined()
  @ValidateNested()
  @Type(() => DeliveryAddressRequest)
  delivery: DeliveryAddressRequest;
}

export class PayTransactionRequest {
  @ApiProperty({ description: 'Token de la tarjeta generado por el navegador en la pasarela' })
  @IsString()
  @Length(10, 200)
  cardToken: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(36)
  installments: number;

  @IsString()
  @Length(10, 4000)
  termsToken: string;

  @IsString()
  @Length(10, 4000)
  personalDataToken: string;
}

export class AmountsResponse {
  productInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
}

export class CardResponse {
  brand: string | null;
  lastFour: string | null;
}

export class TransactionResponse {
  id: string;

  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] })
  status: PaymentStatus;

  statusMessage: string | null;
  paymentStarted: boolean;
  quantity: number;
  amounts: AmountsResponse;
  card: CardResponse;
  customerId: string;
  product: ProductResponse;
  delivery: DeliveryResponse;
  createdAt: Date;
  finalizedAt: Date | null;

  static from({ transaction, product, delivery }: Checkout): TransactionResponse {
    return {
      id: transaction.id,
      status: transaction.status,
      statusMessage: transaction.statusMessage,
      paymentStarted: transaction.paymentStartedAt !== null,
      quantity: transaction.quantity,
      amounts: {
        productInCents: transaction.productAmountInCents,
        baseFeeInCents: transaction.baseFeeInCents,
        deliveryFeeInCents: transaction.deliveryFeeInCents,
        totalInCents: transaction.totalInCents,
        currency: transaction.currency,
      },
      card: { brand: transaction.cardBrand, lastFour: transaction.cardLastFour },
      customerId: transaction.customerId,
      product: ProductResponse.from(product),
      delivery: DeliveryResponse.from(delivery),
      createdAt: transaction.createdAt,
      finalizedAt: transaction.finalizedAt,
    };
  }
}
