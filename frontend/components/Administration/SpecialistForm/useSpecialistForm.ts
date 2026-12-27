"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ISpecialist, ICompanyDetails } from "@/helper/types/specialist";
import { ICategory } from "@/helper/types/category";
import { Lang } from "@/helper/types/common";
import {
  createSpecialist,
  updateSpecialist,
} from "@/helper/api/viewSpecialistData";

export const SPECIALIST_LANGS = ["uk", "en", "nl", "de", "pl"] as const;
export type SpecialistLang = (typeof SPECIALIST_LANGS)[number];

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

const EMAIL_REGEX =
  /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

interface UseSpecialistFormParams {
  specialist: ISpecialist | null;
  category: ICategory[];
  token: string | undefined;
  onSaved: () => void;
  onCancel: () => void;
}

export function useSpecialistForm({
  specialist,
  category,
  token,
  onSaved,
  onCancel,
}: UseSpecialistFormParams) {
  const t = useTranslations("add_specialist");
  const locale = useLocale() as Lang;
  const draftStorageKey = `uaway_specialist_draft_${specialist?._id || "new"}`;

  const [activeLang, setActiveLang] = useState<SpecialistLang>("uk");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLocationSelected, setIsLocationSelected] = useState(
    Boolean(specialist?.location?.lat),
  );
  const [categoryInput, setCategoryInput] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);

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

  const isLangComplete = (l: SpecialistLang) =>
    Boolean(
      form.name?.[l]?.trim() &&
      form.specialty?.[l]?.trim() &&
      form.description?.[l]?.trim(),
    );

  const validate = () => {
    const newErrors: Record<string, string> = {};

    const incompleteLangs = SPECIALIST_LANGS.filter((l) => !isLangComplete(l));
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

    if (!EMAIL_REGEX.test(String(form.email || "").toLowerCase())) {
      newErrors.email = t("Enter a valid email address");
    }
    if (!form.phone || form.phone.length < 9) {
      newErrors.phone = t("Enter a valid phone number");
    }
    if (!form.location?.lat || form.location?.lat === 0) {
      newErrors.location = t("Need to find city to get coordinates");
    }
    if (form.minOrder === "" || form.minOrder === undefined) {
      newErrors.minOrder = t("Indicate the amount of the minimum order");
    }
    if (!form.category) {
      newErrors.category = t("Chose the category");
    }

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

    const cleanMultilang = (obj?: Partial<Record<SpecialistLang, string>>) => ({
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
      setErrors((prev) => ({ ...prev, global: t("Error saving to server") }));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    t,
    locale,
    form,
    setForm,
    activeLang,
    setActiveLang,
    errors,
    setErrors,
    isLocationSelected,
    setIsLocationSelected,
    categoryInput,
    setCategoryInput,
    draftRestored,
    clearDraft,
    handleCloseWithoutSaving,
    toggleSecondaryCategory,
    isLangComplete,
    avatarPreview,
    setAvatar,
    setAvatarPreview,
    portfolioPreviews,
    setPortfolioFiles,
    setPortfolioPreviews,
    isLoading,
    save,
  };
}
