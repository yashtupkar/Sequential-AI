import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api/client'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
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
  Search,
  MoreHorizontal,
  ExternalLink,
  RotateCw,
  FileText,
  ArrowUpRight,
} from 'lucide-react'

function formatRelativeTime(dateStr) {
  if (!dateStr) return '-'
  const ts = new Date(dateStr).getTime()
  if (Number.isNaN(ts)) return '-'
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86400)}d ago`
}

function formatDuration(t) {
  const ms = t.run?.execution?.executionTimeMs ?? t.run?.usage?.duration_ms ?? t.executionTimeMs
  if (ms != null) return `${(Number(ms) / 1000).toFixed(2)}s`
  return t.duration || '-'
}

function formatTokens(t) {
  const tok = t.run?.execution?.tokensUsed ?? t.run?.usage?.tokens?.total ?? t.tokensUsed ?? t.tokens
  if (tok == null) return '-'
  return Number(tok).toLocaleString()
}

function formatCost(t) {
  const cost = t.run?.execution?.costTotal ?? t.run?.usage?.cost ?? t.costTotal ?? t.cost
  if (cost == null) return '-'
  return `$${Number(cost).toFixed(4)}`
}

export default function TaskHistory() {
  const navigate = useNavigate()
  const { isSyncing } = useAuth()

  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [modeFilter, setModeFilter] = useState('ALL') // ALL | FAST | STANDARD | DEEP
  const [showCompleted, setShowCompleted] = useState(true)
  const [showRunning, setShowRunning] = useState(true)
  const [showFailed, setShowFailed] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  const fetchTasks = async () => {
    setLoading(true)
    try {
      const res = await api.getTasks()
      const list = Array.isArray(res.data)
        ? res.data
        : (res.data?.data || res.data?.tasks || [])
      setTasks(list)
    } catch (err) {
      console.error('Failed to fetch task history:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isSyncing) {
      fetchTasks()
    }
  }, [isSyncing])

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const rawMode = String(t.run?.mode ?? t.mode ?? 'FAST').toUpperCase()
      if (modeFilter !== 'ALL' && rawMode !== modeFilter) return false

      const status = String(t.run?.status ?? t.status ?? '').toUpperCase()
      const isCompleted = status === 'COMPLETED' || status === 'SUCCEEDED'
      const isRunning = status === 'RUNNING' || status === 'PENDING' || status === 'QUEUED'
      const isFailed = status === 'FAILED' || status === 'CANCELED' || status === 'ERROR'

      if (showCompleted || showRunning || showFailed) {
        if (isCompleted && !showCompleted) return false
        if (isRunning && !showRunning) return false
        if (isFailed && !showFailed) return false
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const text = String(t.query || t.prompt || '').toLowerCase()
        const id = String(t.id || t.run?.run_id || '').toLowerCase()
        if (!text.includes(q) && !id.includes(q)) return false
      }

      return true
    })
  }, [tasks, modeFilter, showCompleted, showRunning, showFailed, searchQuery])

  const handleCopy = (e, key, text) => {
    if (e) e.stopPropagation()
    navigator.clipboard.writeText(text)
    setCopiedId(key)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task History"
        breadcrumbs={[
          { label: 'Task', href: '/dashboard/playground/task' },
          { label: 'History' },
        ]}
        description="Inspect past Task API executions, latencies, token usage, and full synthesis reports."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchTasks}
              disabled={loading}
              title="Refresh task history"
            >
              <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/dashboard/playground/task')}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              New Task
            </Button>
          </>
        }
      />

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground font-medium">Mode</span>
            <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'FAST', label: 'Fast' },
                { id: 'STANDARD', label: 'Standard' },
                { id: 'DEEP', label: 'Deep' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModeFilter(m.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    modeFilter === m.id
                      ? 'bg-card text-foreground shadow-2xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-muted-foreground font-medium">Status</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground/85">
              <input
                type="checkbox"
                checked={showCompleted}
                onChange={(e) => setShowCompleted(e.target.checked)}
                className="rounded border-border accent-primary"
              />
              <span>Completed</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground/85">
              <input
                type="checkbox"
                checked={showRunning}
                onChange={(e) => setShowRunning(e.target.checked)}
                className="rounded border-border accent-primary"
              />
              <span>Running</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground/85">
              <input
                type="checkbox"
                checked={showFailed}
                onChange={(e) => setShowFailed(e.target.checked)}
                className="rounded border-border accent-primary"
              />
              <span>Failed</span>
            </label>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search query or task ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
      </div>

      {/* Task History Table */}
      <div className="rounded-xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-foreground">Task History</h2>
            <span className="text-xs font-mono text-muted-foreground">({filtered.length})</span>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs font-mono text-muted-foreground">
            Loading task history...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">
            No tasks match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-5">Query</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Latency</th>
                  <th className="py-3 px-4">Tokens</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-xs">
                {filtered.map((t) => {
                  const taskId = t.id || t.run?.run_id
                  const queryText = t.query || t.prompt || 'Untitled Task'
                  const mode = String(t.run?.mode ?? t.mode ?? 'FAST').toUpperCase()
                  const status = String(t.run?.status ?? t.status ?? 'COMPLETED').toUpperCase()
                  const createdAt = t.createdAt || t.run?.created_at

                  return (
                    <tr
                      key={taskId}
                      onClick={() => navigate(`/dashboard/playground/task/${taskId}`)}
                      className="hover:bg-muted/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground truncate">{queryText}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, `q-${taskId}`, queryText)}
                            className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                            title="Copy Prompt"
                          >
                            {copiedId === `q-${taskId}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="text-[11px] font-mono text-muted-foreground mt-0.5 truncate">
                          {taskId}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="outline" className="text-[10px] font-mono uppercase">
                          {mode}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-foreground/85">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          {formatDuration(t)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-foreground/85">
                        {formatTokens(t)}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-foreground/85">
                        {formatCost(t)}
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground font-mono whitespace-nowrap">
                        {formatRelativeTime(createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => navigate(`/dashboard/playground/task/${taskId}`)}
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
                                title="Task actions"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem
                                onClick={() => navigate(`/dashboard/playground/task/${taskId}`)}
                                className="text-xs cursor-pointer gap-2"
                              >
                                <Play className="h-3.5 w-3.5" />
                                Open in Playground
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => navigate(`/dashboard/tasks/${taskId}`)}
                                className="text-xs cursor-pointer gap-2"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                View Task Report
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleCopy(null, `id-${taskId}`, taskId)}
                                className="text-xs cursor-pointer gap-2"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                Copy Task ID
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleCopy(null, `q-${taskId}`, queryText)}
                                className="text-xs cursor-pointer gap-2"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Copy Prompt
                              </DropdownMenuItem>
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
