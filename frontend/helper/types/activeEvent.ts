// Interface for translatable strings (matches translatableStringSchema)
export interface ITranslatableString {
  uk: string;
  nl: string;
  de: string;
  en: string;
  pl: string;
  [key: string]: string;
}

// Main active event interface
export interface IActiveEvent {
  _id: string;
  eventId: string;
  date: string;
  time: string;
  durationMinutes?: number | null;
  price: number;
  seats: number;
  booking: number;
  status: "active" | "archived";
  type: "online" | "location";
  location?: {
    city?: string;
    address?: string;
  };
  vacancies: number;
  languages?: string[];
  specialist?: {
    imageUrl: string;
    name: ITranslatableString;
    specialty: ITranslatableString;
    description: ITranslatableString;
    rating: number;
  };
  parentEvent: {
    _id: string;
    title: ITranslatableString;
    description: ITranslatableString;
    images: string[];
    duration: string;
    durationMinutes?: number;
    category:
      | string
      | { _id?: string; title?: ITranslatableString }
      | ITranslatableString;
    article_event: string;
  };
}
