import { Loader2 } from 'lucide-react'
export default function LoadingSpinner({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-400">
      <Loader2 size={20} className="animate-spin" />
      <span className="text-sm font-medium">{text}</span>
    </div>
  )
}
