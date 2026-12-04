'use client'

import { useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { PORO_SHEET } from '@/lib/game/world'

/** Idle loop of Poro's 4x4 sheet (row 0): the frame order and 3 fps come from the original prototype. */
const IDLE = [0, 0, 2, 2, 3, 0, 0, 1]

export function PoroSprite({ size }: { size: number }) {
  const reduced = usePrefersReducedMotion()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduced) { setI(0); return }
    const t = setInterval(() => setI((v) => (v + 1) % IDLE.length), 333)
    return () => clearInterval(t)
  }, [reduced])
  return (
    <div role="img" aria-label="Poro si penguin" style={{
      width: size, height: size, backgroundImage: `url(${PORO_SHEET})`, backgroundSize: '400% 400%',
      backgroundPosition: `${(IDLE[i] * 100) / 3}% 0%`, imageRendering: 'pixelated',
    }} />
  )
}
