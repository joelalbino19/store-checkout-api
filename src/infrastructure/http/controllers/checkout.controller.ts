import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { GetCheckoutSetupUseCase } from '../../../application/use-cases/get-checkout-setup.use-case';
import { CheckoutSetupResponse } from '../dto/checkout-setup.dto';
import { unwrap } from '../unwrap';

@ApiTags('checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly getCheckoutSetup: GetCheckoutSetupUseCase) {}

  @Get('setup')
  getSetup(): Promise<CheckoutSetupResponse> {
    return unwrap(this.getCheckoutSetup.execute());
  }
}
