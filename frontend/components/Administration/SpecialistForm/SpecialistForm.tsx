"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { ISpecialist } from "@/helper/types/specialist";
import { ICategory } from "@/helper/types/category";
import { Input } from "@/components/UI/Input/Input";
import { Textarea } from "@/components/UI/Textarea/textarea";
import { Button } from "@/components/UI/Button/Button";
import { SPECIALIST_LANGUAGES } from "@/helper/CONST";
import { SPECIALIST_LANGS, useSpecialistForm } from "./useSpecialistForm";
import { CompanyDetailsSection } from "./CompanyDetailsSection";
import { MediaUploadSection } from "./MediaUploadSection";
import { CategoriesAndLocationSection } from "./CategoriesAndLocationSection";

const ErrorMsg = ({ message }: { message?: string }) => (
  <AnimatePresence mode="wait">
    {message && (
      <motion.p
        initial={{ height: 0, opacity: 0, y: -5 }}
        animate={{ height: "auto", opacity: 1, y: 0 }}
        exit={{ height: 0, opacity: 0 }}
        className="text-red-500 text-xs mt-1 font-medium"
      >
        {message}
      </motion.p>
    )}
  </AnimatePresence>
);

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
  const {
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
  } = useSpecialistForm({ specialist, category, token, onSaved, onCancel });

  return (
    <div className="w-full max-w-3xl mx-auto space-y-4 sm:space-y-6 p-3 sm:p-6 bg-white sm:border sm:rounded-2xl sm:shadow-xl text-gray-800 overflow-x-hidden">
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

      <CompanyDetailsSection form={form} setForm={setForm} />

      {/* Language Tabs */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span className="font-bold uppercase">{t("translation_header")}</span>
          <span>
            {t("filled_count")}:{" "}
            {SPECIALIST_LANGS.filter((l) => isLangComplete(l)).length} /{" "}
            {SPECIALIST_LANGS.length}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2 p-1 bg-gray-100 rounded-xl">
          {SPECIALIST_LANGS.map((l) => {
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

        <ErrorMsg message={errors.langs} />
      </div>

      <MediaUploadSection
        avatarPreview={avatarPreview}
        portfolioPreviews={portfolioPreviews}
        onAvatarChange={(file) => {
          setAvatar(file);
          setAvatarPreview(URL.createObjectURL(file));
        }}
        onPortfolioChange={(files) => {
          setPortfolioFiles(files);
          setPortfolioPreviews(files.map((f) => URL.createObjectURL(f)));
        }}
      />

      {/* Main information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <Input
            id="name"
            label={`${t("Full name")} (${activeLang.toUpperCase()}) *`}
            value={form.name?.[activeLang] || ""}
            error={errors.name}
            onChange={(e) =>
              setForm({
                ...form,
                name: { ...form.name!, [activeLang]: e.target.value },
              })
            }
          />
        </div>

        <Input
          id="specialty"
          label={`${t("Specialty")} (${activeLang.toUpperCase()}) *`}
          value={form.specialty?.[activeLang] || ""}
          error={errors.specialty}
          onChange={(e) =>
            setForm({
              ...form,
              specialty: { ...form.specialty!, [activeLang]: e.target.value },
            })
          }
        />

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

        <div className="md:col-span-2">
          <Textarea
            id="description"
            title="description"
            label={`${t("Profile description")} (${activeLang.toUpperCase()}) *`}
            error={errors.description}
            className="min-h-[100px]"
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
        </div>

        <Input
          id="email"
          label="Email"
          type="email"
          value={form.email}
          error={errors.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />

        <Input
          id="phone"
          label={t("Phone")}
          value={form.phone}
          error={errors.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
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
        <Input
          id="minOrder"
          label={t("order")}
          type="number"
          min="0"
          placeholder={t("min_order_placeholder")}
          value={form.minOrder}
          error={errors.minOrder}
          onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
        />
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

      <CategoriesAndLocationSection
        form={form}
        setForm={setForm}
        category={category}
        locale={locale}
        categoryInput={categoryInput}
        setCategoryInput={setCategoryInput}
        toggleSecondaryCategory={toggleSecondaryCategory}
        setIsLocationSelected={setIsLocationSelected}
        errors={errors}
        setErrors={setErrors}
      />

      {/* Languages */}
      <div className="flex flex-wrap justify-around gap-3 py-3 border-t">
        <h6>{t("My languages")}</h6>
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
        <h6>{t("IsActive")}</h6>
        <label
          htmlFor="isActive"
          className="flex items-center gap-2 cursor-pointer text-xs font-bold"
        >
          <input
            type="checkbox"
            id="isActive"
            checked={form.isActive}
            onChange={() => setForm({ ...form, isActive: !form.isActive })}
          />
          isActive
        </label>
      </div>

      {errors.global && (
        <p className="text-red-600 text-sm font-semibold text-center">
          {errors.global}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={handleCloseWithoutSaving}
          disabled={isLoading}
          className="sm:w-1/3 py-4 text-sm font-bold"
        >
          <X size={16} />
          <span>{t("Close without saving")}</span>
        </Button>

        <Button
          type="button"
          variant="primary"
          isLoading={isLoading}
          disabled={isLoading || !isLocationSelected}
          onClick={save}
          className="sm:flex-1 py-4 text-lg font-extrabold shadow-blue-200 shadow-lg"
        >
          {t("Save changes")}
        </Button>
      </div>
    </div>
  );
};
