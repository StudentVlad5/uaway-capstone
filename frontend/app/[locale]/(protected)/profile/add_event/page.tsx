"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/UI/Card/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { Button } from "@/components/UI/Button/Button";
import { Input } from "@/components/UI/Input/Input";
import Image from "next/image";
import Cookies from "js-cookie";
import { getEvents } from "@/helper/api/viewEventsData";
import { EventForm } from "@/components/Administration/EventForm/EventForm";
import { useLocale, useTranslations } from "next-intl";
import { IEvent } from "@/helper/types/event";
import { getCategories } from "@/helper/api/viewNewsCategoriesData";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { getSpecialists } from "@/helper/api/viewSpecialistData";
import { ITranslatableString } from "@/helper/types/category";
import { StaticPagination } from "@/components/Pagination/StaticPagination";

export default function EventsDashboardPage() {
  const [items, setItems] = useState<IEvent[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IEvent | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const locale = useLocale();
  const currentLocale = locale as keyof ITranslatableString;
  const token = Cookies.get("accessToken");

  const [categories, setCategories] = useState<
    { _id: string; title: string | ITranslatableString }[]
  >([]);
  const [specialists, setSpecialists] = useState<
    { _id: string; name: string | ITranslatableString }[]
  >([]);
  const [userRole, setUserRole] = useState<string>("");

  const t = useTranslations("profile");

  useEffect(() => {
    const loadInitialData = async () => {
      if (!token) return;
      try {
        const [cats, profile, specs] = await Promise.all([
          getCategories(token),
          refreshUserProfile(token),
          getSpecialists(token),
        ]);
        setCategories(cats);
        setUserRole(profile.role);
        setSpecialists(specs);
      } catch (err) {
        console.error("Error data", err);
      }
    };
    loadInitialData();
  }, [token]);

  // 🔹 events
  const fetchData = useCallback(async () => {
    if (!token) return;
    const data = await getEvents(token, page, 10, search);
    setItems(data.events);
    setTotalPages(data.totalPages);
  }, [token, page, search]);

  useEffect(() => {
    const t = setTimeout(fetchData, 500);
    return () => clearTimeout(t);
  }, [fetchData]);

  return (
    <div className="p-10 space-y-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-between mb-6 gap-4">
            <h1 className="text-2xl font-bold">{t("title_events")}</h1>
            <div className="flex gap-2">
              <Input
                id="search"
                label={t("search")}
                placeholder={t("search_placeholder")}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              <Button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                {t("add_event")}
              </Button>
            </div>
          </div>

          <table className="w-full border">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-3">{t("photo")}</th>
                <th className="p-3">{t("name")}</th>
                <th className="p-3">{t("category")}</th>
                <th className="p-3">{t("specialist")}</th>
                <th className="p-3">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const title =
                  typeof item.title === "string"
                    ? item.title
                    : item.title?.[currentLocale] || item.title?.uk;

                const category = categories.find(
                  (c) => c._id === item.category,
                );
                const categoryName =
                  typeof category?.title === "object"
                    ? category.title[currentLocale]
                    : category?.title;

                const specialist = specialists.find(
                  (s) => s._id === item.specialistId,
                );
                const specialistName =
                  typeof specialist?.name === "object"
                    ? specialist.name[currentLocale]
                    : specialist?.name;

                return (
                  <tr key={item._id} className="border-t">
                    <td className="p-3">
                      {item.images?.[0] && (
                        <Image
                          src={item.images[0]}
                          width={40}
                          height={40}
                          alt=""
                        />
                      )}
                    </td>
                    <td className="p-3">{title}</td>
                    <td className="p-3">{categoryName}</td>
                    <td className="p-3">{specialistName || "—"}</td>
                    <td className="p-3">
                      <Button
                        onClick={() => {
                          setEditing(item);
                          setModalOpen(true);
                        }}
                      >
                        {t("edit")}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <StaticPagination
            totalPages={totalPages}
            currentPage={page}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("edit_event") : t("new_event")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2">
            <EventForm
              event={editing}
              token={token}
              onSaved={() => {
                setModalOpen(false);
                fetchData();
              }}
              categories={categories}
              specialists={specialists}
              userRole={userRole}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
