const INPUT = 'mt-1 min-h-12 w-full rounded-xl border border-line bg-white px-4 text-base focus:outline-3 focus:outline-blue-600'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string
  hint?: string
  onChange: (value: string) => void
}

export default function Field({ label, hint, onChange, ...input }: Props) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input {...input} onChange={e => onChange(e.target.value)} className={INPUT} />
      {hint && <span className="mt-1 block font-normal text-muted">{hint}</span>}
    </label>
  )
}

export function ErrorText({ children }: { children: string }) {
  return children ? <p role="alert" className="text-sm font-semibold text-red-700">{children}</p> : null
}
