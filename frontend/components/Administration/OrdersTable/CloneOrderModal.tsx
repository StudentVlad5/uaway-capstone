"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { Button } from "@/components/UI/Button/Button";
import { Input } from "@/components/UI/Input/Input";
import {
  cloneServiceRequestToSpecialist,
  searchSpecialistsForClone,
} from "@/helper/api/cabinetOrdersApi";
import type {
  ServiceRequestItem,
  SpecialistRef,
} from "@/helper/types/ordersTable";

interface CloneOrderModalProps {
  target: ServiceRequestItem | null;
  onClose: () => void;
  onCloned: () => Promise<void>;
}

export function CloneOrderModal({
  target,
  onClose,
  onCloned,
}: CloneOrderModalProps) {
  const t = useTranslations("incomingOrders");
  const locale = useLocale();

  const [specialistQuery, setSpecialistQuery] = useState("");
  const [specialistOptions, setSpecialistOptions] = useState<SpecialistRef[]>(
    [],
  );
  const [isSearchingSpecs, setIsSearchingSpecs] = useState(false);
  const [newSpecialistId, setNewSpecialistId] = useState("");
  const [cancelOriginal, setCancelOriginal] = useState(true);
  const [isCloning, setIsCloning] = useState(false);

  useEffect(() => {
    if (!target) return;
    setNewSpecialistId("");
    setSpecialistQuery("");
    setCancelOriginal(true);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      setIsSearchingSpecs(true);
      try {
        const data = await searchSpecialistsForClone(specialistQuery.trim());
        if (!cancelled) {
          setSpecialistOptions(data.items || []);
        }
      } catch {
        if (!cancelled) {
          setSpecialistOptions([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearchingSpecs(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [target, specialistQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || !newSpecialistId.trim()) return;

    setIsCloning(true);
    try {
      await cloneServiceRequestToSpecialist(target._id, {
        targetSpecialistId: newSpecialistId.trim(),
        cancelOriginal,
      });
      onClose();
      await onCloned();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.message || t("cloneError"));
      } else {
        alert(t("cloneError"));
      }
    } finally {
      setIsCloning(false);
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-black text-slate-900">
            {target ? t("cloneModalTitle", { code: target.requestCode }) : ""}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Input
              id="clone-specialist-search"
              label={t("cloneSpecialistSearchLabel")}
              type="text"
              value={specialistQuery}
              onChange={(e) => setSpecialistQuery(e.target.value)}
              placeholder={t("cloneSpecialistSearchPlaceholder")}
            />

            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
              {isSearchingSpecs ? (
                <div className="p-3 text-xs text-slate-500 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  {t("loading")}
                </div>
              ) : specialistOptions.length === 0 ? (
                <div className="p-3 text-xs text-slate-500">{t("empty")}</div>
              ) : (
                specialistOptions.map((spec) => {
                  const displayName =
                    spec.name?.[locale] ||
                    spec.name?.uk ||
                    spec.name?.en ||
                    spec.email;
                  const selected = newSpecialistId === spec._id;
                  return (
                    <button
                      key={spec._id}
                      type="button"
                      onClick={() => setNewSpecialistId(spec._id)}
                      className={`w-full text-left px-3 py-2 text-xs transition cursor-pointer ${
                        selected
                          ? "bg-blue-50 border-l-4 border-blue-600"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-bold text-slate-900">
                        {displayName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {spec.specialistCode}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={cancelOriginal}
              onChange={(e) => setCancelOriginal(e.target.checked)}
            />
            {t("cloneCancelOriginal")}
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cloneCancelBtn")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isCloning}
              disabled={!newSpecialistId}
            >
              {isCloning ? t("cloneSubmitting") : t("cloneSubmitBtn")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
