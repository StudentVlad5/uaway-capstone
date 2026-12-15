"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/UI/Button/Button";
import { Input } from "@/components/UI/Input/Input";
import { useTranslations } from "next-intl";
import { UserProfile } from "@/helper/types/userData";
import { editUserData } from "@/helper/api/viewUsersData";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

interface UserFormProps {
  initialData?: UserProfile;
  token?: string;
  onSaved: () => void;
  onCancel?: () => void;
}

interface UserFormState {
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  status: string;
}

export function UserForm({
  initialData,
  token,
  onSaved,
  onCancel,
}: UserFormProps) {
  const t = useTranslations("manage_users");
  const draftStorageKey = `uaway_user_draft_${initialData?._id || "new"}`;

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftRestored, setDraftRestored] = useState(false);

  const [formData, setFormData] = useState<UserFormState>(() => {
    const baseData: UserFormState = {
      firstName: initialData?.firstName || "",
      lastName: initialData?.lastName || "",
      email: initialData?.email || "",
      role: initialData?.role || "user",
      status: initialData?.status || "active",
    };

    if (typeof window !== "undefined") {
      try {
        const savedDraft = localStorage.getItem(draftStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          return { ...baseData, ...parsed };
        }
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return baseData;
  });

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
      localStorage.setItem(draftStorageKey, JSON.stringify(formData));
    } catch {
      // Ignore storage quota errors
    }
  }, [formData, draftStorageKey]);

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
      onSaved();
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.firstName.trim()) {
      newErrors.firstName = t("error_first_name_required");
    }
    if (!formData.lastName.trim()) {
      newErrors.lastName = t("error_last_name_required");
    }
    if (!formData.email.trim() || !formData.email.includes("@")) {
      newErrors.email = t("error_email_invalid");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      if (!initialData?._id || !token) return;
      const res = await editUserData(token, initialData._id, formData);
      if (res) {
        onSuccess(t("user_saved_success"));
        clearDraft();
        onSaved();
      }
    } catch (error) {
      console.error("Save error:", error);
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
      onSubmit={handleSubmit}
      className="w-full max-w-2xl mx-auto space-y-4 sm:space-y-5 p-3 sm:p-6 bg-white sm:border sm:rounded-2xl sm:shadow-xl text-gray-800 overflow-x-hidden"
    >
      {/* Local draft notification banner */}
      {draftRestored && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span>{t("draft_restored")}</span>
          <button
            type="button"
            onClick={clearDraft}
            className="font-bold underline hover:text-amber-950 cursor-pointer shrink-0"
          >
            {t("reset_draft")}
          </button>
        </div>
      )}

      {/* First Name & Last Name */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Input
            id="FirstName"
            label={`${t("First Name")} *`}
            value={formData.firstName}
            onChange={(e) => {
              setFormData({ ...formData, firstName: e.target.value });
              setErrors((prev) => ({ ...prev, firstName: "" }));
            }}
          />
          <ErrorMsg field="firstName" />
        </div>

        <div>
          <Input
            id="lastName"
            label={`${t("Last Name")} *`}
            value={formData.lastName}
            onChange={(e) => {
              setFormData({ ...formData, lastName: e.target.value });
              setErrors((prev) => ({ ...prev, lastName: "" }));
            }}
          />
          <ErrorMsg field="lastName" />
        </div>
      </div>

      {/* Email */}
      <div>
        <Input
          id="email"
          label={`${t("Email")} *`}
          type="email"
          value={formData.email}
          onChange={(e) => {
            setFormData({ ...formData, email: e.target.value });
            setErrors((prev) => ({ ...prev, email: "" }));
          }}
        />
        <ErrorMsg field="email" />
      </div>

      {/* Role & Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200">
        <div className="space-y-1">
          <label htmlFor="userRole" className="text-sm font-bold block">
            {t("Role")}
          </label>
          <select
            id="userRole"
            title="Role"
            className="w-full p-2.5 border rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
          >
            <option value="user">User</option>
            <option value="seller">Seller</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="userStatus" className="text-sm font-bold block">
            {t("Status")}
          </label>
          <select
            id="userStatus"
            title="Status"
            className="w-full p-2.5 border rounded-xl h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            value={formData.status}
            onChange={(e) =>
              setFormData({ ...formData, status: e.target.value })
            }
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </div>

      {errors.global && (
        <p className="text-red-600 text-sm font-semibold text-center">
          {errors.global}
        </p>
      )}

      {/* Action Buttons: Close without saving & Save */}
      <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-2">
        <Button
          type="button"
          onClick={handleCloseWithoutSaving}
          disabled={loading}
          className="w-full sm:w-1/3 py-3 sm:py-3.5 rounded-xl text-sm font-bold bg-slate-200 text-slate-800 hover:bg-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <X size={16} />
          <span>{t("close_without_saving")}</span>
        </Button>

        <Button
          type="submit"
          disabled={loading}
          className="w-full sm:flex-1 py-3 sm:py-3.5 rounded-xl text-base sm:text-lg font-extrabold shadow-blue-200 shadow-lg"
        >
          {loading ? `${t("Saving")}...` : t("Save Changes")}
        </Button>
      </div>
    </form>
  );
}
