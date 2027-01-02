"use client";
import { useEffect, useState } from "react";
import { IActiveEvent } from "@/helper/types/activeEvent";
import Calendar from "@/components/ActiveEvents/CalendarEvents";
import ActiveEvents from "@/components/ActiveEvents/ActiveEvents";
import { useTranslations } from "next-intl";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import { useCalendarEvents } from "@/helper/useCalendarEvents";

const EventList = ({ events }: { events: IActiveEvent[] }) => {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewDate, setViewDate] = useState<Date>(new Date());

  const {
    events: calendarEvents,
    isLoading,
    error,
    refresh,
  } = useCalendarEvents(viewDate, events);

  const t = useTranslations("events");

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
    setViewDate(date);
  };

  const handleMonthChange = (date: Date) => {
    setViewDate(date);
    setSelectedDate(date);
  };

  const errorMessage =
    error === "EVENTS_TIMEOUT"
      ? t("timeoutError")
        ? t("timeoutError")
        : "Request timed out. Please try again."
      : error;

  return (
    <div className="container mx-auto px-4 py-12 max-w-7xl">
      <div className="pl-2">
        <Breadcrumbs
          customLabels={{
            events: t("events"),
          }}
        />
      </div>
      <div className="flex flex-col lg:flex-row gap-12">
        {/* Ліва колонка: Календар */}
        <aside className="w-full lg:w-[400px] flex-shrink-0">
          <div className="sticky top-24">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4 ml-2">
              {t("Select a date")}
            </h3>
            <Calendar
              selectedDate={selectedDate}
              setSelectedDate={handleSelectDate}
              viewDate={viewDate}
              setViewDate={handleMonthChange}
              events={calendarEvents}
            />

            {/* Додаткова інфо-картка під календарем */}
            <div className="mt-6 p-4 bg-blue-50 rounded-2xl border border-blue-100">
              <p className="text-blue-800 text-xs leading-relaxed">
                💡 {t("Click on the date from")}{" "}
                <span className="text-red-500 font-bold">{t("red dot")}</span>,{" "}
                {t("to see available events")}.
              </p>
            </div>
          </div>
        </aside>

        {/* Права колонка: Список подій */}
        <main className="flex-grow">
          <div className="mb-6">
            <h1 className="text-3xl font-black text-gray-900 mb-2 italic uppercase">
              {t("events")}
            </h1>
            <p className="text-gray-500 italic">
              {t("Find the perfect event for you")}
            </p>
          </div>

          {isLoading && (
            <div className="mb-4 text-sm text-gray-500 animate-pulse">
              {t("loading") ? t("loading") : "Loading events..."}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-4"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={refresh}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors shrink-0"
              >
                {t("retry") ? t("retry") : "Retry"}
              </button>
            </div>
          )}

          <ActiveEvents
            events={calendarEvents}
            selectedDate={selectedDate}
            isLoading={isLoading}
            hasError={Boolean(error)}
          />
        </main>
      </div>
    </div>
  );
};

export default EventList;
