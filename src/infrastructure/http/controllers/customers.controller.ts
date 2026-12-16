import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CustomersUseCase } from '../../../application/use-cases/customers.use-case';
import {
  CreateCustomerRequest,
  CustomerResponse,
  UpdateCustomerRequest,
} from '../dto/customer.dto';
import { unwrap } from '../unwrap';

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersUseCase) {}

  @Post()
  register(@Body() body: CreateCustomerRequest): Promise<CustomerResponse> {
    return unwrap(this.customers.register(body).map(CustomerResponse.from));
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<CustomerResponse> {
    return unwrap(this.customers.get(id).map(CustomerResponse.from));
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCustomerRequest,
  ): Promise<CustomerResponse> {
    return unwrap(this.customers.update(id, body).map(CustomerResponse.from));
  }
}
