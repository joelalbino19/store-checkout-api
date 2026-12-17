import { Injectable } from '@nestjs/common';
import { DataSource, LessThan, MoreThan } from 'typeorm';
import { AccountRepository, Session } from '../../../application/ports/account.repository';
import { Account, AccountCredentials } from '../../../domain/account';
import { AccountEntity } from '../entities/account.entity';
import { SessionEntity } from '../entities/session.entity';

@Injectable()
export class TypeOrmAccountRepository extends AccountRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  findByEmail(email: string): Promise<AccountCredentials | null> {
    return this.dataSource.manager.findOneBy(AccountEntity, { email });
  }

  async findBySession(tokenHash: string, now: Date): Promise<Account | null> {
    const { manager } = this.dataSource;
    const session = await manager.findOneBy(SessionEntity, { tokenHash, expiresAt: MoreThan(now) });
    return session && manager.findOneBy(AccountEntity, { id: session.accountId });
  }

  async openSession(session: Session, now: Date): Promise<void> {
    const { manager } = this.dataSource;
    await manager.delete(SessionEntity, { expiresAt: LessThan(now) });
    await manager.insert(SessionEntity, session);
  }

  async closeSession(tokenHash: string): Promise<void> {
    await this.dataSource.manager.delete(SessionEntity, { tokenHash });
  }
}
