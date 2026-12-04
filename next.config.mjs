const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: { serverComponentsExternalPackages: ["sharp"] },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Only the organizer scanner may use the camera. Later matching rules override earlier ones.
      {
        source: "/dashboard/events/:id/scan",
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }]
      }
    ];
  }
};

export default nextConfig;
