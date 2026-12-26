"use client";

import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { Loader2 } from "lucide-react";
import { useRouter } from "@/navigation";
import { refreshUserProfile } from "@/helper/api/viewProfileData";
import { IncomingOrdersTable } from "@/components/Administration/OrdersTable/IncomingOrdersTable";

export default function OrdersDashboardPage() {
  const router = useRouter();
  const [role, setRole] = useState<"seller" | "admin" | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkRole = async () => {
      const token = Cookies.get("accessToken");
      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const data = await refreshUserProfile(token);
        if (data?.role !== "seller" && data?.role !== "admin") {
          router.push("/profile");
          return;
        }
        setRole(data.role);
      } catch {
        router.push("/login");
      } finally {
        setIsChecking(false);
      }
    };

    checkRole();
  }, [router]);

  if (isChecking || !role) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500">
        <Loader2 size={22} className="animate-spin text-blue-600" />
      </div>
    );
  }

  return <IncomingOrdersTable mode={role} />;
}
