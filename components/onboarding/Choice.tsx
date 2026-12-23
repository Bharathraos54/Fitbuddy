type Props = {
  type: 'radio' | 'checkbox'
  name: string
  checked: boolean
  onChange: () => void
  label: string
  detail?: string
  badge?: string
  /** Compact, centred text for short options side by side. */
  compact?: boolean
}

export default function Choice({ type, name, checked, onChange, label, detail, badge, compact }: Props) {
  return (
    <label
      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border bg-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 ${
        compact ? 'justify-center px-1 py-2 text-center text-sm' : 'px-4 py-3'
      } ${checked ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line'}`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className={compact ? 'sr-only' : 'size-5 shrink-0 accent-accent'}
      />
      <span className={compact ? '' : 'flex-1'}>
        <span className="block font-semibold">{label}</span>
        {detail && <span className="mt-0.5 block text-sm text-muted">{detail}</span>}
        {badge && <span className="block text-xs font-medium text-accent">{badge}</span>}
      </span>
    </label>
  )
}
