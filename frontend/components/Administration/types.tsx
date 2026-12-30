import type {
  IProduct as IBaseProduct,
  ITranslatableString,
  ProductStatus,
} from "@/helper/types/product";

export type { ITranslatableString, ProductStatus };

export interface IProduct extends Omit<
  IBaseProduct,
  "title" | "description" | "price" | "tags" | "location" | "status"
> {
  user: string;
  title: ITranslatableString;
  description: ITranslatableString;
  price: number;
  tags: string[];
  status: ProductStatus;
  location?: {
    address?: string;
    lat?: number;
    lng?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export const defaultFormState: IProduct = {
  _id: "",
  user: "",
  title: { uk: "", nl: "", de: "", en: "", pl: "" },
  description: { uk: "", nl: "", de: "", en: "", pl: "" },
  price: 0,
  category: "",
  tags: [],
  images: [],
  status: "active",
  location: { address: "", lat: undefined, lng: undefined },
  condition: "new",
  createdAt: "",
  updatedAt: "",
};

export interface EventFormState {
  title: ITranslatableString;
  description: ITranslatableString;
  article_event: string;
  duration?: string;
  category: string;
  rating: number;
  specialistId: string;
  durationMinutes?: number | string;
}

export const langs = ["uk", "en", "nl", "de", "pl"] as const;
export const emptyMultilang: ITranslatableString = {
  uk: "",
  en: "",
  nl: "",
  de: "",
  pl: "",
};
