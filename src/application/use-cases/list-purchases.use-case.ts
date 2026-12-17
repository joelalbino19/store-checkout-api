import { ResultAsync } from 'neverthrow';
import { Account, canSeeAllPurchases } from '../../domain/account';
import { DomainError } from '../../domain/domain-error';
import { Purchase } from '../../domain/purchase';
import { CheckoutRepository } from '../ports/checkout.repository';

const MAX_PURCHASES = 50;

export class ListPurchasesUseCase {
  constructor(private readonly checkouts: CheckoutRepository) {}

  execute(account: Account): ResultAsync<Purchase[], DomainError> {
    const accountId = canSeeAllPurchases(account) ? null : account.id;
    return ResultAsync.fromSafePromise(this.checkouts.findPurchases(accountId, MAX_PURCHASES));
  }
}
