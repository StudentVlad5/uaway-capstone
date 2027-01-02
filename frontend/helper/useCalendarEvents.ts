"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { getPublicActiveEvents } from "@/helper/api/getPublicData";
import { IActiveEvent } from "@/helper/types/activeEvent";

interface CalendarCacheEntry {
  events: IActiveEvent[];
  updatedAt: number;
}

const CACHE_TTL = 60_000;
const MAX_CACHE_SIZE = 12;

export function useCalendarEvents(
  viewDate: Date,
  initialEvents: IActiveEvent[] = [],
) {
  const [events, setEvents] = useState<IActiveEvent[]>(initialEvents);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const cacheRef = useRef(new Map<string, CalendarCacheEntry>());
  const requestIdRef = useRef(0);
  const isFirstRunRef = useRef(true);

  const from = format(
    startOfWeek(startOfMonth(viewDate), { weekStartsOn: 1 }),
    "yyyy-MM-dd",
  );
  const to = format(
    endOfWeek(endOfMonth(viewDate), { weekStartsOn: 1 }),
    "yyyy-MM-dd",
  );
  const key = `${from}_${to}`;

  const refresh = useCallback(() => {
    cacheRef.current.delete(key);
    setRefreshVersion((value) => value + 1);
  }, [key]);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const cached = cacheRef.current.get(key);
        if (!cached || Date.now() - cached.updatedAt >= CACHE_TTL) {
          refresh();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [key, refresh]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    const cached = cacheRef.current.get(key);
    if (cached && Date.now() - cached.updatedAt < CACHE_TTL) {
      setEvents(cached.events);
      setError(null);
      setIsLoading(false);
      isFirstRunRef.current = false;
      return;
    }

    const controller = new AbortController();
    const shouldKeepInitial = isFirstRunRef.current && initialEvents.length > 0;
    isFirstRunRef.current = false;

    if (!shouldKeepInitial) {
      setEvents([]);
    }
    setIsLoading(true);
    setError(null);

    async function loadRange() {
      try {
        const collected: IActiveEvent[] = [];
        let page = 1;
        let totalPages = 1;

        do {
          const response = await getPublicActiveEvents({
            page,
            limit: 100,
            filter: "active",
            from,
            to,
            signal: controller.signal,
          });

          if (controller.signal.aborted || requestIdRef.current !== requestId) {
            return;
          }

          collected.push(...response.data);
          totalPages = response.pagination?.totalPages ?? 1;
          page += 1;
        } while (page <= totalPages);

        if (controller.signal.aborted || requestIdRef.current !== requestId) {
          return;
        }

        cacheRef.current.set(key, {
          events: collected,
          updatedAt: Date.now(),
        });

        if (cacheRef.current.size > MAX_CACHE_SIZE) {
          const oldest = cacheRef.current.keys().next().value;
          if (oldest !== undefined) {
            cacheRef.current.delete(oldest);
          }
        }

        setEvents(collected);
      } catch (err) {
        if (
          controller.signal.aborted ||
          axios.isCancel(err) ||
          requestIdRef.current !== requestId
        ) {
          return;
        }

        if (
          axios.isAxiosError(err) &&
          (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT")
        ) {
          setError("EVENTS_TIMEOUT");
          return;
        }

        setError(err instanceof Error ? err.message : "Failed to load events");
      } finally {
        if (!controller.signal.aborted && requestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }

    loadRange();

    return () => {
      controller.abort();
    };
  }, [from, to, key, refreshVersion, initialEvents.length]);

  return { events, isLoading, error, refresh };
}
