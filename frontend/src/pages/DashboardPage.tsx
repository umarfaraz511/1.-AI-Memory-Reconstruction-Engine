import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Database, Cpu, CheckCircle2, TrendingUp, Plus, ArrowRight, Zap } from 'lucide-react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import api from '../utils/api'
import type { DashboardStats, ReconstructionJob, Dataset } from '../types'
import StatCard from '../components/ui/StatCard'
import StatusBadge from '../components/ui/StatusBadge'
import { useAuthStore } from '../store/authStore'
import { formatDistanceToNow } from 'date-fns'

export default function DashboardPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [trendData, setTrendData] = useState<any[]>([])
  const [recentJobs, setRecentJobs] = useState<ReconstructionJob[]>([])
  const [recentDatasets, setRecentDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [s, t, j, d] = await Promise.all([
          api.get('/analytics/dashboard'),
          api.get('/analytics/jobs/trend?days=14'),
          api.get('/jobs?limit=5'),
          api.get('/datasets?limit=5'),
        ])
        setStats(s.data)
        setTrendData(t.data)
        setRecentJobs(j.data)
        setRecentDatasets(d.data)
      } catch {}
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Good day, {user?.full_name?.split(' ')[0]} 👋
          </h2>
          <p className="text-slate-500 text-sm mt-0.5">Here's what's happening with your data reconstructions</p>
        </div>
        <button onClick={() => navigate('/jobs/new')} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Job
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Datasets" value={stats?.total_datasets ?? '—'} icon={Database} color="blue"
          change={stats?.datasets_this_week} changeLabel="this week" loading={loading} />
        <StatCard title="Total Jobs" value={stats?.total_jobs ?? '—'} icon={Cpu} color="purple"
          change={stats?.jobs_this_week} changeLabel="this week" loading={loading} />
        <StatCard title="Cells Reconstructed" value={stats ? stats.total_cells_reconstructed.toLocaleString() : '—'}
          icon={CheckCircle2} color="green" loading={loading} />
        <StatCard title="Avg Quality Score" value={stats ? `${stats.avg_accuracy}%` : '—'}
          icon={TrendingUp} color="orange" loading={loading} />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Jobs trend */}
        <div className="card p-5 col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-slate-900">Job Activity</h3>
              <p className="text-xs text-slate-400">Last 14 days</p>
            </div>
          </div>
          {loading ? (
            <div className="skeleton h-44 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={176}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', fontFamily: 'Syne' }} />
                <Line type="monotone" dataKey="jobs" stroke="#0ea5e9" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Quick info */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-slate-900 mb-3">Job Status Summary</h3>
            {loading ? <div className="skeleton h-24" /> : (
              <div className="space-y-3">
                {[
                  { label: 'Completed', val: stats?.completed_jobs ?? 0, color: 'bg-emerald-400' },
                  { label: 'Failed', val: stats?.failed_jobs ?? 0, color: 'bg-red-400' },
                  { label: 'Processing/Pending', val: (stats?.total_jobs ?? 0) - (stats?.completed_jobs ?? 0) - (stats?.failed_jobs ?? 0), color: 'bg-sky-400' },
                ].map(s => (
                  <div key={s.label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600">{s.label}</span>
                      <span className="font-semibold text-slate-900">{s.val}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5">
                      <div className={`${s.color} h-1.5 rounded-full transition-all duration-700`}
                        style={{ width: `${stats?.total_jobs ? (s.val / stats.total_jobs) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button onClick={() => navigate('/analytics')} className="flex items-center gap-2 text-sky-600 text-sm font-semibold mt-4 hover:gap-3 transition-all">
            Full Analytics <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Recent jobs + datasets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Jobs */}
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Recent Jobs</h3>
            <button onClick={() => navigate('/jobs')} className="text-xs text-sky-600 font-semibold hover:underline flex items-center gap-1">
              View all <ArrowRight size={12} />
            </button>
          </div>
          <div className="divide-y divide-slate-50">
            {loading ? [...Array(3)].map((_, i) => <div key={i} className="p-4 skeleton h-14 mx-4 my-2 rounded-xl" />) :
              recentJobs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">No jobs yet</div>
              ) : recentJobs.map(job => (
                <div key={job.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  onClick={() => navigate(`/jobs/${job.id}`)}>
                  <div>
                    <p className="text-sm font-semibold text-slate-800 truncate max-w-[160px]">{job.name}</p>
                    <p className="text-xs text-slate-400">{formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</p>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              ))
            }
          </div>
        </div>

        {/* Recent Datasets */}
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Recent Datasets</h3>
            <button onClick={() => navigate('/datasets')} className="text-xs text-sky-600 font-semibold hover:underline flex items-center gap-1">
              View all <ArrowRight size={12} />
            </button>
          </div>
          <div className="divide-y divide-slate-50">
            {loading ? [...Array(3)].map((_, i) => <div key={i} className="p-4 skeleton h-14 mx-4 my-2 rounded-xl" />) :
              recentDatasets.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">No datasets yet</div>
              ) : recentDatasets.map(ds => (
                <div key={ds.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  onClick={() => navigate(`/datasets/${ds.id}`)}>
                  <div>
                    <p className="text-sm font-semibold text-slate-800 truncate max-w-[160px]">{ds.name}</p>
                    <p className="text-xs text-slate-400">{ds.row_count.toLocaleString()} rows · {ds.missing_percentage.toFixed(1)}% missing</p>
                  </div>
                  <span className="badge-blue">{ds.column_count} cols</span>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="text-center text-xs text-slate-400 pb-4 flex items-center justify-center gap-4">
        <span>AMRE v1.0 · Built by Umar Faraz</span>
        <a href="https://github.com/umarfaraz511" target="_blank" rel="noopener noreferrer" className="hover:text-sky-500">GitHub</a>
        <a href="https://www.linkedin.com/in/umar-faraz-700457280" target="_blank" rel="noopener noreferrer" className="hover:text-sky-500">LinkedIn</a>
      </footer>
    </div>
  )
}
