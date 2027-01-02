import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "./navigation";

const protectedRoutes = ["/profile", "/admin", "/orders"];
const authRoutes = ["/login", "/register"];

const intlMiddleware = createIntlMiddleware(routing);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const matchedLocale = routing.locales.find(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`),
  );
  const locale = matchedLocale ?? routing.defaultLocale;

  const cleanPathname =
    pathname.replace(
      new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`),
      "",
    ) || "/";

  const accessToken = request.cookies.get("accessToken")?.value;

  const isProtectedRoute = protectedRoutes.some((path) =>
    cleanPathname.startsWith(path),
  );
  const isAuthRoute = authRoutes.some((path) => cleanPathname.startsWith(path));

  const localePathPrefix = locale === routing.defaultLocale ? "" : `/${locale}`;

  if (isProtectedRoute && !accessToken) {
    return NextResponse.redirect(
      new URL(`${localePathPrefix}/login`, request.url),
    );
  }

  if (isAuthRoute && accessToken) {
    return NextResponse.redirect(
      new URL(`${localePathPrefix}/profile/personal`, request.url),
    );
  }

  // Explicit rewrite for defaultLocale when URL has no prefix (fixes [locale] 404 in Next.js 16 Turbopack)
  if (!matchedLocale && process.env.NODE_ENV === "development") {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/${routing.defaultLocale}${pathname === "/" ? "" : pathname}`;
    const response = NextResponse.rewrite(rewriteUrl);
    response.headers.set("x-next-intl-locale", routing.defaultLocale);
    return response;
  }

  return intlMiddleware(request);
}

export default proxy;

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};

