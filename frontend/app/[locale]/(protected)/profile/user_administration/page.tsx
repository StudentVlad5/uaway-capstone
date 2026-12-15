"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/UI/Card/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/UI/Dialog/dialog";
import { DataTable } from "@/components/UI/DataTable/DataTable";
import {
  DataTableColumn,
  DataTableFilterConfig,
} from "@/helper/types/dataTable";
import { UserForm } from "@/components/Administration/UserForm/UserForm";
import Cookies from "js-cookie";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/navigation";
import { UserProfile } from "@/helper/types/userData";
import { DeleteUserData, getAllUsers } from "@/helper/api/viewUsersData";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { onFetchError, onSuccess } from "@/lib/Messages/NotifyMessages";

export default function UsersAdministrationPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const t = useTranslations("manage_users");
  const router = useRouter();
  const token = Cookies.get("accessToken");

  // Fetch admin profile & full list of users for DataTable
  const fetchUsers = useCallback(async () => {
    const accessToken = Cookies.get("accessToken");
    if (!accessToken) {
      router.push("/login");
      return;
    }

    try {
      setIsLoading(true);
      const [profile, firstPageData] = await Promise.all([
        refreshUserProfile(accessToken),
        getAllUsers(accessToken, 1, ""),
      ]);

      if (profile?.role !== "admin") {
        router.push("/profile");
        return;
      }

      let allUsers: UserProfile[] = firstPageData?.users || [];
      const pagesCount = Number(firstPageData?.totalPages || 1);

      // Load remaining pages if backend paginates getAllUsers
      if (pagesCount > 1) {
        const restPromises = Array.from({ length: pagesCount - 1 }, (_, i) =>
          getAllUsers(accessToken, i + 2, ""),
        );
        const restResponses = await Promise.all(restPromises);
        restResponses.forEach((res) => {
          if (Array.isArray(res?.users)) {
            allUsers = [...allUsers, ...res.users];
          }
        });
      }

      setUsers(allUsers);
      setTotalUsers(firstPageData?.total ?? allUsers.length);
    } catch (error) {
      console.error("Failed to fetch users:", error);
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openEdit = (user: UserProfile) => {
    setEditingUser(user);
    setModalOpen(true);
  };

  const handleCloseWithoutSaving = () => {
    setModalOpen(false);
    setEditingUser(null);
  };

  const deleteUser = useCallback(
    async (id?: string) => {
      if (!id || !confirm(t("Are you sure?"))) return;
      const accessToken = Cookies.get("accessToken");
      if (!accessToken) return;

      try {
        await DeleteUserData(accessToken, id);
        setUsers((prev) => prev.filter((u) => u._id !== id));
        setTotalUsers((prev) => Math.max(0, prev - 1));
        onSuccess(t("user_deleted_success"));
      } catch (error) {
        console.error("Delete failed:", error);
        onFetchError(t("error_delete_user"));
      }
    },
    [t],
  );

  const columns: DataTableColumn<UserProfile>[] = useMemo(
    () => [
      {
        key: "fullName",
        header: t("Full Name"),
        sortValue: (u) =>
          u.fullName || `${u.firstName || ""} ${u.lastName || ""}`.trim(),
        searchValue: (u) =>
          `${u.fullName || ""} ${u.firstName || ""} ${u.lastName || ""}`,
        render: (u) => (
          <div className="font-semibold text-slate-900">
            {u.fullName ||
              `${u.firstName || ""} ${u.lastName || ""}`.trim() ||
              "—"}
          </div>
        ),
      },
      {
        key: "email",
        header: t("Email"),
        sortValue: (u) => u.email || "",
        searchValue: (u) => u.email || "",
        render: (u) => (
          <span className="text-xs sm:text-sm text-slate-600 break-all">
            {u.email || "—"}
          </span>
        ),
      },
      {
        key: "role",
        header: t("Role"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (u) => u.role || "",
        render: (u) => {
          const role = u.role || "user";
          const badgeClass =
            role === "admin"
              ? "bg-purple-50 text-purple-700"
              : role === "seller"
                ? "bg-blue-50 text-blue-700"
                : "bg-slate-100 text-slate-700";

          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${badgeClass}`}
            >
              {role}
            </span>
          );
        },
      },
      {
        key: "status",
        header: t("Status"),
        headerClassName: "text-center",
        className: "text-center whitespace-nowrap",
        sortValue: (u) => u.status || "",
        render: (u) => {
          const status = u.status || "active";
          const statusClass =
            status === "active"
              ? "bg-emerald-50 text-emerald-700"
              : status === "blocked"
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
        headerClassName: "text-center w-14",
        className: "text-center align-middle w-14",
        render: (user) => (
          <div className="inline-flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => openEdit(user)}
              disabled={isLoading}
              title={t("Edit")}
              aria-label={t("Edit")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteUser(user._id)}
              disabled={isLoading}
              title={t("Delete")}
              aria-label={t("Delete")}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-red-50 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [t, isLoading, deleteUser],
  );

  // Dropdown filters inside DataTable filter bar
  const tableFilters: DataTableFilterConfig<UserProfile>[] = useMemo(
    () => [
      {
        key: "role",
        label: t("Role"),
        options: [
          { value: "user", label: "User" },
          { value: "seller", label: "Seller" },
          { value: "admin", label: "Admin" },
        ],
        predicate: (row, selected) => (row.role || "user") === selected,
      },
      {
        key: "status",
        label: t("Status"),
        options: [
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
          { value: "blocked", label: "Blocked" },
        ],
        predicate: (row, selected) => (row.status || "active") === selected,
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
              {t("Users Management")}: {totalUsers}
            </h1>
          </div>

          <DataTable
            data={users}
            columns={columns}
            rowKey={(row) => row._id || String(Math.random())}
            isLoading={isLoading}
            defaultPageSize={15}
            filters={tableFilters}
            searchPlaceholder={`${t("Search users")}...`}
          />
        </CardContent>
      </Card>

      {/* Edit User Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={setModalOpen}
        closeOnOverlayClick={false}
      >
        <DialogContent className="w-[95vw] sm:w-full max-w-2xl max-h-[92dvh] p-3 sm:p-6 flex flex-col">
          <DialogHeader
            className="shrink-0"
            onClose={handleCloseWithoutSaving}
            closeTitle={t("close_without_saving")}
          >
            <DialogTitle>{t("Edit User Information")}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-1 sm:pr-2">
            {editingUser && (
              <UserForm
                key={editingUser._id || "edit-user"}
                initialData={editingUser}
                token={token}
                onCancel={handleCloseWithoutSaving}
                onSaved={() => {
                  setModalOpen(false);
                  setEditingUser(null);
                  fetchUsers();
                }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
