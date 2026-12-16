import { ResultAsync } from 'neverthrow';
import { changeAddress } from '../../domain/checkout';
import { Delivery, DeliveryAddress } from '../../domain/delivery';
import { DomainError, domainError } from '../../domain/domain-error';
import { findOrFail } from '../find-or-fail';
import { CheckoutRepository } from '../ports/checkout.repository';

export class DeliveriesUseCase {
  constructor(private readonly checkouts: CheckoutRepository) {}

  get(id: string): ResultAsync<Delivery, DomainError> {
    return this.findCheckout(id).map(({ delivery }) => delivery);
  }

  updateAddress(id: string, changes: Partial<DeliveryAddress>): ResultAsync<Delivery, DomainError> {
    return this.findCheckout(id)
      .andThen(
        ({ transaction }) =>
          new ResultAsync(this.checkouts.update(transaction.id, changeAddress(changes))),
      )
      .map(({ delivery }) => delivery);
  }

  private findCheckout(deliveryId: string) {
    return findOrFail(
      this.checkouts.findByDeliveryId(deliveryId),
      domainError('DELIVERY_NOT_FOUND', 'La entrega no existe'),
    );
  }
}
