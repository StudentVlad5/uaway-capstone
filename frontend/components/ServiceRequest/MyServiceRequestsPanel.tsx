"use client";

import { useEffect, useState, useCallback } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import { useLocale } from "next-intl";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Phone,
  Mail,
  MapPin,
  Euro,
  Star,
  Loader2,
  ShieldAlert,
  UserCheck,
  History,
  Briefcase,
} from "lucide-react";
import {
  getMyServiceRequests,
  respondFromCabinet,
  completeServiceRequest,
  submitServiceReview,
  updateSpecialistAvailability,
} from "@/helper/api/serviceRequestApi";

interface ClientOrderItem {
  _id: string;
  requestCode: string;
  title: string;
  description: string;
  category: string;
  status:
    | "searching"
    | "accepted"
    | "in_progress"
    | "completed"
    | "no_masters"
    | "cancelled";
  urgency: string;
  estimatedBudget?: number;
  agreedPrice?: number;
  createdAt: string;
  acceptedAt?: string;
  completedAt?: string;
  location: { address: string; city: string };
  assignedSpecialist?: {
    _id: string;
    name: Record<string, string>;
    specialistCode: string;
    phone?: string;
    email?: string;
    rating?: number;
  };
  currentOfferSpecialist?: {
    name: Record<string, string>;
    specialistCode: string;
  };
  dispatchHistory?: Array<{
    specialistCode: string;
    outcome: string;
    offeredAt: string;
    respondedAt?: string;
  }>;
  review?: {
    rating?: number;
    comment?: string;
  };
}

interface SpecialistOrderItem {
  _id: string;
  requestCode: string;
  title: string;
  description: string;
  category: string;
  status: string;
  myOutcome: "pending" | "accepted" | "completed" | "declined" | "expired";
  urgency: string;
  estimatedBudget?: number;
  createdAt: string;
  location: { address: string; city: string };
  clientContact?: {
    name: string;
    phone: string;
    preferredMessenger?: string;
  };
  myAttemptMeta?: {
    offeredAt?: string;
    respondedAt?: string;
    expiresAt?: string;
    distanceKm?: number;
  };
}

interface SpecialistProfileSummary {
  _id: string;
  specialistCode: string;
  name: Record<string, string>;
  availability?: { status: "available" | "busy" | "vacation" | "offline" };
}

export default function MyServiceRequestsPanel() {
  const locale = useLocale();
  const [activeTab, setActiveTab] = useState<"client" | "specialist">("client");
  const [specFilter, setSpecFilter] = useState<
    "all" | "pending" | "accepted" | "declined"
  >("all");

  const [asClient, setAsClient] = useState<ClientOrderItem[]>([]);
  const [asSpecialist, setAsSpecialist] = useState<SpecialistOrderItem[]>([]);
  const [specialistProfiles, setSpecialistProfiles] = useState<
    SpecialistProfileSummary[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Review form state per order ID
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});

  const loadData = useCallback(async () => {
    const token = Cookies.get("accessToken");
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      setErrorMsg(null);
      const data = await getMyServiceRequests(token);
      setAsClient(data.asClient || []);
      setAsSpecialist(data.asSpecialist || []);
      setSpecialistProfiles(data.specialistProfiles || []);

      // Auto-switch to specialist tab if user has incoming specialist requests and no client orders
      if (
        (data.asClient || []).length === 0 &&
        (data.asSpecialist || []).length > 0
      ) {
        setActiveTab("specialist");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message);
      } else {
        setErrorMsg("Failed to load service requests");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSpecialistRespond = async (
    requestId: string,
    action: "accept" | "decline",
    setBusy = false,
  ) => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    setActionLoadingId(requestId);
    try {
      await respondFromCabinet(token, requestId, {
        action,
        reason: setBusy ? "busy_on_site" : "other",
        setBusy,
      });
      await loadData();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCompleteOrder = async (requestId: string) => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    setActionLoadingId(requestId);
    try {
      await completeServiceRequest(token, requestId);
      await loadData();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReviewSubmit = async (requestId: string) => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    const draft = reviewDrafts[requestId] || { rating: 5, comment: "" };
    setActionLoadingId(requestId);
    try {
      await submitServiceReview(token, requestId, {
        rating: draft.rating,
        comment: draft.comment,
      });
      await loadData();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAvailabilityChange = async (
    specialistId: string,
    status: "available" | "busy" | "vacation",
  ) => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    setActionLoadingId(specialistId);
    try {
      await updateSpecialistAvailability(token, { specialistId, status });
      await loadData();
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredSpecialistOrders = asSpecialist.filter((item) => {
    if (specFilter === "all") return true;
    if (specFilter === "pending") return item.myOutcome === "pending";
    if (specFilter === "accepted") {
      return item.myOutcome === "accepted" || item.myOutcome === "completed";
    }
    return item.myOutcome === "declined" || item.myOutcome === "expired";
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 size={32} className="animate-spin text-ua-blue" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Role Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("client")}
            className={`px-5 py-2.5 rounded-2xl font-bold text-sm flex items-center gap-2 transition cursor-pointer ${
              activeTab === "client"
                ? "bg-ua-blue text-white shadow-md"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <UserCheck size={18} />
            <span>Мої замовлення ({asClient.length})</span>
          </button>

          {specialistProfiles.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab("specialist")}
              className={`px-5 py-2.5 rounded-2xl font-bold text-sm flex items-center gap-2 transition cursor-pointer ${
                activeTab === "specialist"
                  ? "bg-nl-red text-white shadow-md"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Briefcase size={18} />
              <span>Заявки виконавця ({asSpecialist.length})</span>
            </button>
          )}
        </div>

        {/* Specialist quick availability toggle */}
        {activeTab === "specialist" && specialistProfiles[0] && (
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-2xl border border-slate-200">
            <span className="text-xs font-bold text-slate-500">Статус:</span>
            {(["available", "busy", "vacation"] as const).map((st) => {
              const current =
                specialistProfiles[0].availability?.status || "available";
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    handleAvailabilityChange(specialistProfiles[0]._id, st)
                  }
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                    current === st
                      ? st === "available"
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-500 text-white"
                      : "text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st === "available"
                    ? "Вільний"
                    : st === "busy"
                      ? "Зайнятий"
                      : "Відпустка"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: CLIENT ORDERS & HISTORY */}
      {activeTab === "client" && (
        <div className="space-y-4">
          {asClient.length === 0 ? (
            <div className="bg-slate-50 rounded-3xl p-10 text-center text-slate-500 border border-slate-200">
              У вас ще немає створених замовлень послуг.
            </div>
          ) : (
            asClient.map((order) => {
              const specName =
                order.assignedSpecialist?.name?.[locale] ||
                order.assignedSpecialist?.name?.uk ||
                order.assignedSpecialist?.name?.en ||
                order.assignedSpecialist?.specialistCode;

              const reviewDraft = reviewDrafts[order._id] || {
                rating: 5,
                comment: "",
              };

              return (
                <div
                  key={order._id}
                  className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          {order.requestCode}
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(order.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <h3 className="text-xl font-black text-slate-900 mt-2">
                        {order.title}
                      </h3>
                    </div>

                    {/* Status Badge */}
                    <span
                      className={`px-3.5 py-1.5 rounded-full text-xs font-black uppercase ${
                        order.status === "accepted" ||
                        order.status === "in_progress"
                          ? "bg-emerald-100 text-emerald-800"
                          : order.status === "completed"
                            ? "bg-blue-100 text-blue-800"
                            : order.status === "searching"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {order.status === "searching" && "Очікує підтвердження"}
                      {(order.status === "accepted" ||
                        order.status === "in_progress") &&
                        "Прийнято виконавцем"}
                      {order.status === "completed" && "Виконано"}
                      {order.status === "no_masters" &&
                        "Вільних майстрів не знайдено"}
                      {order.status === "cancelled" && "Скасовано"}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600">{order.description}</p>

                  <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={14} className="text-ua-blue" />
                      {order.location.address}
                    </span>
                    {order.estimatedBudget && (
                      <span className="inline-flex items-center gap-1">
                        <Euro size={14} className="text-nl-red" />
                        Бюджет: €{order.estimatedBudget}
                      </span>
                    )}
                  </div>

                  {/* Assigned Specialist & Contacts (Visible only after acceptance) */}
                  {order.assignedSpecialist &&
                    ["accepted", "in_progress", "completed"].includes(
                      order.status,
                    ) && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
                        <p className="text-xs font-black uppercase text-emerald-800">
                          Виконавець: {specName} (
                          {order.assignedSpecialist.specialistCode})
                        </p>
                        <div className="flex flex-wrap gap-4 text-sm font-bold text-emerald-950">
                          {order.assignedSpecialist.phone && (
                            <a
                              href={`tel:${order.assignedSpecialist.phone}`}
                              className="inline-flex items-center gap-1.5 underline"
                            >
                              <Phone size={15} />
                              {order.assignedSpecialist.phone}
                            </a>
                          )}
                          {order.assignedSpecialist.email && (
                            <a
                              href={`mailto:${order.assignedSpecialist.email}`}
                              className="inline-flex items-center gap-1.5 underline"
                            >
                              <Mail size={15} />
                              {order.assignedSpecialist.email}
                            </a>
                          )}
                        </div>

                        {order.status !== "completed" && (
                          <div className="pt-2">
                            <button
                              type="button"
                              disabled={actionLoadingId === order._id}
                              onClick={() => handleCompleteOrder(order._id)}
                              className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 transition cursor-pointer"
                            >
                              Підтвердити виконання робіт
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Dispatch History Timeline */}
                  {order.dispatchHistory &&
                    order.dispatchHistory.length > 0 && (
                      <div className="bg-slate-50 rounded-2xl p-3.5 text-xs space-y-1.5">
                        <div className="font-bold text-slate-700 flex items-center gap-1.5">
                          <History size={14} />
                          <span>Історія призначення:</span>
                        </div>
                        {order.dispatchHistory.map((h, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between text-slate-600 pl-5"
                          >
                            <span>Кандидат {h.specialistCode}</span>
                            <span className="font-semibold">
                              {h.outcome === "accepted" && "✅ Прийняв"}
                              {h.outcome === "declined" && "❌ Відхилив"}
                              {h.outcome === "expired" && "⏰ Час вийшов"}
                              {h.outcome === "pending" && "⏳ Очікує відповіді"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Review Form after completion */}
                  {order.status === "completed" && !order.review?.rating && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-black uppercase text-amber-900">
                        Оцініть роботу виконавця
                      </p>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() =>
                              setReviewDrafts((prev) => ({
                                ...prev,
                                [order._id]: { ...reviewDraft, rating: star },
                              }))
                            }
                            className="p-1 cursor-pointer"
                          >
                            <Star
                              size={22}
                              className={
                                star <= reviewDraft.rating
                                  ? "text-amber-500 fill-amber-500"
                                  : "text-slate-300"
                              }
                            />
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Короткий відгук про якість та пунктуальність..."
                        value={reviewDraft.comment}
                        onChange={(e) =>
                          setReviewDrafts((prev) => ({
                            ...prev,
                            [order._id]: {
                              ...reviewDraft,
                              comment: e.target.value,
                            },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm"
                      />
                      <button
                        type="button"
                        disabled={actionLoadingId === order._id}
                        onClick={() => handleReviewSubmit(order._id)}
                        className="px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 transition cursor-pointer"
                      >
                        Надіслати відгук
                      </button>
                    </div>
                  )}

                  {order.review?.rating && (
                    <div className="text-xs text-slate-600 flex items-center gap-2 bg-slate-50 p-3 rounded-xl">
                      <Star
                        size={14}
                        className="text-amber-500 fill-amber-500"
                      />
                      <span className="font-bold">
                        Ваша оцінка: {order.review.rating}/5
                      </span>
                      {order.review.comment && (
                        <span>— «{order.review.comment}»</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: SPECIALIST INCOMING & HISTORY */}
      {activeTab === "specialist" && (
        <div className="space-y-4">
          {/* Sub-filters */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: `Усі (${asSpecialist.length})` },
              {
                id: "pending",
                label: `Нові (${
                  asSpecialist.filter((i) => i.myOutcome === "pending").length
                })`,
              },
              {
                id: "accepted",
                label: `Прийняті (${
                  asSpecialist.filter((i) =>
                    ["accepted", "completed"].includes(i.myOutcome),
                  ).length
                })`,
              },
              {
                id: "declined",
                label: `Відхилені / Пропущені (${
                  asSpecialist.filter((i) =>
                    ["declined", "expired"].includes(i.myOutcome),
                  ).length
                })`,
              },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() =>
                  setSpecFilter(
                    f.id as "all" | "pending" | "accepted" | "declined",
                  )
                }
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  specFilter === f.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredSpecialistOrders.length === 0 ? (
            <div className="bg-slate-50 rounded-3xl p-10 text-center text-slate-500 border border-slate-200">
              Заявок у цій категорії немає.
            </div>
          ) : (
            filteredSpecialistOrders.map((job) => {
              const isAccepted =
                job.myOutcome === "accepted" || job.myOutcome === "completed";
              const isPending = job.myOutcome === "pending";

              return (
                <div
                  key={job._id}
                  className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          {job.requestCode}
                        </span>
                        {job.myAttemptMeta?.distanceKm !== undefined && (
                          <span className="text-xs font-bold text-ua-blue">
                            ~{job.myAttemptMeta.distanceKm} км
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl font-black text-slate-900 mt-2">
                        {job.title}
                      </h3>
                    </div>

                    <span
                      className={`px-3.5 py-1.5 rounded-full text-xs font-black uppercase ${
                        isAccepted
                          ? "bg-emerald-100 text-emerald-800"
                          : isPending
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {job.myOutcome === "pending" && "Очікує вашої відповіді"}
                      {job.myOutcome === "accepted" && "Ви прийняли"}
                      {job.myOutcome === "completed" && "Завершено"}
                      {job.myOutcome === "declined" && "Ви відхилили"}
                      {job.myOutcome === "expired" && "Час відповіді вийшов"}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600">{job.description}</p>

                  <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={14} className="text-ua-blue" />
                      {job.location.address}
                    </span>
                    {job.estimatedBudget && (
                      <span className="inline-flex items-center gap-1">
                        <Euro size={14} className="text-nl-red" />
                        Орієнтовно: €{job.estimatedBudget}
                      </span>
                    )}
                  </div>

                  {/* CLIENT CONTACTS: Shown ONLY if specialist accepted */}
                  {isAccepted && job.clientContact ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
                      <p className="text-xs font-black uppercase text-emerald-800">
                        Контакти замовника: {job.clientContact.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-4">
                        <a
                          href={`tel:${job.clientContact.phone}`}
                          className="inline-flex items-center gap-2 text-base font-black text-emerald-950 underline"
                        >
                          <Phone size={16} />
                          {job.clientContact.phone}
                        </a>
                        {job.clientContact.preferredMessenger && (
                          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white text-emerald-800 border border-emerald-200 uppercase">
                            {job.clientContact.preferredMessenger}
                          </span>
                        )}
                      </div>

                      {job.myOutcome === "accepted" && (
                        <div className="pt-2">
                          <button
                            type="button"
                            disabled={actionLoadingId === job._id}
                            onClick={() => handleCompleteOrder(job._id)}
                            className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 transition cursor-pointer"
                          >
                            Позначити як виконане
                          </button>
                        </div>
                      )}
                    </div>
                  ) : isPending ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                      <p className="text-xs text-amber-900 font-medium flex items-center gap-1.5">
                        <Clock size={14} />
                        Телефон замовника відкриється одразу після прийняття
                        заявки.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={actionLoadingId === job._id}
                          onClick={() =>
                            handleSpecialistRespond(job._id, "accept")
                          }
                          className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase hover:bg-emerald-700 transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 size={16} />
                          Прийняти замовлення
                        </button>
                        <button
                          type="button"
                          disabled={actionLoadingId === job._id}
                          onClick={() =>
                            handleSpecialistRespond(job._id, "decline", false)
                          }
                          className="px-4 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <XCircle size={16} />
                          Відхилити
                        </button>
                        <button
                          type="button"
                          disabled={actionLoadingId === job._id}
                          onClick={() =>
                            handleSpecialistRespond(job._id, "decline", true)
                          }
                          className="px-4 py-2.5 bg-slate-700 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
                        >
                          На об&apos;єкті (відхилити та статус «Зайнятий»)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500 flex items-center gap-2">
                      <ShieldAlert
                        size={15}
                        className="text-slate-400 shrink-0"
                      />
                      <span>
                        Заявку відхилено або передано іншому виконавцю —
                        контактні дані замовника недоступні.
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
