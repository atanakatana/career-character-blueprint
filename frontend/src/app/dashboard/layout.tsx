'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { isLoggedIn } from '@/lib/auth'
import { AppTopBar } from '@/components/layout/AppTopBar'

/**
 * Signed-in shell: one top bar + the page. The marketing navbar/footer (PixelLayout) are for
 * public pages only; the tracker supplies its own sidebar / tab bar below this bar.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/login')
    } else {
      setReady(true)
    }
  }, [router])

  // Wait for the auth check to avoid flashing protected content.
  if (!ready) return null

  return (
    <div className="min-h-screen flex flex-col bg-pixel-bg">
      <AppTopBar />
      <main id="main-content" tabIndex={-1} className="flex-1 w-full outline-none">
        {children}
      </main>
    </div>
  )
}
