export interface IFilterState {
  search: string;
  categories: string[];
  location: { address?: string; lat?: number; lng?: number } | null;
  radius: number;
  languages: string[];
}

export interface MastersFilterProps {
  initialFilters: IFilterState;
  onApply: (filters: IFilterState) => void;
  onReset: () => void;
  type?: string;
}
