import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, API_ORIGIN } from '@/api/client'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/PageHeader'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Play,
  History,
  ChevronDown,
  Clock,
  Activity,
  ArrowUpRight,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Link2,
} from 'lucide-react'

const FREQUENCY_OPTIONS = [
  { label: '10 seconds', ms: 10_000, mode: 'CONTINUOUS' },
  { label: '30 seconds', ms: 30_000, mode: 'CONTINUOUS' },
  { label: '1 minute', ms: 60_000, mode: 'SCHEDULED' },
  { label: '5 minutes', ms: 300_000, mode: 'SCHEDULED' },
  { label: '1 hour', ms: 3_600_000, mode: 'SCHEDULED' },
  { label: 'Daily (1d)', ms: 86_400_000, mode: 'SCHEDULED' },
]

function formatFrequency(m) {
  if (m.cronExpression) return m.cronExpression
  const ms = m.intervalMs || 15_000
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)}h`
  return `${Math.round(ms / 86_400_000)}d`
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return '-'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86400)}d ago`
}

export default function Monitor() {
  const navigate = useNavigate()
  const { isSyncing } = useAuth()

  const [query, setQuery] = useState('https://httpbin.org/uuid')
  const [selectedFreq, setSelectedFreq] = useState(FREQUENCY_OPTIONS[0])
  const [processor, setProcessor] = useState('AUTO')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [recentMonitors, setRecentMonitors] = useState([])
  const [loadingRecent, setLoadingRecent] = useState(true)
  const [copiedId, setCopiedId] = useState(null)

  const fetchRecent = async () => {
    try {
      const res = await api.getMonitors()
      setRecentMonitors((res.data?.data || []).slice(0, 8))
    } catch (err) {
      console.error('Failed to load recent monitors:', err)
    } finally {
      setLoadingRecent(false)
    }
  }

  useEffect(() => {
    if (!isSyncing) {
      fetchRecent()
    }
  }, [isSyncing])

  const handleRunMonitor = async (e) => {
    e.preventDefault()
    setError('')
    const trimmed = query.trim()
    const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i)
    if (!urlMatch) {
      setError('Please enter a valid http:// or https:// URL to monitor.')
      return
    }

    const targetUrl = urlMatch[0]
    const extraInstruction = trimmed.replace(targetUrl, '').replace(/^[\s\-:]+/, '').trim()
    const useLlm = processor === 'LLM' || Boolean(extraInstruction)

    setIsSubmitting(true)
    try {
      const res = await api.createMonitor({
        name: `Monitor: ${new URL(targetUrl).hostname}`,
        url: targetUrl,
        mode: selectedFreq.mode,
        targetType: 'AUTO',
        extractionMode: useLlm ? 'LLM_SCHEMA' : 'FULL_TEXT',
        intervalMs: selectedFreq.ms,
        extractionConfig: useLlm
          ? { prompt: extraInstruction || 'Extract key structured fields from this page.' }
          : {},
        webhookUrl: webhookUrl.trim() || undefined,
        runImmediately: true,
      })

      const created = res.data?.data
      if (created?.id) {
        navigate(`/dashboard/monitor/${created.id}`)
      } else {
        await fetchRecent()
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to create monitor')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCopy = (e, id, text) => {
    e.stopPropagation()
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <PageHeader
        title="Monitor"
        badge="V1.MONITORS"
        description="Real-time query synthesis, live event monitoring, latency metrics & change detection."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard/monitor/history')}
          >
            <History className="h-3.5 w-3.5" />
            History
          </Button>
        }
      />

      {/* Centered Monitor Creation Card */}
      <div className="max-w-2xl mx-auto pt-2">
        <form
          onSubmit={handleRunMonitor}
          className="rounded-2xl border border-border/80 bg-card shadow-2xs p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-foreground">
                  Monitor
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-border text-muted-foreground bg-muted/40">
                  V1.MONITORS
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Real-time query synthesis, live event monitoring, latency metrics &amp; change detection
              </p>
            </div>
            <a
              href={`${API_ORIGIN}/`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1 rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60 shrink-0 transition-colors"
            >
              Docs <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground/90">
              Target Stream / Endpoint <span className="text-red-500">*</span>
            </label>
            <div className="rounded-xl border border-border bg-muted/35 p-3 space-y-3">
              <textarea
                rows={3}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="https://api.example.com/v1/health - Track price, status, or schema changes"
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none resize-none font-mono"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-card border border-border text-foreground hover:bg-muted/60 cursor-pointer transition-colors"
                      >
                        <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{processor === 'AUTO' ? 'Fast' : 'AI Extract'}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                      <DropdownMenuItem onClick={() => setProcessor('AUTO')} className="text-xs cursor-pointer">
                        Fast (Zero-Cost Diff)
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setProcessor('LLM')} className="text-xs cursor-pointer">
                        AI Extract (LLM Schema)
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-card border border-border text-foreground hover:bg-muted/60 cursor-pointer transition-colors"
                      >
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{selectedFreq.label}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      {FREQUENCY_OPTIONS.map((opt) => (
                        <DropdownMenuItem
                          key={opt.label}
                          onClick={() => setSelectedFreq(opt)}
                          className="text-xs cursor-pointer justify-between"
                        >
                          <span>{opt.label}</span>
                          <span className="text-[10px] font-mono text-zinc-400">
                            {opt.mode === 'CONTINUOUS' ? 'Stream' : 'Snapshot'}
                          </span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  {isSubmitting ? 'Starting...' : 'Run Monitor'}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="Optional webhook URL (https://...)"
              className="w-full rounded-lg border border-border bg-muted/25 px-3 py-1.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60"
            />
          </div>

          {error && (
            <div className="text-xs text-red-500 font-medium bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </div>
          )}
        </form>
      </div>

      {/* Recent Monitors Section Below */}
      <div className="max-w-4xl mx-auto space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">
              Recent Monitors
            </h3>
            <span className="text-xs font-mono text-muted-foreground">
              ({recentMonitors.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/monitor/history')}
            className="text-xs font-mono text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition-colors"
          >
            View all history <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-2xs">
          {loadingRecent ? (
            <div className="p-8 text-center text-xs text-zinc-500 font-mono">
              Loading recent monitors...
            </div>
          ) : recentMonitors.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              No monitors yet. Enter any URL above and click <strong>Run Monitor</strong>.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {recentMonitors.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate(`/dashboard/monitor/${m.id}`)}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-muted/40 transition-colors cursor-pointer group"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-medium text-foreground truncate">
                        {m.url}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopy(e, m.id, m.url)}
                        className="text-muted-foreground hover:text-foreground shrink-0"
                        title="Copy URL"
                      >
                        {copiedId === m.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-mono">
                      <span>{m.mode === 'CONTINUOUS' ? 'Stream' : 'Snapshot'}</span>
                      <span>·</span>
                      <span>{formatFrequency(m)}</span>
                      <span>·</span>
                      <span>{m._count?.events ?? 0} updates</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                        m.status === 'ACTIVE'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : m.status === 'ERROR'
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                            : 'bg-zinc-500/10 text-zinc-400 border border-zinc-500/20'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          m.status === 'ACTIVE'
                            ? 'bg-blue-400'
                            : m.status === 'ERROR'
                              ? 'bg-red-400'
                              : 'bg-zinc-400'
                        }`}
                      />
                      {m.status === 'ACTIVE' ? 'Active' : m.status === 'DELETED' ? 'Cancelled' : m.status}
                    </span>
                    <span className="text-xs font-mono text-zinc-400 hidden sm:inline">
                      {formatRelativeTime(m.createdAt)}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-zinc-400 group-hover:text-[#FB631B] transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
