'use client'

import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Send, Bot, User, Loader2, Plus, ExternalLink, Sparkles } from 'lucide-react'
import api from '@/lib/api'
import { motion, AnimatePresence } from 'framer-motion'

interface Message {
  id: string
  role: 'USER' | 'ASSISTANT'
  content: string
  sources?: { type: string; identifier: string }[]
  createdAt: string
}

interface Session {
  id: string
  title: string
  contextType: string
  messageCount: number
}

const QUICK_PROMPTS = [
  "What are today's top NSE momentum stocks?",
  "Analyze my portfolio risk",
  "Which sectors are attracting FII money?",
  "Explain the current Nifty trend",
  "Top upcoming IPOs this month",
]

export function MarketChat() {
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  // Load sessions
  const { data: sessions, refetch: refetchSessions } = useQuery({
    queryKey: ['chat-sessions'],
    queryFn: async () => {
      const res = await api.get('/api/v1/chat/sessions')
      return res.data.data as Session[]
    },
  })

  // Load messages for active session
  const { data: history } = useQuery({
    queryKey: ['chat-history', activeSessionId],
    queryFn: async () => {
      if (!activeSessionId) return []
      const res = await api.get(`/api/v1/chat/sessions/${activeSessionId}/history`)
      return res.data.data as Message[]
    },
    enabled: !!activeSessionId,
  })

  useEffect(() => {
    if (history) setMessages(history)
  }, [history])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingText])

  const createSession = useMutation({
    mutationFn: async () => {
      const res = await api.post('/api/v1/chat/sessions?contextType=GENERAL')
      return res.data.data as Session
    },
    onSuccess: (session) => {
      setActiveSessionId(session.id)
      setMessages([])
      refetchSessions()
    },
  })

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim() || isStreaming) return

    let sessionId = activeSessionId
    if (!sessionId) {
      const session = await createSession.mutateAsync()
      sessionId = session.id
    }

    // Optimistically add user message
    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'USER',
      content: messageText,
      createdAt: new Date().toISOString(),
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsStreaming(true)
    setStreamingText('')

    // Get stored token
    let token = ''
    try {
      const stored = localStorage.getItem('ai-investor-auth')
      if (stored) token = JSON.parse(stored).state?.token || ''
    } catch {}

    // SSE streaming
    const encodedMsg = encodeURIComponent(messageText)
    const url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/chat/sessions/${sessionId}/stream?message=${encodedMsg}`

    eventSourceRef.current?.close()

    // Use fetch for SSE with auth header
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!response.body) {
      setIsStreaming(false)
      return
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let fullText = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data:')) {
            const data = line.slice(5).trim()
            if (!data) continue

            if (line.includes('event:token')) {
              fullText += data
              setStreamingText(fullText)
            } else if (line.includes('event:done')) {
              try {
                const finalMsg: Message = JSON.parse(data)
                setMessages(prev => [...prev, {
                  id: crypto.randomUUID(),
                  role: 'ASSISTANT',
                  content: fullText,
                  sources: finalMsg.sources,
                  createdAt: new Date().toISOString(),
                }])
                setStreamingText('')
              } catch {}
            }
          }
        }
      }
    } finally {
      setIsStreaming(false)
      setStreamingText('')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  return (
    <div className="flex h-full gap-4">
      {/* Session sidebar */}
      <div className="hidden lg:flex w-56 flex-col gap-2">
        <button
          onClick={() => createSession.mutate()}
          className="flex items-center gap-2 w-full px-3 py-2.5 bg-blue-600
                     hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-1">
          {sessions?.map(s => (
            <button
              key={s.id}
              onClick={() => setActiveSessionId(s.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors
                ${s.id === activeSessionId
                  ? 'bg-gray-800 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-900'}`}
            >
              <div className="truncate">{s.title || 'New conversation'}</div>
              <div className="text-xs text-gray-600 mt-0.5">{s.messageCount} messages</div>
            </button>
          ))}
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">
          {messages.length === 0 && !isStreaming && (
            <div className="flex flex-col items-center justify-center h-full gap-8">
              <div className="text-center">
                <div className="w-14 h-14 bg-blue-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="w-7 h-7 text-blue-400" />
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Market ChatGPT</h2>
                <p className="text-gray-400 text-sm max-w-xs">
                  Portfolio-aware AI market analysis with source-cited responses
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {QUICK_PROMPTS.map(prompt => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="text-left p-3 bg-gray-800 hover:bg-gray-700 border border-gray-700
                               hover:border-gray-600 rounded-xl text-sm text-gray-300
                               hover:text-white transition-all"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map(msg => (
            <ChatMessage key={msg.id} message={msg} />
          ))}

          {isStreaming && streamingText && (
            <div className="flex gap-3">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 bg-gray-800 rounded-xl p-4">
                <ReactMarkdown remarkPlugins={[remarkGfm]}
                  className="prose prose-invert prose-sm max-w-none">
                  {streamingText}
                </ReactMarkdown>
                <span className="inline-block w-0.5 h-4 bg-blue-400 animate-pulse ml-0.5" />
              </div>
            </div>
          )}

          {isStreaming && !streamingText && (
            <div className="flex gap-3">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-gray-800 rounded-xl p-4">
                <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t border-gray-800 p-4">
          <div className="flex items-end gap-3 bg-gray-800 rounded-xl border border-gray-700
                          focus-within:border-blue-500 transition-colors p-3">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about Indian markets, your portfolio, or specific stocks..."
              className="flex-1 bg-transparent text-white text-sm resize-none outline-none
                         placeholder-gray-500 min-h-[20px] max-h-40"
              rows={1}
              style={{
                height: 'auto',
                minHeight: '20px',
              }}
              onInput={e => {
                const el = e.target as HTMLTextAreaElement
                el.style.height = 'auto'
                el.style.height = el.scrollHeight + 'px'
              }}
              disabled={isStreaming}
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || isStreaming}
              className="w-8 h-8 bg-blue-600 hover:bg-blue-700 disabled:opacity-40
                         disabled:cursor-not-allowed rounded-lg flex items-center justify-center
                         transition-colors shrink-0"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </div>
          <p className="text-xs text-gray-600 mt-2 text-center">
            All data sourced from NSE, BSE, and your portfolio. Not financial advice.
          </p>
        </div>
      </div>
    </div>
  )
}

function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === 'USER'

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                       ${isUser ? 'bg-gray-700' : 'bg-blue-600'}`}>
        {isUser ? <User className="w-4 h-4 text-gray-300" /> : <Bot className="w-4 h-4 text-white" />}
      </div>

      <div className={`flex-1 max-w-[85%] ${isUser ? 'items-end' : 'items-start'} flex flex-col gap-2`}>
        <div className={`px-4 py-3 rounded-xl text-sm ${
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-gray-800 text-gray-100'
        }`}>
          {isUser ? (
            <p>{message.content}</p>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              className="prose prose-invert prose-sm max-w-none
                         prose-headings:text-white prose-strong:text-white
                         prose-code:text-blue-300 prose-code:bg-gray-900 prose-code:px-1
                         prose-code:py-0.5 prose-code:rounded"
            >
              {message.content.replace(/\[SOURCE: [^\]]+\]/g, '')}
            </ReactMarkdown>
          )}
        </div>

        {/* Sources */}
        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.sources.map((src, i) => (
              <span key={i}
                className="flex items-center gap-1 px-2 py-0.5 bg-gray-800 border border-gray-700
                           text-gray-400 text-xs rounded-full">
                <ExternalLink className="w-2.5 h-2.5" />
                {src.type}: {src.identifier}
              </span>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}
