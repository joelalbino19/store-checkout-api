import { Product } from './product';
import { Transaction } from './transaction';

export interface Purchase {
  readonly transaction: Transaction;
  readonly product: Product;
  readonly buyerName: string | null;
}
