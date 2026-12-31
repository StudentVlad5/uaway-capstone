"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/navigation";
import { ArrowUpRight } from "lucide-react";
import { getPublicActiveEvents } from "@/helper/api/getPublicData";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import EventCard from "./EventCard";
import { EventCardSkeleton } from "./EventCardSkeleton";
import { motion } from "framer-motion";
import { container } from "@/helper/CONST";

export const EventsSection: React.FC = () => {
  const [events, setEvents] = useState<IActiveEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [getError, setGetError] = useState(false);

  const t = useTranslations("events");

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        setIsLoading(true);
        const response = await getPublicActiveEvents({
          page: 1,
          limit: 3,
          filter: "active",
        });

        const data = response.data || response;
        if (Array.isArray(data)) {
          setEvents(data);
          setGetError(false);
        }
      } catch (e) {
        setGetError(true);
        onFetchError(t("failedToLoad"));
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };

    fetchEvents();
  }, [t]);

  return (
    <section id="events" className="py-16 md:py-20 bg-slate-50/70">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
            {t("latest")}
          </h2>

          <Link
            href="/events"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors"
          >
            <span>{t("viewAll")}</span>
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <motion.div
          key={isLoading ? "loading" : "loaded"}
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <EventCardSkeleton key={`skeleton-${i}`} />
            ))
          ) : getError ? (
            <div className="col-span-full text-center py-16 bg-white rounded-3xl border border-dashed border-slate-200 text-rose-600 font-semibold">
              {t("errorLoading")}
            </div>
          ) : (
            events.map((event) => (
              <EventCard key={event._id} item={event} isLoading={isLoading} />
            ))
          )}
        </motion.div>

        <div className="text-center mt-10">
          <Link
            href="/events"
            className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white font-bold text-sm py-3.5 px-8 rounded-xl hover:bg-blue-700 shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 transition-all duration-200 active:scale-[0.98]"
          >
            <span>{t("viewAll")}</span>
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
};
