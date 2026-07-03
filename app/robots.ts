import { MetadataRoute } from 'next'
import { headers } from 'next/headers'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headersList = await headers()
  const hostname = headersList.get('host') || headersList.get('x-forwarded-host') || ''

  // For ductmaster.microlent.com - disallow all crawling
  if (hostname.includes('ductmaster.microlent.com')) {
    return {
      rules: [{ userAgent: '*', disallow: '/' }],
    }
  }

  // For ductarchitect.com - served via public/robots.txt
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard/',
          '/workers/',
          '/auth/',
          '/api/',
          '/super-admin/',
          '/blogger/',
          '/admin/',
          '/onboarding/',
          '/access-denied/',
          '/not-found/',
          '/error/',
          '/clear-cache/',
          '/offline/',
          '/*?*',
        ],
      },
      { userAgent: 'GPTBot', allow: '/' },
      { userAgent: 'ChatGPT-User', allow: '/' },
      { userAgent: 'Google-Extended', allow: '/' },
      { userAgent: 'CCBot', allow: '/' },
      { userAgent: 'ClaudeBot', allow: '/' },
      { userAgent: 'PerplexityBot', allow: '/' },
      { userAgent: 'Amazonbot', allow: '/' },
      { userAgent: 'Bingbot', allow: '/' },
      { userAgent: 'Applebot-Extended', allow: '/' },
      { userAgent: 'OAI-SearchBot', allow: '/' },
      { userAgent: 'Diffbot', allow: '/' },
      { userAgent: 'meta-externalagent', allow: '/' },
      { userAgent: 'AhrefsBot', disallow: '/' },
      { userAgent: 'SemrushBot', disallow: '/' },
    ],
    sitemap: 'https://ductarchitect.com/sitemap.xml',
  }
}
