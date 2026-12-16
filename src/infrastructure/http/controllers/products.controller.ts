import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ProductsUseCase } from '../../../application/use-cases/products.use-case';
import { ProductResponse, StockResponse } from '../dto/product.dto';
import { unwrap } from '../unwrap';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsUseCase) {}

  @Get()
  list(): Promise<ProductResponse[]> {
    return unwrap(this.products.list().map((products) => products.map(ProductResponse.from)));
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<ProductResponse> {
    return unwrap(this.products.get(id).map(ProductResponse.from));
  }

  @Get(':id/stock')
  getStock(@Param('id', ParseUUIDPipe) id: string): Promise<StockResponse> {
    return unwrap(this.products.get(id).map(StockResponse.from));
  }
}
