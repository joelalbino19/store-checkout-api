import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ProductRepository } from '../../../application/ports/product.repository';
import { Product } from '../../../domain/product';
import { ProductEntity } from '../entities/product.entity';

@Injectable()
export class TypeOrmProductRepository extends ProductRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  findAll(): Promise<Product[]> {
    return this.dataSource.manager.find(ProductEntity, {
      order: { name: 'ASC', bestSeller: 'ASC' },
    });
  }

  findById(id: string): Promise<Product | null> {
    return this.dataSource.manager.findOneBy(ProductEntity, { id });
  }
}
