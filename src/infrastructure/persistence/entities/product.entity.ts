import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Product } from '../../../domain/product';
import { numericTransformer } from '../numeric.transformer';

@Entity('products')
export class ProductEntity implements Product {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar')
  model: string;

  @Column('varchar')
  name: string;

  @Column('text')
  description: string;

  @Column('varchar', { name: 'color_name' })
  colorName: string;

  @Column('char', { name: 'color_hex', length: 7 })
  colorHex: string;

  @Column('boolean', { name: 'best_seller' })
  bestSeller: boolean;

  @Column('varchar', { name: 'image_url' })
  imageUrl: string;

  @Column('bigint', { name: 'price_in_cents', transformer: numericTransformer })
  priceInCents: number;

  @Column('integer')
  stock: number;

  @Column('integer')
  reserved: number;
}
