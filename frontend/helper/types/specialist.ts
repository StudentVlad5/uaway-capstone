import { MultilangString } from "./common";

export interface ICompanyDetails {
  legalName?: string;
  tradeName?: string;
  registrationNumber?: string;
  vatNumber?: string;
  foundedYear?: number;
  teamSize?: number;
  contactPersonName?: string;
  contactPersonRole?: string;
  website?: string;
}

export interface ISpecialist {
  _id: string;
  specialistCode?: string;
  entityType?: "individual" | "company";
  isActive: boolean;
  name: MultilangString;
  specialty: MultilangString;
  education: MultilangString;
  description?: MultilangString;
  companyDetails?: ICompanyDetails;
  imageUrl?: string;
  languages: string[];
  portfolio: string[];
  email?: string;
  phone?: string;
  instagram?: string;
  telegram?: string;
  whatsapp?: string;
  rating?: string | number | undefined;
  minOrder?: string | number;
  calloutFee?: string | number;
  author: string;
  location?: {
    address?: string;
    city?: string;
    country?: string;
    lat?: number;
    lng?: number;
    serviceRadiusKm?: number;
  };
  category: string;
  secondaryCategories?: string[];
  bayesianScore?: number;
  reviewsCount?: number;
}
