import { availableUnits, Product } from '../../../domain/product';

export class StockResponse {
  productId: string;
  availableUnits: number;

  static from(product: Product): StockResponse {
    return { productId: product.id, availableUnits: availableUnits(product) };
  }
}

export class ColorResponse {
  name: string;
  hex: string;
}

export class ProductResponse {
  id: string;
  model: string;
  name: string;
  description: string;
  color: ColorResponse;
  bestSeller: boolean;
  imageUrl: string;
  priceInCents: number;
  availableUnits: number;

  static from(product: Product): ProductResponse {
    const { id, model, name, description, bestSeller, imageUrl, priceInCents } = product;
    return {
      id,
      model,
      name,
      description,
      color: { name: product.colorName, hex: product.colorHex },
      bestSeller,
      imageUrl,
      priceInCents,
      availableUnits: availableUnits(product),
    };
  }
}
