import { useEffect, useSyncExternalStore } from "react";
import { ISpecialist } from "@/helper/types/specialist";

export const RECENT_MASTERS_KEY = "uaway_recent_masters";
export const RECENT_MASTERS_EVENT = "uaway:recent-masters-updated";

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

export interface RecentSpecialistSnapshot {
  _id: string;
  name?: Record<string, string>;
  specialty?: Record<string, string>;
  imageUrl?: string;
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

/* ===================== RECENT SPECIALISTS ===================== */

/**
 * Reads recently viewed specialist snapshots from localStorage.
 * Safely skips legacy plain-string ID entries.
 */
export function getRecentSpecialists(): RecentSpecialistSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_MASTERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentSpecialistSnapshot =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item._id === "string",
    );
  } catch {
    return [];
  }
}

/**
 * Adds or moves a specialist snapshot to the front of the recent list (max 6 items).
 */
export function trackRecentSpecialist(
  specialist: RecentSpecialistSnapshot,
): void {
  if (typeof window === "undefined" || !specialist?._id) return;
  try {
    const existing = getRecentSpecialists().filter(
      (item) => item._id !== specialist._id,
    );

    const snapshot: RecentSpecialistSnapshot = {
      _id: specialist._id,
      name: specialist.name,
      specialty: specialist.specialty,
      imageUrl: specialist.imageUrl,
    };

    const updated = [snapshot, ...existing].slice(0, MAX_RECENT_MASTERS);
    localStorage.setItem(RECENT_MASTERS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(RECENT_MASTERS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Removes a single specialist from the recently viewed list.
 */
export function removeRecentSpecialist(specialistId: string): void {
  if (typeof window === "undefined") return;
  try {
    const updated = getRecentSpecialists().filter(
      (item) => item._id !== specialistId,
    );
    localStorage.setItem(RECENT_MASTERS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(RECENT_MASTERS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Clears all recently viewed specialists from localStorage.
 */
export function clearRecentSpecialists(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(RECENT_MASTERS_KEY);
    window.dispatchEvent(new Event(RECENT_MASTERS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Returns only the IDs of recently viewed specialists (backward compatibility).
 */
export function getRecentSpecialistIds(): string[] {
  return getRecentSpecialists().map((item) => item._id);
}
