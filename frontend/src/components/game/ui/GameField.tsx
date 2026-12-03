'use client'

import { forwardRef, useId } from 'react'
import { cn } from '@/lib/utils'

/*
 * Form fields in the Mk42 style (reluma-theme.css .r-input: 2px #3c4d67 border, dark fill, gold focus,
 * 46px tall; labels in Inter instead of 6px pixel type). Same props and a11y wiring as
 * components/ui/PixelInput / PixelTextarea / PixelSelect, so swapping them changes looks only.
 */

const field = [
  'w-full border-2 border-lq-input-line bg-pixel-bg px-3.5 py-2.5 font-body text-[15px] text-pixel-text',
  'placeholder:text-pixel-muted focus:border-pixel-gold focus:outline-none focus:ring-1 focus:ring-pixel-gold',
  'disabled:cursor-not-allowed disabled:opacity-50',
].join(' ')
const fieldError = 'border-pixel-error focus:border-pixel-error focus:ring-pixel-error'

interface Common { label: string; error?: string; hint?: string }

function Label({ id, label, count, maxCount }: { id: string; label: string; count?: number; maxCount?: number }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={id} className="font-body text-[13px] font-semibold text-lq-meta">{label}</label>
      {maxCount != null && (
        <span className={cn('font-body text-xs tabular-nums', (count ?? 0) > maxCount ? 'text-pixel-error' : 'text-lq-label')}>
          {count}/{maxCount}
        </span>
      )}
    </div>
  )
}

function Help({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) return <p id={`${id}-error`} role="alert" className="font-body text-xs font-semibold text-pixel-error">{error}</p>
  if (hint) return <p id={`${id}-hint`} className="font-body text-xs leading-relaxed text-lq-label">{hint}</p>
  return null
}

const describedBy = (id: string, error?: string, hint?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined)

export interface GameInputProps extends React.InputHTMLAttributes<HTMLInputElement>, Common { maxCount?: number }

/** Native pickers (date/time…): on a dark field the browser's default icon is black and invisible. */
const PICKER_TYPES = new Set(['date', 'time', 'datetime-local', 'month', 'week'])
// focus-within: the picker icon is its own tab stop and does not match :focus on the input itself
const pickerField = 'focus-within:border-pixel-gold focus-within:ring-1 focus-within:ring-pixel-gold [color-scheme:dark] cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-90 hover:[&::-webkit-calendar-picker-indicator]:opacity-100'

export const GameInput = forwardRef<HTMLInputElement, GameInputProps>(function GameInput(
  { label, error, hint, maxCount, className, id: idProp, value, onClick, ...rest }, ref,
) {
  const autoId = useId()
  const id = idProp ?? autoId
  const isPicker = typeof rest.type === 'string' && PICKER_TYPES.has(rest.type)
  // Date/time fields: a click anywhere in the box opens the picker (not only the small icon).
  // Typing with the keyboard still works; phones already open their native picker on tap.
  const handleClick = (e: React.MouseEvent<HTMLInputElement>) => {
    onClick?.(e)
    const el = e.currentTarget
    if (!isPicker || e.defaultPrevented || el.disabled || el.readOnly) return
    try { el.showPicker?.() } catch { /* not allowed here (e.g. inside an iframe): the icon still opens it */ }
  }
  return (
    <div className="w-full space-y-1.5">
      <Label id={id} label={label} count={typeof value === 'string' ? value.length : 0} maxCount={maxCount} />
      <input ref={ref} id={id} value={value} aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)}
        onClick={isPicker ? handleClick : onClick}
        className={cn(field, 'min-h-[46px]', isPicker && pickerField, error && fieldError, className)} {...rest} />
      <Help id={id} error={error} hint={hint} />
    </div>
  )
})

export interface GameTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, Common { maxCount?: number }

export const GameTextarea = forwardRef<HTMLTextAreaElement, GameTextareaProps>(function GameTextarea(
  { label, error, hint, maxCount, className, id: idProp, value, ...rest }, ref,
) {
  const autoId = useId()
  const id = idProp ?? autoId
  return (
    <div className="w-full space-y-1.5">
      <Label id={id} label={label} count={typeof value === 'string' ? value.length : 0} maxCount={maxCount} />
      <textarea ref={ref} id={id} value={value} aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)}
        className={cn(field, 'resize-none leading-relaxed', error && fieldError, className)} {...rest} />
      <Help id={id} error={error} hint={hint} />
    </div>
  )
})

export interface GameSelectOption { value: string; label: string }
export interface GameSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement>, Common {
  options: GameSelectOption[]
  /** Disabled first option, like PixelSelect. Pass null for none. */
  placeholder?: string | null
}

export const GameSelect = forwardRef<HTMLSelectElement, GameSelectProps>(function GameSelect(
  { label, error, hint, options, placeholder = 'Pilih…', className, id: idProp, ...rest }, ref,
) {
  const autoId = useId()
  const id = idProp ?? autoId
  return (
    <div className="w-full space-y-1.5">
      <Label id={id} label={label} />
      <div className="relative">
        <select ref={ref} id={id} aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)}
          className={cn(field, 'min-h-[46px] cursor-pointer appearance-none pr-9', error && fieldError, className)} {...rest}>
          {placeholder !== null && <option value="" disabled>{placeholder}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-lq-meta"><path d="M3 6l5 5 5-5" /></svg>
      </div>
      <Help id={id} error={error} hint={hint} />
    </div>
  )
})
