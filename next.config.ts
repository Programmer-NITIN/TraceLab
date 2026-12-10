import type { NextConfig } from "next";
import {
  API_FALLBACK_CSP,
  STATIC_DOCUMENT_FALLBACK_CSP,
  STATIC_SECURITY_HEADERS,
} from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/api/(.*)",
        headers: [
          ...STATIC_SECURITY_HEADERS,
          {
            key: "Content-Security-Policy",
            value: API_FALLBACK_CSP,
          },
        ],
      },
      {
        source: "/((?!api/).*)",
        headers: [
          ...STATIC_SECURITY_HEADERS,
          {
            key: "Content-Security-Policy",
            value: STATIC_DOCUMENT_FALLBACK_CSP,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
