"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { EditProfileForm } from "../EditProfileForm/EditProfileForm";
import { ViewProfileData } from "../ViewProfileData/ViewProfileData";
import { LocationValue } from "@/helper/types/locationInput";
import { useTranslations } from "next-intl";
import type { Dispatch, SetStateAction, ChangeEvent, FormEvent } from "react";
import {
  updateUserProfile,
  uploadUserAvatar,
} from "@/helper/api/viewProfileData";
import { checkTokenWithStay } from "@/helper/api/checkTocken";
import { onFetchError, onSuccess } from "@/lib/Messages/NotifyMessages";
import { ActiveTab, UserProfile } from "@/helper/types/userData";

const PROFILE_DRAFT_KEY = "uaway_personal_profile_draft";

type ContentAreaProps = {
  error: string;
  activeTab: ActiveTab;
  formData: Partial<UserProfile>;
  setActiveTab: Dispatch<SetStateAction<ActiveTab>>;
  avatarFile: File | null;
  setFormData: Dispatch<SetStateAction<Partial<UserProfile>>>;
  setAvatarFile: Dispatch<SetStateAction<File | null>>;
  setError: Dispatch<SetStateAction<string>>;
};

export const ContentArea = ({
  error,
  activeTab,
  formData,
  setActiveTab,
  avatarFile,
  setFormData,
  setAvatarFile,
  setError,
}: ContentAreaProps) => {
  const t = useTranslations("profile");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [savedSnapshot, setSavedSnapshot] =
    useState<Partial<UserProfile>>(formData);

  // Track whether the user manually edited the city field during this edit session
  const [isCityDirty, setIsCityDirty] = useState(false);
  const [isLocationSelected, setIsLocationSelected] = useState(true);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);

  // Auto-save draft while editing
  useEffect(() => {
    if (activeTab !== "edit" || typeof window === "undefined") return;
    try {
      localStorage.setItem(PROFILE_DRAFT_KEY, JSON.stringify(formData));
    } catch {
      // Ignore storage quota errors
    }
  }, [formData, activeTab]);

  const clearDraft = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(PROFILE_DRAFT_KEY);
    }
    setHasSavedDraft(false);
  };

  const handleRestoreDraft = () => {
    if (typeof window === "undefined") return;
    try {
      const rawDraft = localStorage.getItem(PROFILE_DRAFT_KEY);
      if (!rawDraft) return;
      const parsed = JSON.parse(rawDraft);
      setFormData((prev) => ({
        ...prev,
        ...parsed,
        contacts: {
          website: parsed.contacts?.website ?? prev.contacts?.website ?? "",
          linkedin: parsed.contacts?.linkedin ?? prev.contacts?.linkedin ?? "",
          facebook: parsed.contacts?.facebook ?? prev.contacts?.facebook ?? "",
        },
      }));
      setHasSavedDraft(false);
    } catch {
      clearDraft();
    }
  };

  const handleResetDraft = () => {
    clearDraft();
    setFormData(savedSnapshot);
    setAvatarFile(null);
    setError("");
    setLocationError("");
    setIsCityDirty(false);
    setIsLocationSelected(true);
  };

  const handleCancelEdit = () => {
    clearDraft();
    setFormData(savedSnapshot);
    setAvatarFile(null);
    setError("");
    setLocationError("");
    setIsCityDirty(false);
    setIsLocationSelected(true);
    setActiveTab("personal");
  };

  const handleOpenEdit = () => {
    setSavedSnapshot(formData);
    setIsCityDirty(false);
    setIsLocationSelected(true);
    setLocationError("");
    if (typeof window !== "undefined") {
      setHasSavedDraft(Boolean(localStorage.getItem(PROFILE_DRAFT_KEY)));
    }
    setActiveTab("edit");
  };

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (["website", "linkedin", "facebook"].includes(name)) {
      setFormData((prev: Partial<UserProfile>) => ({
        ...prev,
        contacts: {
          ...prev.contacts,
          [name]: value,
        },
      }));
    } else {
      setFormData((prev: Partial<UserProfile>) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handleLocationChange = (locationValue: LocationValue) => {
    setIsCityDirty(true);
    setFormData(
      (prev) =>
        ({
          ...prev,
          city: locationValue.address || "",
          location: {
            address: locationValue.address || "",
            lat: locationValue.lat || 0,
            lng: locationValue.lng || 0,
          },
        }) as Partial<UserProfile>,
    );
    setIsLocationSelected(
      Boolean(locationValue.lat && locationValue.lat !== 0),
    );
    setLocationError("");
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAvatarFile(e.target.files[0]);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();

    const currentLoc = (formData as { location?: LocationValue })?.location;
    const currentCityText = (currentLoc?.address || formData.city || "").trim();
    const hasValidCoords = Boolean(currentLoc?.lat && currentLoc.lat !== 0);

    // Require picking city from autocomplete dropdown only if the city was manually changed
    if (
      isCityDirty &&
      currentCityText &&
      (!isLocationSelected || !hasValidCoords)
    ) {
      setLocationError(t("error_select_city_from_list"));
      return;
    }

    setIsSaving(true);
    setError("");
    setLocationError("");
    const token = checkTokenWithStay();

    try {
      const data = await updateUserProfile(formData, token);
      const normalizedData: Partial<UserProfile> = {
        ...formData,
        ...data,
        contacts: {
          website: data?.contacts?.website ?? formData.contacts?.website ?? "",
          linkedin:
            data?.contacts?.linkedin ?? formData.contacts?.linkedin ?? "",
          facebook:
            data?.contacts?.facebook ?? formData.contacts?.facebook ?? "",
        },
      };

      setFormData(normalizedData);
      setSavedSnapshot(normalizedData);
      setIsCityDirty(false);
      clearDraft();
      setActiveTab("personal");
      onSuccess(t("saveSuccess"));
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : t("error_save_server");
      setError(message);
      onFetchError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarUpload = async () => {
    if (!avatarFile) return;
    setIsUploading(true);
    setError("");
    const token = checkTokenWithStay();

    try {
      const data = await uploadUserAvatar(avatarFile, token);
      setFormData((prev) => {
        const updated = { ...prev, avatarUrl: data.avatarUrl };
        setSavedSnapshot((snap) => ({ ...snap, avatarUrl: data.avatarUrl }));
        return updated;
      });
      setAvatarFile(null);
      onSuccess(t("avatarSuccess"));
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : t("error_save_server");
      setError(message);
      onFetchError(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="w-full bg-white border border-slate-200/80 shadow-sm rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 min-h-[420px] overflow-x-hidden">
      {/* Optional draft restore banner */}
      {hasSavedDraft && activeTab === "edit" && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 mb-5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span>{t("draft_restored")}</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="font-bold underline text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              {t("restore_draft") || "Restore"}
            </button>
            <button
              type="button"
              onClick={handleResetDraft}
              className="font-bold underline hover:text-amber-950 cursor-pointer"
            >
              {t("reset_draft")}
            </button>
          </div>
        </div>
      )}

      {/* Server / validation error banner */}
      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-2xl p-3.5 sm:p-4 mb-5"
          >
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
            <p className="text-xs sm:text-sm font-medium">{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {activeTab === "personal" && (
          <motion.div
            key="view-profile"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <ViewProfileData user={formData} onEditClick={handleOpenEdit} />
          </motion.div>
        )}

        {activeTab === "edit" && (
          <motion.div
            key="edit-profile"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <EditProfileForm
              formData={formData}
              avatarFile={avatarFile}
              isSaving={isSaving}
              isUploading={isUploading}
              locationError={locationError}
              onFormChange={handleChange}
              onLocationChange={handleLocationChange}
              onFormSubmit={handleProfileSave}
              onFileChange={handleFileChange}
              onAvatarUpload={handleAvatarUpload}
              onCancel={handleCancelEdit}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
