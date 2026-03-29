'use client'

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Play, Clock, Loader2, Video, RefreshCw, TrendingUp, BarChart2, DollarSign, Briefcase } from 'lucide-react'
import api from '@/lib/api'
import { formatDistanceToNow } from 'date-fns'

interface VideoJob {
  id: string
  videoType: string
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  title: string
  outputUrl: string
  durationSeconds: number
  createdAt: string
}

const VIDEO_TYPE_CONFIG: Record<string, { icon: React.ElementType; label: string; desc: string; color: string }> = {
  MARKET_WRAP:      { icon: TrendingUp,  label: 'Market Wrap',      desc: 'Daily index summary',         color: 'text-blue-400' },
  FII_DII_FLOW:     { icon: DollarSign,  label: 'FII/DII Flow',     desc: 'Institutional money flows',   color: 'text-emerald-400' },
  SECTOR_ROTATION:  { icon: BarChart2,   label: 'Sector Rotation',  desc: 'Where money is moving',       color: 'text-purple-400' },
  IPO_TRACKER:      { icon: Briefcase,   label: 'IPO Tracker',      desc: 'Live IPO status & GMP',       color: 'text-amber-400' },
  RACE_CHART:       { icon: TrendingUp,  label: 'Race Chart',       desc: 'Nifty 50 performance race',   color: 'text-pink-400' },
  PORTFOLIO_REVIEW: { icon: Video,       label: 'Portfolio Review',  desc: 'Your personal portfolio AI',  color: 'text-teal-400' },
}

export function VideoFeed() {
  const [activeVideo, setActiveVideo] = useState<VideoJob | null>(null)

  const { data: videos, isLoading, refetch } = useQuery({
    queryKey: ['videos'],
    queryFn: async () => {
      const res = await api.get('/api/v1/videos')
      return res.data.data as VideoJob[]
    },
    refetchInterval: 10000, // poll for new videos every 10s
  })

  const generateVideo = useMutation({
    mutationFn: async (videoType: string) => {
      const res = await api.post('/api/v1/videos/generate', { videoType })
      return res.data.data
    },
    onSuccess: () => refetch(),
  })

  const completedVideos = videos?.filter(v => v.status === 'COMPLETED') || []
  const processingVideos = videos?.filter(v => ['QUEUED','PROCESSING'].includes(v.status)) || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">AI Market Videos</h1>
          <p className="text-gray-400 text-sm mt-1">
            Auto-generated 30–90 second market updates — zero human editing
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700
                     text-gray-300 text-sm rounded-lg transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Generate Video Buttons */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {Object.entries(VIDEO_TYPE_CONFIG).map(([type, cfg]) => {
          const Icon = cfg.icon
          const isGenerating = processingVideos.some(v => v.videoType === type)
          return (
            <button
              key={type}
              onClick={() => generateVideo.mutate(type)}
              disabled={isGenerating || generateVideo.isPending}
              className="flex flex-col items-center gap-2 p-4 bg-gray-900 border border-gray-800
                         hover:border-gray-600 rounded-xl transition-all text-center
                         disabled:opacity-60 disabled:cursor-not-allowed group"
            >
              {isGenerating ? (
                <Loader2 className={`w-6 h-6 ${cfg.color} animate-spin`} />
              ) : (
                <Icon className={`w-6 h-6 ${cfg.color} group-hover:scale-110 transition-transform`} />
              )}
              <div>
                <div className="text-white text-xs font-medium">{cfg.label}</div>
                <div className="text-gray-600 text-xs mt-0.5">{cfg.desc}</div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Processing Jobs */}
      {processingVideos.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-400">Generating</h3>
          {processingVideos.map(job => (
            <div key={job.id}
              className="flex items-center gap-3 bg-gray-900 border border-gray-800 rounded-xl p-4">
              <Loader2 className="w-5 h-5 text-blue-400 animate-spin shrink-0" />
              <div className="flex-1">
                <div className="text-white text-sm font-medium">
                  {VIDEO_TYPE_CONFIG[job.videoType]?.label || job.videoType}
                </div>
                <div className="text-gray-500 text-xs mt-0.5">
                  {job.status === 'QUEUED' ? 'Waiting in queue...' : 'AI generating script and frames...'}
                </div>
              </div>
              <div className="flex gap-1">
                {[...Array(3)].map((_, i) => (
                  <motion.div
                    key={i}
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.3 }}
                    className="w-1.5 h-1.5 rounded-full bg-blue-400"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Video Player */}
      {activeVideo && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <video
            src={activeVideo.outputUrl}
            controls
            autoPlay
            className="w-full aspect-video bg-black"
          />
          <div className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-white font-semibold">
                  {VIDEO_TYPE_CONFIG[activeVideo.videoType]?.label} — {activeVideo.title}
                </h3>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="flex items-center gap-1 text-gray-500 text-xs">
                    <Clock className="w-3 h-3" />
                    {activeVideo.durationSeconds}s
                  </span>
                  <span className="text-gray-600 text-xs">
                    {formatDistanceToNow(new Date(activeVideo.createdAt), { addSuffix: true })}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="text-gray-500 hover:text-white text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-gray-900 rounded-xl overflow-hidden animate-pulse">
              <div className="aspect-video bg-gray-800" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-800 rounded w-2/3" />
                <div className="h-3 bg-gray-800 rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : completedVideos.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          <Video className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg">No videos yet</p>
          <p className="text-sm mt-2 text-gray-600">
            Click any video type above to generate your first market video
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {completedVideos.map((video, i) => {
            const cfg = VIDEO_TYPE_CONFIG[video.videoType]
            const Icon = cfg?.icon || Video
            return (
              <motion.div
                key={video.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setActiveVideo(video)}
                className="bg-gray-900 border border-gray-800 hover:border-gray-600
                           rounded-xl overflow-hidden cursor-pointer group transition-all"
              >
                {/* Thumbnail / Preview */}
                <div className="aspect-video bg-gray-950 relative flex items-center justify-center">
                  <div className="absolute inset-0 bg-gradient-to-br from-gray-900 to-gray-950" />
                  <Icon className={`w-12 h-12 ${cfg?.color || 'text-gray-600'} opacity-30`} />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0
                                  group-hover:opacity-100 transition-opacity">
                    <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-full
                                    flex items-center justify-center">
                      <Play className="w-6 h-6 text-white fill-white ml-1" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs
                                   px-2 py-0.5 rounded">
                    {video.durationSeconds}s
                  </span>
                </div>

                <div className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-semibold ${cfg?.color || 'text-gray-400'}`}>
                      {cfg?.label || video.videoType}
                    </span>
                  </div>
                  <h3 className="text-white text-sm font-medium line-clamp-1">
                    {video.title || `${cfg?.label} Update`}
                  </h3>
                  <p className="text-gray-500 text-xs mt-1">
                    {formatDistanceToNow(new Date(video.createdAt), { addSuffix: true })}
                  </p>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
