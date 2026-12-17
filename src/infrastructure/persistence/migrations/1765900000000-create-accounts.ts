import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAccounts1765900000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE accounts (
        id uuid PRIMARY KEY,
        email varchar(254) NOT NULL UNIQUE,
        full_name varchar(120) NOT NULL,
        role varchar(10) NOT NULL CHECK (role IN ('CUSTOMER', 'PREMIUM', 'ADMIN')),
        password_hash varchar(128) NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE sessions (
        token_hash char(64) PRIMARY KEY,
        account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query('CREATE INDEX sessions_expires_at_idx ON sessions (expires_at)');
    await queryRunner.query(
      'ALTER TABLE customers ADD COLUMN account_id uuid REFERENCES accounts (id)',
    );
    await queryRunner.query(
      'ALTER TABLE transactions ADD COLUMN account_id uuid REFERENCES accounts (id)',
    );
    await queryRunner.query(
      'CREATE INDEX transactions_account_idx ON transactions (account_id, created_at DESC)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE transactions DROP COLUMN account_id');
    await queryRunner.query('ALTER TABLE customers DROP COLUMN account_id');
    await queryRunner.query('DROP TABLE sessions, accounts');
  }
}
