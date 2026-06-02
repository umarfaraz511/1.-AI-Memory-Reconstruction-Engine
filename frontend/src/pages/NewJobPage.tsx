import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Cpu, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import type { Dataset, ReconstructionMethod } from '../types'
import clsx from 'clsx'

const methodConfigs: Record<string, { label: string; type: string; default: any; help: string }[]> = {
  mean_median: [{ label: 'Strategy', type: 'select', default: 'mean', help: 'mean or median' }],
  knn: [{ label: 'K Neighbors', type: 'number', default: 5, help: '2-20 recommended' }],
  iterative: [{ label: 'Max Iterations', type: 'number', default: 10, help: '5-20 recommended' }],
  interpolation: [{ label: 'Polynomial Order', type: 'number', default: 2, help: '1-4 recommended' }],
  forward_fill: [{ label: 'Direction', type: 'select', default: 'forward', help: 'forward or backward' }],
  constant: [{ label: 'Fill Value', type: 'text', default: '0', help: 'Value to fill missing cells' }],
}

export default function NewJobPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preselectedDataset = params.get('dataset')

  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [methods, setMethods] = useState<ReconstructionMethod[]>([])
  const [selectedDataset, setSelectedDataset] = useState(preselectedDataset || '')
  const [selectedMethod, setSelectedMethod] = useState('')
  const [jobName, setJobName] = useState('')
  const [config, setConfig] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    Promise.all([api.get('/datasets'), api.get('/jobs/methods')]).then(([d, m]) => {
      setDatasets(d.data); setMethods(m.data.methods)
    })
  }, [])

  const selectMethod = (m: ReconstructionMethod) => {
    setSelectedMethod(m.id)
    const defaults: Record<string, any> = {}
    ;(methodConfigs[m.id] || []).forEach(c => { defaults[c.label.toLowerCase().replace(/ /g, '_')] = c.default })
    setConfig(defaults)
    if (!jobName) setJobName(`${m.name} - ${new Date().toLocaleDateString()}`)
  }

  const handleSubmit = async () => {
    if (!selectedDataset || !selectedMethod || !jobName) { toast.error('Please fill all required fields'); return }
    setLoading(true)
    try {
      const res = await api.post('/jobs', { name: jobName, method: selectedMethod, config, dataset_id: parseInt(selectedDataset) })
      toast.success('Job started!')
      navigate(`/jobs/${res.data.id}`)
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed to create job') }
    setLoading(false)
  }

  const categoryColors: Record<string, string> = {
    'Statistical': 'bg-blue-50 text-blue-600 border-blue-100',
    'ML-Based': 'bg-purple-50 text-purple-600 border-purple-100',
    'AI/ML': 'bg-indigo-50 text-indigo-600 border-indigo-100',
    'Time-Series': 'bg-amber-50 text-amber-600 border-amber-100',
    'Mathematical': 'bg-emerald-50 text-emerald-600 border-emerald-100',
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl"><ArrowLeft size={18} /></button>
        <div>
          <h2 className="text-xl font-bold text-slate-900">New Reconstruction Job</h2>
          <p className="text-sm text-slate-500">Configure and launch a data reconstruction</p>
        </div>
      </div>

      {/* Step 1: Dataset */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><span className="w-6 h-6 bg-sky-500 text-white text-xs rounded-full flex items-center justify-center">1</span>Select Dataset</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {datasets.map(ds => (
            <div key={ds.id} onClick={() => setSelectedDataset(String(ds.id))}
              className={clsx('p-3 rounded-xl border cursor-pointer transition-all hover:border-sky-300', selectedDataset === String(ds.id) ? 'border-sky-500 bg-sky-50' : 'border-slate-200 hover:bg-slate-50')}>
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-800 text-sm">{ds.name}</p>
                {selectedDataset === String(ds.id) && <CheckCircle2 size={16} className="text-sky-500" />}
              </div>
              <p className="text-xs text-slate-400 mt-1">{ds.row_count.toLocaleString()} rows · {ds.missing_percentage.toFixed(1)}% missing</p>
            </div>
          ))}
        </div>
      </div>

      {/* Step 2: Method */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><span className="w-6 h-6 bg-sky-500 text-white text-xs rounded-full flex items-center justify-center">2</span>Choose Method</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {methods.map(m => (
            <div key={m.id} onClick={() => selectMethod(m)}
              className={clsx('p-4 rounded-xl border cursor-pointer transition-all', selectedMethod === m.id ? 'border-sky-500 bg-sky-50' : 'border-slate-200 hover:border-sky-200 hover:bg-slate-50')}>
              <div className="flex items-start justify-between mb-2">
                <p className="font-semibold text-slate-800 text-sm">{m.name}</p>
                {selectedMethod === m.id && <CheckCircle2 size={16} className="text-sky-500 shrink-0" />}
              </div>
              <p className="text-xs text-slate-500 mb-3 leading-relaxed">{m.description}</p>
              <div className="flex flex-wrap gap-1.5">
                <span className={clsx('text-xs px-2 py-0.5 rounded-md border', categoryColors[m.category] || 'bg-slate-50 text-slate-500 border-slate-100')}>{m.category}</span>
                <span className="badge-gray text-xs">{m.accuracy_range}</span>
                <span className="badge-blue text-xs">{m.estimated_time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Step 3: Config */}
      {selectedMethod && (
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><span className="w-6 h-6 bg-sky-500 text-white text-xs rounded-full flex items-center justify-center">3</span>Configure</h3>
          <div className="space-y-3">
            <div>
              <label className="label">Job Name *</label>
              <input value={jobName} onChange={e => setJobName(e.target.value)} className="input" placeholder="Enter job name" />
            </div>
            {(methodConfigs[selectedMethod] || []).map(c => (
              <div key={c.label}>
                <label className="label">{c.label} <span className="text-slate-400 font-normal text-xs">({c.help})</span></label>
                {c.type === 'select' ? (
                  <select value={config[c.label.toLowerCase().replace(/ /g, '_')] ?? c.default}
                    onChange={e => setConfig(p => ({ ...p, [c.label.toLowerCase().replace(/ /g, '_')]: e.target.value }))}
                    className="input">
                    {c.label === 'Strategy' ? <><option value="mean">Mean</option><option value="median">Median</option></> : null}
                    {c.label === 'Direction' ? <><option value="forward">Forward</option><option value="backward">Backward</option></> : null}
                  </select>
                ) : (
                  <input type={c.type} value={config[c.label.toLowerCase().replace(/ /g, '_')] ?? c.default}
                    onChange={e => setConfig(p => ({ ...p, [c.label.toLowerCase().replace(/ /g, '_')]: c.type === 'number' ? +e.target.value : e.target.value }))}
                    className="input" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={() => navigate(-1)} className="btn-secondary">Cancel</button>
        <button onClick={handleSubmit} disabled={loading || !selectedDataset || !selectedMethod || !jobName} className="btn-primary flex items-center gap-2">
          {loading ? <><Loader2 size={15} className="animate-spin" />Starting…</> : <><Cpu size={15} />Launch Job</>}
        </button>
      </div>
    </div>
  )
}
