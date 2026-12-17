import { Account, AccountCredentials } from '../../domain/account';

export interface Session {
  readonly tokenHash: string;
  readonly accountId: string;
  readonly expiresAt: Date;
}

export abstract class AccountRepository {
  abstract findByEmail(email: string): Promise<AccountCredentials | null>;
  abstract findBySession(tokenHash: string, now: Date): Promise<Account | null>;
  abstract openSession(session: Session, now: Date): Promise<void>;
  abstract closeSession(tokenHash: string): Promise<void>;
}
