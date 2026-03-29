import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/providers/QueryProvider'
import { AuthProvider } from '@/providers/AuthProvider'
import { WebSocketProvider } from '@/providers/WebSocketProvider'
import { Toaster } from 'react-hot-toast'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'AI Indian Investor — Intelligence Layer for NSE/BSE',
  description: 'Real-time AI-powered stock signals, chart patterns, portfolio analysis and market videos for Indian retail investors.',
  keywords: 'NSE, BSE, Nifty, stock market, AI, chart patterns, portfolio, investment',
  openGraph: {
    title: 'AI Indian Investor',
    description: 'Turn market data into actionable investment decisions',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-gray-950 text-gray-100 antialiased`}>
        <QueryProvider>
          <AuthProvider>
            <WebSocketProvider>
              {children}
              <Toaster
                position="bottom-right"
                toastOptions={{
                  style: {
                    background: '#1f2937',
                    color: '#f9fafb',
                    border: '1px solid #374151',
                  },
                }}
              />
            </WebSocketProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
