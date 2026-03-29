'use client'

import { useEffect, useState } from 'react'
import { useWebSocket } from '@/providers/WebSocketProvider'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { TrendingUp, TrendingDown, Activity } from 'lucide-react'

interface IndexQuote {
  symbol: string
  name: string
  price: number
  change: number
  changePct: number
}

const NIFTY_INDICES = ['NIFTY 50', 'NIFTY BANK', 'SENSEX', 'NIFTY IT', 'NIFTY PHARMA', 'INDIA VIX']

export function LiveMarketBar() {
  const [quotes, setQuotes] = useState<Record<string, IndexQuote>>({})
  const { connected, subscribeToQuote } = useWebSocket()
  const [currentTime, setCurrentTime] = useState('')
  const [isMarketOpen, setIsMarketOpen] = useState(false)

  // Initial load from REST
  const { data } = useQuery({
    queryKey: ['index-quotes'],
    queryFn: async () => {
      const res = await api.get('/api/v1/market/indices')
      return res.data.data as IndexQuote[]
    },
    refetchInterval: 30000,
  })

  useEffect(() => {
    if (data) {
      const map: Record<string, IndexQuote> = {}
      data.forEach(q => { map[q.symbol] = q })
      setQuotes(map)
    }
  }, [data])

  // Subscribe to live updates
  useEffect(() => {
    const unsubs = NIFTY_INDICES.map(symbol =>
      subscribeToQuote(symbol, (quote) => {
        setQuotes(prev => ({
          ...prev,
          [symbol]: { ...prev[symbol], ...quote }
        }))
      })
    )
    return () => unsubs.forEach(u => u())
  }, [subscribeToQuote])

  // Clock
  useEffect(() => {
    const tick = () => {
      const now = new Date()
      const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
      const h = ist.getHours(), m = ist.getMinutes()
      setCurrentTime(ist.toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }))
      // Market open: Mon-Fri 9:15 AM to 3:30 PM IST
      const day = ist.getDay()
      const minutesSinceMidnight = h * 60 + m
      setIsMarketOpen(
        day > 0 && day < 6 &&
        minutesSinceMidnight >= 555 && // 9:15
        minutesSinceMidnight <= 930    // 15:30
      )
    }
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [])

  const displayQuotes = data || Object.values(quotes)

  return (
    <div className="bg-gray-900 border-b border-gray-800 px-4 py-2 flex items-center gap-6 overflow-x-auto">
      {/* Market status */}
      <div className="flex items-center gap-2 shrink-0">
        <Activity className={`w-3.5 h-3.5 ${isMarketOpen ? 'text-emerald-400' : 'text-gray-500'}`} />
        <span className={`text-xs font-medium ${isMarketOpen ? 'text-emerald-400' : 'text-gray-500'}`}>
          {isMarketOpen ? 'LIVE' : 'CLOSED'}
        </span>
        <span className="text-gray-600 text-xs">{currentTime} IST</span>
      </div>

      <div className="w-px h-5 bg-gray-800 shrink-0" />

      {/* WS connection indicator */}
      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${connected ? 'bg-emerald-400' : 'bg-red-500'}`} />

      {/* Index tickers */}
      <div className="flex items-center gap-6 overflow-x-auto scrollbar-none">
        {displayQuotes.slice(0, 6).map(quote => {
          const positive = (quote.changePct ?? quote.change ?? 0) >= 0
          return (
            <div key={quote.symbol} className="flex items-center gap-2 shrink-0">
              <span className="text-gray-400 text-xs font-medium">
                {quote.name || quote.symbol}
              </span>
              <span className="text-white text-sm font-bold tabular-nums">
                {typeof quote.price === 'number'
                  ? quote.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })
                  : '—'}
              </span>
              <div className={`flex items-center gap-0.5 text-xs font-medium
                               ${positive ? 'text-emerald-400' : 'text-red-400'}`}>
                {positive
                  ? <TrendingUp className="w-3 h-3" />
                  : <TrendingDown className="w-3 h-3" />}
                <span>{positive ? '+' : ''}{(quote.changePct ?? 0).toFixed(2)}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
