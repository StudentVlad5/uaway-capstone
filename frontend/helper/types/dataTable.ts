import React from "react";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  /** Custom cell renderer */
  render: (row: T, index: number) => React.ReactNode;
  /** Value used for sorting; if omitted, sorting is disabled for this column */
  sortValue?: (row: T) => string | number | boolean | null | undefined;
  /** Value included in global search; if omitted, all primitive fields of row are searched */
  searchValue?: (row: T) => string;
  className?: string;
  headerClassName?: string;
}

export interface DataTableFilterConfig<T> {
  key: string;
  label: string;
  options: { label: string; value: string }[];
  predicate: (row: T, selectedValue: string) => boolean;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Optional dropdown filters rendered inside the collapsible filter bar */
  filters?: DataTableFilterConfig<T>[];
  /** Optional slot on the right side of the toolbar (e.g. "Add" button) */
  toolbarActions?: React.ReactNode;
}
