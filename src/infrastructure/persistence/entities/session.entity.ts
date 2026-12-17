import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Session } from '../../../application/ports/account.repository';

@Entity('sessions')
export class SessionEntity implements Session {
  @PrimaryColumn('char', { name: 'token_hash', length: 64 })
  tokenHash: string;

  @Column('uuid', { name: 'account_id' })
  accountId: string;

  @Column('timestamptz', { name: 'expires_at' })
  expiresAt: Date;
}
