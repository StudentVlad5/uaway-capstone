"use client";
import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/UI/Card/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";

import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { checkToken } from "@/helper/api/checkTocken";
import { useRouter } from "next/navigation";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import Cookies from "js-cookie";
import { ProductForm } from "@/components/Administration/ProductForm/ProductForm";
import { IProduct } from "@/components/Administration/types";
import { DeleteDataProduct, getProducts } from "@/helper/api/viewProductData";
import { getProductCategories } from "@/helper/api/viewProductCategoriesData";
import { ICategory } from "@/helper/types/category";
import { StaticPagination } from "@/components/Pagination/StaticPagination";

export default function ProductsDashboardPage() {
  const [products, setProducts] = useState<IProduct[]>([]);
  const [categoriesList, setCategoriesList] = useState<ICategory[]>([]); // Масив для форми
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Фільтри
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [status, setStatus] = useState("");
  const [address, setAddress] = useState("");

  const [isModalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<IProduct | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setError] = useState("");
  const router = useRouter();
  const t = useTranslations("profile");
  const locale = useLocale();

  // Перевірка прав доступу
  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      const token = checkToken(router);
      try {
        const data = await refreshUserProfile(token);
        if (data.role !== "seller" && data.role !== "admin") {
          router.push("/profile");
        }
      } catch (err: unknown) {
        if (err instanceof Error) setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, [router]);

  // Завантаження продуктів та категорій
  const fetchData = useCallback(async () => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    try {
      const [productsData, catsData] = await Promise.all([
        getProducts(token, page, search || "", status || "", address || ""),
        getProductCategories(token),
      ]);

      if (catsData) setCategoriesList(catsData);
      if (productsData.items) setProducts(productsData.items);
      if (productsData.pages) setTotalPages(productsData.pages);
      if (productsData.total) setTotalItems(productsData.total);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    }
  }, [page, search, status, address]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function deleteItem(p: IProduct) {
    if (!confirm(t("Видалити цей товар?"))) return;
    const token = checkToken(router);
    try {
      if (p._id) {
        const res = await DeleteDataProduct(token, p._id);
        if (res.success) {
          fetchData();
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error) setError(err.message);
    }
  }

  function openEdit(p: IProduct) {
    setEditingProduct(p);
    setModalOpen(true);
  }

  const openCreate = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleFormSave = () => {
    setModalOpen(false);
    fetchData();
  };

  if (isLoading) {
    return <section className="p-10 text-center">{t("loading")}</section>;
  }

  return (
    <div className="p-10 w-full">
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex justify-between items-center gap-4">
            <h1 className="text-2xl font-bold">
              {t("products")}: {totalItems}
            </h1>
            <Button onClick={openCreate}>{t("add_product")}</Button>
          </div>

          {/* Фільтри */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Input
              id="search"
              label={t("search")}
              placeholder={t("search_placeholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Input
              id="filterCategory"
              label={t("category")}
              placeholder={t("category_placeholder")}
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            />
            <Input
              id="address"
              label={t("address")}
              placeholder={t("address")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <div className="flex flex-col">
              <label
                htmlFor="status-select"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                {t("status")}
              </label>
              <select
                id="status-select"
                className="border p-2 rounded w-full h-[42px] bg-white outline-none focus:ring-2 focus:ring-blue-500"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">{t("status_all")}</option>
                <option value="active">{t("status_active")}</option>
                <option value="archived">{t("status_archived")}</option>
                <option value="blocked">{t("status_blocked")}</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 text-sm uppercase text-gray-600 border-b">
                  <th>{t("image")}</th>
                  <th>{t("title_uk")}</th>
                  <th>{t("category")}</th>
                  <th>{t("price")}</th>
                  <th>{t("location")}</th>
                  <th>{t("status")}</th>
                  <th>{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {products?.map((p) => (
                  <tr
                    key={p._id}
                    className="border-t hover:bg-gray-50 transition-colors"
                  >
                    <td className="p-3">
                      {p.images?.[0] ? (
                        <Image
                          src={p.images[0]}
                          width={50}
                          height={50}
                          alt="thumb"
                          className="rounded-md object-cover w-12 h-12 border"
                        />
                      ) : (
                        <div className="w-12 h-12 bg-gray-100 rounded-md" />
                      )}
                    </td>
                    <td className="p-3 font-semibold text-sm">{p.title.uk}</td>
                    <td className="p-3 text-sm text-gray-500">
                      {/* Відображаємо назву категорії замість ID */}
                      {categoriesList.find((c) => c._id === p.category)?.title[
                        locale
                      ] || p.category}
                    </td>
                    <td className="p-3 text-sm font-bold">€{p.price}</td>
                    <td className="p-3 text-sm">{p.location?.address}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                          p.status === "active"
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2 flex gap-2 flex-col">
                      <Button
                        onClick={() => openEdit(p)}
                        variant="secondary"
                        className="h-8 px-3 text-xs"
                      >
                        {t("edit")}
                      </Button>
                      <Button
                        onClick={() => deleteItem(p)}
                        className="h-8 px-3 text-xs bg-red-500 hover:bg-red-600"
                      >
                        {t("delete")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Пагінація */}

          <StaticPagination
            totalPages={totalPages}
            currentPage={page}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {/* Модальне вікно з формою */}
      <Dialog open={isModalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {editingProduct ? t("edit_product") : t("create_product")}
            </DialogTitle>
          </DialogHeader>

          <ProductForm
            key={editingProduct?._id || "new-product"}
            product={editingProduct}
            onClose={handleFormSave}
            categories={categoriesList} // Передаємо список категорій для datalist
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
