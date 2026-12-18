import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerIdempotency1766000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE customers ADD COLUMN idempotency_key uuid UNIQUE');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE customers DROP COLUMN idempotency_key');
  }
}
