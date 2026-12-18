import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { CustomersUseCase } from '../../../application/use-cases/customers.use-case';
import { Account } from '../../../domain/account';
import {
  CreateCustomerRequest,
  CustomerResponse,
  UpdateCustomerRequest,
} from '../dto/customer.dto';
import { IdempotencyKey } from '../idempotency-key.decorator';
import { Authenticated, CurrentAccount } from '../session';
import { unwrap } from '../unwrap';

@ApiTags('customers')
@Authenticated()
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersUseCase) {}

  @Post()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  })
  register(
    @CurrentAccount() account: Account,
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: CreateCustomerRequest,
  ): Promise<CustomerResponse> {
    return unwrap(
      this.customers.register(account, body, idempotencyKey).map(CustomerResponse.from),
    );
  }

  @Get(':id')
  get(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CustomerResponse> {
    return unwrap(this.customers.get(account, id).map(CustomerResponse.from));
  }

  @Patch(':id')
  update(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCustomerRequest,
  ): Promise<CustomerResponse> {
    return unwrap(this.customers.update(account, id, body).map(CustomerResponse.from));
  }
}
