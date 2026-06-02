import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Database, Cpu, BarChart3, User, LogOut, Zap, X, Github, Linkedin } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import clsx from 'clsx'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/datasets', icon: Database, label: 'Datasets' },
  { to: '/jobs', icon: Cpu, label: 'Reconstruction Jobs' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/profile', icon: User, label: 'Profile' },
]

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 bg-black/40 z-20 lg:hidden" onClick={onClose} />
      )}

      <aside className={clsx(
        'fixed lg:relative z-30 h-full flex flex-col bg-white border-r border-slate-200 transition-all duration-300 ease-in-out',
        open ? 'w-64' : 'w-0 lg:w-16 overflow-hidden'
      )}>
        {/* Logo */}
        <div className="flex items-center justify-between px-4 py-5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-8 h-8 bg-gradient-to-br from-sky-500 to-indigo-600 rounded-xl flex items-center justify-center shrink-0">
              <Zap size={16} className="text-white" />
            </div>
            {open && (
              <div className="overflow-hidden">
                <p className="text-sm font-bold text-slate-900 leading-tight">FARAZE</p>
                <p className="text-[10px] text-slate-400 leading-tight">Memory Engine</p>
              </div>
            )}
          </div>
          {open && (
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 lg:hidden">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto overflow-x-hidden">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              clsx(open ? (isActive ? 'sidebar-link-active' : 'sidebar-link') : 'flex justify-center p-2 rounded-xl text-slate-500 hover:bg-slate-100 transition-all')
            }>
              <Icon size={18} className="shrink-0" />
              {open && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User + footer */}
        <div className="border-t border-slate-100 p-3 space-y-2 shrink-0">
          {open && (
            <div className="flex items-center gap-3 px-2 py-1">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                {user?.full_name?.charAt(0) || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{user?.full_name}</p>
                <p className="text-xs text-slate-400 truncate">{user?.role}</p>
              </div>
            </div>
          )}
          <button onClick={handleLogout} className={clsx(
            open ? 'sidebar-link w-full text-red-500 hover:bg-red-50' : 'flex justify-center p-2 rounded-xl text-red-400 hover:bg-red-50 w-full transition-all'
          )}>
            <LogOut size={16} className="shrink-0" />
            {open && <span>Logout</span>}
          </button>
          {open && (
            <div className="flex items-center justify-center gap-3 pt-1">
              <a href="https://github.com/umarfaraz511" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-slate-700 transition-colors">
                <Github size={14} />
              </a>
              <a href="https://www.linkedin.com/in/umar-faraz-700457280" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-sky-600 transition-colors">
                <Linkedin size={14} />
              </a>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
