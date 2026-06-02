import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, FileText, FileSpreadsheet, File as FilePdf, Brain, BarChart3, Loader2 } from 'lucide-react'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts'
import toast from 'react-hot-toast'
import api from '../utils/api'
import type { ReconstructionJob } from '../types'
import StatusBadge from '../components/ui/StatusBadge'
import ProgressBar from '../components/ui/ProgressBar'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { formatDistanceToNow } from 'date-fns'

export default function JobDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState<ReconstructionJob | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState<string | null>(null)

  const load = async () => {
    try { const r = await api.get(`/jobs/${id}`); setJob(r.data) }
    catch { toast.error('Job not found') }
    setLoading(false)
  }

  useEffect(() => { load() }, [id])

  useEffect(() => {
    if (!job || job.status === 'completed' || job.status === 'failed') return
    const t = setTimeout(load, 2500)
    return () => clearTimeout(t)
  }, [job])

  const download = async (type: string) => {
    setDownloading(type)
    try {
      const res = await api.get(`/jobs/${id}/export/${type}`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a'); a.href = url; a.download = `amre_job_${id}.${type === 'pdf' ? 'pdf' : type}`
      a.click(); URL.revokeObjectURL(url)
      toast.success(`${type.toUpperCase()} downloaded!`)
    } catch { toast.error(`${type.toUpperCase()} export failed`) }
    setDownloading(null)
  }

  if (loading) return <LoadingSpinner />
  if (!job) return <div className="text-center py-20 text-slate-500">Job not found</div>

  const colMetrics = job.metrics?.column_metrics || {}
  const colData = Object.entries(colMetrics)
    .filter(([, m]) => m.reconstructed > 0)
    .sort((a, b) => b[1].reconstructed - a[1].reconstructed)
    .slice(0, 10)
    .map(([col, m]) => ({ col: col.length > 14 ? col.slice(0, 14) + '…' : col, reconstructed: m.reconstructed, quality: m.quality_score }))

  const radarData = job.metrics ? [
    { metric: 'Reconstruction\nRate', value: job.metrics.reconstruction_rate },
    { metric: 'Quality\nScore', value: job.metrics.avg_quality_score },
    { metric: 'Speed', value: Math.min(100, 100 - job.metrics.duration_seconds * 2) },
    { metric: 'Coverage', value: job.metrics.cells_before > 0 ? (job.metrics.cells_reconstructed / job.metrics.cells_before) * 100 : 0 },
    { metric: 'Completeness', value: job.metrics.cells_after === 0 ? 100 : (1 - job.metrics.cells_after / job.metrics.cells_before) * 100 },
  ] : []

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 flex-wrap">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl"><ArrowLeft size={18} /></button>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-slate-900">{job.name}</h2>
          <p className="text-sm text-slate-500">Job #{job.id} · {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</p>
        </div>
        {job.status === 'completed' && (
          <div className="flex items-center gap-2">
            {[['csv', 'CSV', FileText, 'bg-emerald-500 hover:bg-emerald-600'], ['excel', 'Excel', FileSpreadsheet, 'bg-indigo-500 hover:bg-indigo-600'], ['pdf', 'PDF', FilePdf, 'bg-red-500 hover:bg-red-600']].map(([type, label, Icon, cls]) => (
              <button key={type as string} onClick={() => download(type as string)} disabled={!!downloading}
                className={`flex items-center gap-1.5 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all ${cls} disabled:opacity-60`}>
                {downloading === type ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Status card */}
      <div className="card p-5">
        <div className="flex items-center gap-4 flex-wrap">
          <StatusBadge status={job.status} />
          <div className="flex-1 min-w-48">
            <ProgressBar value={job.progress} />
            <p className="text-xs text-slate-400 mt-1">{job.progress}% complete</p>
          </div>
          {job.metrics && (
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-lg font-bold text-slate-900">{job.metrics.cells_reconstructed.toLocaleString()}</p>
                <p className="text-xs text-slate-400">Cells Rebuilt</p>
              </div>
              <div className="text-center">
                <p className={`text-lg font-bold ${job.metrics.avg_quality_score >= 80 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {job.metrics.avg_quality_score.toFixed(1)}%
                </p>
                <p className="text-xs text-slate-400">Quality Score</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-slate-900">{job.metrics.reconstruction_rate.toFixed(1)}%</p>
                <p className="text-xs text-slate-400">Rate</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-slate-900">{job.metrics.duration_seconds.toFixed(2)}s</p>
                <p className="text-xs text-slate-400">Duration</p>
              </div>
            </div>
          )}
        </div>
        {job.error_message && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">{job.error_message}</div>
        )}
      </div>

      {job.status === 'completed' && job.metrics && (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2"><BarChart3 size={16} className="text-sky-500" />Cells Reconstructed per Column</h3>
              {colData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={colData} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis type="category" dataKey="col" tick={{ fontSize: 10, fill: '#374151' }} width={100} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }} />
                    <Bar dataKey="reconstructed" radius={[0, 4, 4, 0]}>
                      {colData.map((_, i) => <Cell key={i} fill={`hsl(${200 + i * 10}, 80%, 60%)`} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-slate-400 text-sm">No data to display</p>}
            </div>

            <div className="card p-5">
              <h3 className="font-semibold text-slate-900 mb-4">Reconstruction Quality Radar</h3>
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Radar dataKey="value" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.2} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Column metrics table */}
          <div className="card overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">Column Reconstruction Details</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    {['Column', 'Missing Before', 'Reconstructed', 'Missing After', 'Quality Score'].map(h => (
                      <th key={h} className="px-4 py-3 text-left font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {Object.entries(colMetrics).map(([col, m]) => (
                    <tr key={col} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{col}</td>
                      <td className="px-4 py-3 text-slate-600">{m.missing_before}</td>
                      <td className="px-4 py-3 text-emerald-600 font-semibold">{m.reconstructed}</td>
                      <td className="px-4 py-3">{m.missing_after > 0 ? <span className="badge-yellow">{m.missing_after}</span> : <span className="badge-green">0</span>}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-slate-100 rounded-full h-1.5">
                            <div className="bg-sky-500 h-1.5 rounded-full" style={{ width: `${m.quality_score}%` }} />
                          </div>
                          <span className={`text-xs font-semibold ${m.quality_score >= 80 ? 'text-emerald-600' : m.quality_score >= 60 ? 'text-amber-600' : 'text-red-500'}`}>
                            {m.quality_score.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* AI Insights */}
      {job.ai_insights && (
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Brain size={16} className="text-sky-500" />AI Reconstruction Insights</h3>
          <div className="space-y-1.5">
            {job.ai_insights.split('\n').map((line, i) => line.trim() ? (
              <p key={i} className="text-slate-700 text-sm leading-relaxed">{line}</p>
            ) : null)}
          </div>
        </div>
      )}
    </div>
  )
}
