"use client";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { format } from "date-fns";
import { IActiveEvent } from "@/helper/types/activeEvent";
import { useState, useEffect } from "react";
import BookingModal from "@/components/UI/BookingModal/BookingModal";
import { Link } from "@/navigation";
import { ArrowLeft } from "lucide-react";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import { getPublicActiveEventsById } from "@/helper/api/getPublicData";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";

const SingleEventClient = ({
  initialEvent,
  id,
}: {
  initialEvent: IActiveEvent;
  id: string;
}) => {
  const [event, setEvent] = useState<IActiveEvent>(initialEvent);
  const [userTimeZone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const locale = useLocale() as "uk" | "en" | "de" | "nl";

  const eventTimeZone = "Europe/Amsterdam";

  // Час в Амстердамі (для відображення)
  const amsterdamDateTimeStr = `${format(new Date(event.date), "yyyy-MM-dd")}T${event.time}:00`;
  const eventDateUTC = fromZonedTime(amsterdamDateTimeStr, eventTimeZone);
  const amsterdamTimeDisplay = formatInTimeZone(
    eventDateUTC,
    eventTimeZone,
    "HH:mm",
  );
  const userLocalTime = formatInTimeZone(
    eventDateUTC,
    userTimeZone || eventTimeZone,
    "HH:mm",
  );
  const isDifferentTime = amsterdamTimeDisplay !== userLocalTime;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const refreshEventData = async () => {
    try {
      const updatedEvent = await getPublicActiveEventsById(id);
      if (updatedEvent) {
        setEvent(updatedEvent?.data || updatedEvent || null);
      }
    } catch (error) {
      console.error("Failed to refresh event data:", error);
    }
  };

  const t = useTranslations("events");

  if (!event || !event.parentEvent) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <p className="text-gray-500">{t("No event found")}</p>
      </div>
    );
  }

  const {
    parentEvent,
    specialist,
    vacancies,
    seats,
    price,
    date,
    time,
    type,
    location,
  } = event;
  const isSoldOut = vacancies <= 0;

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
        {/* Ліва частина */}
        <div className="lg:col-span-2">
          <Breadcrumbs
            customLabels={{
              events: t("events"),
              [event._id]: parentEvent.title[locale],
            }}
          />
          <Link href="/events">
            <div className="flex items-center gap-2 text-black hover:text-nl-red mb-6 font-bold uppercase text-xl tracking-widest">
              <ArrowLeft size={16} /> {t("Back")}
            </div>
          </Link>
          <h1 className="text-4xl font-black italic uppercase mb-6 leading-tight text-gray-900">
            {parentEvent.title[locale]}
          </h1>

          <div className="grid grid-cols-1 gap-4 mb-8">
            {parentEvent.images?.map((img: string, idx: number) => (
              <div
                key={idx}
                className="relative h-[450px] w-full rounded-3xl overflow-hidden shadow-2xl"
              >
                <Image
                  src={img}
                  alt="Event"
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
                  className="object-cover"
                  priority={idx === 0}
                />
              </div>
            ))}
          </div>

          <div className="prose prose-lg max-w-none mb-12">
            <h2 className="text-2xl font-black uppercase italic mb-4">
              {t("About the event")}
            </h2>
            <p className="text-gray-700 leading-relaxed whitespace-pre-line">
              {parentEvent.description[locale]}
            </p>
          </div>

          {/* Спеціаліст */}
          <div className="bg-white rounded-3xl p-8 flex flex-col md:flex-row gap-8 items-center border border-gray-100 shadow-sm">
            <div className="relative w-40 h-40 shrink-0 rounded-2xl overflow-hidden shadow-lg border-4 border-white">
              <Image
                src={specialist?.imageUrl || "/placeholder-avatar.jpg"}
                sizes="160px"
                alt="Specialist"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <p className="text-red-500 text-xs font-black uppercase tracking-[0.2em] mb-2">
                {t("The presenter")}
              </p>
              <h3 className="text-3xl font-black italic uppercase mb-2">
                {specialist?.name[locale]}
              </h3>
              <p className="text-gray-500 font-bold mb-4 uppercase text-sm tracking-widest">
                {specialist?.specialty[locale]}
              </p>
              <p className="text-gray-600 italic leading-relaxed">
                {specialist?.description?.[locale]}
              </p>
            </div>
          </div>
        </div>

        {/* Права частина: Sidebar */}
        <aside className="lg:col-span-1 h-full">
          <div className="sticky top-24 bg-white rounded-3xl border border-gray-100 shadow-2xl p-8">
            <div className="mb-8 border-b pb-6">
              <p className="text-xs font-black uppercase text-gray-400 mb-1 tracking-widest">
                {t("Cost of participation")}
              </p>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black">€{price}</span>
                <span className="text-gray-400 font-bold text-sm uppercase">
                  / {t("person")}
                </span>
              </div>
            </div>

            <div className="space-y-6 mb-10">
              <div className="flex items-start gap-4">
                <div className="text-2xl">📅</div>
                <div>
                  <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                    {t("Date")}
                  </p>
                  <p className="font-bold">
                    {format(new Date(date), "dd MMMM yyyy")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-2xl">⏰</div>
                <div>
                  <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                    {t("Time and Duration")}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <p className="font-bold text-lg">{amsterdamTimeDisplay}</p>
                    <span className="text-[10px] font-bold text-gray-400 uppercase">
                      Amsterdam Time
                    </span>
                  </div>

                  {isDifferentTime && (
                    <div className="mt-1 py-1 px-2 bg-red-50 rounded-lg inline-block border border-red-100">
                      <p className="text-[11px] text-nl-red font-bold italic">
                        ≈ {userLocalTime} ({t("Your local time")})
                      </p>
                    </div>
                  )}

                  <p className="text-[10px] text-gray-400 mt-1 uppercase font-medium">
                    {parentEvent.duration} {t("min")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-2xl">📍</div>
                <div>
                  <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                    {t("Location")}
                  </p>
                  <p className="font-bold">
                    {type === "online"
                      ? "Online Stream"
                      : `${location?.city}, ${location?.address}`}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-2xl">🎟️</div>
                <div>
                  <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                    {t("Free places")}
                  </p>
                  <p
                    className={`font-bold ${
                      vacancies < 5 ? "text-red-500" : "text-black"
                    }`}
                  >
                    <span className="text-2xp text-gray-400">{seats} / </span>
                    {vacancies} {t("tickets")}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => setIsModalOpen(true)}
              className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest text-sm transition-all shadow-xl 
                ${
                  isSoldOut
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                    : "bg-black text-white hover:bg-gray-800 active:scale-95 shadow-black/20 cursor-pointer"
                }`}
            >
              {isSoldOut ? t("No seats") : t("Book")}
            </button>
            {/* Модальне вікно */}
            {event && (
              <BookingModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccessBooking={refreshEventData}
                eventData={{
                  eventId: parentEvent?._id,
                  activeEventId: event._id,
                  price: price,
                  title: parentEvent.title[locale],
                }}
              />
            )}

            <p className="text-center text-[10px] font-bold text-gray-400 mt-6 uppercase tracking-wider">
              {t("Safe Booking Guarantee")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SingleEventClient;
