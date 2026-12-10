import { NextResponse, type NextRequest } from "next/server";
import { API_FALLBACK_CSP, buildDocumentCsp, HSTS_HEADER_VALUE } from "@/lib/security/headers";

export function proxy(request: NextRequest): NextResponse {
  const trustProxy = process.env.TRUST_PROXY === "true";
  const forwardedProto = trustProxy
    ? request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    : undefined;
  const isHttps = request.nextUrl.protocol === "https:" || forwardedProto === "https";

  if (request.nextUrl.pathname.startsWith("/api/")) {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", API_FALLBACK_CSP);
    if (isHttps) {
      response.headers.set("Strict-Transport-Security", HSTS_HEADER_VALUE);
    }
    return response;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const cspHeaderValue = buildDocumentCsp({ nonce, isDev, isHttps });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", cspHeaderValue);
  requestHeaders.set("x-nonce", nonce);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", cspHeaderValue);
  if (isHttps) {
    response.headers.set("Strict-Transport-Security", HSTS_HEADER_VALUE);
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
    },
  ],
};
