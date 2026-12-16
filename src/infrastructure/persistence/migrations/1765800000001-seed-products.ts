import { MigrationInterface, QueryRunner } from 'typeorm';

const MODELS = [
  {
    model: 'aura',
    name: 'Audífonos inalámbricos Aura',
    description: 'Almohadillas suaves, cancelación de ruido y 30 horas de batería.',
    colors: [
      { id: '01', name: 'Rosa', hex: '#f0b3a6', price: 28990000, stock: 12, bestSeller: false },
      { id: '02', name: 'Lila', hex: '#c9a0ee', price: 31990000, stock: 6, bestSeller: true },
    ],
  },
  {
    model: 'pulse',
    name: 'Reloj inteligente Pulse',
    description: 'Ritmo cardíaco, pasos y llamadas en una caja metálica con correa suave.',
    colors: [
      { id: '03', name: 'Negro', hex: '#26282c', price: 34990000, stock: 8, bestSeller: false },
      { id: '04', name: 'Naranja', hex: '#e0602f', price: 37990000, stock: 4, bestSeller: true },
    ],
  },
  {
    model: 'forma',
    name: 'Teclado mecánico Forma',
    description: 'Formato compacto, cuerpo de aluminio e interruptores silenciosos.',
    colors: [
      { id: '05', name: 'Grafito', hex: '#4a4a4d', price: 25900000, stock: 15, bestSeller: false },
      { id: '06', name: 'Azul noche', hex: '#2f4a78', price: 27900000, stock: 9, bestSeller: true },
    ],
  },
  {
    model: 'eco',
    name: 'Parlante compacto Eco',
    description: 'Sonido de 360 grados en un cuerpo que cabe en la palma de la mano.',
    colors: [
      { id: '07', name: 'Blanco', hex: '#e4e4e2', price: 18990000, stock: 10, bestSeller: false },
      { id: '08', name: 'Terracota', hex: '#c8694a', price: 20990000, stock: 5, bestSeller: true },
    ],
  },
];

const ID_PREFIX = '3f0c8a52-6d1e-4b7a-9c35-1a2b3c4d5e';

export class SeedProducts1765800000001 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    for (const { model, name, description, colors } of MODELS) {
      for (const color of colors) {
        await queryRunner.query(
          `INSERT INTO products (id, model, name, description, color_name, color_hex,
             best_seller, image_url, price_in_cents, stock)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            `${ID_PREFIX}${color.id}`,
            model,
            name,
            description,
            color.name,
            color.hex,
            color.bestSeller,
            `/images/products/${model}-${color.bestSeller ? 2 : 1}.webp`,
            color.price,
            color.stock,
          ],
        );
      }
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM products WHERE model = ANY($1)', [
      MODELS.map(({ model }) => model),
    ]);
  }
}
