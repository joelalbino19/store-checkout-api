import { ResultAsync } from 'neverthrow';
import { Checkout } from '../../domain/checkout';
import { DomainError, domainError } from '../../domain/domain-error';
import { findOrFail } from '../find-or-fail';
import { CheckoutRepository } from '../ports/checkout.repository';

export class GetTransactionUseCase {
  constructor(private readonly checkouts: CheckoutRepository) {}

  execute(id: string): ResultAsync<Checkout, DomainError> {
    return findOrFail(
      this.checkouts.findById(id),
      domainError('TRANSACTION_NOT_FOUND', 'La transacción no existe'),
    );
  }
}
