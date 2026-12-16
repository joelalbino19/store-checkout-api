import { err, ok, Result } from 'neverthrow';
import { DomainError, domainError } from './domain-error';

export interface Product {
  readonly id: string;
  readonly model: string;
  readonly name: string;
  readonly description: string;
  readonly colorName: string;
  readonly colorHex: string;
  readonly bestSeller: boolean;
  readonly imageUrl: string;
  readonly priceInCents: number;
  readonly stock: number;
  readonly reserved: number;
}

export const availableUnits = (product: Product): number => product.stock - product.reserved;

export const ensureAvailable = (
  product: Product,
  quantity: number,
): Result<Product, DomainError> =>
  availableUnits(product) >= quantity
    ? ok(product)
    : err(domainError('OUT_OF_STOCK', 'No hay unidades suficientes del producto'));

export const reserveUnits = (product: Product, quantity: number): Result<Product, DomainError> =>
  ensureAvailable(product, quantity).map(() => ({
    ...product,
    reserved: product.reserved + quantity,
  }));

export const releaseUnits = (product: Product, quantity: number): Product => ({
  ...product,
  reserved: product.reserved - quantity,
});

export const dispatchUnits = (product: Product, quantity: number): Product => ({
  ...product,
  stock: product.stock - quantity,
  reserved: product.reserved - quantity,
});
