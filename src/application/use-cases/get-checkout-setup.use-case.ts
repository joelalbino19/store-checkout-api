import { ResultAsync } from 'neverthrow';
import { Account, feesFor } from '../../domain/account';
import { DomainError } from '../../domain/domain-error';
import { Fees } from '../../domain/transaction';
import { PaymentGateway, PaymentSetup } from '../ports/payment.gateway';

export interface CheckoutSetup {
  readonly fees: Fees;
  readonly payment: PaymentSetup;
}

export class GetCheckoutSetupUseCase {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly fees: Fees,
  ) {}

  execute(account: Account): ResultAsync<CheckoutSetup, DomainError> {
    return this.gateway.getSetup().map((payment) => ({
      fees: feesFor(account, this.fees),
      payment,
    }));
  }
}
