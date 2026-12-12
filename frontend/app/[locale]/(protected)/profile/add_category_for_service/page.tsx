"use client";
import GenericCategoriesDashboard from "@/components/GenericCategoriesDashboard/GenericCategoriesDashboard";
import {
  getServiceCategories,
  deleteServiceCategory,
} from "@/helper/api/viewServiceCategoriesData";

export default function ServiceCategoriesPage() {
  return (
    <GenericCategoriesDashboard
      title="Категорії послуг"
      categoryType="service"
      fetchFn={getServiceCategories}
      deleteFn={deleteServiceCategory}
    />
  );
}
