"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

interface MediaUploadSectionProps {
  avatarPreview: string;
  portfolioPreviews: string[];
  onAvatarChange: (file: File) => void;
  onPortfolioChange: (files: File[]) => void;
}

export function MediaUploadSection({
  avatarPreview,
  portfolioPreviews,
  onAvatarChange,
  onPortfolioChange,
}: MediaUploadSectionProps) {
  const t = useTranslations("add_specialist");

  return (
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
              if (file) onAvatarChange(file);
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
            onPortfolioChange(Array.from(e.target.files || []));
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
  );
}
