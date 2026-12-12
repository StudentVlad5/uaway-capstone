"use client";

import { useEffect, useState } from "react";
import MasterCard from "@/components/Masters/MasterCard";
import { ISpecialist } from "@/helper/types/specialist";
import { getAllFavoriteSpecialists } from "@/helper/api/toggleFavorite";
import Cookies from "js-cookie";
import { FavoritesProvider } from "@/context/FavoritesContext";
import { useTranslations } from "next-intl";

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<ISpecialist[]>([]);
  const [loading, setLoading] = useState(true);
  const t = useTranslations("favorites");
  useEffect(() => {
    const fetchFavorites = async () => {
      const token = Cookies.get("accessToken");
      try {
        const res = await getAllFavoriteSpecialists(token);
        setFavorites(res);
      } finally {
        setLoading(false);
      }
    };
    fetchFavorites();
  }, []);

  if (loading) return <div>{t("Loading")}</div>;

  return (
    <FavoritesProvider>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {favorites.length > 0 ? (
          favorites.map((master) => (
            <MasterCard key={master._id} master={master} />
          ))
        ) : (
          <p>{t("У вас поки немає обраних спеціалістів")}.</p>
        )}
      </div>
    </FavoritesProvider>
  );
}
