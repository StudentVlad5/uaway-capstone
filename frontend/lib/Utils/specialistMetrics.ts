import { useEffect, useSyncExternalStore } from "react";
import { ISpecialist } from "@/helper/types/specialist";

const RECENT_MASTERS_KEY = "uaway_recent_masters";
const USER_COORDS_KEY = "uaway_user_coords";
const FILTER_COORDS_KEY = "uaway_filter_coords";
const COORDS_EVENT = "uaway:coords-updated";
const MAX_RECENT_MASTERS = 6;

export interface Coordinates {
  lat?: number;
  lng?: number;
  label?: string;
}

export interface ResolvedLocationResult {
  coords: Coordinates | null;
  source: "prop" | "filter" | "user" | null;
}

export function calculateDistanceKm(
  from?: Coordinates | null,
  to?: Coordinates | null,
): number | null {
  if (
    !from ||
    !to ||
    !from.lat ||
    !from.lng ||
    !to.lat ||
    !to.lng ||
    from.lat === 0 ||
    to.lat === 0
  ) {
    return null;
  }

  const R = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((from.lat * Math.PI) / 180) *
      Math.cos((to.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Save permanent user/profile coordinates
 */
export function saveUserCoordinates(coords?: Coordinates | null): void {
  if (typeof window === "undefined") return;
  if (!coords?.lat || !coords?.lng || coords.lat === 0 || coords.lng === 0) {
    return;
  }
  try {
    localStorage.setItem(
      USER_COORDS_KEY,
      JSON.stringify({ lat: coords.lat, lng: coords.lng, label: coords.label }),
    );
    window.dispatchEvent(new Event(COORDS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Set or clear temporary search filter coordinates (pass null when filter is cleared)
 */
export function setFilterCoordinates(coords?: Coordinates | null): void {
  if (typeof window === "undefined") return;
  try {
    if (coords?.lat && coords?.lng && coords.lat !== 0 && coords.lng !== 0) {
      sessionStorage.setItem(
        FILTER_COORDS_KEY,
        JSON.stringify({
          lat: coords.lat,
          lng: coords.lng,
          label: coords.label,
        }),
      );
    } else {
      sessionStorage.removeItem(FILTER_COORDS_KEY);
    }
    window.dispatchEvent(new Event(COORDS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

// Referentially stable snapshot cache for useSyncExternalStore
const EMPTY_SNAPSHOT: ResolvedLocationResult = { coords: null, source: null };
let cachedKey = "";
let cachedResult: ResolvedLocationResult = EMPTY_SNAPSHOT;

function subscribeCoords(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(COORDS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(COORDS_EVENT, callback);
  };
}

function getClientCoordsSnapshot(): ResolvedLocationResult {
  const rawFilter = sessionStorage.getItem(FILTER_COORDS_KEY);
  const rawUser = localStorage.getItem(USER_COORDS_KEY);
  const combinedKey = `${rawFilter ?? ""}|${rawUser ?? ""}`;

  if (combinedKey === cachedKey) {
    return cachedResult;
  }
  cachedKey = combinedKey;

  if (rawFilter) {
    try {
      const parsed = JSON.parse(rawFilter) as Coordinates;
      if (parsed?.lat && parsed?.lng) {
        cachedResult = { coords: parsed, source: "filter" };
        return cachedResult;
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  if (rawUser) {
    try {
      const parsed = JSON.parse(rawUser) as Coordinates;
      if (parsed?.lat && parsed?.lng) {
        cachedResult = { coords: parsed, source: "user" };
        return cachedResult;
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  cachedResult = EMPTY_SNAPSHOT;
  return cachedResult;
}

function getServerCoordsSnapshot(): ResolvedLocationResult {
  return EMPTY_SNAPSHOT;
}

/**
 * Resolves active reference coordinates in priority order:
 * 1. Explicit overrideCoords prop
 * 2. Active catalog filter location (sessionStorage)
 * 3. Saved user profile / geolocation (localStorage)
 */
export function useResolvedUserCoords(
  overrideCoords?: Coordinates | null,
): ResolvedLocationResult {
  const stored = useSyncExternalStore(
    subscribeCoords,
    getClientCoordsSnapshot,
    getServerCoordsSnapshot,
  );

  // Silent fallback to browser geolocation only if no user coords are saved yet
  useEffect(() => {
    if (
      stored.coords ||
      typeof navigator === "undefined" ||
      !navigator.permissions ||
      !navigator.geolocation
    ) {
      return;
    }

    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (status.state === "granted") {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              saveUserCoordinates({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              });
            },
            () => {},
            { maximumAge: 600_000, timeout: 5_000 },
          );
        }
      })
      .catch(() => {});
  }, [stored.coords]);

  if (overrideCoords?.lat && overrideCoords?.lng) {
    return { coords: overrideCoords, source: "prop" };
  }

  return stored;
}

export function getSpecialistRankScore(master: ISpecialist): number {
  let score = 0;

  const ext = master as ISpecialist & {
    location?: { lat?: number; lng?: number };
    portfolio?: unknown[];
    gallery?: unknown[];
    services?: unknown[];
    reviewsCount?: number;
    reviews?: unknown[];
    isVerified?: boolean;
  };

  if (master.imageUrl) score += 25;
  if (master.description && Object.values(master.description).some(Boolean)) {
    score += 15;
  }
  if (ext.location?.lat && ext.location.lat !== 0) score += 15;
  if ((ext.portfolio?.length || ext.gallery?.length || 0) > 0) score += 20;
  if ((ext.services?.length || 0) > 0) score += 10;
  if (ext.isVerified) score += 15;

  const rating = Number(master.rating || 0);
  const reviewsCount =
    ext.reviewsCount ?? (Array.isArray(ext.reviews) ? ext.reviews.length : 0);

  score += rating * 4;
  score += Math.min(reviewsCount * 2, 20);

  return score;
}

export function sortSpecialistsByRecommended(
  list: ISpecialist[],
): ISpecialist[] {
  return [...list].sort(
    (a, b) => getSpecialistRankScore(b) - getSpecialistRankScore(a),
  );
}

export function trackRecentSpecialist(specialistId: string): void {
  if (typeof window === "undefined" || !specialistId) return;
  try {
    const raw = localStorage.getItem(RECENT_MASTERS_KEY);
    const existing: string[] = raw ? JSON.parse(raw) : [];
    const updated = [
      specialistId,
      ...existing.filter((id) => id !== specialistId),
    ].slice(0, MAX_RECENT_MASTERS);
    localStorage.setItem(RECENT_MASTERS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
}

export function getRecentSpecialistIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_MASTERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
