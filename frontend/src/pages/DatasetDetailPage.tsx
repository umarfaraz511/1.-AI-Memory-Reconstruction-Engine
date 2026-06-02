import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Cpu, Brain, AlertTriangle, Info } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import toast from 'react-hot-toast'
import api from '../utils/api'
import type { Dataset } from '../types'
import LoadingSpinner from '../components/ui/LoadingSpinner'

export default function DatasetDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [insights, setInsights] = useState<string | null>(null)
  const [loadingInsights, setLoadingInsights] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/datasets/${id}`).then(r => { setDataset(r.data); setLoading(false) }).catch(() => { toast.error('Dataset not found'); setLoading(false) })
  }, [id])

  const loadInsights = async () => {
    setLoadingInsights(true)
    try {
      const r = await api.get(`/datasets/${id}/insights`)
      setInsights(r.data.insights)
    } catch { toast.error('Could not load insights') }
    setLoadingInsights(false)
  }

  if (loading) return <LoadingSpinner />
  if (!dataset) return <div className="text-center text-slate-500 py-20">Dataset not found</div>

  const missingData = Object.entries(dataset.column_info || {})
    .filter(([, v]) => v.missing > 0)
    .sort((a, b) => b[1].missing_pct - a[1].missing_pct)
    .slice(0, 12)
    .map(([col, v]) => ({ col: col.length > 14 ? col.slice(0, 14) + '…' : col, pct: v.missing_pct, missing: v.missing }))

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors"><ArrowLeft size={18} /></button>
        <div>
          <h2 className="text-xl font-bold text-slate-900">{dataset.name}</h2>
          <p className="text-sm text-slate-500">{dataset.file_name} · {(dataset.file_size / 1024).toFixed(1)} KB</p>
        </div>
        <button onClick={() => navigate(`/jobs/new?dataset=${id}`)} className="btn-primary flex items-center gap-2 ml-auto">
          <Cpu size={15} /> Run Reconstruction
        </button>
      </div>

      {/* Overview cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ['Total Rows', dataset.row_count.toLocaleString(), 'bg-sky-50 text-sky-700'],
          ['Columns', dataset.column_count, 'bg-indigo-50 text-indigo-700'],
          ['Missing Cells', dataset.missing_count.toLocaleString(), 'bg-amber-50 text-amber-700'],
          ['Missing %', `${dataset.missing_percentage.toFixed(2)}%`, dataset.missing_percentage > 20 ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'],
        ].map(([l, v, cls]) => (
          <div key={l as string} className={`card p-4 ${cls}`}>
            <p className="text-xs font-medium opacity-70">{l}</p>
            <p className="text-2xl font-bold mt-1">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Missing values chart */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-4">Missing Values by Column</h3>
          {missingData.length === 0 ? (
            <div className="flex items-center gap-2 text-emerald-600 text-sm"><Info size={16} /> No missing values! 🎉</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={missingData} layout="vertical">
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={v => `${v}%`} />
                <YAxis type="category" dataKey="col" tick={{ fontSize: 11, fill: '#374151' }} width={90} />
                <Tooltip formatter={(v: number) => [`${v}%`, 'Missing']}
                  contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }} />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {missingData.map((_, i) => (
                    <Cell key={i} fill={_.pct > 50 ? '#f87171' : _.pct > 20 ? '#fb923c' : '#38bdf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Column types breakdown */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-4">Column Summary</h3>
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {Object.entries(dataset.column_info || {}).map(([col, info]) => (
              <div key={col} className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${info.missing > 0 ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                  <span className="text-sm text-slate-800 font-medium truncate max-w-[140px]">{col}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-slate-400 font-mono">{info.dtype}</span>
                  {info.missing > 0 && <span className="badge-yellow text-xs">{info.missing_pct.toFixed(1)}%</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stats table */}
      <div className="card overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">Descriptive Statistics</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
              <tr>
                {['Column', 'Type', 'Missing', 'Unique', 'Mean/Top', 'Std/Count'].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {Object.entries(dataset.column_info || {}).map(([col, info]) => (
                <tr key={col} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-800">{col}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{info.dtype}</td>
                  <td className="px-4 py-3">
                    <span className={info.missing > 0 ? 'badge-yellow' : 'badge-green'}>{info.missing}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{info.unique}</td>
                  <td className="px-4 py-3 text-slate-600">{info.mean?.toFixed(3) ?? (Object.keys(info.top_values || {})[0] || '—')}</td>
                  <td className="px-4 py-3 text-slate-600">{info.std?.toFixed(3) ?? (Object.values(info.top_values || {})[0]?.toString() || '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Insights */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-sky-500" />
            <h3 className="font-semibold text-slate-900">AI Insights</h3>
          </div>
          <button onClick={loadInsights} disabled={loadingInsights} className="btn-secondary text-sm py-1.5 flex items-center gap-2">
            {loadingInsights ? <><span className="animate-spin inline-block w-3 h-3 border-2 border-sky-500 border-t-transparent rounded-full" />Analyzing…</> : '✨ Generate Insights'}
          </button>
        </div>
        {insights ? (
          <div className="prose prose-sm max-w-none">
            {insights.split('\n').map((line, i) => line.trim() ? (
              <p key={i} className="text-slate-700 text-sm leading-relaxed mb-2">{line}</p>
            ) : null)}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <AlertTriangle size={14} />Click "Generate Insights" to get AI-powered analysis of your dataset using Groq LLM.
          </div>
        )}
      </div>
    </div>
  )
}
