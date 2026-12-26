"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Cookies from "js-cookie";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronDown, Menu, X } from "lucide-react";
import { UserProfile } from "@/helper/types/userData";
import { Link, useRouter } from "@/navigation";
import {
  IconAddProduct,
  IconFavorites,
  IconLogout,
  IconNews,
  IconOrders,
  IconPersonal,
  IconSpecialist,
  IconAddEvent,
  IconCategories,
  IconActivateEvent,
  IconAddBusiness,
  IconShieldCheck,
  IconUsers,
  IconServices,
  IconProducts,
} from "@/helper/images/icon";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { checkToken } from "@/helper/api/checkTocken";
import api from "@/helper/api/axios";
import { useState, useEffect, useMemo, ReactNode } from "react";
import defaultPhoto from "@/public/images/no-photo-available-icon.jpg";

interface NavItem {
  href: string;
  matchPath: string;
  label: string;
  icon: ReactNode;
}

interface NavGroup {
  id: string;
  title?: string;
  items: NavItem[];
}

export const Sidebar = () => {
  const t = useTranslations("profile");
  const router = useRouter();
  const pathname = usePathname();

  const [formData, setFormData] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Desktop collapse state (persisted in localStorage)
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  // Mobile accordion open/close state (pushes content down in normal document flow)
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("uaway_sidebar_collapsed");
      if (saved === "true") {
        setIsDesktopCollapsed(true);
      }
    }
  }, []);

  const toggleDesktopCollapse = () => {
    setIsDesktopCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("uaway_sidebar_collapsed", String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    const fetchProfile = async () => {
      const token = checkToken(router);
      if (!token) return;

      try {
        const data = await refreshUserProfile(token);
        if (data) {
          setFormData(data);
        } else {
          throw new Error("No data");
        }
      } catch (err) {
        console.error("Layout fetch error:", err);
        Cookies.remove("accessToken");
        router.push("/login");
      } finally {
        setIsLoading(false);
      }
    };

    if (!formData) fetchProfile();
  }, [formData, router]);

  // Close mobile menu automatically when navigating to another page
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    const token = Cookies.get("accessToken");
    if (token) {
      try {
        await api.post("/auth/logout");
      } catch (error) {
        console.error("Failed to notify backend of logout:", error);
      }
    }
    Cookies.remove("accessToken");
    router.push("/login");
    router.refresh();
  };

  const isActive = (path: string) => pathname.includes(path);

  const navGroups: NavGroup[] = useMemo(() => {
    const role = formData?.role;
    const isSellerOrAdmin = role === "seller" || role === "admin";
    const isAdmin = role === "admin";

    const groups: NavGroup[] = [
      {
        id: "account",
        title: t("group_account"),
        items: [
          {
            href: "/profile/personal",
            matchPath: "/personal",
            label: t("sidebarPersonal"),
            icon: <IconPersonal />,
          },
          {
            href: "/profile/favorites",
            matchPath: "/favorites",
            label: t("sidebarFavorites"),
            icon: <IconFavorites />,
          },
          {
            href: "/profile/my_orders",
            matchPath: "/my_orders",
            label: t("sidebarOrders"),
            icon: <IconOrders />,
          },
          {
            href: "/profile/add_business",
            matchPath: "/add_business",
            label: t("sidebarAddBusiness"),
            icon: <IconAddBusiness />,
          },
        ],
      },
    ];

    if (isSellerOrAdmin) {
      groups.push({
        id: "management",
        title: t("management"),
        items: [
          {
            href: "/profile/add_product",
            matchPath: "/add_product",
            label: t("add_product"),
            icon: <IconAddProduct />,
          },
          {
            href: "/profile/add_specialist",
            matchPath: "/add_specialist",
            label: t("add_specialist"),
            icon: <IconSpecialist />,
          },
          {
            href: "/profile/add_event",
            matchPath: "/add_event",
            label: t("add_event"),
            icon: <IconAddEvent />,
          },
          {
            href: "/profile/activate_events",
            matchPath: "/activate_events",
            label: t("activate_event"),
            icon: <IconActivateEvent />,
          },
          {
            href: "/profile/orders",
            matchPath: "/profile/orders",
            label: t("incoming_orders"),
            icon: <IconOrders />,
          },
          {
            href: "/profile/tickets",
            matchPath: "/profile/tickets",
            label: t("ticket_orders"),
            icon: <IconOrders />,
          },
        ],
      });

      groups.push({
        id: "categories",
        title: t("group_categories"),
        items: [
          {
            href: "/profile/add_category_for_news",
            matchPath: "/add_category_for_news",
            label: t("add_category_for_news"),
            icon: <IconCategories />,
          },
          {
            href: "/profile/add_category_for_service",
            matchPath: "/add_category_for_service",
            label: t("add_service_category"),
            icon: <IconServices />,
          },
          {
            href: "/profile/add_category_for_product",
            matchPath: "/add_category_for_product",
            label: t("add_product_category"),
            icon: <IconProducts />,
          },
        ],
      });
    }

    if (isAdmin) {
      groups.push({
        id: "admin",
        title: t("group_administration"),
        items: [
          {
            href: "/profile/add_news",
            matchPath: "/add_news",
            label: t("add_news"),
            icon: <IconNews />,
          },
          {
            href: "/profile/user_administration",
            matchPath: "/user_administration",
            label: t("user_administration"),
            icon: <IconUsers />,
          },
          {
            href: "/profile/role_requests",
            matchPath: "/role_requests",
            label: t("role_requests"),
            icon: <IconShieldCheck />,
          },
          // {
          //   href: "/admin/orders",
          //   matchPath: "/admin/orders",
          //   label: t("admin_all_orders"),
          //   icon: <IconOrders />,
          // },
          // {
          //   href: "/admin/tickets",
          //   matchPath: "/admin/tickets",
          //   label: t("admin_all_tickets"),
          //   icon: <IconOrders />,
          // },
        ],
      });
    }

    return groups;
  }, [formData?.role, t]);

  if (isLoading) {
    return (
      <aside className="w-full md:w-64 p-4 bg-white border border-slate-100 rounded-3xl shadow-sm shrink-0">
        <div className="flex flex-col items-center gap-3 py-6 animate-pulse">
          <div className="w-16 h-16 rounded-full bg-slate-200" />
          <div className="w-32 h-4 rounded bg-slate-200" />
          <div className="w-20 h-3 rounded bg-slate-100" />
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`w-full shrink-0 bg-white border border-slate-200/80 shadow-sm rounded-3xl transition-all duration-300 ease-in-out relative z-10 md:sticky md:top-24 md:h-fit ${
        isDesktopCollapsed ? "md:w-[84px]" : "md:w-72"
      }`}
    >
      {/* Desktop Collapse / Expand Toggle Button */}
      <button
        type="button"
        onClick={toggleDesktopCollapse}
        title={isDesktopCollapsed ? t("expand_sidebar") : t("collapse_sidebar")}
        aria-label={
          isDesktopCollapsed ? t("expand_sidebar") : t("collapse_sidebar")
        }
        className="hidden md:flex items-center justify-center w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-300 shadow-sm absolute -right-3.5 top-8 transition-colors cursor-pointer z-20"
      >
        {isDesktopCollapsed ? (
          <ChevronRight size={15} />
        ) : (
          <ChevronLeft size={15} />
        )}
      </button>

      {/* Mobile Header Bar (compact profile + accordion toggle) */}
      <div className="flex md:hidden items-center justify-between gap-3 p-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-11 h-11 shrink-0">
            <Image
              fill
              src={formData?.avatarUrl || defaultPhoto}
              alt={formData?.fullName || t("welcome")}
              sizes="44px"
              className="rounded-full object-cover bg-slate-100 border-2 border-white shadow-sm"
            />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-slate-900 truncate">
              {formData?.fullName || t("welcome")}
            </h3>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
              {formData?.role}
            </span>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsMobileOpen((prev) => !prev)}
          aria-expanded={isMobileOpen}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          {isMobileOpen ? <X size={16} /> : <Menu size={16} />}
          <span>{isMobileOpen ? t("hide_menu") : t("open_menu")}</span>
          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${
              isMobileOpen ? "rotate-180" : ""
            }`}
          />
        </motion.button>
      </div>

      {/* Desktop User Profile Header */}
      <div
        className={`hidden md:flex flex-col items-center text-center border-b border-slate-100 transition-all duration-300 ${
          isDesktopCollapsed ? "p-3.5" : "p-6"
        }`}
      >
        <div
          className={`relative transition-all duration-300 ${
            isDesktopCollapsed ? "w-12 h-12" : "w-20 h-20 mb-3"
          }`}
        >
          <Image
            fill
            src={formData?.avatarUrl || defaultPhoto}
            alt={formData?.fullName || t("welcome")}
            loading="eager"
            sizes="80px"
            className="rounded-full object-cover bg-slate-100 border-4 border-white shadow-md"
          />
        </div>

        {!isDesktopCollapsed && (
          <div className="w-full overflow-hidden">
            <h3 className="font-black text-slate-900 leading-tight truncate">
              {formData?.fullName || t("welcome")}
            </h3>
            <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] uppercase tracking-widest font-extrabold">
              {formData?.role}
            </span>
          </div>
        )}
      </div>

      {/* Navigation Content: collapsible accordion on mobile, always visible on desktop */}
      <div
        className={`${
          isMobileOpen ? "block border-t border-slate-100" : "hidden"
        } md:block`}
      >
        <nav
          className={`flex flex-col justify-between transition-all duration-300 ${
            isDesktopCollapsed ? "p-3.5 md:p-2.5" : "p-3.5 sm:p-4"
          }`}
        >
          <div className="space-y-4">
            {navGroups.map((group, groupIndex) => (
              <div
                key={group.id}
                className={
                  groupIndex > 0 ? "pt-3 border-t border-slate-100" : ""
                }
              >
                {group.title && (
                  <div
                    className={`px-3 pb-1.5 text-[10px] font-black text-slate-400 uppercase tracking-[1.5px] ${
                      isDesktopCollapsed ? "md:hidden" : ""
                    }`}
                  >
                    {group.title}
                  </div>
                )}

                <div className="space-y-1">
                  {group.items.map((item) => {
                    const active = isActive(item.matchPath);
                    return (
                      <motion.div
                        key={item.href}
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{
                          type: "spring",
                          stiffness: 450,
                          damping: 30,
                        }}
                      >
                        <Link
                          href={item.href}
                          title={isDesktopCollapsed ? item.label : undefined}
                          className={`relative flex items-center rounded-xl text-sm font-bold transition-colors duration-200 group ${
                            isDesktopCollapsed
                              ? "gap-3 px-3 py-2.5 md:justify-center md:p-3"
                              : "gap-3 px-3 py-2.5"
                          } ${
                            active
                              ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                              : "text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                          }`}
                        >
                          <span
                            className={`shrink-0 transition-transform duration-200 ${
                              active
                                ? "text-white scale-105"
                                : "text-slate-400 group-hover:text-blue-600 group-hover:scale-105"
                            }`}
                          >
                            {item.icon}
                          </span>

                          <span
                            className={`truncate ${
                              isDesktopCollapsed ? "md:hidden" : ""
                            }`}
                          >
                            {item.label}
                          </span>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Logout Button */}
          <div className="mt-5 pt-3 border-t border-slate-100">
            <motion.button
              type="button"
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleLogout}
              title={isDesktopCollapsed ? t("logout") : undefined}
              className={`flex items-center w-full rounded-xl text-sm font-bold text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors duration-200 cursor-pointer ${
                isDesktopCollapsed
                  ? "gap-3 px-3 py-2.5 md:justify-center md:p-3"
                  : "gap-3 px-3 py-2.5"
              }`}
            >
              <IconLogout />
              <span className={isDesktopCollapsed ? "md:hidden" : ""}>
                {t("logout")}
              </span>
            </motion.button>
          </div>
        </nav>
      </div>
    </aside>
  );
};
