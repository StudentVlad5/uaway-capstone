export interface ITranslatableString {
  uk: string;
  nl: string;
  de: string;
  en: string;
  pl: string;
}

export interface IProductLocation {
  city?: string;
  postalCode?: string;
  address?: string;
  lat?: number | string;
  lng?: number | string;
}

export interface IProductDeliveryOptions {
  pickup: boolean;
  shipping: boolean;
}

export type ProductStatus = "active" | "blocked" | "archived";

export interface IProduct {
  _id: string;
  title: Record<string, string>;
  description: Record<string, string>;
  price: number | string;
  category: string;
  tags?: string | string[];
  location?: IProductLocation | string;
  deliveryOptions?: IProductDeliveryOptions | string;
  condition: "new" | "used";
  images: string[];
  status: string;
  createdAt?: string;
  updatedAt?: string;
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
