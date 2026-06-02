import clsx from 'clsx'
import { CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react'

export default function StatusBadge({ status }: { status: string }) {
  const map = {
    completed: { cls: 'badge-green', Icon: CheckCircle2, label: 'Completed' },
    failed: { cls: 'badge-red', Icon: XCircle, label: 'Failed' },
    processing: { cls: 'badge-blue', Icon: Loader2, label: 'Processing', spin: true },
    pending: { cls: 'badge-yellow', Icon: Clock, label: 'Pending' },
  }
  const cfg = map[status as keyof typeof map] || { cls: 'badge-gray', Icon: Clock, label: status }
  return (
    <span className={cfg.cls}>
      <cfg.Icon size={12} className={clsx((cfg as any).spin && 'animate-spin')} />
      {cfg.label}
    </span>
  )
}
