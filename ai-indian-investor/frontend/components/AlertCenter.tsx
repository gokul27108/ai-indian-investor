'use client'

import { useState, useEffect } from 'react'
import { useWebSocket } from '@/providers/WebSocketProvider'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, TrendingUp, TrendingDown, Zap, X, ChevronRight } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

interface Alert {
  id: string
  symbol: string
  title: string
  body: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  alertType: string
  timestamp: string
}

const SEVERITY_CONFIG = {
  LOW:      { color: 'border-gray-700 bg-gray-800/50',   icon: null,          dot: 'bg-gray-500' },
  MEDIUM:   { color: 'border-blue-800 bg-blue-950/30',   icon: null,          dot: 'bg-blue-400' },
  HIGH:     { color: 'border-amber-800 bg-amber-950/30', icon: Zap,           dot: 'bg-amber-400' },
  CRITICAL: { color: 'border-red-800 bg-red-950/30',     icon: Zap,           dot: 'bg-red-400 animate-pulse' },
}

export function AlertCenter() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [unread, setUnread] = useState(0)
  const { subscribeToAlerts, subscribeToPatterns } = useWebSocket()

  useEffect(() => {
    const unsubAlerts = subscribeToAlerts((alert) => {
      const newAlert: Alert = {
        ...alert,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        alertType: 'FILING',
      }
      setAlerts(prev => [newAlert, ...prev].slice(0, 50))
      setUnread(prev => prev + 1)

      // Show toast for high severity
      if (alert.severity === 'HIGH' || alert.severity === 'CRITICAL') {
        toast(
          `${alert.symbol}: ${alert.title}`,
          {
            icon: alert.severity === 'CRITICAL' ? '🚨' : '⚡',
            duration: 5000,
          }
        )
      }
    })

    const unsubPatterns = subscribeToPatterns((signal) => {
      const newAlert: Alert = {
        id: crypto.randomUUID(),
        symbol: signal.symbol,
        title: `${signal.patternType.replace(/_/g, ' ')} detected`,
        body: signal.explanation,
        severity: signal.confidence > 80 ? 'HIGH' : 'MEDIUM',
        alertType: 'CHART_PATTERN',
        timestamp: new Date().toISOString(),
      }
      setAlerts(prev => [newAlert, ...prev].slice(0, 50))
      setUnread(prev => prev + 1)
    })

    return () => {
      unsubAlerts()
      unsubPatterns()
    }
  }, [subscribeToAlerts, subscribeToPatterns])

  const clearAll = () => {
    setAlerts([])
    setUnread(0)
  }

  const dismissAlert = (id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id))
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-gray-400" />
          <span className="text-white text-sm font-semibold">Live Alerts</span>
          {unread > 0 && (
            <span className="w-5 h-5 rounded-full bg-red-500 text-white text-xs
                             font-bold flex items-center justify-center">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </div>
        <button
          onClick={clearAll}
          className="text-gray-600 hover:text-gray-400 text-xs transition-colors"
        >
          Clear all
        </button>
      </div>

      {/* Alert List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <AnimatePresence initial={false}>
          {alerts.length === 0 ? (
            <div className="text-center py-12 text-gray-600">
              <Bell className="w-8 h-8 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No alerts yet</p>
              <p className="text-xs mt-1">Signals will appear here in real-time</p>
            </div>
          ) : (
            alerts.map(alert => {
              const cfg = SEVERITY_CONFIG[alert.severity]
              const SeverityIcon = cfg.icon

              return (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, x: 20, height: 0 }}
                  animate={{ opacity: 1, x: 0, height: 'auto' }}
                  exit={{ opacity: 0, x: 20, height: 0 }}
                  className={`border rounded-xl p-3 relative ${cfg.color}`}
                >
                  <button
                    onClick={() => dismissAlert(alert.id)}
                    className="absolute top-2 right-2 text-gray-600 hover:text-gray-400 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>

                  <div className="flex items-start gap-2 pr-5">
                    <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${cfg.dot}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-white text-xs font-bold">{alert.symbol}</span>
                        {SeverityIcon && (
                          <SeverityIcon className="w-3 h-3 text-amber-400" />
                        )}
                        <span className="text-gray-600 text-xs ml-auto">
                          {formatDistanceToNow(new Date(alert.timestamp), { addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-gray-300 text-xs font-medium leading-snug line-clamp-1">
                        {alert.title}
                      </p>
                      <p className="text-gray-500 text-xs mt-0.5 line-clamp-2">
                        {alert.body}
                      </p>
                      <div className="mt-2">
                        <span className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer
                                        flex items-center gap-0.5">
                          View analysis <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
