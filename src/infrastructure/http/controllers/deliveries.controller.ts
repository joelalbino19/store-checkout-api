import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DeliveriesUseCase } from '../../../application/use-cases/deliveries.use-case';
import { Account } from '../../../domain/account';
import { DeliveryResponse, UpdateDeliveryRequest } from '../dto/delivery.dto';
import { Authenticated, CurrentAccount } from '../session';
import { unwrap } from '../unwrap';

@ApiTags('deliveries')
@Authenticated()
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesUseCase) {}

  @Get(':id')
  get(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DeliveryResponse> {
    return unwrap(this.deliveries.get(account, id).map(DeliveryResponse.from));
  }

  @Patch(':id')
  updateAddress(
    @CurrentAccount() account: Account,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateDeliveryRequest,
  ): Promise<DeliveryResponse> {
    return unwrap(this.deliveries.updateAddress(account, id, body).map(DeliveryResponse.from));
  }
}
