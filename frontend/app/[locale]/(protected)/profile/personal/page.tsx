"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/navigation";
import { ActiveTab, UserProfile } from "@/helper/types/userData";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { checkToken } from "@/helper/api/checkTocken";
import { ContentArea } from "@/components/Profile/ContentArea/ContentArea";
import Cookies from "js-cookie";

export default function ProfilePage() {
  const t = useTranslations("profile");
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<ActiveTab>("personal");
  const [formData, setFormData] = useState<Partial<UserProfile>>({
    contacts: {
      website: "",
      linkedin: "",
      facebook: "",
    },
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const handleAuthError = () => {
      Cookies.remove("accessToken");
      router.push("/login");
    };

    const fetchProfile = async () => {
      setIsLoading(true);
      const token = checkToken(router);

      if (!token) {
        handleAuthError();
        return;
      }

      try {
        const data = await refreshUserProfile(token);
        if (!isMounted) return;

        if (data) {
          setFormData((prev) => ({
            ...prev,
            ...data,
            contacts: {
              website: data.contacts?.website ?? prev.contacts?.website ?? "",
              linkedin:
                data.contacts?.linkedin ?? prev.contacts?.linkedin ?? "",
              facebook:
                data.contacts?.facebook ?? prev.contacts?.facebook ?? "",
            },
          }));
        } else {
          handleAuthError();
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        if (err instanceof Error) setError(err.message);
        handleAuthError();
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchProfile();

    return () => {
      isMounted = false;
    };
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-[320px] flex flex-col items-center justify-center gap-3 p-8 bg-white rounded-3xl border border-slate-200/80 shadow-sm">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600" />
        <p className="text-sm font-semibold text-slate-500">{t("loading")}</p>
      </div>
    );
  }

  return (
    <ContentArea
      error={error}
      activeTab={activeTab}
      formData={formData}
      setActiveTab={setActiveTab}
      avatarFile={avatarFile}
      setFormData={setFormData}
      setAvatarFile={setAvatarFile}
      setError={setError}
    />
  );
}
