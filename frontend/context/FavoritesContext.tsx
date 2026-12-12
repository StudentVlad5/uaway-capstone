"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import Cookies from "js-cookie";
import { onFetchError, onSuccess } from "@/lib/Messages/NotifyMessages";
import {
  getAllFavoriteSpecialistsIds,
  toggleFavoriteSpecialist,
} from "@/helper/api/toggleFavorite";
import { useTranslations } from "next-intl";

interface FavoritesContextType {
  favorites: string[];
  toggleFavorite: (id: string) => Promise<void>;
  isFavorite: (id: string) => boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(
  undefined,
);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const token = Cookies.get("accessToken");
  const t = useTranslations("favorite");
  useEffect(() => {
    const fetchFavorites = async () => {
      if (token) {
        try {
          const res = await getAllFavoriteSpecialistsIds(token);
          if (res) {
            setFavorites(res);
          }
        } catch (error) {
          console.error("Failed to load favorites", error);
        }
      } else {
        setFavorites([]);
      }
    };

    fetchFavorites();
  }, [token]);

  const toggleFavorite = async (id: string) => {
    if (!token) {
      onFetchError(t("Please login"));
      return;
    }

    const isPresent = favorites.includes(id);
    const prevFavorites = [...favorites];
    setFavorites(
      isPresent
        ? favorites.filter((favId) => favId !== id)
        : [...favorites, id],
    );

    try {
      const res = await toggleFavoriteSpecialist(token, id);
      if (res)
        onSuccess(
          isPresent ? t("Removed from favorites") : t("Added to favorites"),
        );
    } catch (error) {
      setFavorites(prevFavorites);
      console.log(error);
      onFetchError(t("Failed to update favorites"));
    }
  };

  const isFavorite = (id: string) => favorites.includes(id);

  return (
    <FavoritesContext.Provider
      value={{ favorites, toggleFavorite, isFavorite }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context)
    throw new Error("useFavorites must be used within FavoritesProvider");
  return context;
};
