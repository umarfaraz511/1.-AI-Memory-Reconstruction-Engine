import { Menu, Bell, Search } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useLocation } from 'react-router-dom'

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/datasets': 'Datasets',
  '/jobs': 'Reconstruction Jobs',
  '/jobs/new': 'New Job',
  '/analytics': 'Analytics',
  '/profile': 'Profile',
}

export default function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { user } = useAuthStore()
  const location = useLocation()
  const title = Object.entries(pageTitles).find(([k]) => location.pathname.startsWith(k))?.[1] || 'AMRE'

  return (
    <header className="h-14 border-b border-slate-200 bg-white/80 backdrop-blur-sm flex items-center justify-between px-4 gap-4 shrink-0">
      <div className="flex items-center gap-3">
        <button onClick={onMenuClick} className="p-2 rounded-xl hover:bg-slate-100 transition-colors">
          <Menu size={18} />
        </button>
        <h1 className="text-base font-bold text-slate-900">{title}</h1>
      </div>
      <div className="flex items-center gap-2">
        <div className="hidden sm:flex items-center gap-2 bg-slate-100 rounded-xl px-3 py-2">
          <Search size={14} className="text-slate-400" />
          <input placeholder="Quick search…" className="bg-transparent text-sm outline-none w-40 text-slate-600 placeholder-slate-400" />
        </div>
        <button className="relative p-2 rounded-xl hover:bg-slate-100 transition-colors">
          <Bell size={18} className="text-slate-500" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-sky-500 rounded-full"></span>
        </button>
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold">
          {user?.full_name?.charAt(0) || 'U'}
        </div>
      </div>
    </header>
  )
}
