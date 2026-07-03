/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow Cloudflare Tunnel and other dev proxies
  allowedDevOrigins: ['*.trycloudflare.com', 'trycloudflare.com'],

  // Disable powered-by header
  poweredByHeader: false,

  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    formats: ['image/webp', 'image/avif'],
    qualities: [75, 90],
    minimumCacheTTL: 31536000, // 1 year
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  // Enable experimental features for better performance
  experimental: {
    // optimizeCss: true, // Disabled temporarily due to critters dependency issue
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-icons',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-popover',
      '@radix-ui/react-tooltip',
    ],
    // Enable build caching for faster rebuilds
    webpackBuildWorker: true,
    // Limit concurrent workers to prevent OOM crash
    workerThreads: false,
    cpus: 2,
  },
  // Note: swcMinify is enabled by default in Next.js 15, no need to specify
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },
  // Turbopack configuration for Next.js 16
  turbopack: {
    // Turbopack-specific optimizations
    resolveAlias: {
      // Add any aliases if needed
    },
    rules: {
      // SVG handling for Turbopack
      '*.svg': {
        loaders: ['@svgr/webpack'],
        as: '*.js',
      },
    },
  },
  // Webpack optimizations for faster builds and reduced memory usage (fallback)
  webpack: (config, { dev, isServer }) => {
    // Optimize build performance and reduce memory usage
    if (!dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        moduleIds: 'deterministic',
        runtimeChunk: 'single',
        // Reduce memory usage during build
        minimize: true,
        splitChunks: {
          chunks: 'all',
          maxInitialRequests: 10,
          minSize: 20000,
          cacheGroups: {
            default: false,
            vendors: false,
            // Vendor chunk for node_modules
            vendor: {
              name: 'vendor',
              chunks: 'all',
              test: /node_modules/,
              priority: 20,
              reuseExistingChunk: true,
            },
            // Common chunk for shared code
            common: {
              name: 'common',
              minChunks: 2,
              chunks: 'all',
              priority: 10,
              reuseExistingChunk: true,
            },
          },
        },
      };
    }

    // Exclude heavy dependencies from server bundle if not needed
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push({
        'puppeteer': 'commonjs puppeteer',
        'canvas': 'commonjs canvas',
      });
    }

    // Reduce memory usage by limiting parallel processing
    if (!dev) {
      config.parallelism = 2; // Limit parallel processing to reduce memory usage
    }

    return config;
  },
  // Rewrite service worker path to API route for proper MIME type
  async rewrites() {
    return [
      {
        source: '/firebase-messaging-sw.js',
        destination: '/api/firebase-messaging-sw',
      },
      {
        source: '/uploads/:path*',
        destination: '/api/uploads/:path*',
      },
    ]
  },

  // Redirect www.ductarchitect.com → ductarchitect.com (permanent 301)
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.ductarchitect.com' }],
        destination: 'https://ductarchitect.com/:path*',
        permanent: true,
      },
    ]
  },

  // Add custom headers for static files and remove information disclosure headers
  async headers() {
    const isProd = process.env.NODE_ENV === 'production'

    return [
      // APK downloads
      {
        source: '/downloads/:filename*.apk',
        headers: [
          { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
          { key: 'Content-Disposition', value: 'attachment' },
          { key: 'Cache-Control', value: 'no-cache' },
        ],
      },
      {
        source: '/robots.txt',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' },
          { key: 'Content-Type', value: 'text/plain' },
          { key: 'X-Powered-By', value: '' },
          { key: 'Server', value: 'WebServer' },
        ],
      },
      {
        source: '/sitemap.xml',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' },
          { key: 'Content-Type', value: 'application/xml' },
          { key: 'X-Powered-By', value: '' },
          { key: 'Server', value: 'WebServer' },
        ],
      },

      // Security headers + no-cache default for all routes (including HTML pages).
      // This rule runs first; the static-asset rule below overrides Cache-Control
      // only for /_next/static/ in production.
      {
        source: '/(.*)',
        headers: [
          // HTML pages must always revalidate so users see new deploys immediately.
          // In production the /_next/static/ rule below overrides this for JS/CSS chunks.
          { key: 'Cache-Control', value: 'no-cache, must-revalidate' },
          { key: 'X-Powered-By', value: '' },
          { key: 'Server', value: 'WebServer' },
          { key: 'X-AspNet-Version', value: '' },
          { key: 'X-AspNetMvc-Version', value: '' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com" "https://*.razorpay.com"), usb=(), magnetometer=*, gyroscope=*, accelerometer=*',
          },
          {
            // Allow Razorpay, Google Maps, GTM, and YouTube
            key: 'Content-Security-Policy',
            value: [
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://*.razorpay.com https://maps.googleapis.com https://www.googletagmanager.com https://www.google-analytics.com https://www.google.com https://www.gstatic.com https://cdn.jsdelivr.net https://unpkg.com https://assets.apollo.io https://*.hsforms.net https://js-na2.hsforms.net https://*.hubspot.com https://*.hscollectedforms.net https://*.hs-scripts.com https://js.hsforms.net https://*.clarity.ms",
              "connect-src 'self' https://*.razorpay.com https://lumberjack.razorpay.com wss://*.razorpay.com https://api.razorpay.com https://maps.googleapis.com https://www.google-analytics.com https://www.googletagmanager.com https://www.google.com https://ipapi.co https://sentry.io https://*.sentry.io https://assets.apollo.io https://*.apollo.io https://*.hsforms.net https://js-na2.hsforms.net https://*.hubspot.com https://*.hubapi.com https://*.hscollectedforms.net https://forms.hubspot.com https://api.hubapi.com https://aplo-evnt.com https://*.aplo-evnt.com https://*.clarity.ms",
              "frame-src 'self' https://api.razorpay.com https://*.razorpay.com https://www.youtube-nocookie.com https://www.youtube.com https://www.google.com https://*.hubspot.com https://*.hsforms.net https://js-na2.hsforms.net http://js-na2.hsforms.net",
              "img-src 'self' data: blob: https://*.razorpay.com https://cdn.razorpay.com https://rzp-1415-prod-dashboard-activation.s3.amazonaws.com https://*.s3.amazonaws.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://images.unsplash.com https://www.googletagmanager.com https://www.google-analytics.com https://*.hubspot.com https://*.hsforms.net https://*.apollo.io https://track.hubspot.com https://*.clarity.ms",
              "style-src 'self' 'unsafe-inline' https://*.razorpay.com https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com https://*.razorpay.com",
              "worker-src 'self' blob:",
            ].join('; '),
          },
        ],
      },

      // Static JS/CSS chunks — immutable only in production where filenames include
      // content hashes, so a new deploy always produces new URLs.
      // In development this rule is omitted, leaving chunks at no-cache so Turbopack
      // changes are always fetched instead of served from browser cache.
      ...(isProd
        ? [
            {
              source: '/_next/static/(.*)',
              headers: [
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
              ],
            },
          ]
        : []),
    ]
  },
}

export default nextConfig
