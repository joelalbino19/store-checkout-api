import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSchema1765800000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE products (
        id uuid PRIMARY KEY,
        model varchar(40) NOT NULL,
        name varchar(120) NOT NULL,
        description text NOT NULL,
        color_name varchar(40) NOT NULL,
        color_hex char(7) NOT NULL,
        best_seller boolean NOT NULL DEFAULT false,
        image_url varchar(255) NOT NULL,
        price_in_cents bigint NOT NULL CHECK (price_in_cents > 0),
        stock integer NOT NULL CHECK (stock >= 0),
        reserved integer NOT NULL DEFAULT 0,
        CHECK (reserved >= 0 AND reserved <= stock),
        UNIQUE (model, color_name)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE customers (
        id uuid PRIMARY KEY,
        full_name varchar(120) NOT NULL,
        email varchar(254) NOT NULL,
        phone varchar(16) NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE transactions (
        id uuid PRIMARY KEY,
        idempotency_key uuid NOT NULL UNIQUE,
        product_id uuid NOT NULL REFERENCES products (id),
        customer_id uuid NOT NULL REFERENCES customers (id),
        quantity integer NOT NULL CHECK (quantity > 0),
        product_amount_in_cents bigint NOT NULL,
        base_fee_in_cents bigint NOT NULL,
        delivery_fee_in_cents bigint NOT NULL,
        total_in_cents bigint NOT NULL,
        currency char(3) NOT NULL,
        status varchar(10) NOT NULL
          CHECK (status IN ('PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR')),
        status_message varchar,
        payment_id varchar UNIQUE,
        card_brand varchar(20),
        card_last_four char(4),
        created_at timestamptz NOT NULL,
        payment_started_at timestamptz,
        finalized_at timestamptz,
        CHECK (total_in_cents =
          product_amount_in_cents + base_fee_in_cents + delivery_fee_in_cents)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX transactions_awaiting_payment_idx
        ON transactions (payment_started_at) WHERE status = 'PENDING'
    `);
    await queryRunner.query(`
      CREATE TABLE deliveries (
        id uuid PRIMARY KEY,
        transaction_id uuid NOT NULL UNIQUE REFERENCES transactions (id),
        product_id uuid REFERENCES products (id),
        status varchar(10) NOT NULL CHECK (status IN ('PENDING', 'ASSIGNED', 'CANCELLED')),
        address_line varchar(160) NOT NULL,
        city varchar(80) NOT NULL,
        region varchar(80) NOT NULL,
        postal_code varchar(10),
        notes varchar(200)
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE deliveries, transactions, customers, products');
  }
}
