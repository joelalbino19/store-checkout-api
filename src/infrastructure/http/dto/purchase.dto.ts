import { ApiProperty } from '@nestjs/swagger';
import { PaymentStatus } from '../../../domain/payment';
import { Purchase } from '../../../domain/purchase';
import { ProductResponse } from './product.dto';

export class PurchaseResponse {
  id: string;

  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] })
  status: PaymentStatus;

  quantity: number;
  totalInCents: number;
  createdAt: Date;
  buyerName: string | null;
  product: ProductResponse;

  static from({ transaction, product, buyerName }: Purchase): PurchaseResponse {
    const { id, status, quantity, totalInCents, createdAt } = transaction;
    return {
      id,
      status,
      quantity,
      totalInCents,
      createdAt,
      buyerName,
      product: ProductResponse.from(product),
    };
  }
}
