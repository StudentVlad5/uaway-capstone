"use client";

import { useEffect, useRef, useState } from "react";
import {
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { getPublicActiveEvents } from "@/helper/api/getPublicData";
import { IActiveEvent } from "@/helper/types/activeEvent";

export function useCalendarEvents(
  viewDate: Date,
  initialEvents: IActiveEvent[] = [],
) {
  const [events, setEvents] = useState<IActiveEvent[]>(initialEvents);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef(new Map<string, IActiveEvent[]>());
  const requestIdRef = useRef(0);

  useEffect(() => {
    const start = startOfWeek(startOfMonth(viewDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(viewDate), { weekStartsOn: 1 });
    const from = format(start, "yyyy-MM-dd");
    const to = format(end, "yyyy-MM-dd");
    const key = `${from}_${to}`;

    const cached = cacheRef.current.get(key);
    if (cached) {
      setEvents(cached);
      setError(null);
      return;
    }

    const requestId = ++requestIdRef.current;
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
          });
          collected.push(...response.data);
          totalPages = response.pagination?.totalPages ?? 1;
          page += 1;
        } while (page <= totalPages);

        if (requestIdRef.current !== requestId) return;

        cacheRef.current.set(key, collected);
        setEvents(collected);
      } catch (err) {
        if (requestIdRef.current !== requestId) return;
        setError(err instanceof Error ? err.message : "Failed to load events");
      } finally {
        if (requestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }

    loadRange();
  }, [viewDate]);

  return { events, isLoading, error };
}
