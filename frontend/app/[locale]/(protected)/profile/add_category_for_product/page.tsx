"use client";
import GenericCategoriesDashboard from "@/components/GenericCategoriesDashboard/GenericCategoriesDashboard";
import {
  deleteProductCategory,
  getProductCategories,
} from "@/helper/api/viewProductCategoriesData";

export default function ProductCategoriesPage() {
  return (
    <GenericCategoriesDashboard
      title="Категорії товарів"
      categoryType="product"
      fetchFn={getProductCategories}
      deleteFn={deleteProductCategory}
    />
  );
}
