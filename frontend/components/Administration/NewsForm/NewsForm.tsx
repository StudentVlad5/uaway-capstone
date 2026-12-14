"use client";

import { useForm, useFieldArray } from "react-hook-form";
import { motion, AnimatePresence } from "framer-motion";
import { INews } from "@/helper/types/news";
import { Button } from "@/components/UI/Button/Button";
import { useState, ChangeEvent, useEffect } from "react";
import { MultilangString } from "@/helper/types/common";
import { X, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { saveNews } from "@/helper/api/viewNewsData";
import Image from "next/image";

interface Props {
  initialData?: INews | null;
  token?: string;
  onSaved: () => void;
  onCancel?: () => void;
}

const LANGUAGES: (keyof MultilangString)[] = ["uk", "en", "nl", "de", "pl"];
const emptyMultilang: MultilangString = {
  uk: "",
  en: "",
  nl: "",
  de: "",
  pl: "",
};

export function NewsForm({ initialData, token, onSaved, onCancel }: Props) {
  const draftStorageKey = `uaway_news_draft_${initialData?._id || "new"}`;

  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<keyof MultilangString>("uk");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>(
    initialData?.imageUrl || "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftRestored, setDraftRestored] = useState(false);

  const t = useTranslations("news_admin");

  const getInitialFormValues = (): INews => {
    const baseValues: INews = {
      _id: initialData?._id,
      date: initialData?.date
        ? new Date(initialData.date).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      category: { ...emptyMultilang, ...initialData?.category },
      imageUrl: initialData?.imageUrl || "",
      sourceUrl: initialData?.sourceUrl || "",
      isActive: initialData?.isActive ?? true,
      slug: initialData?.slug || "",
      title: { ...emptyMultilang, ...initialData?.title },
      shortDescription: { ...emptyMultilang, ...initialData?.shortDescription },
      paragraphs: initialData?.paragraphs?.length
        ? initialData.paragraphs.map((p) => ({
            title: { ...emptyMultilang, ...p.title },
            body: { ...emptyMultilang, ...p.body },
          }))
        : [
            {
              title: { ...emptyMultilang },
              body: { ...emptyMultilang },
            },
          ],
    };

    if (typeof window !== "undefined") {
      try {
        const savedDraft = localStorage.getItem(draftStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          return {
            ...baseValues,
            ...parsed,
            category: { ...emptyMultilang, ...parsed.category },
            title: { ...emptyMultilang, ...parsed.title },
            shortDescription: {
              ...emptyMultilang,
              ...parsed.shortDescription,
            },
          };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return baseValues;
  };

  const { register, control, handleSubmit, watch, setValue, reset } =
    useForm<INews>({
      defaultValues: getInitialFormValues(),
    });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "paragraphs",
  });

  const watchedValues = watch();

  // Detect if draft was restored on mount
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      localStorage.getItem(draftStorageKey)
    ) {
      setDraftRestored(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save form state to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(watchedValues));
    } catch {
      // Ignore storage quota errors
    }
  }, [watchedValues, draftStorageKey]);

  const clearDraft = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(draftStorageKey);
    }
    setDraftRestored(false);
  };

  const handleResetDraft = () => {
    clearDraft();
    reset({
      _id: initialData?._id,
      date: initialData?.date
        ? new Date(initialData.date).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      category: { ...emptyMultilang, ...initialData?.category },
      imageUrl: initialData?.imageUrl || "",
      sourceUrl: initialData?.sourceUrl || "",
      isActive: initialData?.isActive ?? true,
      slug: initialData?.slug || "",
      title: { ...emptyMultilang, ...initialData?.title },
      shortDescription: { ...emptyMultilang, ...initialData?.shortDescription },
      paragraphs: initialData?.paragraphs?.length
        ? initialData.paragraphs
        : [{ title: { ...emptyMultilang }, body: { ...emptyMultilang } }],
    });
  };

  const handleCloseWithoutSaving = () => {
    clearDraft();
    if (onCancel) {
      onCancel();
    } else {
      onSaved();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const generateSlug = () => {
    const titleEn = watch("title.en");
    if (titleEn) {
      const slug = titleEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setValue("slug", slug);
      setErrors((prev) => ({ ...prev, slug: "" }));
    }
  };

  // Check whether required translated fields are filled for a given language
  const isLangComplete = (lang: keyof MultilangString) => {
    return Boolean(
      watchedValues.title?.[lang]?.trim() &&
      watchedValues.category?.[lang]?.trim() &&
      watchedValues.shortDescription?.[lang]?.trim(),
    );
  };

  const validateForm = (data: INews) => {
    const newErrors: Record<string, string> = {};

    const incompleteLangs = LANGUAGES.filter(
      (l) =>
        !(
          data.title?.[l]?.trim() &&
          data.category?.[l]?.trim() &&
          data.shortDescription?.[l]?.trim()
        ),
    );

    if (incompleteLangs.length > 0) {
      const firstMissing = incompleteLangs[0];
      setActiveTab(firstMissing);

      if (!data.category?.[firstMissing]?.trim()) {
        newErrors.category = `${t("error_category_required")} (${firstMissing.toUpperCase()})`;
      }
      if (!data.title?.[firstMissing]?.trim()) {
        newErrors.title = `${t("error_title_required")} (${firstMissing.toUpperCase()})`;
      }
      if (!data.shortDescription?.[firstMissing]?.trim()) {
        newErrors.shortDescription = `${t("error_short_desc_required")} (${firstMissing.toUpperCase()})`;
      }

      newErrors.langs = `${t("error_all_langs_required")}: ${incompleteLangs
        .map((l) => l.toUpperCase())
        .join(", ")}`;
    }

    if (!data.slug?.trim()) {
      newErrors.slug = t("error_slug_required");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onSubmit = async (data: INews) => {
    if (!token) return;
    if (!validateForm(data)) return;

    setLoading(true);
    const formData = new FormData();
    if (selectedFile) {
      formData.append("image", selectedFile);
    }
    formData.append("data", JSON.stringify(data));

    try {
      await saveNews(token, formData, t("saved_success"));
      clearDraft();
      onSaved();
    } catch (error) {
      console.error("Error saving news:", error);
      setErrors((prev) => ({
        ...prev,
        global: t("error_save_server"),
      }));
    } finally {
      setLoading(false);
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
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6 max-w-4xl mx-auto p-6 bg-white border rounded-2xl shadow-xl text-gray-800"
    >
      {/* Local draft notification banner */}
      {draftRestored && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span>{t("draft_restored")}</span>
          <button
            type="button"
            onClick={handleResetDraft}
            className="font-bold underline hover:text-amber-950 cursor-pointer"
          >
            {t("reset_draft")}
          </button>
        </div>
      )}

      {/* Meta Data */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div className="space-y-1">
          <label className="text-xs font-bold uppercase text-gray-500">
            {t("Date")}
          </label>
          <input
            type="date"
            {...register("date")}
            className="w-full border p-2 rounded-xl h-[42px] bg-white cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold uppercase text-gray-500">
            Slug (URL) *
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              {...register("slug")}
              className="w-full border p-2 rounded-xl h-[42px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="my-news-article"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={generateSlug}
              className="text-xs px-4 rounded-xl cursor-pointer shrink-0"
            >
              Auto
            </Button>
          </div>
          <ErrorMsg field="slug" />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="file"
            className="text-xs font-bold uppercase text-gray-500"
          >
            {t("Image")}
          </label>
          <div className="flex items-center gap-3">
            {imagePreview && (
              <div className="w-14 h-10 rounded-lg overflow-hidden border bg-white shrink-0">
                <Image
                  src={imagePreview}
                  width={56}
                  height={40}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <input
              id="file"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="w-full border p-1.5 rounded-xl bg-white text-xs cursor-pointer file:cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold uppercase text-gray-500">
            {t("Official Source")} (URL)
          </label>
          <input
            type="url"
            {...register("sourceUrl")}
            className="w-full border p-2 rounded-xl h-[42px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder="https://official-source.com"
          />
        </div>
      </div>

      {/* Language Tabs with completion indicators */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span className="font-bold uppercase">{t("translation_header")}</span>
          <span>
            {t("filled_count")}:{" "}
            {LANGUAGES.filter((l) => isLangComplete(l)).length} /{" "}
            {LANGUAGES.length}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2 p-1 bg-gray-100 rounded-x">
          {LANGUAGES.map((lang) => {
            const complete = isLangComplete(lang);
            return (
              <button
                key={lang}
                type="button"
                onClick={() => setActiveTab(lang)}
                className={`min-w-0 py-1.5 sm:py-2 px-1 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 ${
                  activeTab === lang
                    ? "bg-white shadow text-blue-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <span>{lang}</span>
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

      {/* Multilingual Fields for activeTab */}
      <div className="p-5 bg-white border rounded-2xl space-y-5">
        <div key={activeTab} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-gray-500">
                {t("Category")} ({activeTab.toUpperCase()}) *
              </label>
              <input
                type="text"
                {...register(`category.${activeTab}`)}
                className="w-full border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder={t("Shares")}
              />
              <ErrorMsg field="category" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-gray-500">
                {t("Title")} ({activeTab.toUpperCase()}) *
              </label>
              <input
                {...register(`title.${activeTab}`)}
                className="w-full border p-2.5 rounded-xl font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder={`${t("Enter a title")}...`}
              />
              <ErrorMsg field="title" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-500">
              {t("Brief description")} ({activeTab.toUpperCase()}) *
            </label>
            <textarea
              {...register(`shortDescription.${activeTab}`)}
              className="w-full border p-3 rounded-xl h-20 resize-none focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder={`${t("News announcement")}...`}
            />
            <ErrorMsg field="shortDescription" />
          </div>

          {/* Article Paragraphs */}
          <div className="space-y-4 border-t pt-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-500 text-xs uppercase tracking-wider">
                {t("Article paragraphs")} ({activeTab.toUpperCase()})
              </h3>

              <Button
                type="button"
                variant="secondary"
                className="px-3.5 py-1.5 h-auto text-xs rounded-xl cursor-pointer inline-flex items-center gap-1"
                onClick={() =>
                  append({
                    title: { ...emptyMultilang },
                    body: { ...emptyMultilang },
                  })
                }
              >
                <Plus size={14} />
                <span>{t("Add a paragraph")}</span>
              </Button>
            </div>

            {fields.map((field, index) => (
              <div
                key={field.id}
                className="p-4 border-2 border-dashed border-gray-200 rounded-xl bg-slate-50/50 relative group transition-all hover:border-blue-200"
              >
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="absolute -top-2.5 -right-2.5 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-transform hover:scale-110 shadow cursor-pointer z-10"
                    title={t("remove_paragraph")}
                  >
                    <X size={15} />
                  </button>
                )}

                <div className="space-y-3">
                  <input
                    placeholder={`${t("Paragraph subtitle")} (${activeTab.toUpperCase()})`}
                    {...register(`paragraphs.${index}.title.${activeTab}`)}
                    className="w-full border bg-white rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 outline-none font-medium text-sm"
                  />
                  <textarea
                    placeholder={`${t("Main text")} (${activeTab.toUpperCase()})...`}
                    {...register(`paragraphs.${index}.body.${activeTab}`)}
                    className="w-full border p-3 rounded-xl h-28 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Publish Toggle */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl">
        <span className="text-sm font-bold text-slate-700">{t("Status")}</span>
        <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer select-none">
          <input
            type="checkbox"
            {...register("isActive")}
            className="w-4 h-4 cursor-pointer accent-blue-600"
          />
          {t("Publish")}
        </label>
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
          disabled={loading}
          className="sm:w-1/3 py-4 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <X size={16} />
          <span>{t("close_without_saving")}</span>
        </Button>

        <Button
          type="submit"
          disabled={loading}
          className="sm:flex-1 py-4 rounded-xl text-lg font-extrabold shadow-blue-200 shadow-lg"
        >
          {loading ? `${t("Loading")}...` : t("Save")}
        </Button>
      </div>
    </form>
  );
}
