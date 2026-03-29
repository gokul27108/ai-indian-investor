'use client'

import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Client, IMessage } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
import { useAuthStore } from '@/stores/authStore'

interface MarketQuote {
  symbol: string
  price: number
  change: number
  changePct: number
  volume: number
  timestamp: string
}

interface Alert {
  id: string
  symbol: string
  title: string
  body: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  timestamp: string
}

interface ChartSignal {
  symbol: string
  patternType: string
  confidence: number
  signal: 'BULLISH' | 'BEARISH' | 'NEUTRAL'
  explanation: string
}

interface WebSocketContextType {
  connected: boolean
  subscribeToQuote: (symbol: string, callback: (quote: MarketQuote) => void) => () => void
  subscribeToAlerts: (callback: (alert: Alert) => void) => () => void
  subscribeToPatterns: (callback: (signal: ChartSignal) => void) => () => void
  sendMessage: (destination: string, body: object) => void
}

const WebSocketContext = createContext<WebSocketContextType | null>(null)

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false)
  const clientRef = useRef<Client | null>(null)
  const { token } = useAuthStore()
  const subscribersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map())

  useEffect(() => {
    if (!token) return

    const client = new Client({
      webSocketFactory: () => new SockJS(`${process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:8080'}/ws`),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        console.log('WebSocket connected')
        setConnected(true)

        // Subscribe to all live topics
        client.subscribe('/topic/market', (msg: IMessage) => {
          const quote: MarketQuote = JSON.parse(msg.body)
          const subs = subscribersRef.current.get(`quote:${quote.symbol}`)
          subs?.forEach(cb => cb(quote))
        })

        client.subscribe('/topic/alerts', (msg: IMessage) => {
          const alert: Alert = JSON.parse(msg.body)
          const subs = subscribersRef.current.get('alerts')
          subs?.forEach(cb => cb(alert))
        })

        client.subscribe('/topic/patterns', (msg: IMessage) => {
          const signal: ChartSignal = JSON.parse(msg.body)
          const subs = subscribersRef.current.get('patterns')
          subs?.forEach(cb => cb(signal))
        })

        // Subscribe to user-specific updates
        client.subscribe('/user/topic/portfolio', (msg: IMessage) => {
          const update = JSON.parse(msg.body)
          const subs = subscribersRef.current.get('portfolio')
          subs?.forEach(cb => cb(update))
        })
      },

      onDisconnect: () => {
        console.log('WebSocket disconnected')
        setConnected(false)
      },

      onStompError: (frame) => {
        console.error('STOMP error:', frame)
        setConnected(false)
      },
    })

    client.activate()
    clientRef.current = client

    return () => {
      client.deactivate()
    }
  }, [token])

  const subscribeToQuote = (symbol: string, callback: (quote: MarketQuote) => void) => {
    const key = `quote:${symbol}`
    if (!subscribersRef.current.has(key)) {
      subscribersRef.current.set(key, new Set())
    }
    subscribersRef.current.get(key)!.add(callback)

    // Request this symbol's data
    if (clientRef.current?.connected) {
      clientRef.current.publish({
        destination: '/app/market/subscribe',
        body: JSON.stringify({ symbol }),
      })
    }

    return () => {
      subscribersRef.current.get(key)?.delete(callback)
    }
  }

  const subscribeToAlerts = (callback: (alert: Alert) => void) => {
    if (!subscribersRef.current.has('alerts')) {
      subscribersRef.current.set('alerts', new Set())
    }
    subscribersRef.current.get('alerts')!.add(callback)
    return () => subscribersRef.current.get('alerts')?.delete(callback)
  }

  const subscribeToPatterns = (callback: (signal: ChartSignal) => void) => {
    if (!subscribersRef.current.has('patterns')) {
      subscribersRef.current.set('patterns', new Set())
    }
    subscribersRef.current.get('patterns')!.add(callback)
    return () => subscribersRef.current.get('patterns')?.delete(callback)
  }

  const sendMessage = (destination: string, body: object) => {
    clientRef.current?.publish({
      destination,
      body: JSON.stringify(body),
    })
  }

  return (
    <WebSocketContext.Provider value={{
      connected,
      subscribeToQuote,
      subscribeToAlerts,
      subscribeToPatterns,
      sendMessage,
    }}>
      {children}
    </WebSocketContext.Provider>
  )
}

export const useWebSocket = () => {
  const ctx = useContext(WebSocketContext)
  if (!ctx) throw new Error('useWebSocket must be used within WebSocketProvider')
  return ctx
}
