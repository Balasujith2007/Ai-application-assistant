import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gzip all responses
  compress: true,
  // Remove X-Powered-By header for security
  poweredByHeader: false,

  // Pin Turbopack's project root to this directory so it does not walk up the
  // filesystem and pick up an unrelated `package-lock.json` in a parent folder.
  // `__dirname` resolves to this config file's directory (the project root).
  turbopack: {
    root: __dirname,
  },

  serverExternalPackages: ['tesseract.js'],

  experimental: {
    optimizePackageImports: [
      'recharts',
      'framer-motion',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-progress',
      '@radix-ui/react-tabs',
      '@radix-ui/react-accordion',
      '@radix-ui/react-alert-dialog',
      '@radix-ui/react-popover',
    ],
  },

  // HTTP response headers for caching + security
  async headers() {
    return [
      ...(process.env.NODE_ENV === 'production'
        ? [
            {
              // Cache static assets aggressively (JS/CSS chunks) in production only
              source: '/_next/static/:path*',
              headers: [
                {
                  key: 'Cache-Control',
                  value: 'public, max-age=31536000, immutable',
                },
              ],
            },
          ]
        : []),
      {
        // Prevent caching of all dynamic API routes across all browsers
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, proxy-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
        ],
      },
      {
        // Security headers for all pages
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';" },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=(), payment=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
