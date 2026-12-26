import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // ── COLORS ──────────────────────────────────────────────────────────
      colors: {
        'pixel-bg':           '#10141F',
        'pixel-panel':        '#1C2434',
        'pixel-panel-hover':  '#243045',
        'pixel-gold':         '#F5C542',
        'pixel-gold-dark':    '#C4A033',
        'pixel-blue':         '#4DA6FF',
        'pixel-green':        '#5CE27A',
        'pixel-text':         '#F5F5F5',
        'pixel-muted':        '#9AA5B8',
        'pixel-border':       '#2E3B52',
        'pixel-error':        '#FF6B6B',

        // LifeQuest Mk42 neutrals (tracker only; source: _design-ref reluma-theme/mk40 css)
        'lq-side':            '#0D1220',
        'lq-inner':           '#141C2B',
        'lq-track':           '#0B111C',
        'lq-line':            '#40536F',
        'lq-alt':             '#172235',
        'lq-alt-line':        '#4D6380',
        'lq-input-line':      '#3C4D67',
        'lq-body':            '#B7C3D6',
        'lq-meta':            '#C4D0DF',
        'lq-nav':             '#C9D4E3',
        'lq-label':           '#7F8BA0',
        'lq-tab':             '#A6B5C9',
      },

      // ── FONTS ───────────────────────────────────────────────────────────
      // CSS variables injected by next/font in layout.tsx
      fontFamily: {
        pixel:  ['var(--font-pixel-glyphs)', 'var(--font-pixelify)', 'sans-serif'], // fixed glyphs first: see layout.tsx,
        press:  ['var(--font-press)',    'monospace'],
        vt:     ['var(--font-vt)',       'monospace'],
        body:   ['var(--font-inter)',    'sans-serif'],
      },

      // ── FONT SIZES ───────────────────────────────────────────────────────
      // Separate scales for pixel fonts (smaller is readable) and VT323 (large and decorative)
      fontSize: {
        'press-xs':   ['0.5rem',   { lineHeight: '1.6' }],
        'press-sm':   ['0.625rem', { lineHeight: '1.6' }],
        'press-base': ['0.75rem',  { lineHeight: '1.6' }],
        'press-lg':   ['0.875rem', { lineHeight: '1.6' }],
        'press-xl':   ['1rem',     { lineHeight: '1.6' }],
        'press-2xl':  ['1.25rem',  { lineHeight: '1.6' }],
        'vt-lg':      ['1.5rem',   { lineHeight: '1' }],
        'vt-xl':      ['2rem',     { lineHeight: '1' }],
        'vt-2xl':     ['2.5rem',   { lineHeight: '1' }],
        'vt-3xl':     ['3rem',     { lineHeight: '1' }],
        'vt-4xl':     ['4rem',     { lineHeight: '1' }],

        // Readable UI label tier (UI-01). Floor is 12px: smaller pixel type fails on phones.
        // Use with `font-pixel` (Pixelify Sans) for kickers, chips, meta and captions.
        'label':      ['0.75rem',  { lineHeight: '1.4', letterSpacing: '0.04em' }],  // 12px
        'label-lg':   ['0.875rem', { lineHeight: '1.4', letterSpacing: '0.03em' }],  // 14px
      },

      // ── TOUCH TARGETS ────────────────────────────────────────────────────
      // 40px on desktop, 44px on phones (WCAG 2.5.5 / Apple HIG).
      minHeight: { 'touch-sm': '2.5rem', 'touch': '2.75rem' },
      minWidth:  { 'touch-sm': '2.5rem', 'touch': '2.75rem' },

      // ── MOTION ───────────────────────────────────────────────────────────
      transitionDuration: { 'fast': '80ms', 'base': '160ms', 'slow': '320ms' },

      // ── LAYERS ───────────────────────────────────────────────────────────
      zIndex: { 'sheet': '30', 'nav': '40', 'toast': '60', 'modal': '70' },

      // ── SHADOWS ──────────────────────────────────────────────────────────
      boxShadow: {
        'pixel':          '4px 4px 0px rgba(0,0,0,0.6)',
        'pixel-sm':       '2px 2px 0px rgba(0,0,0,0.6)',
        'pixel-gold':     '4px 4px 0px #C4A033',
        'pixel-gold-sm':  '2px 2px 0px #C4A033',
        'pixel-blue':     '4px 4px 0px rgba(77,166,255,0.4)',
        'pixel-green':    '4px 4px 0px rgba(92,226,122,0.4)',
        'pixel-inset':    'inset 2px 2px 0px rgba(255,255,255,0.08), inset -2px -2px 0px rgba(0,0,0,0.3)',

        // LifeQuest Mk42 (tracker only)
        'lq':             '4px 4px 0 #0008, inset 2px 2px 0 #ffffff05',
        'lq-sm':          '3px 3px 0 #0008',
        'lq-gold':        '4px 4px 0 #C4A03340',
        'lq-btn':         '3px 3px 0 #C4A033',
        'lq-btn-sm':      '2px 2px 0 #C4A033',
        'lq-btn-alt':     '3px 3px 0 #080D17',
        'lq-btn-alt-sm':  '2px 2px 0 #080D17',
        'lq-btn-danger':  '3px 3px 0 #7F1D1D',
      },

      // ── ANIMATIONS ───────────────────────────────────────────────────────
      animation: {
        'pixel-blink': 'pixel-blink 1s step-end infinite',
        'pixel-float': 'pixel-float 3s ease-in-out infinite',
        'pixel-pulse': 'pixel-pulse 2s ease-in-out infinite',
        'pixel-slide-in': 'pixel-slide-in 0.3s ease-out forwards',
        'pixel-shake': 'pixel-shake 0.4s steps(5) 1',
        // Damage number: rises and fades; used as `motion-safe:` so reduced-motion users get a static number.
        'pixel-hit': 'pixel-hit 1s ease-out forwards',
        // Camp fire sparks: gated with `motion-safe:` so reduced-motion users see none.
        'camp-ember': 'camp-ember 4s linear infinite',
        'camp-glow': 'camp-glow 2.6s ease-in-out infinite',
        // LifeQuest boss arena (Mk42 reluma-world.css r-pixel-strike / r-float, reluma-theme.css r35-twinkle)
        'lq-strike':     'lq-strike .65s ease-in-out',
        'lq-dmg':        'lq-dmg 1.1s ease-out .28s both',
        'lq-mote':       'lq-mote 3.2s ease-in-out infinite',
        // Companion greeted ("Sapa"): two small hops + a pixel heart that pops and floats away (reskin-v2 addition)
        'lq-hop':        'lq-hop .7s ease-out',
        'lq-heart':      'lq-heart 1.4s ease-out forwards',
        // Companion beside the hero (Mk42 legacy-base.html paintSprites, @keyframes lq-petbob 2.4s)
        'lq-petbob':     'lq-petbob 2.4s ease-in-out infinite',
      },
      keyframes: {
        'pixel-blink': {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0' },
        },
        'pixel-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-6px)' },
        },
        'pixel-pulse': {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.6' },
        },
        'pixel-slide-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        'pixel-shake': {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-5px)' },
          '40%, 80%': { transform: 'translateX(5px)' },
        },
        'camp-glow': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '35%':      { opacity: '0.84', transform: 'scale(0.96)' },
          '60%':      { opacity: '0.95', transform: 'scale(1.02)' },
        },
        'camp-ember': {
          '0%':   { opacity: '0', transform: 'translate(0, 0)' },
          '15%':  { opacity: '0.85' },
          '100%': { opacity: '0', transform: 'translate(7px, -28px)' },
        },
        'pixel-hit': {
          '0%':   { opacity: '0', transform: 'translate(-50%, 8px)' },
          '15%':  { opacity: '1' },
          '100%': { opacity: '0', transform: 'translate(-50%, -48px)' },
        },
        'lq-strike': {
          '42%, 65%': { transform: 'translateX(var(--strike-distance, 90px))' },
          '100%':     { transform: 'translateX(0)' },
        },
        'lq-dmg': {
          '0%':   { transform: 'translateY(0)', opacity: '0' },
          '12%':  { opacity: '1' },
          '100%': { transform: 'translateY(-50px)', opacity: '0' },
        },
        'lq-mote': {
          '0%, 100%': { opacity: '0.9' },
          '50%':      { opacity: '0.28' },
        },
        // Mk42 bobs 7px on an ~80px pet; a percentage keeps the 24px sidebar pet from jumping as far.
        'lq-petbob': {
          '0%, 100%': { transform: 'translateY(0) scaleX(1)' },
          '50%':      { transform: 'translateY(-8%) scaleX(1.03)' },
        },
        'lq-hop': {
          '0%, 40%, 70%, 100%': { transform: 'translateY(0)' },
          '20%':                { transform: 'translateY(-10px)' },
          '55%':                { transform: 'translateY(-5px)' },
        },
        'lq-heart': {
          '0%':   { opacity: '0', transform: 'translateY(6px) scale(.4)' },
          '18%':  { opacity: '1', transform: 'translateY(0) scale(1.15)' },
          '30%':  { opacity: '1', transform: 'translateY(0) scale(1)' },
          '75%':  { opacity: '1', transform: 'translateY(-14px) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-22px) scale(1)' },
        },
      },
    },
  },
  plugins: [],
}

export default config
