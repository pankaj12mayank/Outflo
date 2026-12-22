/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "standalone",

  experimental: {
    // Compile only the icon/chart modules each page actually imports. This
    // keeps dev builds fast instead of pulling whole barrels into every route.
    optimizePackageImports: ["lucide-react", "framer-motion", "recharts"],
  },

  images: {
    formats: ["image/avif", "image/webp"],
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },

  async redirects() {
    return [
      { source: "/app/super-admin", destination: "/system-owner/dashboard", permanent: false },
      { source: "/app/super-admin/organizations", destination: "/system-owner/organizations", permanent: false },
      { source: "/app/super-admin/plans", destination: "/system-owner/plans", permanent: false },
      { source: "/app/super-admin/cms", destination: "/system-owner/cms", permanent: false },
      { source: "/app/super-admin/billing", destination: "/system-owner/payments", permanent: false },
      { source: "/app/super-admin/monitoring", destination: "/system-owner/dashboard", permanent: false },
      { source: "/app/super-admin/abuse", destination: "/system-owner/organizations", permanent: false },
    ];
  },
};

module.exports = nextConfig;
