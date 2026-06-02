import { useState } from 'react'
import { User, Github, Linkedin, Mail, Shield, Zap } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { formatDistanceToNow } from 'date-fns'

export default function ProfilePage() {
  const { user } = useAuthStore()

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-xl font-bold text-slate-900">Profile</h2>

      <div className="card p-6">
        <div className="flex items-center gap-5 mb-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center text-white text-2xl font-bold">
            {user?.full_name?.charAt(0) || 'U'}
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900">{user?.full_name}</h3>
            <p className="text-slate-500">{user?.email}</p>
            <span className="badge-blue mt-1 inline-block capitalize">{user?.role}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[['Joined', user?.created_at ? formatDistanceToNow(new Date(user.created_at), { addSuffix: true }) : '—'],
            ['Last Login', user?.last_login ? formatDistanceToNow(new Date(user.last_login), { addSuffix: true }) : 'Current session'],
            ['Status', user?.is_active ? 'Active' : 'Inactive'],
            ['Role', user?.role || '—'],
          ].map(([l, v]) => (
            <div key={l} className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400">{l}</p>
              <p className="text-sm font-semibold text-slate-800 capitalize">{v}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Developer card */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Zap size={18} className="text-sky-500" />
          <h3 className="font-semibold text-slate-900">Developer</h3>
        </div>
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-bold">UF</div>
          <div>
            <p className="font-bold text-slate-900">Umar Faraz</p>
            <p className="text-sm text-slate-500">AI/ML Engineer · AIVONEX</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <a href="https://github.com/umarfaraz511" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-700 transition-colors">
            <Github size={15} /> GitHub
          </a>
          <a href="https://www.linkedin.com/in/umar-faraz-700457280" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-sky-500 text-white rounded-xl text-sm font-semibold hover:bg-sky-600 transition-colors">
            <Linkedin size={15} /> LinkedIn
          </a>
        </div>
      </div>

      {/* Security */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Shield size={16} className="text-emerald-500" />
          <h3 className="font-semibold text-slate-900">Security</h3>
        </div>
        <div className="space-y-2 text-sm">
          {['JWT Authentication', 'Role-Based Access Control', 'Password Hashing (bcrypt)', 'XSS & CSRF Protection'].map(f => (
            <div key={f} className="flex items-center gap-2 text-slate-600">
              <span className="w-2 h-2 bg-emerald-400 rounded-full" />{f}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
