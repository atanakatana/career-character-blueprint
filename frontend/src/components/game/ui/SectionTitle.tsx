/** Mk42 section label (legacy-base.html sTitle): small gold caps followed by a thin rule. Renders an h2. */
export function SectionTitle({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h2 id={id} className="flex-none font-body text-xs font-bold uppercase tracking-[1.6px] text-pixel-gold">{children}</h2>
      <span aria-hidden="true" className="h-px flex-1 bg-pixel-border" />
    </div>
  )
}
