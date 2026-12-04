import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * Teach tailwind-merge our custom font-size tokens (tailwind.config.ts). Without this,
 * `text-label` / `text-press-sm` are read as *colours* and silently cancel a real
 * colour class such as `text-pixel-gold` when both are passed to cn().
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{
        text: [
          'label', 'label-lg',
          'press-xs', 'press-sm', 'press-base', 'press-lg', 'press-xl', 'press-2xl',
          'vt-lg', 'vt-xl', 'vt-2xl', 'vt-3xl', 'vt-4xl',
        ],
      }],
    },
  },
})

/**
 * Merge Tailwind classes safely, resolving conflicts.
 * Use this for all conditional className logic.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
