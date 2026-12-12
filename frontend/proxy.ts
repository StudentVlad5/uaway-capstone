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
  const intlResponse = intlMiddleware(request);

  // Return immediately if next-intl issued a redirect
  if (intlResponse && intlResponse.headers.get("location")) {
    return intlResponse;
  }

  const { pathname } = request.nextUrl;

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

  if (isProtectedRoute && !accessToken) {
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  if (isAuthRoute && accessToken) {
    return NextResponse.redirect(new URL(`/${locale}/profile`, request.url));
  }

  return intlResponse ?? NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
