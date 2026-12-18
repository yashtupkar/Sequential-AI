import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import ReactJsonModule from 'react-json-view'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { api } from '@/api/client'
import { useTaskStream } from '@/hooks/useTaskStream'
import TaskExecutionProgress, { SourceFavicon } from '@/components/tasks/TaskExecutionProgress'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ChevronLeft,
  Copy,
  Check,
  Play,
  History,
  RotateCcw,
  ExternalLink,
  Loader2,
  XCircle,
  AlertCircle,
  FileText,
  ShieldCheck,
  GitBranch,
  Code2,
  Square,
} from 'lucide-react'

const ReactJson = ReactJsonModule.default || ReactJsonModule

function BasisSection({ basis = [], sources = [] }) {
  const [expanded, setExpanded] = useState(true)

  const allCitations = basis.flatMap((b) => b.citations || [])
  const mergedSources = allCitations.length > 0 ? allCitations : sources
  const uniqueCitations = []
  const seenUrls = new Set()
  for (const c of mergedSources) {
    if (c?.url && !seenUrls.has(c.url)) {
      seenUrls.add(c.url)
      uniqueCitations.push(c)
    }
  }

  const primary = basis[0]
  const confidence = primary?.confidence ?? (uniqueCitations.length > 0 ? 0.9 : null)
  const confidenceLabel =
    confidence == null
      ? null
      : confidence >= 0.75
        ? 'High confidence'
        : confidence >= 0.45
          ? 'Medium confidence'
          : 'Low confidence'
  const confidenceColor =
    confidence >= 0.75
      ? 'text-emerald-500'
      : confidence >= 0.45
        ? 'text-amber-500'
        : 'text-rose-500'
  const dotColor =
    confidence >= 0.75
      ? 'bg-emerald-500'
      : confidence >= 0.45
        ? 'bg-amber-500'
        : 'bg-rose-500'

  if ((!basis || basis.length === 0) && uniqueCitations.length === 0) {
    return (
      <div className="rounded-xl border border-border/80 bg-card p-8 text-center text-xs text-muted-foreground">
        No basis or citations recorded for this task.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted-foreground">
          Basis &amp; Citations
        </span>
        {confidenceLabel && (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${confidenceColor}`}>
            <span className={`w-2 h-2 rounded-full ${dotColor}`} />
            {confidenceLabel}
          </span>
        )}
      </div>

      <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none">
        {basis.map((b, bi) =>
          b.reasoning ? (
            <p key={bi} className="text-xs sm:text-[13px] text-foreground/85 leading-relaxed">
              {b.reasoning}
            </p>
          ) : null
        )}

        {uniqueCitations.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex items-center -space-x-2">
                  {uniqueCitations.slice(0, 8).map((cite, idx) => (
                    <a
                      key={idx}
                      href={cite.url}
                      target="_blank"
                      rel="noreferrer"
                      title={cite.title || cite.url}
                      className="ring-2 ring-card rounded-full hover:z-10 transition-transform hover:scale-110"
                    >
                      <SourceFavicon url={cite.url} domain={cite.domain} className="w-5 h-5" />
                    </a>
                  ))}
                </div>
                <span className="text-xs font-mono text-muted-foreground">
                  {uniqueCitations.length} verified source{uniqueCitations.length === 1 ? '' : 's'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-xs font-mono text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {expanded ? 'Hide sources' : 'Show sources'}
              </button>
            </div>

            {expanded && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                {uniqueCitations.map((c, i) => (
                  <a
                    key={c.url || i}
                    href={c.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 rounded-lg border border-border/80 bg-muted/25 hover:bg-muted/50 transition-colors flex items-center justify-between gap-2 group text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SourceFavicon url={c.url} domain={c.domain} className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate group-hover:text-primary transition-colors text-[11px]">
                          {c.title || c.url}
                        </p>
                        <span className="text-[10px] text-muted-foreground font-mono truncate block">
                          {c.domain || c.url}
                        </span>
                      </div>
                    </div>
                    <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0 group-hover:text-primary" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function TaskDetail() {
  const { isSyncing } = useAuth()
  const { theme } = useTheme()
  const { id } = useParams()
  const navigate = useNavigate()

  const [task, setTask] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('markdown') // 'markdown' | 'basis' | 'trace' | 'json'
  const [copiedKey, setCopiedKey] = useState(null)
  const [canceling, setCanceling] = useState(false)

  const fetchTask = useCallback(async () => {
    if (!id) return
    try {
      const res = await api.getTaskStatus(id)
      if (res.data) {
        setTask(res.data)
        const st = res.data.status || res.data.run?.status
        if (st && !['COMPLETED', 'FAILED', 'CANCELED'].includes(st)) {
          setActiveTab('trace')
        }
      }
      setError('')
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load task details')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (!isSyncing && id) {
      setLoading(true)
      fetchTask()
    }
  }, [isSyncing, id, fetchTask])

  const { streamState } = useTaskStream(id, {
    enabled: !isSyncing && Boolean(id),
    onComplete: () => {
      fetchTask()
      setActiveTab('markdown')
    },
  })

  const handleCopy = (key, text) => {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 1500)
  }

  const handleCancel = async () => {
    if (!id || canceling) return
    setCanceling(true)
    try {
      await api.cancelTask(id)
      await fetchTask()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to stop task')
    } finally {
      setCanceling(false)
    }
  }

  if (loading || isSyncing) {
    return (
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center text-xs font-mono text-muted-foreground">
        Loading task {id}...
      </div>
    )
  }

  if (!task && error) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/dashboard/tasks/history')}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" /> Back to history
        </button>
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-xs text-destructive flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      </div>
    )
  }

  const run = task?.run
  const output = task?.output
  const status = String(
    task?.status ||
      run?.status ||
      (streamState.status === 'completed'
        ? 'COMPLETED'
        : streamState.status === 'failed'
          ? 'FAILED'
          : 'RUNNING')
  ).toUpperCase()
  const isTerminal = ['COMPLETED', 'FAILED', 'CANCELED'].includes(status)
  const isRunning = !isTerminal
  const isFailed = status === 'FAILED' || status === 'CANCELED' || streamState.status === 'failed'
  const failedError = task?.error || run?.error || streamState.error || 'Task execution failed.'

  const queryText = task?.query || streamState.mainQuery || `Task ${id}`
  const modeLabel = String(run?.mode ?? task?.mode ?? streamState.mode ?? 'STANDARD').toUpperCase()
  const reportContent = output?.content || (typeof output === 'string' ? output : '')
  const basis = output?.basis || task?.basis || []
  const sources = (task?.sources && task.sources.length > 0) ? task.sources : (streamState.sources || [])

  const durationMs =
    run?.execution?.executionTimeMs ??
    run?.usage?.duration_ms ??
    task?.usage?.duration_ms ??
    streamState.durationMs
  const durationLabel = durationMs != null ? `${(Number(durationMs) / 1000).toFixed(2)}s` : (isRunning ? 'Running...' : '—')
  const totalTokens =
    run?.execution?.tokensUsed ??
    run?.usage?.tokens?.total ??
    task?.usage?.tokens?.total ??
    streamState.metrics?.tokens ??
    0
  const totalCost =
    run?.execution?.costTotal ??
    run?.usage?.cost ??
    task?.usage?.cost ??
    streamState.metrics?.cost ??
    0
  const createdAt = run?.created_at || task?.createdAt

  const tabs = [
    { id: 'markdown', label: 'Markdown', icon: FileText },
    { id: 'basis', label: `Basis (${basis.length || sources.length})`, icon: ShieldCheck },
    { id: 'trace', label: `Trace (${streamState.events?.length || 0})`, icon: GitBranch },
    { id: 'json', label: 'JSON', icon: Code2 },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Detail"
        breadcrumbs={[
          { label: 'Task', href: '/dashboard/playground/task' },
          { label: 'History', href: '/dashboard/tasks/history' },
          { label: id },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/dashboard/tasks/history')}
            >
              <History className="h-3.5 w-3.5" />
              History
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

      {/* Back Link */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/dashboard/tasks/history')}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back to history
        </button>
      </div>

      {/* Summary Card (MonitorDetail style) */}
      <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-mono font-bold text-foreground">
              {id}
            </span>
            <button
              type="button"
              onClick={() => handleCopy('id', id)}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
              title="Copy Task ID"
            >
              {copiedKey === 'id' ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <Badge variant="outline" className="text-[10px] font-mono uppercase">
              {modeLabel}
            </Badge>
            <StatusBadge status={status} />
          </div>

          <div className="flex items-center gap-2">
            {isRunning && (
              <Button
                variant="destructive"
                size="xs"
                disabled={canceling}
                onClick={handleCancel}
              >
                <Square className="h-3 w-3 fill-current" />
                {canceling ? 'Stopping...' : 'Stop Task'}
              </Button>
            )}
            <Button
              variant="outline"
              size="xs"
              onClick={() => handleCopy('report', reportContent || JSON.stringify(task, null, 2))}
            >
              {copiedKey === 'report' ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedKey === 'report' ? 'Copied' : 'Copy Output'}
            </Button>
            <Button
              variant="primary"
              size="xs"
              onClick={() => navigate(`/dashboard/playground/task/${id}`)}
            >
              <RotateCcw className="h-3 w-3" />
              Open in Playground
            </Button>
          </div>
        </div>

        {/* Query Prompt */}
        <div className="text-sm font-medium text-foreground leading-relaxed">
          {queryText}
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-border/80 text-xs">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Latency
            </div>
            <div className="font-mono font-semibold text-foreground tabular-nums">
              {durationLabel}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Tokens
            </div>
            <div className="font-mono font-semibold text-foreground tabular-nums">
              {Number(totalTokens).toLocaleString()}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Cost
            </div>
            <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ${Number(totalCost).toFixed(4)}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Created
            </div>
            <div className="font-mono font-medium text-foreground">
              {createdAt ? new Date(createdAt).toLocaleString() : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3">
          <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-card text-foreground shadow-2xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-primary' : ''}`} />
                  <span>{tab.label}</span>
                  {tab.id === 'trace' && isRunning && (
                    <Loader2 className="h-3 w-3 animate-spin text-primary" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* 1. Markdown Output View */}
        {activeTab === 'markdown' && (
          <div className="space-y-5">
            {isRunning && !reportContent ? (
              <TaskExecutionProgress
                streamState={streamState}
                isRunning={true}
                fallbackQuery={queryText}
              />
            ) : isFailed && !reportContent ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">Task Execution Failed</h3>
                    <p className="text-xs font-mono text-muted-foreground break-words">
                      {failedError}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none">
                  {reportContent ? (
                    <div className="prose dark:prose-invert prose-sm max-w-none leading-relaxed font-sans text-foreground/90 prose-pre:bg-muted prose-pre:text-foreground prose-p:leading-relaxed prose-a:text-primary">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          table: ({ node, ...props }) => (
                            <div className="overflow-x-auto my-6 rounded-xl border border-border shadow-xs">
                              <table className="w-full text-sm text-left border-collapse" {...props} />
                            </div>
                          ),
                          thead: ({ node, ...props }) => (
                            <thead className="text-xs uppercase bg-muted/60 border-b border-border text-foreground" {...props} />
                          ),
                          th: ({ node, ...props }) => <th className="px-5 py-3.5 font-semibold" {...props} />,
                          td: ({ node, ...props }) => <td className="px-5 py-3.5 border-b border-border/60 text-foreground/85 bg-card" {...props} />,
                          tr: ({ node, ...props }) => <tr className="hover:bg-muted/40 transition-colors" {...props} />,
                          h1: ({ node, ...props }) => <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground mt-8 mb-5 tracking-tight leading-tight" {...props} />,
                          h2: ({ node, ...props }) => <h2 className="text-xl sm:text-2xl font-bold text-foreground mt-7 mb-4 tracking-tight" {...props} />,
                          h3: ({ node, ...props }) => <h3 className="text-lg sm:text-xl font-semibold text-foreground mt-5 mb-3 tracking-tight" {...props} />,
                          a: ({ node, href, children, ...props }) => {
                            if (href && href.startsWith('https://cite.sequential.local/')) {
                              const idx = parseInt(href.split('/').pop(), 10) - 1
                              const allCites = basis?.[0]?.citations || sources || []
                              const cite = allCites[idx]
                              if (cite?.url) {
                                return (
                                  <a
                                    href={cite.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    title={cite.title || cite.url}
                                    className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-md bg-muted border border-border text-[11px] font-mono text-foreground/85 hover:border-foreground/40 no-underline align-baseline transition-colors"
                                  >
                                    <SourceFavicon url={cite.url} domain={cite.domain} className="w-3.5 h-3.5" />
                                    <span>[{idx + 1}]</span>
                                  </a>
                                )
                              }
                            }
                            return (
                              <a href={href} target="_blank" rel="noreferrer" className="text-primary hover:underline" {...props}>
                                {children}
                              </a>
                            )
                          },
                          img: ({ node, src, alt, ...props }) => (
                            <figure className="my-5 rounded-xl overflow-hidden border border-border bg-muted/30">
                              <img
                                src={src}
                                alt={alt || 'Extracted visual'}
                                loading="lazy"
                                onError={(e) => {
                                  if (e.currentTarget.parentElement) {
                                    e.currentTarget.parentElement.style.display = 'none'
                                  }
                                }}
                                className="w-full max-h-96 object-contain bg-card"
                                {...props}
                              />
                              {alt && (
                                <figcaption className="px-3 py-2 text-[11px] font-mono text-muted-foreground border-t border-border">
                                  {alt}
                                </figcaption>
                              )}
                            </figure>
                          ),
                        }}
                      >
                        {(() => {
                          const allCites = basis?.[0]?.citations || sources || []
                          if (!allCites.length) return reportContent
                          return reportContent.replace(/\[(\d+)\](?!\()/g, (m, num) => {
                            const n = parseInt(num, 10)
                            return n >= 1 && n <= allCites.length
                              ? `[${n}](https://cite.sequential.local/${n})`
                              : m
                          })
                        })()}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-xs font-mono text-muted-foreground">
                      No markdown output available for this task.
                    </p>
                  )}
                </div>

                {(basis.length > 0 || sources.length > 0) && (
                  <BasisSection basis={basis} sources={sources} />
                )}
              </>
            )}
          </div>
        )}

        {/* 2. Basis & Citations View */}
        {activeTab === 'basis' && (
          <BasisSection basis={basis} sources={sources} />
        )}

        {/* 3. Trace & Pipeline Logs View */}
        {activeTab === 'trace' && (
          <div className="space-y-4">
            <TaskExecutionProgress
              streamState={streamState}
              isRunning={isRunning}
              isFailed={isFailed}
              errorMessage={failedError}
              fallbackQuery={queryText}
            />

            <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none">
              <div className="px-5 py-3.5 border-b border-border/80 flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Streamed Execution Events</span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {streamState.events?.length || 0} events
                </span>
              </div>
              <pre className="p-4 bg-muted/30 text-foreground font-mono text-[11px] overflow-x-auto max-h-[420px] leading-relaxed">
                <code>
                  {streamState.events && streamState.events.length > 0
                    ? streamState.events
                        .map((ev) => {
                          const ts = ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : ''
                          return `[${ts}] #${ev.sequence ?? '-'} [${ev.workerId || 'system'}] ${ev.type} ${JSON.stringify(ev.payload)}`
                        })
                        .join('\n')
                    : 'No streamed events recorded for this task.'}
                </code>
              </pre>
            </div>
          </div>
        )}

        {/* 4. JSON Output View */}
        {activeTab === 'json' && (
          <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none">
            <div className="px-5 py-3.5 border-b border-border/80 flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">Task JSON Payload</span>
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleCopy('json', JSON.stringify(task, null, 2))}
              >
                {copiedKey === 'json' ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === 'json' ? 'Copied JSON' : 'Copy JSON'}
              </Button>
            </div>
            <div className="p-4 overflow-x-auto text-xs">
              <ReactJson
                src={task || {}}
                theme={theme === 'dark' ? 'monokai' : 'rjv-default'}
                collapsed={2}
                displayDataTypes={false}
                enableClipboard={true}
                style={{ backgroundColor: 'transparent', fontSize: '12px' }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
