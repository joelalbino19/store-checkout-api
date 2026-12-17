import { ResultAsync } from 'neverthrow';
import { Account, owns } from '../../domain/account';
import { Checkout } from '../../domain/checkout';
import { DomainError, domainError } from '../../domain/domain-error';
import { findOrFail } from '../find-or-fail';
import { CheckoutRepository } from '../ports/checkout.repository';

export class GetTransactionUseCase {
  constructor(private readonly checkouts: CheckoutRepository) {}

  execute(id: string): ResultAsync<Checkout, DomainError> {
    return this.find(id);
  }

  executeFor(account: Account, id: string): ResultAsync<Checkout, DomainError> {
    return this.find(id, ({ transaction }) => owns(account, transaction));
  }

  private find(id: string, isVisible?: (checkout: Checkout) => boolean) {
    return findOrFail(
      this.checkouts.findById(id),
      domainError('TRANSACTION_NOT_FOUND', 'La transacción no existe'),
      isVisible,
    );
  }
}
