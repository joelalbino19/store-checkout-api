import { ResultAsync } from 'neverthrow';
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

  execute(): ResultAsync<CheckoutSetup, DomainError> {
    return this.gateway.getSetup().map((payment) => ({ fees: this.fees, payment }));
  }
}
