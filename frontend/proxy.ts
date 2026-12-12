// proxy.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { locales, defaultLocale } from "./i18n";

const protectedRoutes = ["/profile", "/admin", "/orders"];
const authRoutes = ["/login", "/register"];

const intlMiddleware = createIntlMiddleware({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
});

export default function proxy(request: NextRequest) {
  // 1️⃣ СПОЧАТКУ next-intl
  const intlResponse = intlMiddleware(request);

  // Якщо next-intl зробив redirect — повертаємо одразу
  if (intlResponse) {
    const location = intlResponse.headers.get("location");
    if (location) {
      return intlResponse;
    }
  }

  // 2️⃣ ТЕПЕР можна працювати з URL
  const url = request.nextUrl;
  const pathname = url.pathname;

  // locale тепер гарантовано в URL
  const locale =
    locales.find(
      (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`),
    ) ?? defaultLocale;

  const cleanPathname =
    pathname.replace(new RegExp(`^/(${locales.join("|")})(?=/|$)`), "") || "/";

  const accessToken = request.cookies.get("accessToken")?.value;

  const isProtectedRoute = protectedRoutes.some((path) =>
    cleanPathname.startsWith(path),
  );
  const isAuthRoute = authRoutes.some((path) => cleanPathname.startsWith(path));

  // 🔒 Protected
  if (isProtectedRoute && !accessToken) {
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  // 🚪 Auth pages
  if (isAuthRoute && accessToken) {
    return NextResponse.redirect(new URL(`/${locale}/profile`, request.url));
  }

  // 3️⃣ Продовжуємо звичайний flow
  return intlResponse ?? NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
