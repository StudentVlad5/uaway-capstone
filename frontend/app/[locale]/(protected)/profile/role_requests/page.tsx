"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/UI/Card/card";
import { DataTable } from "@/components/UI/DataTable/DataTable";
import {
  DataTableColumn,
  DataTableFilterConfig,
} from "@/helper/types/dataTable";
import { Check, X, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/navigation";
import Cookies from "js-cookie";
import { IRoleRequest } from "@/helper/types/roleRequest";
import {
  DeleteRoleRequest,
  editRoleRequests,
  getAllRoleRequests,
} from "@/helper/api/viewRolesData";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { onFetchError } from "@/lib/Messages/NotifyMessages";

export default function RoleRequestsPage() {
  const [requests, setRequests] = useState<IRoleRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const t = useTranslations("admin");
  const router = useRouter();

  // Verify admin access and fetch all role upgrade requests
  const fetchRequests = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) {
      router.push("/login");
      return;
    }

    try {
      setIsLoading(true);
      const [profile, data] = await Promise.all([
        refreshUserProfile(accessToken),
        getAllRoleRequests(accessToken),
      ]);

      if (profile?.role !== "admin") {
        router.push("/profile");
        return;
      }

      const loadedRequests = Array.isArray(data) ? data : data?.requests || [];
      setRequests(loadedRequests);
    } catch (error) {
      console.error("Failed to fetch role requests:", error);
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleAction = useCallback(
    async (id: string, status: "approved" | "rejected") => {
      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      let comment = "";
      if (status === "rejected") {
        const input = prompt(t("enter_rejection_reason"));
        if (input === null) return; // Admin cancelled prompt
        comment = input.trim();
      }

      try {
        setIsLoading(true);
        const successMsg =
          status === "approved"
            ? t("request_approved_success")
            : t("request_rejected_success");

        const res = await editRoleRequests(
          accessToken,
          id,
          status,
          comment,
          successMsg,
        );
        if (res) {
          fetchRequests();
        }
      } catch (error) {
        console.error("Failed to update role request:", error);
        onFetchError(t("error_update_request"));
      } finally {
        setIsLoading(false);
      }
    },
    [t, fetchRequests],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      if (!confirm(t("Are you sure you want to delete this request?"))) return;

      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      try {
        setIsLoading(true);
        const res = await DeleteRoleRequest(
          accessToken,
          id,
          t("request_deleted_success"),
        );
        if (res) {
          fetchRequests();
        }
      } catch (error) {
        console.error("Failed to delete role request:", error);
        onFetchError(t("error_delete_request"));
      } finally {
        setIsLoading(false);
      }
    },
    [t, fetchRequests],
  );

  const columns: DataTableColumn<IRoleRequest>[] = useMemo(
    () => [
      {
        key: "user",
        header: t("User"),
        sortValue: (req) =>
          `${req.userId?.firstName || ""} ${req.userId?.lastName || ""}`.trim(),
        searchValue: (req) =>
          `${req.userId?.firstName || ""} ${req.userId?.lastName || ""} ${req.userId?.email || ""}`,
        render: (req) => (
          <div>
            <div className="font-semibold text-slate-900">
              {`${req.userId?.firstName || ""} ${req.userId?.lastName || ""}`.trim() ||
                "-"}
            </div>
            {req.userId?.email && (
              <div className="text-xs text-slate-500 break-all">
                {req.userId.email}
              </div>
            )}
          </div>
        ),
      },
      {
        key: "requestedRole",
        header: t("Requested Role"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (req) => req.requestedRole || "",
        searchValue: (req) => req.requestedRole || "",
        render: (req) => (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold uppercase">
            {req.requestedRole || "-"}
          </span>
        ),
      },
      {
        key: "status",
        header: t("Status"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (req) => req.status || "",
        render: (req) => {
          const status = req.status || "pending";
          const statusClass =
            status === "approved"
              ? "bg-emerald-50 text-emerald-700"
              : status === "rejected"
                ? "bg-red-50 text-red-700"
                : "bg-amber-50 text-amber-800";

          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${statusClass}`}
            >
              {status}
            </span>
          );
        },
      },
      {
        key: "actions",
        header: t("Actions"),
        headerClassName: "text-center w-20",
        className: "text-center align-middle w-20",
        render: (req) => (
          <div className="inline-flex items-center justify-center gap-1.5">
            {req.status === "pending" ? (
              <>
                <button
                  type="button"
                  onClick={() => handleAction(req._id, "approved")}
                  disabled={isLoading}
                  title={t("Approve")}
                  aria-label={t("Approve")}
                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
                >
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(req._id, "rejected")}
                  disabled={isLoading}
                  title={t("Reject")}
                  aria-label={t("Reject")}
                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
                >
                  <X size={14} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleDelete(req._id)}
                disabled={isLoading}
                title={t("Delete Request")}
                aria-label={t("Delete Request")}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ),
      },
    ],
    [t, isLoading, handleAction, handleDelete],
  );

  // Dropdown filters inside DataTable filter bar
  const tableFilters: DataTableFilterConfig<IRoleRequest>[] = useMemo(
    () => [
      {
        key: "status",
        label: t("Status"),
        options: [
          { value: "pending", label: "Pending" },
          { value: "approved", label: "Approved" },
          { value: "rejected", label: "Rejected" },
        ],
        predicate: (row, selected) => (row.status || "pending") === selected,
      },
      {
        key: "requestedRole",
        label: t("Requested Role"),
        options: [
          { value: "seller", label: "Seller" },
          { value: "admin", label: "Admin" },
        ],
        predicate: (row, selected) => row.requestedRole === selected,
      },
    ],
    [t],
  );

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
      <Card>
        <CardContent className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-slate-900">
              {t("Role Upgrade Requests")}: {requests.length}
            </h1>
          </div>

          <DataTable
            data={requests}
            columns={columns}
            rowKey={(row) => row._id || String(Math.random())}
            isLoading={isLoading}
            defaultPageSize={15}
            filters={tableFilters}
            searchPlaceholder={t("search_requests_placeholder")}
          />
        </CardContent>
      </Card>
    </div>
  );
}
