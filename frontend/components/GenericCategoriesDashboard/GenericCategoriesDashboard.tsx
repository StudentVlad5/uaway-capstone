"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/UI/Card/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { Button } from "@/components/UI/Button/Button";
import { Input } from "@/components/UI/Input/Input";
import Cookies from "js-cookie";
import { useLocale, useTranslations } from "next-intl";
import { ICategory } from "@/helper/types/category";
import { CategoryForm } from "@/components/Administration/CategoryForm/categoryForm";
import { Lang } from "@/helper/types/common";
import { StaticPagination } from "@/components/Pagination/StaticPagination";

interface GenericCategoriesDashboardProps {
  title: string;
  categoryType?: "product" | "service" | "news";
  fetchFn: (token: string) => Promise<ICategory[]>;
  deleteFn: (token: string | undefined, id: string) => Promise<void>;
}

export default function GenericCategoriesDashboard({
  title,
  categoryType,
  fetchFn,
  deleteFn,
}: GenericCategoriesDashboardProps) {
  const [items, setItems] = useState<ICategory[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ICategory | null>(null);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const locale = useLocale() as Lang;
  const t = useTranslations("profile");
  const token = Cookies.get("accessToken");

  const fetchData = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetchFn(token);
      setItems(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [token, fetchFn]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredItems = useMemo(() => {
    return items.filter((item) =>
      item.title[locale]?.toLowerCase().includes(search.toLowerCase()),
    );
  }, [items, search, locale]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);

  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const handleDelete = async (id: string) => {
    if (!confirm(t("Delete category?"))) return;
    await deleteFn(token, id);
    fetchData();
  };

  return (
    <div className="p-10 space-y-6">
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">{title}</h1>
            <div className="flex gap-4">
              <Input
                id="search"
                label="search"
                placeholder="Пошук..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-64"
              />
              <Button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                {t("Add a category")}
              </Button>
            </div>
          </div>

          <table className="w-full border text-left">
            <thead className="bg-gray-50 text-sm">
              <tr>
                <th className="p-3">
                  {t("Name")} ({locale})
                </th>
                <th className="p-3 text-right">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((cat) => (
                <tr
                  key={cat._id}
                  className="border-t hover:bg-gray-50 transition-colors"
                >
                  <td className="p-3 font-medium">
                    {cat.title[locale] || cat.title.uk}
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex gap-2 justify-end">
                      <Button
                        onClick={() => {
                          setEditing(cat);
                          setModalOpen(true);
                        }}
                      >
                        {t("edit")}
                      </Button>
                      <Button
                        className="bg-red-500"
                        onClick={() => handleDelete(cat._id!)}
                      >
                        {t("delete")}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-full max-w-2xl flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("edit") : t("Create")} {t("category")}
            </DialogTitle>
          </DialogHeader>
          <CategoryForm
            type={categoryType}
            category={editing}
            token={token}
            onSaved={() => {
              setModalOpen(false);
              fetchData();
            }}
          />
        </DialogContent>
      </Dialog>

      {!isLoading && totalPages > 1 && (
        <div className="pt-4 border-t">
          <StaticPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  );
}
