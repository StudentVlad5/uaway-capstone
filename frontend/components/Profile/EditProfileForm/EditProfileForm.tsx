"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  Upload,
  X,
  MapPin,
  CheckCircle2,
  ShieldCheck,
  Briefcase,
  User as UserIcon,
  Archive,
  Ban,
  Globe,
} from "lucide-react";
import { UserProfile } from "@/helper/types/userData";
import Image from "next/image";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { LocationInput } from "@/components/UI/LocationAutocomplete/LocationInput";
import { LocationValue } from "@/helper/types/locationInput";
import defaultPhoto from "@/public/images/no-photo-available-icon.jpg";

interface EditProfileFormProps {
  formData: Partial<UserProfile>;
  avatarFile: File | null;
  isSaving: boolean;
  isUploading: boolean;
  locationError?: string;
  onFormChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => void;
  onLocationChange: (locationValue: LocationValue) => void;
  onFormSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onAvatarUpload: () => void;
  onCancel?: () => void;
}

export const EditProfileForm = ({
  formData,
  avatarFile,
  isSaving,
  isUploading,
  locationError,
  onFormChange,
  onLocationChange,
  onFormSubmit,
  onFileChange,
  onAvatarUpload,
  onCancel,
}: EditProfileFormProps) => {
  const t = useTranslations("profile");

  const localPreview = useMemo(() => {
    if (!avatarFile) return "";
    return URL.createObjectURL(avatarFile);
  }, [avatarFile]);

  useEffect(() => {
    if (!localPreview) return;
    return () => URL.revokeObjectURL(localPreview);
  }, [localPreview]);

  const currentLocation: LocationValue = useMemo(() => {
    const existing = (formData as { location?: LocationValue })?.location;
    return {
      address: existing?.address || formData.city || "",
      lat: existing?.lat || 0,
      lng: existing?.lng || 0,
    };
  }, [formData]);

  // Helper to reuse existing onFormChange handler for visual pill selectors
  const selectFieldValue = (name: "status" | "role", value: string) => {
    const syntheticEvent = {
      target: { name, value },
    } as React.ChangeEvent<HTMLSelectElement>;
    onFormChange(syntheticEvent);
  };

  const statusConfigs = [
    {
      value: "active",
      label: t("status_active"),
      icon: CheckCircle2,
      activeStyle:
        "border-emerald-600 bg-emerald-50/80 text-emerald-950 shadow-sm",
      iconStyle: "text-emerald-600",
    },
    {
      value: "archived",
      label: t("status_archived"),
      icon: Archive,
      activeStyle: "border-amber-600 bg-amber-50/80 text-amber-950 shadow-sm",
      iconStyle: "text-amber-600",
    },
    {
      value: "blocked",
      label: t("status_blocked"),
      icon: Ban,
      activeStyle: "border-red-600 bg-red-50/80 text-red-950 shadow-sm",
      iconStyle: "text-red-600",
    },
  ] as const;

  const roleConfigs = [
    {
      value: "user",
      label: t("role_user"),
      icon: UserIcon,
    },
    {
      value: "seller",
      label: t("role_seller"),
      icon: Briefcase,
    },
    {
      value: "admin",
      label: t("role_admin"),
      icon: ShieldCheck,
    },
  ] as const;

  return (
    <div className="w-full space-y-6 text-slate-800 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">
            {t("editTitle")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {t("edit_profile_subtitle")}
          </p>
        </div>
      </div>

      {/* Avatar Upload Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
          {t("avatarTitle")}
        </h3>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-slate-200 border-4 border-white shadow-md shrink-0">
            <Image
              fill
              sizes="80px"
              src={localPreview || formData.avatarUrl || defaultPhoto}
              alt="Avatar"
              className="object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <Input
              id="avatarFile"
              label={t("avatarLabel")}
              type="file"
              accept="image/*"
              onChange={onFileChange}
              disabled={isUploading}
              className="w-full max-w-full text-xs"
            />
            <Button
              type="button"
              onClick={onAvatarUpload}
              isLoading={isUploading}
              disabled={!avatarFile || isUploading}
              className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload size={15} />
              <span>{t("avatarButton")}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={onFormSubmit} className="space-y-6">
        {/* Personal Information Section */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 space-y-4">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
            {t("personal_info_section")}
          </h3>

          <Input
            id="email"
            label={t("email")}
            type="email"
            value={formData.email || ""}
            disabled
            readOnly
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="firstName"
              name="firstName"
              label={t("firstName")}
              type="text"
              value={formData.firstName || ""}
              onChange={onFormChange}
              disabled={isSaving}
            />
            <Input
              id="lastName"
              name="lastName"
              label={t("lastName")}
              type="text"
              value={formData.lastName || ""}
              onChange={onFormChange}
              disabled={isSaving}
            />
          </div>

          <Input
            id="phone"
            name="phone"
            label={t("phone")}
            type="tel"
            value={formData.phone || ""}
            onChange={onFormChange}
            disabled={isSaving}
          />
        </div>

        {/* Location Section (City from Autocomplete with Coordinates) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-blue-900 inline-flex items-center gap-1.5">
              <MapPin size={14} className="text-blue-600" />
              <span>{t("city")}</span>
            </span>

            {currentLocation.lat !== 0 && currentLocation.lng !== 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                <CheckCircle2 size={12} />
                <span>{t("coordinates_verified")}</span>
              </span>
            )}
          </div>

          <LocationInput
            label={t("city_autocomplete_label")}
            value={currentLocation}
            error={locationError}
            onChange={onLocationChange}
          />

          <p className="text-[11px] text-blue-700/80 leading-relaxed">
            {t("city_autocomplete_hint")}
          </p>
        </div>

        {/* Seller / Admin Socials */}
        {(formData.role === "admin" || formData.role === "seller") && (
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
              <Globe size={14} className="text-slate-400" />
              <span>{t("socials_section")}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                id="website"
                name="website"
                label={t("website")}
                type="text"
                value={formData.contacts?.website || ""}
                onChange={onFormChange}
                disabled={isSaving}
              />
              <Input
                id="facebook"
                name="facebook"
                label={t("facebook")}
                type="text"
                value={formData.contacts?.facebook || ""}
                onChange={onFormChange}
                disabled={isSaving}
              />
              <Input
                id="linkedin"
                name="linkedin"
                label={t("linkedin")}
                type="text"
                value={formData.contacts?.linkedin || ""}
                onChange={onFormChange}
                disabled={isSaving}
              />
            </div>
          </div>
        )}

        {/* Presentable Account Status & Role Cards */}
        {(formData.role === "admin" || formData.role === "seller") && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-5">
            {/* Account Status Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-black uppercase tracking-wider text-slate-500">
                {t("status")}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {statusConfigs.map((item) => {
                  const Icon = item.icon;
                  const isSelected =
                    (formData.status || "active") === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      disabled={isSaving}
                      onClick={() => selectFieldValue("status", item.value)}
                      className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer disabled:opacity-50 ${
                        isSelected
                          ? item.activeStyle
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100/70"
                      }`}
                    >
                      <Icon
                        size={17}
                        className={`shrink-0 ${
                          isSelected ? item.iconStyle : "text-slate-400"
                        }`}
                      />
                      <span className="text-xs sm:text-sm font-bold">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Account Role Selector (Admin only) */}
            {formData.role === "admin" && (
              <div className="space-y-2 pt-3 border-t border-slate-200/80">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500">
                  {t("role")}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {roleConfigs.map((item) => {
                    const Icon = item.icon;
                    const isSelected = (formData.role || "user") === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        disabled={isSaving}
                        onClick={() => selectFieldValue("role", item.value)}
                        className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer disabled:opacity-50 ${
                          isSelected
                            ? "border-blue-600 bg-blue-50/80 text-blue-950 shadow-sm"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100/70"
                        }`}
                      >
                        <Icon
                          size={17}
                          className={`shrink-0 ${
                            isSelected ? "text-blue-600" : "text-slate-400"
                          }`}
                        />
                        <span className="text-xs sm:text-sm font-bold">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons: Close without saving & Save */}
        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-2">
          {onCancel && (
            <Button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="w-full sm:w-1/3 py-3 sm:py-3.5 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X size={16} />
              <span>{t("close_without_saving")}</span>
            </Button>
          )}

          <Button
            type="submit"
            isLoading={isSaving}
            disabled={isSaving}
            className={`${
              onCancel ? "w-full sm:flex-1" : "w-full"
            } py-3 sm:py-3.5 rounded-xl text-base sm:text-lg font-extrabold shadow-blue-200 shadow-lg cursor-pointer`}
          >
            {t("saveButton")}
          </Button>
        </div>
      </form>
    </div>
  );
};
