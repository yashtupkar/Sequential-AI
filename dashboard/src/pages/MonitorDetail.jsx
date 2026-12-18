import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api, API_BASE_URL } from '@/api/client'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/PageHeader'
import {
  Play,
  History,
  ChevronLeft,
  Copy,
  Check,
  X,
  Inbox,
  Loader2,
  RotateCw,
} from 'lucide-react'

function formatFrequency(m) {
  if (!m) return '-'
  if (m.cronExpression) return m.cronExpression
  const ms = m.intervalMs || 15_000
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)}h`
  return `${Math.round(ms / 86_400_000)}d`
}

export default function MonitorDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { dbUser } = useAuth()

  const [monitor, setMonitor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [triggering, setTriggering] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [copiedKey, setCopiedKey] = useState(null)
  const streamAbortRef = useRef(null)

  const fetchMonitorDetail = async () => {
    try {
      const res = await api.getMonitor(id)
      setMonitor(res.data?.data || null)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load monitor')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMonitorDetail()

    // Subscribe to real-time SSE updates for this monitor
    const controller = new AbortController()
    streamAbortRef.current = controller
    const token = localStorage.getItem('seq-token')
    const activeOrgId = localStorage.getItem('seq_active_org_id')
    const headers = {}
    if (token) headers.Authorization = `Bearer ${token}`
    if (activeOrgId) headers['x-organization-id'] = activeOrgId

    ;(async () => {
      try {
        const resp = await fetch(`${API_BASE_URL}/monitors/${id}/stream`, {
          headers,
          signal: controller.signal,
        })
        if (!resp.ok || !resp.body) return
        const reader = resp.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const frames = buffer.split('\n\n')
          buffer = frames.pop() || ''
          for (const frame of frames) {
            if (frame.includes('data: ')) {
              await fetchMonitorDetail()
            }
          }
        }
      } catch {
        // stream closed
      }
    })()

    return () => {
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const handleCopy = (key, text) => {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 1500)
  }

  const handleTriggerRun = async () => {
    setTriggering(true)
    try {
      await api.triggerMonitor(id)
      setTimeout(fetchMonitorDetail, 1000)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to trigger run')
    } finally {
      setTriggering(false)
    }
  }

  const handleCancelMonitor = async () => {
    setCancelling(true)
    try {
      await api.deleteMonitor(id)
      await fetchMonitorDetail()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to cancel monitor')
    } finally {
      setCancelling(false)
    }
  }

  const handleResumeMonitor = async () => {
    setCancelling(true)
    try {
      await api.resumeMonitor(id)
      await fetchMonitorDetail()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to resume monitor')
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center text-xs font-mono text-zinc-500">
        Loading monitor {id}...
      </div>
    )
  }

  if (!monitor) {
    return (
      <div className="min-h-[calc(100vh-4rem)] px-8 py-10 max-w-5xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => navigate('/dashboard/monitor/history')}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" /> Back to history
        </button>
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-6 text-sm text-red-400">
          {error || 'Monitor not found'}
        </div>
      </div>
    )
  }

  const runs = monitor.runs || []
  const events = monitor.events || []
  const baselineRun = runs[runs.length - 1] || null
  const isCancelled = monitor.status === 'DELETED' || monitor.status === 'PAUSED'

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <PageHeader
        title={monitor.name || 'Monitor Detail'}
        breadcrumbs={[
          { label: 'Monitor', href: '/dashboard/monitor' },
          { label: 'History', href: '/dashboard/monitor/history' },
          { label: id },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/dashboard/monitor/history')}
            >
              <History className="h-3.5 w-3.5" />
              History
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/dashboard/playground/monitor')}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              New Monitor
            </Button>
          </>
        }
      />

      {/* Back Link */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/dashboard/monitor/history')}
          className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back to history
        </button>
      </div>

      {error && (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      {/* Summary Card */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-mono font-bold text-zinc-900 dark:text-white">
              {monitor.id}
            </span>
            <button
              type="button"
              onClick={() => handleCopy('id', monitor.id)}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              title="Copy Monitor ID"
            >
              {copiedKey === 'id' ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <span className="text-xs text-zinc-500">
              {monitor.mode === 'CONTINUOUS' ? 'Stream' : 'Snapshot'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                monitor.status === 'ACTIVE'
                  ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                  : monitor.status === 'ERROR'
                    ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                    : 'bg-zinc-500/10 text-zinc-400 border border-zinc-500/20'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  monitor.status === 'ACTIVE'
                    ? 'bg-blue-400'
                    : monitor.status === 'ERROR'
                      ? 'bg-red-400'
                      : 'bg-zinc-400'
                }`}
              />
              {monitor.status === 'ACTIVE'
                ? 'Active'
                : monitor.status === 'DELETED'
                  ? 'Cancelled'
                  : monitor.status}
            </span>
          </div>

          {!isCancelled ? (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelMonitor}
              className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-zinc-500 hover:text-red-500 transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              {cancelling ? 'Cancelling...' : 'Cancel Monitor'}
            </button>
          ) : (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleResumeMonitor}
              className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-emerald-500 hover:text-emerald-400 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {cancelling ? 'Resuming...' : 'Resume Monitor'}
            </button>
          )}
        </div>

        {/* Target URL */}
        <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 break-all">
          {monitor.url}
        </div>

        {/* Baseline Run */}
        {baselineRun && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Baseline Run
            </div>
            <button
              type="button"
              onClick={() => handleCopy('baseline', baselineRun.id)}
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 cursor-pointer"
            >
              <span>{baselineRun.id}</span>
              {copiedKey === 'baseline' ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3 text-zinc-400" />
              )}
            </button>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 text-xs">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Frequency
            </div>
            <div className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
              {formatFrequency(monitor)}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Created
            </div>
            <div className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
              {new Date(monitor.createdAt).toLocaleString()}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Created By
            </div>
            <div className="font-mono font-medium text-zinc-900 dark:text-zinc-100 truncate">
              {dbUser?.email || 'API Key'}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Events
            </div>
            <div className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
              {monitor._count?.events ?? events.length}
            </div>
          </div>
        </div>
      </div>

      {/* Updates Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
            Updates
          </h2>
          <button
            type="button"
            disabled={triggering || isCancelled}
            onClick={handleTriggerRun}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer disabled:opacity-40"
          >
            {triggering ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Trigger run
          </button>
        </div>

        {events.length === 0 && runs.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] p-14 text-center space-y-2.5">
            <Inbox className="h-6 w-6 text-zinc-500 mx-auto" />
            <p className="text-xs text-zinc-500">
              No events yet, expect results when something on the web changes.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 font-semibold">
                      {ev.type}
                    </span>
                    <span className="text-zinc-500">#{ev.sequence}</span>
                  </div>
                  <span className="text-xs font-mono text-zinc-500">
                    {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </div>
                {ev.payload?.diff && (
                  <pre className="text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 overflow-x-auto">
                    {JSON.stringify(ev.payload.diff, null, 2)}
                  </pre>
                )}
                {ev.payload?.data && !ev.payload?.diff && (
                  <pre className="text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 overflow-x-auto max-h-48">
                    {JSON.stringify(ev.payload.data, null, 2)}
                  </pre>
                )}
              </div>
            ))}

            {/* Recent Runs Fallback/Log */}
            {runs.length > 0 && (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Run Executions ({runs.length})
                </div>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 text-xs font-mono">
                  {runs.map((r) => (
                    <div key={r.id} className="px-4 py-2.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            r.status === 'CHANGED' || r.status === 'ALERT_TRIGGERED'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : r.status === 'FAILED'
                                ? 'bg-red-500/10 text-red-400'
                                : 'bg-zinc-500/10 text-zinc-400'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="text-zinc-500">{r.httpStatus || '-'}</span>
                        <span className="text-zinc-400 truncate">
                          {r.errorMessage || (r.diff ? 'Diff detected' : 'Checked')}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-zinc-500 shrink-0">
                        <span>{r.durationMs != null ? `${r.durationMs}ms` : '-'}</span>
                        <span>{new Date(r.startedAt).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
