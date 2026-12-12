"use client";
import GenericCategoriesDashboard from "@/components/GenericCategoriesDashboard/GenericCategoriesDashboard";
import {
  getCategories,
  deleteCategory,
} from "@/helper/api/viewNewsCategoriesData";

export default function NewsCategoriesPage() {
  return (
    <GenericCategoriesDashboard
      title="Категорії новин"
      categoryType="news"
      fetchFn={getCategories}
      deleteFn={deleteCategory}
    />
  );
}
