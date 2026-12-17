import { MigrationInterface, QueryRunner } from 'typeorm';

const ACCOUNTS = [
  {
    id: '7b1d2c40-52a3-4f6e-8d19-0c5e6f7a8b01',
    email: 'cliente@nodo.test',
    fullName: 'Camila Cliente',
    role: 'CUSTOMER',
    passwordHash:
      '6a9ab5f7d132b2d719bb3fd7f9b3ce0b:d444015253f441db080244a064b8e9a4357882661ecd4071150c3bf834fb4a24',
  },
  {
    id: '7b1d2c40-52a3-4f6e-8d19-0c5e6f7a8b02',
    email: 'premium@nodo.test',
    fullName: 'Pablo Premium',
    role: 'PREMIUM',
    passwordHash:
      '5dcb96288c73b3d4540794fb284d36c4:dafffcea096e0bb2036947557e8c77e02ec86ba00b9e98e17c7457a6eaea9d4f',
  },
  {
    id: '7b1d2c40-52a3-4f6e-8d19-0c5e6f7a8b03',
    email: 'admin@nodo.test',
    fullName: 'Andrea Admin',
    role: 'ADMIN',
    passwordHash:
      '78674224e1dd34771ae9fe6438a70d4f:e4b7372084661d834e376944a4be2d881c08938b02a750cf4267e48e358c7867',
  },
];

export class SeedAccounts1765900000001 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    for (const { id, email, fullName, role, passwordHash } of ACCOUNTS) {
      await queryRunner.query(
        `INSERT INTO accounts (id, email, full_name, role, password_hash)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, email, fullName, role, passwordHash],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM accounts WHERE id = ANY($1)', [
      ACCOUNTS.map(({ id }) => id),
    ]);
  }
}
