import { useEffect, useState } from 'react'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts'
import api from '../utils/api'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const COLORS = ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

export default function AnalyticsPage() {
  const [trend, setTrend] = useState<any[]>([])
  const [methods, setMethods] = useState<any[]>([])
  const [quality, setQuality] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/analytics/jobs/trend?days=30'),
      api.get('/analytics/methods/distribution'),
      api.get('/analytics/quality/trend'),
    ]).then(([t, m, q]) => { setTrend(t.data); setMethods(m.data); setQuality(q.data) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Analytics</h2>
        <p className="text-sm text-slate-500">Performance insights across all reconstruction jobs</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Job trend */}
        <div className="card p-5 col-span-2">
          <h3 className="font-semibold text-slate-900 mb-1">Job Activity — Last 30 Days</h3>
          <p className="text-xs text-slate-400 mb-4">Daily reconstruction job count</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }} />
              <Bar dataKey="jobs" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Method distribution */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-1">Method Distribution</h3>
          <p className="text-xs text-slate-400 mb-4">Most-used reconstruction methods</p>
          {methods.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-slate-400 text-sm">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={methods} dataKey="count" nameKey="method" cx="50%" cy="50%" outerRadius={80} label={({ method, percent }) => `${method} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {methods.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Quality trend */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-1">Quality Score Trend</h3>
          <p className="text-xs text-slate-400 mb-4">Reconstruction quality over recent jobs</p>
          {quality.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-slate-400 text-sm">No completed jobs yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={quality}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={v => `${v}%`} />
                <Tooltip formatter={(v: number) => [`${v.toFixed(1)}%`, 'Quality']}
                  contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }} />
                <Line type="monotone" dataKey="quality" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Method comparison table */}
      {methods.length > 0 && (
        <div className="card overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Method Usage Summary</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Method</th>
                <th className="px-4 py-3 text-left">Jobs Run</th>
                <th className="px-4 py-3 text-left">Usage Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {methods.sort((a, b) => b.count - a.count).map((m, i) => {
                const total = methods.reduce((s, x) => s + x.count, 0)
                return (
                  <tr key={m.method} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{m.method}</td>
                    <td className="px-4 py-3 text-slate-600">{m.count}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-slate-100 rounded-full h-1.5">
                          <div className="h-1.5 rounded-full" style={{ width: `${(m.count / total) * 100}%`, backgroundColor: COLORS[i % COLORS.length] }} />
                        </div>
                        <span className="text-xs text-slate-500">{((m.count / total) * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <footer className="text-center text-xs text-slate-400 pb-4 flex items-center justify-center gap-4">
        <span>AMRE Analytics · Umar Faraz</span>
        <a href="https://github.com/umarfaraz511" target="_blank" rel="noopener noreferrer" className="hover:text-sky-500">GitHub</a>
        <a href="https://www.linkedin.com/in/umar-faraz-700457280" target="_blank" rel="noopener noreferrer" className="hover:text-sky-500">LinkedIn</a>
      </footer>
    </div>
  )
}
