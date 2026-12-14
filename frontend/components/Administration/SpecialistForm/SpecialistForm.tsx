"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Building2, UserCheck, Check, X } from "lucide-react";
import { ISpecialist, ICompanyDetails } from "@/helper/types/specialist";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import {
  createSpecialist,
  updateSpecialist,
} from "@/helper/api/viewSpecialistData";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";
import { ICategory } from "@/helper/types/category";
import { LocationInput } from "@/components/UI/LocationAutocomplete/LocationInput";
import { SPECIALIST_LANGUAGES } from "@/helper/CONST";

const langs = ["uk", "en", "nl", "de", "pl"] as const;
const emptyMultilang = { uk: "", en: "", nl: "", de: "", pl: "" };

const emptyCompanyDetails: ICompanyDetails = {
  legalName: "",
  tradeName: "",
  registrationNumber: "",
  vatNumber: "",
  teamSize: 1,
  contactPersonName: "",
  website: "",
};

export const SpecialistForm = ({
  specialist,
  onSaved,
  onCancel,
  category,
  token,
}: {
  specialist: ISpecialist | null;
  onSaved: () => void;
  onCancel: () => void;
  token: string | undefined;
  category: ICategory[];
}) => {
  const draftStorageKey = `uaway_specialist_draft_${specialist?._id || "new"}`;

  const [activeLang, setActiveLang] = useState<(typeof langs)[number]>("uk");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLocationSelected, setIsLocationSelected] = useState(
    Boolean(specialist?.location?.lat),
  );
  const [categoryInput, setCategoryInput] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);

  // Files and previews
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>(
    specialist?.imageUrl || "",
  );
  const [portfolioFiles, setPortfolioFiles] = useState<File[]>([]);
  const [portfolioPreviews, setPortfolioPreviews] = useState<string[]>(
    specialist?.portfolio || [],
  );
  const [isLoading, setIsLoading] = useState(false);

  const [form, setForm] = useState<Partial<ISpecialist>>(() => {
    const baseForm: Partial<ISpecialist> = {
      entityType: specialist?.entityType ?? "individual",
      name: { ...emptyMultilang, ...specialist?.name },
      specialty: { ...emptyMultilang, ...specialist?.specialty },
      education: { ...emptyMultilang, ...specialist?.education },
      description: { ...emptyMultilang, ...specialist?.description },
      companyDetails: {
        ...emptyCompanyDetails,
        ...specialist?.companyDetails,
      },
      email: specialist?.email ?? "",
      phone: specialist?.phone ?? "",
      instagram: specialist?.instagram ?? "",
      telegram: specialist?.telegram ?? "",
      whatsapp: specialist?.whatsapp ?? "",
      minOrder: specialist?.minOrder ?? "",
      calloutFee: specialist?.calloutFee ?? 37,
      languages: specialist?.languages ?? [],
      location: specialist?.location ?? { address: "", lat: 0, lng: 0 },
      isActive: specialist?.isActive ?? true,
      category: specialist?.category ?? "",
      secondaryCategories: specialist?.secondaryCategories ?? [],
    };

    if (typeof window !== "undefined") {
      try {
        const savedDraft = localStorage.getItem(draftStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          return { ...baseForm, ...parsed };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }
    return baseForm;
  });

  const t = useTranslations("add_specialist");
  const locale = useLocale() as Lang;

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

  // Auto-save form state to localStorage so accidental refreshes never lose multi-language input
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(form));
    } catch {
      // Ignore storage quota errors
    }
  }, [form, draftStorageKey]);

  useEffect(() => {
    if (form.category) {
      const currentCat = category.find((c) => c._id === form.category);
      if (currentCat) {
        setCategoryInput(currentCat.title[locale] || currentCat.title.uk);
      }
    }
  }, [form.category, locale, category]);

  const clearDraft = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(draftStorageKey);
    }
    setDraftRestored(false);
  };

  const handleCloseWithoutSaving = () => {
    clearDraft();
    onCancel();
  };

  const toggleSecondaryCategory = (catId: string) => {
    if (catId === form.category) return;
    setForm((prev) => {
      const current = prev.secondaryCategories || [];
      const updated = current.includes(catId)
        ? current.filter((id) => id !== catId)
        : [...current, catId];
      return { ...prev, secondaryCategories: updated };
    });
  };

  const validateEmail = (email: string) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
      );
  };

  // Check whether all required translated fields are explicitly filled for a given language
  const isLangComplete = (l: (typeof langs)[number]) => {
    return Boolean(
      form.name?.[l]?.trim() &&
      form.specialty?.[l]?.trim() &&
      form.description?.[l]?.trim(),
    );
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    const incompleteLangs = langs.filter((l) => !isLangComplete(l));
    if (incompleteLangs.length > 0) {
      const firstMissing = incompleteLangs[0];
      setActiveLang(firstMissing);

      if (!form.name?.[firstMissing]?.trim()) {
        newErrors.name = `${t("error_name_required")} (${firstMissing.toUpperCase()})`;
      }
      if (!form.specialty?.[firstMissing]?.trim()) {
        newErrors.specialty = `${t("error_specialty_required")} (${firstMissing.toUpperCase()})`;
      }
      if (!form.description?.[firstMissing]?.trim()) {
        newErrors.description = `${t("error_description_required")} (${firstMissing.toUpperCase()})`;
      }

      newErrors.langs = `${t("error_all_langs_required")}: ${incompleteLangs
        .map((l) => l.toUpperCase())
        .join(", ")}`;
    }

    if (!validateEmail(form.email || ""))
      newErrors.email = t("Enter a valid email address");
    if (!form.phone || form.phone.length < 9)
      newErrors.phone = t("Enter a valid phone number");
    if (!form.location?.lat || form.location?.lat === 0)
      newErrors.location = t("Need to find city to get coordinates");
    if (form.minOrder === "" || form.minOrder === undefined)
      newErrors.minOrder = t("Indicate the amount of the minimum order");
    if (!form.category) newErrors.category = t("Chose the category");

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    if (!isLocationSelected) {
      setErrors((prev) => ({
        ...prev,
        location: t("error_select_address_from_list"),
      }));
      return;
    }

    const cleanMultilang = (
      obj?: Partial<Record<(typeof langs)[number], string>>,
    ) => ({
      uk: obj?.uk?.trim() || "",
      en: obj?.en?.trim() || "",
      nl: obj?.nl?.trim() || "",
      de: obj?.de?.trim() || "",
      pl: obj?.pl?.trim() || "",
    });

    const cleanSecondaryCategories = (form.secondaryCategories || []).filter(
      (id) => id && id !== form.category,
    );

    const formData = new FormData();

    // 1. Complex JSON objects (exact user-provided translations per language)
    formData.append("name", JSON.stringify(cleanMultilang(form.name)));
    formData.append(
      "specialty",
      JSON.stringify(cleanMultilang(form.specialty)),
    );
    formData.append(
      "education",
      JSON.stringify(cleanMultilang(form.education)),
    );
    formData.append(
      "description",
      JSON.stringify(cleanMultilang(form.description)),
    );
    formData.append("location", JSON.stringify(form.location));
    formData.append("languages", JSON.stringify(form.languages || []));
    formData.append(
      "secondaryCategories",
      JSON.stringify(cleanSecondaryCategories),
    );
    formData.append(
      "companyDetails",
      JSON.stringify(
        form.entityType === "company" ? form.companyDetails || {} : {},
      ),
    );

    // 2. Scalar fields
    formData.append("entityType", form.entityType || "individual");
    formData.append("email", form.email || "");
    formData.append("phone", form.phone || "");
    formData.append("instagram", form.instagram || "");
    formData.append("telegram", form.telegram || "");
    formData.append("whatsapp", form.whatsapp || "");
    formData.append("minOrder", String(form.minOrder ?? 0));
    formData.append("calloutFee", String(form.calloutFee ?? 0));
    formData.append("category", form.category || "");
    formData.append("isActive", String(Boolean(form.isActive)));

    if (avatar) formData.append("imageUrl", avatar);
    portfolioFiles.forEach((file) => formData.append("portfolio", file));

    try {
      setIsLoading(true);
      if (specialist?._id) {
        await updateSpecialist(
          token!,
          specialist._id,
          formData,
          t("Specialist updated successfully"),
        );
      } else {
        await createSpecialist(
          token!,
          formData,
          t("Specialist created successfully"),
        );
      }
      clearDraft();
      onSaved();
    } catch (e) {
      console.log(e);
      setErrors((prev) => ({
        ...prev,
        global: t("Error saving to server"),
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

      {/* Entity type switcher: Individual specialist vs Company */}
      <div>
        <label className="block text-xs font-bold uppercase text-gray-500 mb-2">
          {t("executor_profile_type")}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setForm({ ...form, entityType: "individual" })}
            className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition cursor-pointer ${
              form.entityType !== "company"
                ? "border-blue-600 bg-blue-50/70 text-blue-950 shadow-sm"
                : "border-gray-200 hover:bg-gray-50"
            }`}
          >
            <UserCheck size={20} className="text-blue-600 shrink-0" />
            <div>
              <div className="font-bold text-sm">
                {t("private_specialist_zzp")}
              </div>
              <div className="text-xs text-gray-500">
                {t("individual_specialist_desc")}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setForm({ ...form, entityType: "company" })}
            className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition cursor-pointer ${
              form.entityType === "company"
                ? "border-blue-600 bg-blue-50/70 text-blue-950 shadow-sm"
                : "border-gray-200 hover:bg-gray-50"
            }`}
          >
            <Building2 size={20} className="text-blue-600 shrink-0" />
            <div>
              <div className="font-bold text-sm">{t("company_or_team")}</div>
              <div className="text-xs text-gray-500">
                {t("company_or_team_desc")}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Company Details Block (only when entityType === "company") */}
      {form.entityType === "company" && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <h4 className="text-xs font-black uppercase text-slate-600">
            {t("company_details_header")}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              id="legalName"
              label={t("legal_name_label")}
              placeholder={t("legal_name_placeholder")}
              value={form.companyDetails?.legalName || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  companyDetails: {
                    ...form.companyDetails,
                    legalName: e.target.value,
                  },
                })
              }
            />
            <Input
              id="tradeName"
              label={t("trade_name_label")}
              value={form.companyDetails?.tradeName || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  companyDetails: {
                    ...form.companyDetails,
                    tradeName: e.target.value,
                  },
                })
              }
            />
            <Input
              id="registrationNumber"
              label={t("registration_number_label")}
              value={form.companyDetails?.registrationNumber || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  companyDetails: {
                    ...form.companyDetails,
                    registrationNumber: e.target.value,
                  },
                })
              }
            />
            <Input
              id="vatNumber"
              label={t("vat_number_label")}
              placeholder="NL..."
              value={form.companyDetails?.vatNumber || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  companyDetails: {
                    ...form.companyDetails,
                    vatNumber: e.target.value,
                  },
                })
              }
            />
            <Input
              id="teamSize"
              label={t("team_size_label")}
              type="number"
              min="1"
              value={form.companyDetails?.teamSize ?? 1}
              onChange={(e) =>
                setForm({
                  ...form,
                  companyDetails: {
                    ...form.companyDetails,
                    teamSize: Number(e.target.value) || 1,
                  },
                })
              }
            />
            <Input
              id="companyWebsite"
              label={t("company_website_label")}
              placeholder="https://..."
              value={form.companyDetails?.website || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  companyDetails: {
                    ...form.companyDetails,
                    website: e.target.value,
                  },
                })
              }
            />
          </div>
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

      {/* Photo previews */}
      <div className="flex flex-col md:flex-row gap-4 sm:gap-6 bg-gray-50 p-3 sm:p-4 rounded-xl border">
        <div className="flex-1 min-w-0 space-y-2">
          <label
            htmlFor="avatarPreview"
            className="text-sm font-bold block cursor-pointer"
          >
            {t("Profile photo")} (Avatar)
          </label>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gray-200 overflow-hidden border shrink-0">
              {avatarPreview && (
                <Image
                  width={56}
                  height={56}
                  src={avatarPreview}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <input
              id="avatarPreview"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setAvatar(file);
                  setAvatarPreview(URL.createObjectURL(file));
                }
              }}
              className="w-full max-w-full text-xs cursor-pointer file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
            />
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <label
            htmlFor="portfolioPreviews"
            className="text-sm font-bold block cursor-pointer"
          >
            {t("Portfolio")} (Files)
          </label>
          <input
            id="portfolioPreviews"
            title="portfolioPreviews"
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              setPortfolioFiles(files);
              setPortfolioPreviews(files.map((f) => URL.createObjectURL(f)));
            }}
            className="w-full max-w-full text-xs cursor-pointer file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
          />
          {portfolioPreviews.length > 0 && (
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {portfolioPreviews.slice(0, 5).map((url, i) => (
                <Image
                  key={i}
                  alt="portfolio Previews"
                  src={url}
                  width={56}
                  height={56}
                  className="w-10 h-10 object-cover rounded-lg border shadow-sm"
                />
              ))}
              {portfolioPreviews.length > 5 && (
                <span className="text-xs text-gray-500 self-center font-medium">
                  +{portfolioPreviews.length - 5}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <Input
            id="name"
            label={`${t("Full name")} (${activeLang.toUpperCase()}) *`}
            value={form.name?.[activeLang] || ""}
            onChange={(e) =>
              setForm({
                ...form,
                name: { ...form.name!, [activeLang]: e.target.value },
              })
            }
          />
          <ErrorMsg field="name" />
        </div>

        <div>
          <Input
            id="specialty"
            label={`${t("Specialty")} (${activeLang.toUpperCase()}) *`}
            value={form.specialty?.[activeLang] || ""}
            onChange={(e) =>
              setForm({
                ...form,
                specialty: { ...form.specialty!, [activeLang]: e.target.value },
              })
            }
          />
          <ErrorMsg field="specialty" />
        </div>

        <div>
          <Input
            id="education"
            label={`${t("Education")} (${activeLang.toUpperCase()})`}
            value={form.education?.[activeLang] || ""}
            onChange={(e) =>
              setForm({
                ...form,
                education: { ...form.education!, [activeLang]: e.target.value },
              })
            }
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="description" className="text-sm font-bold block mb-1">
            {t("Profile description")} ({activeLang.toUpperCase()}) *
          </label>
          <textarea
            id="description"
            title="description"
            className="w-full border rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[100px]"
            value={form.description?.[activeLang] || ""}
            onChange={(e) =>
              setForm({
                ...form,
                description: {
                  ...form.description!,
                  [activeLang]: e.target.value,
                },
              })
            }
          />
          <ErrorMsg field="description" />
        </div>

        <div>
          <Input
            id="email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <ErrorMsg field="email" />
        </div>
        <div>
          <Input
            id="phone"
            label={t("Phone")}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <ErrorMsg field="phone" />
        </div>
      </div>

      {/* Socials and pricing */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="telegram"
          label="Telegram (@username)"
          value={form.telegram}
          onChange={(e) => setForm({ ...form, telegram: e.target.value })}
        />
        <Input
          id="whatsapp"
          label="WhatsApp"
          value={form.whatsapp}
          onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
        />
        <Input
          id="instagram"
          label="Instagram"
          value={form.instagram}
          onChange={(e) => setForm({ ...form, instagram: e.target.value })}
        />
        <div>
          <Input
            id="minOrder"
            label={t("order")}
            type="number"
            min="0"
            placeholder={t("min_order_placeholder")}
            value={form.minOrder}
            onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
          />
          <ErrorMsg field="minOrder" />
        </div>
        <div className="sm:col-span-2">
          <Input
            id="calloutFee"
            label={t("callout_fee_label")}
            type="number"
            min="0"
            placeholder="37"
            value={form.calloutFee ?? 37}
            onChange={(e) => setForm({ ...form, calloutFee: e.target.value })}
          />
        </div>
      </div>

      {/* Primary & secondary categories */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
        <div>
          <Input
            id="category"
            label={`${t("Category")} (${t("primary_category_note")}) *`}
            list="category-list"
            value={categoryInput}
            onChange={(e) => {
              const value = e.target.value;
              setCategoryInput(value);
              const selected = category.find((c) =>
                Object.values(c.title).some((titleVal) => titleVal === value),
              );

              if (selected) {
                setForm((prev) => ({
                  ...prev,
                  category: selected._id,
                  secondaryCategories: (prev.secondaryCategories || []).filter(
                    (id) => id !== selected._id,
                  ),
                }));
              }
            }}
          />

          <datalist id="category-list">
            {category.map((c) => (
              <option key={c._id} value={c.title[locale] || c.title.uk} />
            ))}
          </datalist>

          <ErrorMsg field="category" />
        </div>

        {/* Multi-select secondary categories */}
        {category.length > 1 && (
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-2">
              {t("secondary_categories_label")}
            </label>
            <div className="flex flex-wrap gap-2">
              {category
                .filter((c) => c._id !== form.category)
                .map((cat) => {
                  const isSelected = (form.secondaryCategories || []).includes(
                    cat._id,
                  );
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => toggleSecondaryCategory(cat._id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                        isSelected
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {isSelected && <Check size={13} />}
                      <span>{cat.title[locale] || cat.title.uk}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {/* Location with hint */}
      <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
        <LocationInput
          label={t("City and Country")}
          value={form.location}
          error={errors.location}
          onChange={(locationValue) => {
            setForm((prev) => ({ ...prev, location: locationValue }));
            setIsLocationSelected(true);
            setErrors((prev) => ({ ...prev, location: "" }));
          }}
        />

        {!form.location?.lat && !errors.location && (
          <p className="text-[10px] text-blue-600 mt-1 italic">
            {t("map message")}
          </p>
        )}
      </div>

      {/* Languages */}
      <div className="flex flex-wrap justify-around gap-3 py-3 border-t">
        <h6>{t("My languages")} </h6>
        {SPECIALIST_LANGUAGES.map((lang) => (
          <label
            key={lang}
            className="flex items-center gap-2 cursor-pointer text-xs font-bold uppercase"
          >
            <input
              type="checkbox"
              checked={form.languages?.includes(lang)}
              onChange={() => {
                const cur = form.languages || [];
                setForm({
                  ...form,
                  languages: cur.includes(lang)
                    ? cur.filter((l) => l !== lang)
                    : [...cur, lang],
                });
              }}
            />
            {lang}
          </label>
        ))}
      </div>

      <div className="flex justify-around py-3 border-t">
        <h6>{t("IsActive")} </h6>
        <label
          htmlFor="isActive"
          className="flex items-center gap-2 cursor-pointer text-xs font-bold"
        >
          <input
            type="checkbox"
            id="isActive"
            checked={form.isActive}
            onChange={() => {
              setForm({
                ...form,
                isActive: !form.isActive,
              });
            }}
          />{" "}
          isActive
        </label>
      </div>

      {errors.global && (
        <p className="text-red-600 text-sm font-semibold text-center">
          {errors.global}
        </p>
      )}

      {/* Action Buttons: Save & Close without saving */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button
          type="button"
          onClick={handleCloseWithoutSaving}
          disabled={isLoading}
          className="sm:w-1/3 py-4 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <X size={16} />
          <span>{t("Close without saving")}</span>
        </Button>

        <Button
          disabled={isLoading || !isLocationSelected}
          onClick={save}
          className="sm:flex-1 py-4 rounded-xl text-lg font-extrabold shadow-blue-200 shadow-lg"
        >
          {t("Save changes")}
        </Button>
      </div>
    </div>
  );
};
