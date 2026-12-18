import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api/client'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { PageHeader } from '@/components/PageHeader'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Play,
  Copy,
  Check,
  Clock,
  X,
  ChevronRight,
  MoreHorizontal,
  ArrowUpRight,
  RotateCw,
  ExternalLink,
} from 'lucide-react'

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

function formatProcessor(extractionMode) {
  if (extractionMode === 'LLM_SCHEMA') return 'Base'
  if (extractionMode === 'FULL_TEXT') return 'Lite'
  return extractionMode || 'Lite'
}

export default function MonitorHistory() {
  const navigate = useNavigate()
  const { isSyncing } = useAuth()

  const [monitors, setMonitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState('ALL') // ALL | STREAM | SNAPSHOT
  const [showActive, setShowActive] = useState(true)
  const [showCancelled, setShowCancelled] = useState(false)
  const [showAllOrg, setShowAllOrg] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  const fetchMonitors = async () => {
    setLoading(true)
    try {
      const res = await api.getMonitors({ includeDeleted: true })
      setMonitors(res.data?.data || [])
    } catch (err) {
      console.error('Failed to fetch monitor history:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isSyncing) {
      fetchMonitors()
    }
  }, [isSyncing])

  const filtered = useMemo(() => {
    return monitors.filter((m) => {
      const mType = m.mode === 'CONTINUOUS' ? 'STREAM' : 'SNAPSHOT'
      if (typeFilter !== 'ALL' && mType !== typeFilter) return false

      const isCancelled = m.status === 'DELETED' || m.status === 'PAUSED'
      const isActive = m.status === 'ACTIVE'

      if (!showActive && !showCancelled) return true
      if (isActive && !showActive) return false
      if (isCancelled && !showCancelled) return false
      return true
    })
  }, [monitors, typeFilter, showActive, showCancelled])

  const handleCancel = async (e, id) => {
    e.stopPropagation()
    try {
      await api.deleteMonitor(id)
      await fetchMonitors()
    } catch (err) {
      console.error('Failed to cancel monitor:', err)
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
      {/* Top Breadcrumb + New Monitor */}
      <PageHeader
        title="Monitor History"
        breadcrumbs={[
          { label: 'Monitor', href: '/dashboard/monitor' },
          { label: 'History' },
        ]}
        description="Inspect active streams, scheduled snapshots, and past monitor runs."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/dashboard/playground/monitor')}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            New Monitor
          </Button>
        }
      />

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground font-medium">Type</span>
          <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'STREAM', label: 'Stream' },
              { id: 'SNAPSHOT', label: 'Snapshot' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-card text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-muted-foreground font-medium">Status</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground/85">
            <input
              type="checkbox"
              checked={showActive}
              onChange={(e) => setShowActive(e.target.checked)}
              className="rounded border-border accent-primary"
            />
            <span>Active</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground/85">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="rounded border-border accent-primary"
            />
            <span>Cancelled</span>
          </label>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer text-muted-foreground">
          <Switch checked={showAllOrg} onCheckedChange={setShowAllOrg} className="scale-90" />
          <span>Show all org monitors</span>
        </label>
      </div>

      {/* Monitor History Table */}
      <div className="rounded-xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border/80 flex items-center gap-2">
          <h2 className="text-sm font-bold text-foreground">
            Monitor History
          </h2>
          <span className="text-xs font-mono text-muted-foreground">({filtered.length})</span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs font-mono text-muted-foreground">
            Loading monitor history...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">
            No monitors match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-5">Query</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Processor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Frequency</th>
                  <th className="py-3 px-4">Updates</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-xs">
                {filtered.map((m) => {
                  const isCancelled = m.status === 'DELETED' || m.status === 'PAUSED'
                  return (
                    <tr
                      key={m.id}
                      onClick={() => navigate(`/dashboard/monitor/${m.id}`)}
                      className="hover:bg-muted/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-mono font-medium text-foreground max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{m.url}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, m.id, m.url)}
                            className="text-muted-foreground hover:text-foreground shrink-0"
                            title="Copy URL"
                          >
                            {copiedId === m.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300">
                        {m.mode === 'CONTINUOUS' ? 'Stream' : 'Snapshot'}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300">
                        {formatProcessor(m.extractionMode)}
                      </td>
                      <td className="py-3.5 px-4">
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
                          {m.status === 'ACTIVE'
                            ? 'Active'
                            : m.status === 'DELETED'
                              ? 'Cancelled'
                              : m.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300 font-mono">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-zinc-400" />
                          {formatFrequency(m)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {m._count?.events ?? 0}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-500 font-mono whitespace-nowrap">
                        {formatRelativeTime(m.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => navigate(`/dashboard/monitor/${m.id}`)}
                          >
                            Open
                            <ArrowUpRight className="h-3 w-3" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                title="Monitor actions"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem
                                onClick={() => navigate(`/dashboard/monitor/${m.id}`)}
                                className="text-xs cursor-pointer gap-2"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                View Monitor Detail
                              </DropdownMenuItem>
                              {!isCancelled && (
                                <DropdownMenuItem
                                  onClick={async () => {
                                    try {
                                      await api.triggerMonitor(m.id)
                                      await fetchMonitors()
                                    } catch (err) {
                                      console.error('Failed to trigger monitor:', err)
                                    }
                                  }}
                                  className="text-xs cursor-pointer gap-2"
                                >
                                  <RotateCw className="h-3.5 w-3.5" />
                                  Trigger Run Now
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={(e) => handleCopy(e, `id-${m.id}`, m.id)}
                                className="text-xs cursor-pointer gap-2"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                Copy Monitor ID
                              </DropdownMenuItem>
                              {!isCancelled && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={(e) => handleCancel(e, m.id)}
                                    className="text-xs cursor-pointer gap-2 text-destructive focus:text-destructive"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    Cancel Monitor
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
