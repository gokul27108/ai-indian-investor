'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { TrendingUp, TrendingDown, Minus, AlertTriangle, Building2, Users, Filter } from 'lucide-react'
import api from '@/lib/api'
import { useWebSocket } from '@/providers/WebSocketProvider'
import { formatDistanceToNow } from 'date-fns'

interface Signal {
  id: string
  symbol: string
  companyName: string
  filingType: string
  aiSignal: 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL'
  signalScore: number
  aiRationale: string
  filingDate: string
  title: string
}

const SIGNAL_CONFIG = {
  STRONG_BUY:  { color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/30', icon: TrendingUp,   label: 'Strong Buy' },
  BUY:         { color: 'text-green-400',   bg: 'bg-green-400/10',   border: 'border-green-400/30',   icon: TrendingUp,   label: 'Buy' },
  NEUTRAL:     { color: 'text-gray-400',    bg: 'bg-gray-400/10',    border: 'border-gray-400/30',    icon: Minus,        label: 'Neutral' },
  SELL:        { color: 'text-red-400',     bg: 'bg-red-400/10',     border: 'border-red-400/30',     icon: TrendingDown, label: 'Sell' },
  STRONG_SELL: { color: 'text-rose-400',    bg: 'bg-rose-400/10',    border: 'border-rose-400/30',    icon: TrendingDown, label: 'Strong Sell' },
}

const FILING_ICONS: Record<string, React.ElementType> = {
  QUARTERLY_RESULT: Building2,
  BULK_DEAL:        Users,
  BLOCK_DEAL:       Users,
  INSIDER_TRADE:    AlertTriangle,
  BOARD_MEETING:    Building2,
}

export function OpportunityRadar() {
  const [filter, setFilter] = useState<string>('all')
  const [searchSymbol, setSearchSymbol] = useState('')
  const { subscribeToAlerts } = useWebSocket()

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['radar-signals', filter, searchSymbol],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (filter !== 'all') params.signal = filter
      if (searchSymbol) params.symbol = searchSymbol
      const res = await api.get('/api/v1/radar/signals', { params })
      return res.data.data
    },
    refetchInterval: 60_000, // auto-refresh every minute
  })

  // Live alert subscription
  useState(() => {
    const unsub = subscribeToAlerts((alert) => {
      if (Math.abs(alert.severity === 'HIGH' ? 1 : 0)) refetch()
    })
    return unsub
  })

  const signals: Signal[] = data?.content || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Opportunity Radar</h1>
          <p className="text-gray-400 text-sm mt-1">
            AI-powered signal finder across filings, bulk deals & insider trades
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Live scanning
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <input
            type="text"
            placeholder="Search symbol..."
            value={searchSymbol}
            onChange={e => setSearchSymbol(e.target.value.toUpperCase())}
            className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm
                       text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 w-40"
          />
        </div>

        <div className="flex gap-2">
          {['all', 'STRONG_BUY', 'BUY', 'SELL', 'STRONG_SELL'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors
                ${filter === f
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'}`}
            >
              {f === 'all' ? 'All Signals' : SIGNAL_CONFIG[f as keyof typeof SIGNAL_CONFIG]?.label || f}
            </button>
          ))}
        </div>
      </div>

      {/* Signal Cards */}
      {isLoading ? (
        <div className="grid gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-gray-900 rounded-xl p-5 animate-pulse">
              <div className="h-4 bg-gray-800 rounded w-1/3 mb-3" />
              <div className="h-3 bg-gray-800 rounded w-2/3 mb-2" />
              <div className="h-3 bg-gray-800 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          <div className="grid gap-4">
            {signals.map((signal, index) => (
              <SignalCard key={signal.id} signal={signal} index={index} />
            ))}
            {signals.length === 0 && (
              <div className="text-center py-16 text-gray-500">
                <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>No signals match your filters</p>
                <p className="text-sm mt-1">Try adjusting the signal type or clear the symbol search</p>
              </div>
            )}
          </div>
        </AnimatePresence>
      )}
    </div>
  )
}

function SignalCard({ signal, index }: { signal: Signal; index: number }) {
  const [expanded, setExpanded] = useState(false)
  const config = SIGNAL_CONFIG[signal.aiSignal]
  const FilingIcon = FILING_ICONS[signal.filingType] || Building2
  const SignalIcon = config.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`bg-gray-900 border rounded-xl p-5 cursor-pointer
                  hover:border-gray-600 transition-all ${config.border}`}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          {/* Signal badge */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                          ${config.bg} ${config.border} border shrink-0`}>
            <SignalIcon className={`w-3.5 h-3.5 ${config.color}`} />
            <span className={`text-xs font-semibold ${config.color}`}>
              {config.label}
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-white text-sm">{signal.symbol}</span>
              <span className="text-gray-400 text-xs truncate">{signal.companyName}</span>
              <span className="flex items-center gap-1 text-gray-500 text-xs">
                <FilingIcon className="w-3 h-3" />
                {signal.filingType.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-gray-300 text-sm mt-1 line-clamp-2">{signal.title}</p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className={`text-xl font-bold ${signal.signalScore >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {signal.signalScore > 0 ? '+' : ''}{signal.signalScore.toFixed(0)}
          </div>
          <div className="text-gray-500 text-xs">
            {formatDistanceToNow(new Date(signal.filingDate), { addSuffix: true })}
          </div>
        </div>
      </div>

      {/* Expanded rationale */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 pt-4 border-t border-gray-800">
              <p className="text-gray-300 text-sm leading-relaxed">{signal.aiRationale}</p>
              <div className="flex gap-3 mt-4">
                <button className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm
                                   font-medium py-2 rounded-lg transition-colors">
                  View Full Analysis
                </button>
                <button className="px-4 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm
                                   rounded-lg transition-colors">
                  Add to Watchlist
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
