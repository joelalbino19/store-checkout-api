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
import { ListPurchasesUseCase } from '../../../application/use-cases/list-purchases.use-case';
import { ProcessPaymentUseCase } from '../../../application/use-cases/process-payment.use-case';
import { SyncPaymentUseCase } from '../../../application/use-cases/sync-payment.use-case';
import { Account } from '../../../domain/account';
import { PurchaseResponse } from '../dto/purchase.dto';
import {
  CreateTransactionRequest,
  PayTransactionRequest,
  TransactionResponse,
} from '../dto/transaction.dto';
import { IdempotencyKey } from '../idempotency-key.decorator';
import { Authenticated, CurrentAccount } from '../session';
import { unwrap } from '../unwrap';

const PAYMENT_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('transactions')
@Authenticated()
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly listPurchases: ListPurchasesUseCase,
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
    @CurrentAccount() account: Account,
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
        .execute({ ...body, account, idempotencyKey, address })
        .map(TransactionResponse.from),
    );
  }

  @Get()
  list(@CurrentAccount() account: Account): Promise<PurchaseResponse[]> {
    return unwrap(
      this.listPurchases.execute(account).map((purchases) => purchases.map(PurchaseResponse.from)),
    );
  }

  @Get(':id')
  get(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TransactionResponse> {
    return unwrap(this.getTransaction.executeFor(account, id).map(TransactionResponse.from));
  }

  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @Throttle(PAYMENT_LIMIT)
  pay(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) transactionId: string,
    @Body() body: PayTransactionRequest,
  ): Promise<TransactionResponse> {
    return unwrap(
      this.processPayment
        .execute({ ...body, account, transactionId })
        .map(TransactionResponse.from),
    );
  }

  @Post(':id/sync')
  @HttpCode(HttpStatus.OK)
  sync(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TransactionResponse> {
    return unwrap(this.syncPayment.executeFor(account, id).map(TransactionResponse.from));
  }
}
