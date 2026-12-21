import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  poweredByHeader: false,
  /* lets the dev server answer a browser opened on 127.0.0.1, which the visual tests use */
  allowedDevOrigins: ['127.0.0.1'],
  devIndicators: false,
  experimental: { globalNotFound: true },
  images: { unoptimized: true },
  /* the gateway code is loaded by file path at run time, so it must ship with the AI routes */
  outputFileTracingIncludes: {
    '/ai/*': ['./src/server/ai/ai-core.mjs', './src/server/ai/ai-router.mjs', './src/server/ai/ai-spec.cjs'],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
