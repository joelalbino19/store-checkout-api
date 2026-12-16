import { ResultAsync } from 'neverthrow';
import { DomainError, domainError } from '../../domain/domain-error';
import { Product } from '../../domain/product';
import { findOrFail } from '../find-or-fail';
import { ProductRepository } from '../ports/product.repository';

export class ProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  list(): ResultAsync<Product[], DomainError> {
    return ResultAsync.fromSafePromise(this.products.findAll());
  }

  get(id: string): ResultAsync<Product, DomainError> {
    return findOrFail(
      this.products.findById(id),
      domainError('PRODUCT_NOT_FOUND', 'El producto no existe'),
    );
  }
}
