"use client";

import axios from "axios";
import { useState, useEffect, useRef } from "react";
import { ILocationPlace } from "@/helper/types/locationPlace";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, X } from "lucide-react";
import { LocationInputProps } from "@/helper/types/locationInput";

export const LocationInput = ({
  value,
  onChange,
  error,
  label,
  placeholder,
}: LocationInputProps) => {
  const t = useTranslations("add_specialist");
  const locale = useLocale() as Lang;

  const [searchTerm, setSearchTerm] = useState(value?.address || "");
  const [prevExternalAddress, setPrevExternalAddress] = useState(
    value?.address || "",
  );
  const [suggestions, setSuggestions] = useState<ILocationPlace[]>([]);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);

  // Sync local input text when parent resets or restores draft without using setState inside useEffect
  const externalAddress = value?.address || "";
  if (externalAddress !== prevExternalAddress) {
    setPrevExternalAddress(externalAddress);
    setSearchTerm(externalAddress);
  }

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced Nominatim geocoding search with AbortController
  useEffect(() => {
    if (searchTerm.trim().length <= 2 || !isOpen) {
      setSuggestions([]);
      setIsGeocoding(false);
      return;
    }

    const controller = new AbortController();
    const delayDebounceFn = setTimeout(async () => {
      setIsGeocoding(true);
      try {
        // Use plain axios (not the internal `api` instance) to avoid sending auth headers to a third-party domain
        const { data } = await axios.get<ILocationPlace[]>(
          "https://nominatim.openstreetmap.org/search",
          {
            params: {
              format: "json",
              q: searchTerm.trim(),
              limit: 5,
              "accept-language": locale || "en",
            },
            signal: controller.signal,
            timeout: 8000,
          },
        );
        setSuggestions(Array.isArray(data) ? data : []);
      } catch (e: unknown) {
        if (axios.isCancel(e)) return;
        console.error("Geocoding error:", e);
        setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsGeocoding(false);
        }
      }
    }, 450);

    return () => {
      clearTimeout(delayDebounceFn);
      controller.abort();
    };
  }, [searchTerm, locale, isOpen]);

  const handleInputChange = (nextText: string) => {
    setSearchTerm(nextText);
    setPrevExternalAddress(nextText);
    setIsOpen(true);

    // Reset coordinates until the user selects a concrete item from suggestions
    onChange({
      address: nextText,
      lat: 0,
      lng: 0,
    });
  };

  const handleSelect = (item: ILocationPlace) => {
    const newValue = {
      address: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    };
    setSearchTerm(item.display_name);
    setPrevExternalAddress(item.display_name);
    setIsOpen(false);
    setSuggestions([]);
    onChange(newValue);
  };

  const handleClear = () => {
    setSearchTerm("");
    setPrevExternalAddress("");
    setSuggestions([]);
    setIsOpen(false);
    onChange({
      address: "",
      lat: 0,
      lng: 0,
    });
  };

  return (
    <div ref={wrapperRef} className="space-y-1 relative">
      {label && (
        <label className="text-sm font-bold text-slate-800 block mb-1">
          {label}
        </label>
      )}

      <div className="relative">
        <MapPin
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />

        <input
          type="text"
          autoComplete="off"
          className={`w-full bg-white pl-9 pr-16 py-2.5 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
            error ? "border-red-500" : "border-slate-300"
          }`}
          placeholder={placeholder || t("Enter a city (eg Amsterdam, NL)")}
          value={searchTerm}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => setIsOpen(true)}
        />

        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {isGeocoding && (
            <div className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full" />
          )}

          {searchTerm && !isGeocoding && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={t("clearLocation")}
              className="p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isOpen && suggestions.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute z-[100] w-full bg-white border border-slate-200 rounded-xl shadow-2xl mt-1 max-h-60 overflow-y-auto divide-y divide-slate-100"
          >
            {suggestions.map((item, index) => (
              <li
                key={item.place_id || index}
                className="px-3.5 py-2.5 hover:bg-blue-50 cursor-pointer text-xs sm:text-sm transition-colors flex items-start gap-2.5"
                onClick={() => handleSelect(item)}
              >
                <MapPin size={15} className="text-blue-600 shrink-0 mt-0.5" />
                <span className="font-medium text-slate-700 leading-snug">
                  {item.display_name}
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {error && (
        <p className="text-red-500 text-xs mt-1 font-medium">{error}</p>
      )}
    </div>
  );
};
