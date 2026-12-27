"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import { useTranslations } from "next-intl";
import {
  X,
  Send,
  MapPin,
  Clock,
  Euro,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Navigation,
  ShieldCheck,
  Info,
  Search,
} from "lucide-react";
import { createServiceRequest } from "@/helper/api/serviceRequestApi";

const DEFAULT_CONSULTATION_FEE = 37;

interface ServiceOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  specialist: {
    _id: string;
    specialistCode?: string;
    category: string;
    minOrder?: number | string;
    calloutFee?: number | string | null;
    location?: {
      address?: string;
      city?: string;
      lat?: number;
      lng?: number;
    };
  };
  specialistName: string;
  locale: string;
}

interface NominatimPlace {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    road?: string;
    house_number?: string;
    postcode?: string;
  };
}

const sanitizePhoneInput = (value: string): string => {
  // Залишаємо лише цифри, +, пробіли, дужки та дефіс
  let cleaned = value.replace(/[^\d+\s()-]/g, "");
  // Дозволяємо + тільки на самому початку
  if (cleaned.includes("+")) {
    const startsWithPlus = cleaned.startsWith("+");
    cleaned = cleaned.replace(/\+/g, "");
    if (startsWithPlus) cleaned = "+" + cleaned;
  }
  return cleaned.slice(0, 20);
};

const extractCity = (place: NominatimPlace): string => {
  const addr = place.address;
  if (addr) {
    return (
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.county ||
      ""
    );
  }
  return place.display_name.split(",")[0]?.trim() || "";
};

export default function ServiceOrderModal({
  isOpen,
  onClose,
  specialist,
  specialistName,
  locale,
}: ServiceOrderModalProps) {
  const t = useTranslations("serviceOrder");

  const idempotencyKey = useMemo(
    () =>
      `req_${specialist._id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    [specialist._id],
  );

  // Resolve fee: explicit 0 stays 0 (free, no checkbox), missing/null falls back to DEFAULT_CONSULTATION_FEE (37)
  const effectiveCalloutFee = useMemo(() => {
    const raw = specialist.calloutFee;
    if (raw === undefined || raw === null || String(raw).trim() === "") {
      return DEFAULT_CONSULTATION_FEE;
    }
    const cleaned = String(raw).replace(/[^\d.]/g, "");
    if (cleaned === "") {
      return DEFAULT_CONSULTATION_FEE;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed >= 0
      ? parsed
      : DEFAULT_CONSULTATION_FEE;
  }, [specialist.calloutFee]);

  const isPaidConsultation = effectiveCalloutFee > 0;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState(specialist.location?.city || "");
  const [cityQuery, setCityQuery] = useState(specialist.location?.city || "");
  const [citySuggestions, setCitySuggestions] = useState<NominatimPlace[]>([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: specialist.location?.lat || 52.3676,
    lng: specialist.location?.lng || 4.9041,
  });
  const [isLocating, setIsLocating] = useState(false);

  const [urgency, setUrgency] = useState<"urgent_now" | "today" | "scheduled">(
    "scheduled",
  );
  const [estimatedBudget, setEstimatedBudget] = useState<string>(
    specialist.minOrder
      ? String(specialist.minOrder).replace(/[^\d.]/g, "")
      : "",
  );
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [preferredMessenger, setPreferredMessenger] = useState("whatsapp");
  const [termsConfirmed, setTermsConfirmed] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const skipSearchRef = useRef(true);
  const geoAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen && geoAbortRef.current) {
      geoAbortRef.current.abort();
      geoAbortRef.current = null;
    }
    return () => {
      geoAbortRef.current?.abort();
      geoAbortRef.current = null;
    };
  }, [isOpen]);

  // Debounced city search via OpenStreetMap Nominatim with AbortController
  useEffect(() => {
    if (!isOpen) return;
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }

    const q = cityQuery.trim();
    if (q.length < 2) {
      setCitySuggestions([]);
      setIsSearchingCity(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setIsSearchingCity(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&accept-language=${encodeURIComponent(
            locale || "en",
          )}&q=${encodeURIComponent(q)}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error("Search failed");
        const data: NominatimPlace[] = await res.json();
        setCitySuggestions(data);
        setShowSuggestions(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setCitySuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingCity(false);
        }
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery, isOpen, locale]);

  if (!isOpen) return null;

  const handleSelectCity = (place: NominatimPlace) => {
    const resolvedCity = extractCity(place) || place.display_name;
    skipSearchRef.current = true;
    setCity(resolvedCity);
    setCityQuery(resolvedCity);
    setCoords({
      lat: Number(Number(place.lat).toFixed(6)),
      lng: Number(Number(place.lon).toFixed(6)),
    });
    setCitySuggestions([]);
    setShowSuggestions(false);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg(t("geoNotSupported"));
      return;
    }

    setErrorMsg(null);
    setIsLocating(true);

    // Скасовуємо попередній незавершений reverse-geocoding запит
    geoAbortRef.current?.abort();
    const controller = new AbortController();
    geoAbortRef.current = controller;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (controller.signal.aborted) return;

        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lng}&accept-language=${encodeURIComponent(
              locale || "en",
            )}`,
            { signal: controller.signal },
          );
          if (res.ok) {
            const place: NominatimPlace = await res.json();
            const detectedCity = extractCity(place);
            if (detectedCity) {
              skipSearchRef.current = true;
              setCity(detectedCity);
              setCityQuery(detectedCity);
            }
            const road = place.address?.road || "";
            const houseNumber = place.address?.house_number || "";
            const postcode = place.address?.postcode || "";
            const shortAddress = [
              [road, houseNumber].filter(Boolean).join(" "),
              postcode,
            ]
              .filter(Boolean)
              .join(", ");
            if (shortAddress) {
              setAddress(shortAddress);
            }
          }
        } catch (err) {
          // Coordinates are already saved even if reverse geocoding fails or is aborted
          if ((err as Error).name !== "AbortError") {
            // silent fallback
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLocating(false);
          }
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setIsLocating(false);
          setErrorMsg(t("geoError"));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const isValidPhone = (phone: string): boolean => {
      const digits = phone.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15;
    };

    if (!isValidPhone(contactPhone)) {
      setErrorMsg(t("invalidPhone")); // напр. "Введіть коректний номер телефону (8–15 цифр)"
      return;
    }

    if (title.trim().length < 3) {
      setErrorMsg(t("invalidTitle"));
      return;
    }

    if (description.trim().length < 10) {
      setErrorMsg(t("invalidDescription"));
      return;
    }

    if (contactName.trim().length < 2) {
      setErrorMsg(t("invalidName"));
      return;
    }
    if (isPaidConsultation && !termsConfirmed) {
      setErrorMsg(t("confirmRequired"));
      return;
    }

    const token = Cookies.get("accessToken");
    if (!token) {
      setErrorMsg(t("authRequired"));
      return;
    }

    const finalCity = (city || cityQuery).trim();

    setIsLoading(true);
    try {
      const data = await createServiceRequest(
        token,
        {
          dispatchMode: "direct",
          targetSpecialistId: specialist._id,
          category: specialist.category,
          title: title.trim(),
          description: description.trim(),
          urgency,
          estimatedBudget: estimatedBudget
            ? Number(estimatedBudget)
            : undefined,
          location: {
            city: finalCity,
            address: finalCity
              ? `${address.trim()}, ${finalCity}`
              : address.trim(),
            lat: coords.lat,
            lng: coords.lng,
          },
          clientContact: {
            name: contactName.trim(),
            phone: contactPhone.trim(),
            preferredMessenger,
          },
        },
        idempotencyKey,
      );
      setCreatedCode(data.serviceRequest?.requestCode || "REQ-CREATED");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message);
      } else {
        setErrorMsg(t("submitFailed"));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-ua-blue text-white px-6 py-5 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-black tracking-tight">
              {t("modalTitle")}
            </h3>
            <p className="text-xs text-blue-100 mt-0.5">
              {specialistName}{" "}
              {specialist.specialistCode
                ? `(${specialist.specialistCode})`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {createdCode ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} />
            </div>
            <h4 className="text-2xl font-black text-slate-900">
              {t("successTitle")}
            </h4>
            <div className="inline-block bg-slate-100 px-4 py-2 rounded-xl font-mono font-bold text-ua-blue text-lg">
              {createdCode}
            </div>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {t("successDesc")}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full py-3.5 bg-ua-blue text-white font-bold rounded-2xl hover:opacity-95 transition cursor-pointer"
            >
              {t("closeBtn")}
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
          >
            <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
              {t("subtitle")}
            </p>

            {errorMsg && (
              <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
                <AlertCircle size={18} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                {t("taskTitle")} *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("taskTitlePlaceholder")}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                {t("description")} *
              </label>
              <textarea
                required
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("descriptionPlaceholder")}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* City autocomplete via Nominatim */}
              <div className="relative">
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t("city")} *
                </label>
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-3 text-slate-400"
                  />
                  <input
                    type="text"
                    required
                    value={cityQuery}
                    onChange={(e) => {
                      skipSearchRef.current = false;
                      setCityQuery(e.target.value);
                      setCity(e.target.value);
                    }}
                    onFocus={() => {
                      if (citySuggestions.length > 0) setShowSuggestions(true);
                    }}
                    onBlur={() => {
                      setTimeout(() => setShowSuggestions(false), 180);
                    }}
                    placeholder={t("citySearchPlaceholder")}
                    className="w-full pl-8 pr-8 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm bg-white"
                  />
                  {isSearchingCity && (
                    <Loader2
                      size={14}
                      className="absolute right-2.5 top-3 animate-spin text-slate-400"
                    />
                  )}
                </div>

                {showSuggestions && citySuggestions.length > 0 && (
                  <ul className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                    {citySuggestions.map((place) => (
                      <li key={place.place_id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectCity(place)}
                          className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 transition cursor-pointer"
                        >
                          {place.display_name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Address + GPS detection */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t("address")} *
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <MapPin
                      size={16}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t("addressPlaceholder")}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={isLocating}
                    title={t("useMyLocation")}
                    className="px-3 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    {isLocating ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Navigation size={16} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} /> {t("urgency")}
                  </span>
                </label>
                <select
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(
                      e.target.value as "urgent_now" | "today" | "scheduled",
                    )
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm bg-white"
                >
                  <option value="scheduled">{t("scheduled")}</option>
                  <option value="today">{t("today")}</option>
                  <option value="urgent_now">{t("urgent_now")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Euro size={13} /> {t("budget")}
                  </span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={estimatedBudget}
                  onChange={(e) => setEstimatedBudget(e.target.value)}
                  placeholder={
                    specialist.minOrder ? `${specialist.minOrder}` : "100"
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t("contactName")} *
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t("contactPhone")} *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  maxLength={20}
                  value={contactPhone}
                  onChange={(e) =>
                    setContactPhone(sanitizePhoneInput(e.target.value))
                  }
                  placeholder="+31 6 12345678"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {t("messenger")}
                </label>
                <select
                  value={preferredMessenger}
                  onChange={(e) => setPreferredMessenger(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-ua-blue focus:outline-none text-sm bg-white"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="telegram">Telegram</option>
                  <option value="viber">Viber</option>
                  <option value="phone">{t("phoneCall")}</option>
                </select>
              </div>
            </div>

            {/* Call-out & Consultation Fee Block */}
            <div
              className={`rounded-2xl border p-4 space-y-2.5 transition ${
                !isPaidConsultation || termsConfirmed
                  ? "bg-emerald-50/80 border-emerald-300"
                  : "bg-amber-50/80 border-amber-300"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                  {isPaidConsultation ? (
                    <ShieldCheck
                      size={16}
                      className={
                        termsConfirmed ? "text-emerald-600" : "text-amber-600"
                      }
                    />
                  ) : (
                    <Info size={16} className="text-emerald-600" />
                  )}
                  {t("termsTitle")}
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-white text-slate-800 border border-slate-200">
                    {isPaidConsultation
                      ? t("feePaidBadge", { fee: effectiveCalloutFee })
                      : t("feeFreeBadge")}
                  </span>

                  {isPaidConsultation && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        termsConfirmed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {termsConfirmed
                        ? t("statusConfirmed")
                        : t("statusPending")}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {t("agreementNote")}
              </p>

              {isPaidConsultation && (
                <label className="flex items-start gap-2.5 pt-2 border-t border-slate-200/80 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={termsConfirmed}
                    onChange={(e) => setTermsConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-ua-blue focus:ring-ua-blue cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-slate-800 leading-relaxed font-semibold">
                    {t("calloutPaidText", { fee: effectiveCalloutFee })}
                  </span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading || (isPaidConsultation && !termsConfirmed)}
              className="w-full py-3.5 bg-nl-red text-white font-black uppercase tracking-wide rounded-2xl shadow-lg shadow-nl-red/20 hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{t("submitting")}</span>
                </>
              ) : (
                <>
                  <Send size={18} />
                  <span>{t("submitBtn")}</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
