export interface ITranslatableString {
  uk: string;
  nl: string;
  de: string;
  en: string;
  pl: string;
}

export interface IProduct {
  _id: string;
  user: string;
  title: ITranslatableString;
  description: ITranslatableString;
  price: number;
  category: string;
  tags: string[];
  images: string[];
  status: "active" | "blocked" | "archived";
  location?: {
    address?: string;
    lat?: number;
    lng?: number;
  };
  condition: "new" | "used";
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
