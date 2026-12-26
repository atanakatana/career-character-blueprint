import type { Metadata, Viewport } from 'next'
import { Pixelify_Sans, Press_Start_2P, VT323, Inter } from 'next/font/google'
import localFont from 'next/font/local'
import './globals.css'

// ─── PIXEL FONTS ────────────────────────────────────────────────────────────
const pixelifySans = Pixelify_Sans({
  subsets: ['latin'],
  variable: '--font-pixelify',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

// Clearer 0-9, B and C for Pixelify Sans, whose own 5 reads as S or 8, B as G and C as O. Comes first in `font-pixel`
// (tailwind.config.ts); every other character still comes from Pixelify. No fallback face: it would cover those too.
const pixelGlyphs = localFont({
  src: './fonts/pixel-glyphs.woff2', // built by fonts/build_pixel_glyphs.py
  variable: '--font-pixel-glyphs',
  weight: '400 700',
  display: 'swap',
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0030-0039, U+0042-0043' }],
})

const pressStart2P = Press_Start_2P({
  subsets: ['latin'],
  variable: '--font-press',
  weight: '400',
  display: 'swap',
})

const vt323 = VT323({
  subsets: ['latin'],
  variable: '--font-vt',
  weight: '400',
  display: 'swap',
})

// ─── BODY FONT ──────────────────────────────────────────────────────────────
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

// ─── METADATA ───────────────────────────────────────────────────────────────
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost'

const DESCRIPTION =
  'Discover your personalized career path through AI-powered guidance ' +
  'combining MBTI, Human Design, and career psychology. Get your Career Blueprint delivered to your inbox.'

// Colours the phone's browser bar to match the app. `viewportFit: 'cover'` is deliberately not set:
// it would draw under the notch in landscape and need left/right inset padding everywhere.
export const viewport: Viewport = {
  themeColor: '#10141F',
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: {
    default:  'Character Career Blueprint',
    template: '%s | Character Career Blueprint',
  },
  description: DESCRIPTION,
  keywords:    ['career', 'MBTI', 'Human Design', 'AI', 'career blueprint', 'karier', 'kepribadian'],

  openGraph: {
    title:       'Character Career Blueprint',
    description: DESCRIPTION,
    url:         '/',
    siteName:    'Character Career Blueprint',
    type:        'website',
    locale:      'id_ID',
    images: [{
      url:    '/opengraph-image',
      width:  1200,
      height: 630,
      alt:    'Character Career Blueprint — Discover Your Career Identity',
    }],
  },

  twitter: {
    card:        'summary_large_image',
    title:       'Character Career Blueprint',
    description: DESCRIPTION,
    images:      ['/opengraph-image'],
  },

  robots: {
    index:  true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
}

// ─── ROOT LAYOUT ────────────────────────────────────────────────────────────
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`
        ${pixelGlyphs.variable}
        ${pixelifySans.variable}
        ${pressStart2P.variable}
        ${vt323.variable}
        ${inter.variable}
      `}
    >
      <body className="bg-pixel-bg text-pixel-text font-body antialiased min-h-screen overflow-x-clip">
        {children}
      </body>
    </html>
  )
}
