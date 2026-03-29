'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { OpportunityRadar } from '@/components/OpportunityRadar'
import { ChartIntelligence } from '@/components/ChartIntelligence'
import { MarketChat } from '@/components/MarketChat'
import { VideoFeed } from '@/components/VideoFeed'
import { LiveMarketBar } from '@/components/LiveMarketBar'
import { PortfolioSummary } from '@/components/PortfolioSummary'
import { AlertCenter } from '@/components/AlertCenter'
import { Sidebar } from '@/components/Sidebar'

type ActiveModule = 'radar' | 'charts' | 'chat' | 'videos' | 'portfolio'

export default function DashboardPage() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('radar')

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      {/* Left Sidebar */}
      <Sidebar activeModule={activeModule} onModuleChange={setActiveModule} />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Live Market Ticker Bar */}
        <LiveMarketBar />

        {/* Main Module Area */}
        <div className="flex-1 overflow-hidden flex">
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            {activeModule === 'radar' && <OpportunityRadar />}
            {activeModule === 'charts' && <ChartIntelligence />}
            {activeModule === 'chat' && <MarketChat />}
            {activeModule === 'videos' && <VideoFeed />}
            {activeModule === 'portfolio' && <PortfolioSummary />}
          </main>

          {/* Right Panel — Alerts */}
          <aside className="hidden xl:flex w-80 flex-col border-l border-gray-800">
            <AlertCenter />
          </aside>
        </div>
      </div>
    </div>
  )
}
