import { NextResponse, type NextRequest } from "next/server";

/**
 * Sends a Content Security Policy with a new nonce for each request. Next.js
 * reads the nonce from the request header and adds it to its own scripts, so
 * every page has to render per request. The layout reads cookies, which
 * already makes that so.
 */
export function proxy(request: NextRequest) {
  // StackBlitz adds its own scripts to the page, so its preview has no policy.
  if (process.versions.webcontainer) return NextResponse.next();

  const isDev = process.env.NODE_ENV === "development";
  const nonce = btoa(crypto.randomUUID());
  const policy = [
    "default-src 'self'",
    // React uses eval for better error stacks in development only.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // DataTable sets its column widths with style attributes.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
