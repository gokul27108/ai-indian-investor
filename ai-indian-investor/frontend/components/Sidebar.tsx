'use client'

import { motion } from 'framer-motion'
import { Radar, BarChart2, MessageSquare, Video, PieChart, Bell, Settings, LogOut, ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'

type ActiveModule = 'radar' | 'charts' | 'chat' | 'videos' | 'portfolio'

interface SidebarProps {
  activeModule: ActiveModule
  onModuleChange: (module: ActiveModule) => void
}

const NAV_ITEMS = [
  {
    id: 'radar' as ActiveModule,
    icon: Radar,
    label: 'Opportunity Radar',
    shortLabel: 'Radar',
    badge: 'NEW',
    badgeColor: 'bg-emerald-500',
  },
  {
    id: 'charts' as ActiveModule,
    icon: BarChart2,
    label: 'Chart Intelligence',
    shortLabel: 'Charts',
  },
  {
    id: 'chat' as ActiveModule,
    icon: MessageSquare,
    label: 'Market ChatGPT',
    shortLabel: 'Chat',
  },
  {
    id: 'videos' as ActiveModule,
    icon: Video,
    label: 'Market Videos',
    shortLabel: 'Videos',
    badge: 'AI',
    badgeColor: 'bg-purple-500',
  },
  {
    id: 'portfolio' as ActiveModule,
    icon: PieChart,
    label: 'My Portfolio',
    shortLabel: 'Portfolio',
  },
]

export function Sidebar({ activeModule, onModuleChange }: SidebarProps) {
  const { user, logout } = useAuthStore()

  return (
    <div className="flex flex-col w-64 bg-gray-900 border-r border-gray-800 shrink-0">
      {/* Logo */}
      <div className="p-5 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl
                          flex items-center justify-center shrink-0">
            <Radar className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-sm leading-tight">AI Investor</div>
            <div className="text-blue-400 text-xs">Indian Markets</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="text-gray-600 text-xs font-semibold uppercase tracking-wider px-3 mb-3">
          Intelligence Tools
        </div>

        {NAV_ITEMS.map(item => {
          const Icon = item.icon
          const isActive = activeModule === item.id

          return (
            <button
              key={item.id}
              onClick={() => onModuleChange(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                          text-sm font-medium transition-all group relative
                          ${isActive
                            ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
            >
              <Icon className={`w-4.5 h-4.5 ${isActive ? 'text-blue-400' : 'text-gray-500 group-hover:text-gray-300'}`} />
              <span className="flex-1 text-left">{item.label}</span>

              {item.badge && (
                <span className={`text-white text-xs px-1.5 py-0.5 rounded font-bold
                                  ${item.badgeColor}`}>
                  {item.badge}
                </span>
              )}

              {isActive && (
                <motion.div
                  layoutId="active-indicator"
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-6
                             bg-blue-400 rounded-l"
                />
              )}
            </button>
          )
        })}
      </nav>

      {/* User + Settings */}
      <div className="p-3 border-t border-gray-800 space-y-1">
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                           text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-all">
          <Bell className="w-4 h-4 text-gray-500" />
          <span>Notifications</span>
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                           text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-all">
          <Settings className="w-4 h-4 text-gray-500" />
          <span>Settings</span>
        </button>

        {/* User info */}
        <div className="flex items-center gap-3 px-3 py-3 mt-2 bg-gray-800 rounded-xl">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg
                          flex items-center justify-center shrink-0 text-white text-xs font-bold">
            {user?.fullName?.[0] || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-white text-sm font-medium truncate">
              {user?.fullName || 'Investor'}
            </div>
            <div className="text-gray-500 text-xs capitalize">
              {user?.plan?.toLowerCase() || 'free'} plan
            </div>
          </div>
          <button
            onClick={logout}
            className="text-gray-600 hover:text-red-400 transition-colors"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
