'use client'

import { useState, useRef, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createChart, ColorType, CrosshairMode, IChartApi, ISeriesApi } from 'lightweight-charts'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, TrendingUp, TrendingDown, Target, ShieldAlert, Clock, BarChart2 } from 'lucide-react'
import api from '@/lib/api'

interface Pattern {
  symbol: string
  patternType: string
  confidence: number
  priceAtDetect: number
  targetPrice: number
  stopLoss: number
  explanation: string
  historicalSuccessRate: number
  timeHorizon: string
}

interface OhlcvBar {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

const PATTERN_COLORS: Record<string, { color: string; bg: string; label: string }> = {
  GOLDEN_CROSS:         { color: 'text-yellow-400', bg: 'bg-yellow-400/10', label: 'Golden Cross' },
  DEATH_CROSS:          { color: 'text-red-400',    bg: 'bg-red-400/10',    label: 'Death Cross' },
  BREAKOUT:             { color: 'text-emerald-400', bg: 'bg-emerald-400/10', label: 'Breakout' },
  BREAKDOWN:            { color: 'text-rose-400',   bg: 'bg-rose-400/10',   label: 'Breakdown' },
  BULL_FLAG:            { color: 'text-green-400',  bg: 'bg-green-400/10',  label: 'Bull Flag' },
  BEAR_FLAG:            { color: 'text-orange-400', bg: 'bg-orange-400/10', label: 'Bear Flag' },
  HEAD_AND_SHOULDERS:   { color: 'text-red-400',    bg: 'bg-red-400/10',    label: 'Head & Shoulders' },
  INV_HEAD_SHOULDERS:   { color: 'text-emerald-400',bg: 'bg-emerald-400/10',label: 'Inv. H&S' },
  DOUBLE_TOP:           { color: 'text-red-400',    bg: 'bg-red-400/10',    label: 'Double Top' },
  DOUBLE_BOTTOM:        { color: 'text-emerald-400',bg: 'bg-emerald-400/10',label: 'Double Bottom' },
  RSI_DIVERGENCE:       { color: 'text-blue-400',   bg: 'bg-blue-400/10',   label: 'RSI Divergence' },
  MACD_CROSSOVER:       { color: 'text-purple-400', bg: 'bg-purple-400/10', label: 'MACD Crossover' },
  ASCENDING_TRIANGLE:   { color: 'text-teal-400',   bg: 'bg-teal-400/10',   label: 'Ascending Triangle' },
  DESCENDING_TRIANGLE:  { color: 'text-amber-400',  bg: 'bg-amber-400/10',  label: 'Descending Triangle' },
}

export function ChartIntelligence() {
  const [symbol, setSymbol] = useState('RELIANCE')
  const [inputSymbol, setInputSymbol] = useState('RELIANCE')
  const [timeframe, setTimeframe] = useState('1Y')
  const [selectedPattern, setSelectedPattern] = useState<Pattern | null>(null)
  const chartRef = useRef<HTMLDivElement>(null)
  const chartApiRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)

  // Fetch OHLCV data
  const { data: ohlcv } = useQuery({
    queryKey: ['ohlcv', symbol, timeframe],
    queryFn: async () => {
      const res = await api.get(`/api/v1/charts/ohlcv/${symbol}`, {
        params: { timeframe },
      })
      return res.data.data as OhlcvBar[]
    },
  })

  // Fetch patterns
  const { data: patterns, isLoading: patternsLoading } = useQuery({
    queryKey: ['patterns', symbol, timeframe],
    queryFn: async () => {
      const res = await api.get(`/api/v1/charts/patterns/${symbol}`, {
        params: { timeframe },
      })
      return res.data.data as Pattern[]
    },
  })

  // Fetch indicators
  const { data: indicators } = useQuery({
    queryKey: ['indicators', symbol],
    queryFn: async () => {
      const res = await api.get(`/api/v1/charts/${symbol}/indicators`)
      return res.data.data
    },
  })

  // Init Lightweight Charts
  useEffect(() => {
    if (!chartRef.current) return

    const chart = createChart(chartRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0f1117' },
        textColor: '#9ca3af',
      },
      grid: {
        vertLines: { color: '#1f2937' },
        horzLines: { color: '#1f2937' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#374151' },
      timeScale: {
        borderColor: '#374151',
        timeVisible: true,
      },
      width: chartRef.current.clientWidth,
      height: 380,
    })

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#10b981',
      downColor: '#ef4444',
      borderUpColor: '#10b981',
      borderDownColor: '#ef4444',
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    })

    chartApiRef.current = chart
    candleSeriesRef.current = candleSeries

    const handleResize = () => {
      if (chartRef.current) {
        chart.applyOptions({ width: chartRef.current.clientWidth })
      }
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      chart.remove()
    }
  }, [])

  // Update chart data
  useEffect(() => {
    if (!ohlcv || !candleSeriesRef.current) return
    candleSeriesRef.current.setData(
      ohlcv.map(bar => ({
        time: bar.time,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      }))
    )
    chartApiRef.current?.timeScale().fitContent()
  }, [ohlcv])

  const handleSearch = () => {
    setSymbol(inputSymbol.toUpperCase())
  }

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-white">Chart Intelligence</h1>
          <p className="text-gray-400 text-sm mt-1">
            Real-time pattern detection across the NSE universe
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-gray-900 border border-gray-700
                          rounded-lg px-3 py-2 focus-within:border-blue-500 transition-colors">
            <Search className="w-4 h-4 text-gray-500" />
            <input
              value={inputSymbol}
              onChange={e => setInputSymbol(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="NSE Symbol..."
              className="bg-transparent text-white text-sm outline-none w-32 placeholder-gray-500"
            />
          </div>
          <button
            onClick={handleSearch}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm
                       font-medium rounded-lg transition-colors"
          >
            Analyze
          </button>

          <div className="flex bg-gray-900 border border-gray-700 rounded-lg overflow-hidden">
            {['3M', '6M', '1Y', '2Y'].map(tf => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-2 text-xs font-medium transition-colors
                  ${timeframe === tf
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white'}`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <span className="text-white font-bold text-lg">{symbol}</span>
            {indicators && (
              <div className="flex items-center gap-4 text-xs">
                <span className={`${indicators.rsi > 70 ? 'text-red-400' : indicators.rsi < 30 ? 'text-emerald-400' : 'text-gray-400'}`}>
                  RSI: {indicators.rsi?.toFixed(1)}
                </span>
                <span className="text-gray-400">
                  MACD: <span className={indicators.macdHistogram > 0 ? 'text-emerald-400' : 'text-red-400'}>
                    {indicators.macdHistogram?.toFixed(2)}
                  </span>
                </span>
                <span className="text-gray-400">
                  Vol: <span className="text-white">{indicators.volumeRatio?.toFixed(1)}x</span> avg
                </span>
              </div>
            )}
          </div>
          <BarChart2 className="w-4 h-4 text-gray-600" />
        </div>
        <div ref={chartRef} className="w-full" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Detected Patterns */}
        <div className="xl:col-span-2 space-y-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            Detected Patterns
            {patternsLoading && (
              <span className="text-xs text-blue-400 font-normal animate-pulse">Scanning...</span>
            )}
            {patterns && (
              <span className="text-xs text-gray-500 font-normal">{patterns.length} found</span>
            )}
          </h2>

          {patternsLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-gray-900 rounded-xl p-4 animate-pulse">
                  <div className="h-4 bg-gray-800 rounded w-1/3 mb-2" />
                  <div className="h-3 bg-gray-800 rounded w-full mb-1" />
                  <div className="h-3 bg-gray-800 rounded w-3/4" />
                </div>
              ))}
            </div>
          ) : patterns?.length === 0 ? (
            <div className="bg-gray-900 rounded-xl p-8 text-center text-gray-500">
              <BarChart2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No significant patterns detected for {symbol}</p>
              <p className="text-sm mt-1 text-gray-600">Try a different timeframe or symbol</p>
            </div>
          ) : (
            <div className="space-y-3">
              {patterns?.map((p, i) => {
                const cfg = PATTERN_COLORS[p.patternType] || { color: 'text-gray-400', bg: 'bg-gray-400/10', label: p.patternType }
                const isBullish = ['GOLDEN_CROSS','BREAKOUT','BULL_FLAG','INV_HEAD_SHOULDERS','DOUBLE_BOTTOM','ASCENDING_TRIANGLE'].includes(p.patternType)
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.07 }}
                    onClick={() => setSelectedPattern(selectedPattern?.patternType === p.patternType ? null : p)}
                    className={`bg-gray-900 border rounded-xl p-4 cursor-pointer transition-all
                      ${selectedPattern?.patternType === p.patternType
                        ? 'border-blue-500'
                        : 'border-gray-800 hover:border-gray-700'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${cfg.bg} ${cfg.color}`}>
                          {cfg.label}
                        </span>
                        {isBullish
                          ? <TrendingUp className="w-4 h-4 text-emerald-400" />
                          : <TrendingDown className="w-4 h-4 text-red-400" />}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-white text-sm font-bold">{p.confidence.toFixed(0)}%</div>
                        <div className="text-gray-500 text-xs">confidence</div>
                      </div>
                    </div>

                    <p className="text-gray-300 text-sm mt-3 leading-relaxed line-clamp-2">
                      {p.explanation}
                    </p>

                    <AnimatePresence>
                      {selectedPattern?.patternType === p.patternType && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <p className="text-gray-300 text-sm mt-2 leading-relaxed">
                            {p.explanation}
                          </p>
                          <div className="grid grid-cols-3 gap-3 mt-4">
                            <div className="bg-gray-800 rounded-lg p-3 text-center">
                              <div className="text-xs text-gray-500 mb-1">Entry</div>
                              <div className="text-white font-semibold text-sm">
                                ₹{p.priceAtDetect?.toFixed(2)}
                              </div>
                            </div>
                            <div className="bg-emerald-950/50 rounded-lg p-3 text-center border border-emerald-900/50">
                              <div className="flex items-center justify-center gap-1 text-xs text-emerald-500 mb-1">
                                <Target className="w-3 h-3" /> Target
                              </div>
                              <div className="text-emerald-400 font-semibold text-sm">
                                ₹{p.targetPrice?.toFixed(2)}
                              </div>
                            </div>
                            <div className="bg-red-950/50 rounded-lg p-3 text-center border border-red-900/50">
                              <div className="flex items-center justify-center gap-1 text-xs text-red-500 mb-1">
                                <ShieldAlert className="w-3 h-3" /> Stop
                              </div>
                              <div className="text-red-400 font-semibold text-sm">
                                ₹{p.stopLoss?.toFixed(2)}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>

        {/* Back-test Stats */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Pattern Stats</h2>
          {patterns?.filter(p => p.historicalSuccessRate > 0).map((p, i) => {
            const cfg = PATTERN_COLORS[p.patternType] || { color: 'text-gray-400', bg: 'bg-gray-400/10', label: p.patternType }
            return (
              <div key={i} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-xs font-semibold ${cfg.color}`}>{cfg.label}</span>
                  <div className="flex items-center gap-1 text-xs text-gray-500">
                    <Clock className="w-3 h-3" />
                    {p.timeHorizon || 'MEDIUM'}
                  </div>
                </div>

                {/* Success rate bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Historical success</span>
                    <span className="text-white font-medium">
                      {p.historicalSuccessRate?.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${p.historicalSuccessRate}%` }}
                      transition={{ delay: i * 0.1, duration: 0.6 }}
                      className="h-full bg-blue-500 rounded-full"
                    />
                  </div>
                </div>

                {/* Confidence bar */}
                <div className="space-y-1.5 mt-3">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">AI confidence</span>
                    <span className="text-white font-medium">{p.confidence?.toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${p.confidence}%` }}
                      transition={{ delay: i * 0.1 + 0.1, duration: 0.6 }}
                      className="h-full bg-emerald-500 rounded-full"
                    />
                  </div>
                </div>
              </div>
            )
          })}

          {(!patterns || patterns.length === 0) && !patternsLoading && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center text-gray-600 text-sm">
              Pattern statistics will appear after analysis
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
