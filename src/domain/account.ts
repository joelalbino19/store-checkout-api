import { Fees } from './transaction';

export type AccountRole = 'CUSTOMER' | 'PREMIUM' | 'ADMIN';

export interface Account {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: AccountRole;
}

export interface AccountCredentials extends Account {
  readonly passwordHash: string;
}

export interface Owned {
  readonly accountId: string | null;
}

export const owns = (account: Account, { accountId }: Owned): boolean => accountId === account.id;

export const canSeeAllPurchases = ({ role }: Account): boolean => role === 'ADMIN';

export const feesFor = ({ role }: Account, fees: Fees): Fees =>
  role === 'PREMIUM' ? { ...fees, deliveryFeeInCents: 0 } : fees;
