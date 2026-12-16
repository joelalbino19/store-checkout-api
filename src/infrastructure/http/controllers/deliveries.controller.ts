import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DeliveriesUseCase } from '../../../application/use-cases/deliveries.use-case';
import { DeliveryResponse, UpdateDeliveryRequest } from '../dto/delivery.dto';
import { unwrap } from '../unwrap';

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesUseCase) {}

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<DeliveryResponse> {
    return unwrap(this.deliveries.get(id).map(DeliveryResponse.from));
  }

  @Patch(':id')
  updateAddress(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateDeliveryRequest,
  ): Promise<DeliveryResponse> {
    return unwrap(this.deliveries.updateAddress(id, body).map(DeliveryResponse.from));
  }
}
