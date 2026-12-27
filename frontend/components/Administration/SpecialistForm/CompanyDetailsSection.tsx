"use client";

import { Building2, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/UI/Input/Input";
import type { ISpecialist } from "@/helper/types/specialist";

interface CompanyDetailsSectionProps {
  form: Partial<ISpecialist>;
  setForm: React.Dispatch<React.SetStateAction<Partial<ISpecialist>>>;
}

export function CompanyDetailsSection({
  form,
  setForm,
}: CompanyDetailsSectionProps) {
  const t = useTranslations("add_specialist");

  return (
    <div className="space-y-4">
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
    </div>
  );
}
