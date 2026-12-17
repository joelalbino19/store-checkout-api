import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { GetCheckoutSetupUseCase } from '../../../application/use-cases/get-checkout-setup.use-case';
import { Account } from '../../../domain/account';
import { CheckoutSetupResponse } from '../dto/checkout-setup.dto';
import { Authenticated, CurrentAccount } from '../session';
import { unwrap } from '../unwrap';

@ApiTags('checkout')
@Authenticated()
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly getCheckoutSetup: GetCheckoutSetupUseCase) {}

  @Get('setup')
  getSetup(@CurrentAccount() account: Account): Promise<CheckoutSetupResponse> {
    return unwrap(this.getCheckoutSetup.execute(account));
  }
}
