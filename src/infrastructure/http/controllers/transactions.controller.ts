import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { ProcessPaymentUseCase } from '../../../application/use-cases/process-payment.use-case';
import { SyncPaymentUseCase } from '../../../application/use-cases/sync-payment.use-case';
import {
  CreateTransactionRequest,
  PayTransactionRequest,
  TransactionResponse,
} from '../dto/transaction.dto';
import { IdempotencyKey } from '../idempotency-key.decorator';
import { unwrap } from '../unwrap';

const PAYMENT_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly processPayment: ProcessPaymentUseCase,
    private readonly syncPayment: SyncPaymentUseCase,
  ) {}

  @Post()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  })
  create(
    @IdempotencyKey() idempotencyKey: string,
    @Body() { delivery, ...body }: CreateTransactionRequest,
  ): Promise<TransactionResponse> {
    const address = {
      ...delivery,
      postalCode: delivery.postalCode ?? null,
      notes: delivery.notes ?? null,
    };
    return unwrap(
      this.createTransaction
        .execute({ ...body, idempotencyKey, address })
        .map(TransactionResponse.from),
    );
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionResponse> {
    return unwrap(this.getTransaction.execute(id).map(TransactionResponse.from));
  }

  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @Throttle(PAYMENT_LIMIT)
  pay(
    @Param('id', ParseUUIDPipe) transactionId: string,
    @Body() body: PayTransactionRequest,
  ): Promise<TransactionResponse> {
    return unwrap(
      this.processPayment.execute({ ...body, transactionId }).map(TransactionResponse.from),
    );
  }

  @Post(':id/sync')
  @HttpCode(HttpStatus.OK)
  sync(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionResponse> {
    return unwrap(this.syncPayment.execute(id).map(TransactionResponse.from));
  }
}
