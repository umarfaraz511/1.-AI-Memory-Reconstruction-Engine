import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { Upload, Search, Trash2, Eye, Database, Plus, FileText, X, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import type { Dataset } from '../types'
import EmptyState from '../components/ui/EmptyState'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { formatDistanceToNow } from 'date-fns'

export default function DatasetsPage() {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadName, setUploadName] = useState('')
  const [uploadDesc, setUploadDesc] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const load = async (q = '') => {
    setLoading(true)
    try {
      const res = await api.get(`/datasets${q ? `?search=${q}` : ''}`)
      setDatasets(res.data)
    } catch { toast.error('Failed to load datasets') }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const onDrop = useCallback((files: File[]) => {
    if (files[0]) { setSelectedFile(files[0]); if (!uploadName) setUploadName(files[0].name.replace(/\.[^/.]+$/, '')) }
  }, [uploadName])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.xls'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/json': ['.json'] }, maxFiles: 1,
  })

  const handleUpload = async () => {
    if (!selectedFile || !uploadName) { toast.error('Please select a file and enter a name'); return }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', selectedFile)
      fd.append('name', uploadName)
      if (uploadDesc) fd.append('description', uploadDesc)
      await api.post('/datasets/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Dataset uploaded!')
      setShowUpload(false); setSelectedFile(null); setUploadName(''); setUploadDesc('')
      load()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Upload failed')
    }
    setUploading(false)
  }

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('Delete this dataset?')) return
    try { await api.delete(`/datasets/${id}`); setDatasets(d => d.filter(x => x.id !== id)); toast.success('Deleted') }
    catch { toast.error('Delete failed') }
  }

  const filtered = datasets.filter(d => d.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Datasets</h2>
          <p className="text-sm text-slate-500">{datasets.length} datasets in your workspace</p>
        </div>
        <button onClick={() => setShowUpload(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Upload Dataset
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 max-w-xs">
        <Search size={15} className="text-slate-400" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search datasets…"
          className="bg-transparent text-sm outline-none flex-1 text-slate-700 placeholder-slate-400" />
      </div>

      {/* Upload modal */}
      {showUpload && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-slide-up">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">Upload Dataset</h3>
              <button onClick={() => { setShowUpload(false); setSelectedFile(null) }} className="p-2 hover:bg-slate-100 rounded-xl"><X size={16} /></button>
            </div>
            <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors mb-4 ${isDragActive ? 'border-sky-400 bg-sky-50' : 'border-slate-200 hover:border-sky-300 hover:bg-slate-50'}`}>
              <input {...getInputProps()} />
              <Upload size={28} className="mx-auto mb-2 text-slate-400" />
              {selectedFile ? (
                <div>
                  <p className="font-semibold text-slate-800">{selectedFile.name}</p>
                  <p className="text-xs text-slate-400">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                </div>
              ) : (
                <div>
                  <p className="text-slate-600 text-sm font-medium">Drop file here or click to browse</p>
                  <p className="text-xs text-slate-400 mt-1">CSV, Excel, JSON supported</p>
                </div>
              )}
            </div>
            <div className="space-y-3 mb-5">
              <div>
                <label className="label">Dataset Name *</label>
                <input value={uploadName} onChange={e => setUploadName(e.target.value)} className="input" placeholder="My Dataset" />
              </div>
              <div>
                <label className="label">Description (optional)</label>
                <input value={uploadDesc} onChange={e => setUploadDesc(e.target.value)} className="input" placeholder="Brief description" />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setShowUpload(false); setSelectedFile(null) }} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleUpload} disabled={uploading || !selectedFile} className="btn-primary flex-1">
                {uploading ? <><Loader2 size={15} className="animate-spin inline mr-2" />Uploading…</> : 'Upload'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grid */}
      {loading ? <LoadingSpinner /> :
        filtered.length === 0 ? (
          <EmptyState icon={Database} title="No datasets yet" description="Upload your first dataset to start reconstructing missing data."
            action={<button onClick={() => setShowUpload(true)} className="btn-primary flex items-center gap-2"><Plus size={16} />Upload Dataset</button>} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(ds => (
              <div key={ds.id} className="card-hover p-5 cursor-pointer group" onClick={() => navigate(`/datasets/${ds.id}`)}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-sky-50 rounded-xl flex items-center justify-center">
                      <FileText size={18} className="text-sky-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm line-clamp-1">{ds.name}</h3>
                      <p className="text-xs text-slate-400">{ds.file_name}</p>
                    </div>
                  </div>
                  <button onClick={e => handleDelete(ds.id, e)} className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-500 transition-all">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {[['Rows', ds.row_count.toLocaleString()], ['Columns', ds.column_count], ['Missing', `${ds.missing_percentage.toFixed(1)}%`], ['Size', `${(ds.file_size / 1024).toFixed(1)} KB`]].map(([l, v]) => (
                    <div key={l} className="bg-slate-50 rounded-lg px-2.5 py-2">
                      <p className="text-xs text-slate-400">{l}</p>
                      <p className="text-sm font-semibold text-slate-800">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-400">{formatDistanceToNow(new Date(ds.created_at), { addSuffix: true })}</p>
                  <span className="flex items-center gap-1 text-xs text-sky-600 font-semibold group-hover:gap-2 transition-all"><Eye size={12} />View</span>
                </div>
              </div>
            ))}
          </div>
        )
      }
    </div>
  )
}
