import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Cpu, Trash2, Eye, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import type { ReconstructionJob } from '../types'
import StatusBadge from '../components/ui/StatusBadge'
import EmptyState from '../components/ui/EmptyState'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import ProgressBar from '../components/ui/ProgressBar'
import { formatDistanceToNow } from 'date-fns'

export default function JobsPage() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<ReconstructionJob[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const load = async () => {
    setLoading(true)
    try {
      const url = statusFilter !== 'all' ? `/jobs?status=${statusFilter}` : '/jobs'
      const res = await api.get(url)
      setJobs(res.data)
    } catch { toast.error('Failed to load jobs') }
    setLoading(false)
  }

  useEffect(() => { load() }, [statusFilter])

  // Auto-refresh processing jobs
  useEffect(() => {
    const hasProcessing = jobs.some(j => j.status === 'processing' || j.status === 'pending')
    if (!hasProcessing) return
    const t = setTimeout(load, 3000)
    return () => clearTimeout(t)
  }, [jobs])

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('Delete this job?')) return
    try { await api.delete(`/jobs/${id}`); setJobs(j => j.filter(x => x.id !== id)); toast.success('Deleted') }
    catch { toast.error('Delete failed') }
  }

  const filtered = jobs.filter(j => j.name.toLowerCase().includes(search.toLowerCase()))

  const methodLabels: Record<string, string> = {
    mean_median: 'Mean/Median', mode: 'Mode', knn: 'KNN', iterative: 'MICE',
    random_forest: 'Random Forest', forward_fill: 'Forward Fill', interpolation: 'Interpolation', constant: 'Constant',
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reconstruction Jobs</h2>
          <p className="text-sm text-slate-500">{jobs.length} total jobs</p>
        </div>
        <button onClick={() => navigate('/jobs/new')} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Job
        </button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <Search size={15} className="text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search jobs…"
            className="bg-transparent text-sm outline-none w-36 text-slate-700 placeholder-slate-400" />
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
          {['all', 'completed', 'processing', 'pending', 'failed'].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${statusFilter === s ? 'bg-sky-500 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? <LoadingSpinner /> : filtered.length === 0 ? (
        <EmptyState icon={Cpu} title="No jobs yet" description="Launch a reconstruction job to start filling missing data."
          action={<button onClick={() => navigate('/jobs/new')} className="btn-primary flex items-center gap-2"><Plus size={16} />New Job</button>} />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-100">
              <tr>
                {['Job Name', 'Method', 'Progress', 'Status', 'Quality', 'Created', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map(job => (
                <tr key={job.id} onClick={() => navigate(`/jobs/${job.id}`)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer group">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800 max-w-[160px] truncate">{job.name}</p>
                    <p className="text-xs text-slate-400">ID #{job.id}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="badge-blue">{methodLabels[job.method] || job.method}</span>
                  </td>
                  <td className="px-4 py-3 w-32">
                    <ProgressBar value={job.progress} />
                    <p className="text-xs text-slate-400 mt-1">{job.progress}%</p>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={job.status} /></td>
                  <td className="px-4 py-3">
                    {job.result_summary ? (
                      <span className={`font-semibold ${job.result_summary.avg_quality_score >= 80 ? 'text-emerald-600' : job.result_summary.avg_quality_score >= 60 ? 'text-amber-600' : 'text-red-500'}`}>
                        {job.result_summary.avg_quality_score.toFixed(1)}%
                      </span>
                    ) : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      <button onClick={e => { e.stopPropagation(); navigate(`/jobs/${job.id}`) }} className="p-1.5 hover:bg-sky-50 hover:text-sky-600 rounded-lg transition-colors"><Eye size={14} /></button>
                      <button onClick={e => handleDelete(job.id, e)} className="p-1.5 hover:bg-red-50 hover:text-red-500 rounded-lg transition-colors"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
