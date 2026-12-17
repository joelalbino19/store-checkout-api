import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Account, AccountCredentials } from '../../domain/account';
import { DomainError, domainError } from '../../domain/domain-error';
import { findOrFail } from '../find-or-fail';
import { AccountRepository } from '../ports/account.repository';
import { PasswordVerifier, SessionTokens } from '../ports/security';
import { Clock } from '../ports/system';

export interface OpenedSession {
  readonly token: string;
  readonly account: Account;
  readonly expiresAt: Date;
}

export interface SessionPolicy {
  readonly durationInMinutes: number;
}

export class SessionsUseCase {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly passwords: PasswordVerifier,
    private readonly tokens: SessionTokens,
    private readonly clock: Clock,
    private readonly policy: SessionPolicy,
  ) {}

  open(email: string, password: string): ResultAsync<OpenedSession, DomainError> {
    return ResultAsync.fromSafePromise(this.accounts.findByEmail(email))
      .andThen((account) => this.checkPassword(account, password))
      .andThen((account) => this.start(account));
  }

  authenticate(token: string | null): ResultAsync<Account, DomainError> {
    const account = token
      ? this.accounts.findBySession(this.tokens.hash(token), this.clock.now())
      : Promise.resolve(null);
    return findOrFail(account, domainError('UNAUTHENTICATED', 'Inicia sesión para continuar'));
  }

  close(token: string | null): ResultAsync<void, DomainError> {
    return ResultAsync.fromSafePromise(
      token ? this.accounts.closeSession(this.tokens.hash(token)) : Promise.resolve(),
    );
  }

  private checkPassword(
    account: AccountCredentials | null,
    password: string,
  ): ResultAsync<Account, DomainError> {
    return ResultAsync.fromSafePromise(
      this.passwords.verify(password, account?.passwordHash ?? null),
    ).andThen((matches) =>
      account && matches
        ? okAsync(account)
        : errAsync(domainError('INVALID_CREDENTIALS', 'El correo o la contraseña no coinciden')),
    );
  }

  private start(account: Account): ResultAsync<OpenedSession, DomainError> {
    const token = this.tokens.next();
    const now = this.clock.now();
    const expiresAt = new Date(now.getTime() + this.policy.durationInMinutes * 60_000);
    const session = { tokenHash: this.tokens.hash(token), accountId: account.id, expiresAt };
    return ResultAsync.fromSafePromise(this.accounts.openSession(session, now)).map(() => ({
      token,
      account,
      expiresAt,
    }));
  }
}
