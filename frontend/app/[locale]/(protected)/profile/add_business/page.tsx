"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { Briefcase, ShieldCheck, CheckCircle2, ArrowLeft } from "lucide-react";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { createRoleRequests } from "@/helper/api/viewRolesData";
import { useRouter } from "@/navigation";
import { checkToken } from "@/helper/api/checkTocken";
import { Button } from "@/components/UI/Button/Button";

interface RoleRequestFormProps {
  currentUserRole: string;
}

const RoleRequestForm = ({ currentUserRole }: RoleRequestFormProps) => {
  const t = useTranslations("profile");
  const router = useRouter();

  const isAlreadySeller = currentUserRole === "seller";

  const [requestedRole, setRequestedRole] = useState<"seller" | "admin">(
    isAlreadySeller ? "admin" : "seller",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  if (currentUserRole === "admin") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = checkToken(router);
    if (!token) return;

    setIsSubmitting(true);
    try {
      const data = await createRoleRequests(
        token,
        requestedRole,
        t("requestSentSuccessfully"),
      );
      if (data) {
        setIsSuccess(true);
      }
    } catch (error) {
      if (error instanceof Error) {
        onFetchError(error.message);
      } else {
        onFetchError(t("failedToSendRequest"));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/80 text-slate-800">
      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
          {t("upgradeAccount")}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {t("upgrade_account_subtitle")}
        </p>
      </div>

      <AnimatePresence mode="wait">
        {!isSuccess ? (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                {t("selectDesiredRole")}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {/* Seller / Specialist Role Card */}
                <button
                  type="button"
                  disabled={isAlreadySeller}
                  onClick={() => setRequestedRole("seller")}
                  className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                    isAlreadySeller
                      ? "border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed opacity-60"
                      : requestedRole === "seller"
                        ? "border-blue-600 bg-blue-50/70 text-blue-950 shadow-sm cursor-pointer"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  }`}
                >
                  <Briefcase
                    size={20}
                    className={`mt-0.5 shrink-0 ${
                      requestedRole === "seller" && !isAlreadySeller
                        ? "text-blue-600"
                        : "text-slate-400"
                    }`}
                  />
                  <div>
                    <div className="font-bold text-sm">{t("roleSeller")}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {isAlreadySeller
                        ? t("role_already_active")
                        : t("role_seller_short")}
                    </div>
                  </div>
                </button>

                {/* Admin Role Card */}
                <button
                  type="button"
                  onClick={() => setRequestedRole("admin")}
                  className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    requestedRole === "admin"
                      ? "border-blue-600 bg-blue-50/70 text-blue-950 shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <ShieldCheck
                    size={20}
                    className={`mt-0.5 shrink-0 ${
                      requestedRole === "admin"
                        ? "text-blue-600"
                        : "text-slate-400"
                    }`}
                  />
                  <div>
                    <div className="font-bold text-sm">{t("roleAdmin")}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {t("role_admin_short")}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Detailed Role Description Box */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm text-slate-600 leading-relaxed">
              {requestedRole === "seller"
                ? t("sellerDescription")
                : t("adminDescription")}
            </div>

            {/* Submit Action */}
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 sm:py-4 rounded-xl text-base sm:text-lg font-extrabold shadow-blue-200 shadow-lg cursor-pointer"
            >
              {isSubmitting ? `${t("sending")}...` : t("submitRequest")}
            </Button>
          </motion.form>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8 sm:py-10 space-y-5"
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9 sm:w-11 sm:h-11" />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="text-xl font-black text-slate-900">
                {t("thankYou")}
              </h3>
              <p className="text-sm text-slate-600">
                {t("requestUnderReview")}
              </p>
            </div>

            <div className="pt-2">
              <Button
                type="button"
                onClick={() => router.push("/profile/personal")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold cursor-pointer"
              >
                <ArrowLeft size={16} />
                <span>{t("back_to_profile")}</span>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default RoleRequestForm;
