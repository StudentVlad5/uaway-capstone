export interface IProduct {
  _id: string;
  title: Record<string, string>;
  description: Record<string, string>;
  price: number | string;
  category: string;
  tags?: string;
  location?:
    | {
        address?: string;
        lng?: string;
        lat?: string;
      }
    | string;
  deliveryOptions?:
    | {
        pickup: boolean;
        shipping: boolean;
      }
    | string;
  condition: "new" | "used";
  images: string[];
  status: string;
}

export interface ProductCardProps {
  product: IProduct;
}

export interface IProductsResponse {
  success: boolean;
  data: IProduct[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
