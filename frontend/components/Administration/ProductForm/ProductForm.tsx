"use client";

import { useState, ChangeEvent, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import Image from "next/image";
import { Textarea } from "@/components/UI/Textarea/textarea";
import {
  defaultFormState,
  IProduct,
  ITranslatableString,
  langs,
  emptyMultilang,
} from "../types";
import Cookies from "js-cookie";
import { SaveDataProduct } from "@/helper/api/viewProductData";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { LocationInput } from "@/components/UI/LocationAutocomplete/LocationInput";
import { ICategory } from "@/helper/types/category";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";

export function ProductForm({
  product,
  onClose,
  onCancel,
  categories,
}: {
  product: IProduct | null;
  onClose: () => void;
  onCancel?: () => void;
  categories: ICategory[];
}) {
  const locale = useLocale() as Lang;
  const t = useTranslations("product_form");
  const draftStorageKey = `uaway_product_draft_${product?._id || "new"}`;

  const [activeLang, setActiveLang] = useState<(typeof langs)[number]>("uk");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftRestored, setDraftRestored] = useState(false);

  const [form, setForm] = useState<IProduct>(() => {
    const baseForm: IProduct = {
      ...defaultFormState,
      ...product,
      title: { ...emptyMultilang, ...product?.title },
      description: { ...emptyMultilang, ...product?.description },
      location: product?.location ?? defaultFormState.location,
      condition: product?.condition ?? "new",
      status: product?.status ?? "active",
    };

    if (typeof window !== "undefined") {
      try {
        const savedDraft = localStorage.getItem(draftStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          return {
            ...baseForm,
            ...parsed,
            title: { ...emptyMultilang, ...parsed.title },
            description: { ...emptyMultilang, ...parsed.description },
          };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return baseForm;
  });

  // Display category title in input instead of raw ID
  const [categoryInput, setCategoryInput] = useState("");
  const [newImages, setNewImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>(
    product?.images || [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isLocationSelected, setIsLocationSelected] = useState(
    Boolean(form.location?.lat),
  );

  // Detect if draft was restored on mount
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      localStorage.getItem(draftStorageKey)
    ) {
      setDraftRestored(true);
      if (form.location?.lat) {
        setIsLocationSelected(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save form state to localStorage so accidental refreshes never lose translations
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(form));
    } catch {
      // Ignore storage quota errors
    }
  }, [form, draftStorageKey]);

  // Set initial category title when editing or restoring draft
  useEffect(() => {
    if (form.category && categories.length > 0) {
      const found = categories.find((c) => c._id === form.category);
      if (found) setCategoryInput(found.title[locale] || found.title.uk);
    }
  }, [form.category, categories, locale]);

  const clearDraft = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(draftStorageKey);
    }
    setDraftRestored(false);
  };

  const handleCloseWithoutSaving = () => {
    clearDraft();
    if (onCancel) {
      onCancel();
    } else {
      onClose();
    }
  };

  const handleChange = (
    lang: keyof ITranslatableString,
    field: "title" | "description",
    value: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: { ...prev[field], [lang]: value },
    }));
  };

  const handleSimpleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleUploadImages = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files).slice(0, 3);
      setNewImages(files);
      setImagePreviews(files.map((f) => URL.createObjectURL(f)));
    }
  };

  // Check whether all required translated fields are explicitly filled for a given language
  const isLangComplete = (l: (typeof langs)[number]) => {
    return Boolean(form.title?.[l]?.trim() && form.description?.[l]?.trim());
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    const incompleteLangs = langs.filter((l) => !isLangComplete(l));
    if (incompleteLangs.length > 0) {
      const firstMissing = incompleteLangs[0];
      setActiveLang(firstMissing);

      if (!form.title?.[firstMissing]?.trim()) {
        newErrors.title = `${t("error_title_required")} (${firstMissing.toUpperCase()})`;
      }
      if (!form.description?.[firstMissing]?.trim()) {
        newErrors.description = `${t("error_description_required")} (${firstMissing.toUpperCase()})`;
      }

      newErrors.langs = `${t("error_all_langs_required")}: ${incompleteLangs
        .map((l) => l.toUpperCase())
        .join(", ")}`;
    }

    if (!form.category) {
      newErrors.category = t("error_category_required");
    }
    if (
      form.price === undefined ||
      form.price === null ||
      Number(form.price) < 0
    ) {
      newErrors.price = t("error_price_required");
    }
    if (!form.location?.lat || !isLocationSelected) {
      newErrors.location = t("error_location_required");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const token = Cookies.get("accessToken");
    if (!token) return;

    const cleanMultilang = (obj?: Partial<ITranslatableString>) => ({
      uk: obj?.uk?.trim() || "",
      en: obj?.en?.trim() || "",
      nl: obj?.nl?.trim() || "",
      de: obj?.de?.trim() || "",
      pl: obj?.pl?.trim() || "",
    });

    try {
      setIsLoading(true);
      const formData = new FormData();

      // Complex JSON objects (exact user-provided translations per language)
      formData.append("title", JSON.stringify(cleanMultilang(form.title)));
      formData.append(
        "description",
        JSON.stringify(cleanMultilang(form.description)),
      );
      formData.append("location", JSON.stringify(form.location));

      // Scalar fields
      formData.append("category", form.category);
      formData.append("price", String(form.price ?? 0));
      formData.append("condition", form.condition || "new");
      formData.append("status", form.status || "active");

      // Images
      newImages.forEach((img) => formData.append("images", img));

      await SaveDataProduct(token, product, formData);
      clearDraft();
      onClose();
    } catch (error) {
      console.error("Failed to save product:", error);
      setErrors((prev) => ({
        ...prev,
        global: t("error_save_server"),
      }));
    } finally {
      setIsLoading(false);
    }
  };

  const ErrorMsg = ({ field }: { field: string }) => (
    <AnimatePresence mode="wait">
      {errors[field] && (
        <motion.p
          initial={{ height: 0, opacity: 0, y: -5 }}
          animate={{ height: "auto", opacity: 1, y: 0 }}
          exit={{ height: 0, opacity: 0 }}
          className="text-red-500 text-xs mt-1 font-medium"
        >
          {errors[field]}
        </motion.p>
      )}
    </AnimatePresence>
  );

  return (
    <div className="w-full max-w-3xl mx-auto space-y-4 sm:space-y-6 p-3 sm:p-6 bg-white sm:border sm:rounded-2xl sm:shadow-xl text-gray-800 overflow-x-hidden">
      {/* Local draft notification banner */}
      {draftRestored && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span>{t("draft_restored")}</span>
          <button
            type="button"
            onClick={clearDraft}
            className="font-bold underline hover:text-amber-950 cursor-pointer"
          >
            {t("reset_draft")}
          </button>
        </div>
      )}

      {/* Language Tabs with per-language translation completion indicator */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span className="font-bold uppercase">{t("translation_header")}</span>
          <span>
            {t("filled_count")}: {langs.filter((l) => isLangComplete(l)).length}{" "}
            / {langs.length}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2 p-1 bg-gray-100 rounded-x">
          {langs.map((l) => {
            const complete = isLangComplete(l);
            return (
              <button
                type="button"
                key={l}
                onClick={() => setActiveLang(l)}
                className={`min-w-0 py-1.5 sm:py-2 px-1 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 ${
                  activeLang === l
                    ? "bg-white shadow text-blue-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <span>{l.toUpperCase()}</span>
                <span
                  title={complete ? t("lang_complete") : t("lang_incomplete")}
                  className={`w-2 h-2 rounded-full ${
                    complete ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <ErrorMsg field="langs" />
      </div>

      {/* Multilingual Title & Description for activeLang */}
      <div className="space-y-4">
        <div>
          <Input
            id={`title-${activeLang}`}
            label={`${t("title_label")} (${activeLang.toUpperCase()}) *`}
            placeholder={t("title_placeholder")}
            value={form.title?.[activeLang] || ""}
            onChange={(e) => handleChange(activeLang, "title", e.target.value)}
          />
          <ErrorMsg field="title" />
        </div>

        <div>
          <label
            htmlFor={`desc-${activeLang}`}
            className="text-sm font-bold mb-1 block"
          >
            {t("description_label")} ({activeLang.toUpperCase()}) *
          </label>
          <Textarea
            id={`desc-${activeLang}`}
            placeholder={t("description_placeholder")}
            value={form.description?.[activeLang] || ""}
            onChange={(e) =>
              handleChange(activeLang, "description", e.target.value)
            }
            className="min-h-[110px]"
          />
          <ErrorMsg field="description" />
        </div>
      </div>

      <hr />

      {/* Main Characteristics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Input
            id="category-input"
            label={`${t("category_label")} *`}
            list="product-category-list"
            placeholder={t("category_placeholder")}
            value={categoryInput}
            onChange={(e) => {
              const val = e.target.value;
              setCategoryInput(val);
              const selected = categories.find((c) =>
                Object.values(c.title).some((titleVal) => titleVal === val),
              );
              if (selected) {
                setForm((prev) => ({ ...prev, category: selected._id! }));
                setErrors((prev) => ({ ...prev, category: "" }));
              }
            }}
          />
          <datalist id="product-category-list">
            {categories.map((c) => (
              <option key={c._id} value={c.title[locale] || c.title.uk} />
            ))}
          </datalist>
          <ErrorMsg field="category" />
        </div>

        <div>
          <Input
            id="price"
            name="price"
            label={`${t("price_label")} *`}
            type="number"
            min="0"
            value={form.price}
            onChange={(e) =>
              setForm({ ...form, price: Number(e.target.value) })
            }
          />
          <ErrorMsg field="price" />
        </div>

        <div>
          <label htmlFor="condition" className="block text-sm font-bold mb-1">
            {t("condition_label")}
          </label>
          <select
            id="condition"
            name="condition"
            className="border p-2 rounded-xl w-full h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.condition}
            onChange={handleSimpleChange}
          >
            <option value="new">{t("condition_new")}</option>
            <option value="used">{t("condition_used")}</option>
          </select>
        </div>

        <div>
          <label htmlFor="status" className="block text-sm font-bold mb-1">
            {t("status_label")}
          </label>
          <select
            id="status"
            name="status"
            className="border p-2 rounded-xl w-full h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.status || "active"}
            onChange={handleSimpleChange}
          >
            <option value="active">{t("status_active")}</option>
            <option value="archived">{t("status_archived")}</option>
          </select>
        </div>

        {/* Location */}
        <div className="col-span-1 md:col-span-2 p-4 bg-blue-50 rounded-2xl border border-blue-100">
          <LocationInput
            label={`${t("location_label")} *`}
            value={form.location}
            error={errors.location}
            onChange={(loc) => {
              setForm((prev) => ({ ...prev, location: loc }));
              setIsLocationSelected(Boolean(loc.lat));
              setErrors((prev) => ({ ...prev, location: "" }));
            }}
          />
        </div>
      </div>

      {/* Images Upload & Previews */}
      <div className="bg-gray-50 p-4 rounded-xl border border-dashed border-gray-300 space-y-3">
        <label className="block text-sm font-bold">{t("photos_label")}</label>
        <input
          title={t("add_images")}
          type="file"
          multiple
          accept="image/*"
          onChange={handleUploadImages}
          className="text-sm block w-full file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
        />

        {imagePreviews.length > 0 && (
          <div className="flex gap-2 flex-wrap pt-1">
            {imagePreviews.map((url, idx) => (
              <Image
                key={idx}
                src={url}
                width={64}
                height={64}
                alt={`Preview ${idx + 1}`}
                className="w-16 h-16 object-cover rounded-lg border bg-white"
              />
            ))}
          </div>
        )}
      </div>

      {errors.global && (
        <p className="text-red-600 text-sm font-semibold text-center">
          {errors.global}
        </p>
      )}

      {/* Action Buttons: Close without saving & Save */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button
          type="button"
          onClick={handleCloseWithoutSaving}
          disabled={isLoading}
          className="sm:w-1/3 py-4 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <X size={16} />
          <span>{t("close_without_saving")}</span>
        </Button>

        <Button
          onClick={handleSave}
          className="sm:flex-1 py-4 rounded-xl text-lg font-extrabold shadow-blue-200 shadow-lg"
          disabled={isLoading || !isLocationSelected || !form.category}
        >
          {isLoading ? t("saving") : t("save_product")}
        </Button>
      </div>
    </div>
  );
}
