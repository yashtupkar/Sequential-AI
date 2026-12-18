import { useState, useEffect, useRef, useCallback } from 'react'
import { api, API_BASE_URL } from '@/api/client'

const INITIAL_STAGES = {
  planning: { status: 'pending', startedAt: null, completedAt: null },
  search: { status: 'pending', startedAt: null, completedAt: null },
  scraping: { status: 'pending', startedAt: null, completedAt: null },
  extraction: { status: 'pending', startedAt: null, completedAt: null },
  evaluation: { status: 'pending', startedAt: null, completedAt: null },
  synthesis: { status: 'pending', startedAt: null, completedAt: null },
}

const INITIAL_METRICS = {
  pagesFetched: 0,
  pagesExtracted: 0,
  factsFound: 0,
  tokens: 0,
  cost: 0,
  workersRunning: 0,
  workersCompleted: 0,
}

function createInitialState() {
  return {
    status: 'idle',
    mainQuery: '',
    mode: '',
    startedAt: null,
    durationMs: null,
    error: null,
    stages: {
      planning: { ...INITIAL_STAGES.planning },
      search: { ...INITIAL_STAGES.search },
      scraping: { ...INITIAL_STAGES.scraping },
      extraction: { ...INITIAL_STAGES.extraction },
      evaluation: { ...INITIAL_STAGES.evaluation },
      synthesis: { ...INITIAL_STAGES.synthesis },
    },
    subQueries: [],
    searchQueries: [],
    sources: [],
    facts: [],
    guardrails: [],
    metrics: { ...INITIAL_METRICS },
    events: [],
  }
}

function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function normalizeUrl(url) {
  return (url || '').trim().toLowerCase()
}

function reduceEvent(prev, eventData) {
  const { type, workerId, payload = {}, timestamp, sequence } = eventData
  const next = {
    ...prev,
    stages: { ...prev.stages },
    events: [...prev.events, { sequence, type, workerId, timestamp, payload }],
  }

  const markStage = (stageKey, status) => {
    const current = next.stages[stageKey] || { status: 'pending', startedAt: null, completedAt: null }
    next.stages[stageKey] = {
      ...current,
      status,
      startedAt: current.startedAt || timestamp || new Date().toISOString(),
      completedAt: status === 'completed' || status === 'failed' ? (timestamp || new Date().toISOString()) : current.completedAt,
    }
  }

  switch (type) {
    case 'task.started': {
      next.status = 'streaming'
      next.mainQuery = payload.query || prev.mainQuery
      next.mode = payload.mode || prev.mode
      next.startedAt = prev.startedAt || (timestamp ? new Date(timestamp).getTime() : Date.now())
      markStage('planning', 'active')
      break
    }

    case 'worker.started': {
      if (workerId === 'planner') {
        markStage('planning', 'active')
      } else if (workerId === 'search') {
        if (next.stages.planning.status === 'active') markStage('planning', 'completed')
        markStage('search', 'active')
        if (payload?.input?.query) {
          const exists = next.searchQueries.some((q) => q.query === payload.input.query)
          if (!exists) {
            next.searchQueries = [...next.searchQueries, { query: payload.input.query, status: 'running' }]
          }
        }
      } else if (workerId === 'scraper' || workerId === 'SCRAPE') {
        if (next.stages.search.status === 'active') markStage('search', 'completed')
        markStage('scraping', 'active')
      } else if (workerId === 'extract') {
        if (next.stages.scraping.status === 'active') markStage('scraping', 'completed')
        markStage('extraction', 'active')
      } else if (workerId === 'evaluate' || workerId === 'verify') {
        if (next.stages.extraction.status === 'active') markStage('extraction', 'completed')
        markStage('evaluation', 'active')
      } else if (workerId === 'synthesis') {
        if (next.stages.extraction.status === 'active') markStage('extraction', 'completed')
        if (next.stages.evaluation.status === 'active') markStage('evaluation', 'completed')
        markStage('synthesis', 'active')
      }
      break
    }

    case 'planner.subqueries': {
      const list = Array.isArray(payload.subQueries) ? payload.subQueries : []
      next.subQueries = list.map((sq) =>
        typeof sq === 'string' ? { query: sq, purpose: '' } : { query: sq.query || '', purpose: sq.purpose || '' }
      )
      markStage('planning', 'completed')
      break
    }

    case 'worker.completed': {
      if (workerId === 'planner') {
        markStage('planning', 'completed')
      } else if (workerId === 'search') {
        markStage('search', 'completed')
        next.searchQueries = next.searchQueries.map((q) => ({ ...q, status: 'completed' }))
      } else if (workerId === 'scraper') {
        markStage('scraping', 'completed')
      } else if (workerId === 'extract') {
        markStage('extraction', 'completed')
      } else if (workerId === 'evaluate' || workerId === 'verify') {
        markStage('evaluation', 'completed')
      } else if (workerId === 'synthesis') {
        markStage('synthesis', 'completed')
      }
      break
    }

    case 'worker.failed': {
      const errMsg = payload?.error?.error || payload?.error || 'Worker failed'
      if (workerId === 'planner') {
        markStage('planning', 'failed')
        next.error = errMsg
      } else if (workerId === 'search') markStage('search', 'failed')
      else if (workerId === 'scraper') markStage('scraping', 'failed')
      else if (workerId === 'extract') markStage('extraction', 'failed')
      else if (workerId === 'evaluate' || workerId === 'verify') markStage('evaluation', 'failed')
      else if (workerId === 'synthesis') {
        markStage('synthesis', 'failed')
        next.status = 'failed'
        next.error = errMsg
      }
      break
    }

    case 'search.result': {
      markStage('search', 'active')
      const url = payload.url
      if (url) {
        const key = normalizeUrl(url)
        const existingIdx = next.sources.findIndex((s) => normalizeUrl(s.url) === key)
        const entry = {
          id: payload.id,
          url,
          title: payload.title || url,
          domain: payload.domain || extractDomain(url),
          snippet: payload.snippet || '',
          status: existingIdx >= 0 ? next.sources[existingIdx].status : 'discovered',
        }
        if (existingIdx >= 0) {
          const updated = [...next.sources]
          updated[existingIdx] = { ...updated[existingIdx], ...entry }
          next.sources = updated
        } else {
          next.sources = [...next.sources, entry]
        }
      }
      break
    }

    case 'source.discovered':
    case 'source.fetching':
    case 'source.fetched':
    case 'source.failed': {
      const lifecycleStatus = type.split('.')[1] // discovered | fetching | fetched | failed
      if (lifecycleStatus === 'fetching' || lifecycleStatus === 'fetched') {
        if (next.stages.search.status === 'active') markStage('search', 'completed')
        markStage('scraping', 'active')
      }
      const url = payload.url
      if (url) {
        const key = normalizeUrl(url)
        const existingIdx = next.sources.findIndex((s) => normalizeUrl(s.url) === key)
        if (existingIdx >= 0) {
          const updated = [...next.sources]
          updated[existingIdx] = { ...updated[existingIdx], status: lifecycleStatus }
          next.sources = updated
        } else {
          next.sources = [
            ...next.sources,
            {
              url,
              title: url,
              domain: extractDomain(url),
              snippet: '',
              status: lifecycleStatus,
            },
          ]
        }
      }
      break
    }

    case 'facts.batch': {
      markStage('extraction', 'active')
      const incoming = Array.isArray(payload.facts) ? payload.facts : []
      if (incoming.length > 0) {
        next.facts = [...prev.facts, ...incoming]
        next.metrics = {
          ...next.metrics,
          factsFound: Math.max(next.metrics.factsFound, next.facts.length),
        }
      }
      break
    }

    case 'quality.guardrail.check': {
      markStage('synthesis', 'active')
      next.guardrails = [...prev.guardrails, payload]
      break
    }

    case 'execution.progress': {
      next.metrics = {
        ...next.metrics,
        pagesFetched: payload.pagesFetched ?? next.metrics.pagesFetched,
        pagesExtracted: payload.pagesExtracted ?? next.metrics.pagesExtracted,
        factsFound: Math.max(payload.factsFound ?? 0, next.facts.length),
        tokens: payload.tokens ?? next.metrics.tokens,
        cost: payload.cost ?? next.metrics.cost,
        workersRunning: payload.workersRunning ?? next.metrics.workersRunning,
        workersCompleted: payload.workersCompleted ?? next.metrics.workersCompleted,
      }
      break
    }

    case 'task.completed': {
      next.status = 'completed'
      next.durationMs = payload.durationMs ?? (next.startedAt ? Date.now() - next.startedAt : null)
      Object.keys(next.stages).forEach((k) => {
        if (next.stages[k].status === 'active' || next.stages[k].status === 'pending') {
          markStage(k, 'completed')
        }
      })
      break
    }

    case 'task.failed': {
      next.status = 'failed'
      next.error = payload.error || 'Task failed'
      break
    }

    case 'task.cancelled': {
      next.status = 'canceled'
      next.error = payload.error || 'Manually stopped by user'
      break
    }

    default:
      break
  }

  return next
}

export function useTaskStream(taskId, { enabled = true, onComplete, onError } = {}) {
  const [streamState, setStreamState] = useState(createInitialState)
  const onCompleteRef = useRef(onComplete)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onCompleteRef.current = onComplete
    onErrorRef.current = onError
  }, [onComplete, onError])

  const reset = useCallback(() => {
    setStreamState(createInitialState())
  }, [])

  useEffect(() => {
    if (!taskId || !enabled) return

    const abortController = new AbortController()
    let pollTimer = null
    let lastEventId = 0
    let finished = false

    setStreamState(() => ({
      ...createInitialState(),
      status: 'connecting',
      startedAt: Date.now(),
    }))

    const startPollingFallback = () => {
      if (finished || pollTimer) return
      pollTimer = setInterval(async () => {
        if (finished) {
          clearInterval(pollTimer)
          return
        }
        try {
          const res = await api.getTaskStatus(taskId)
          const taskData = res.data
          const st = taskData?.status || taskData?.run?.status
          if (st === 'COMPLETED' || st === 'FAILED' || st === 'CANCELED') {
            finished = true
            clearInterval(pollTimer)
            setStreamState((prev) => {
              const completedStages = { ...prev.stages }
              if (st === 'COMPLETED') {
                Object.keys(completedStages).forEach((k) => {
                  completedStages[k] = {
                    ...completedStages[k],
                    status: 'completed',
                    completedAt: completedStages[k]?.completedAt || new Date().toISOString(),
                  }
                })
              }
              return {
                ...prev,
                status: st === 'COMPLETED' ? 'completed' : st === 'CANCELED' ? 'canceled' : 'failed',
                stages: completedStages,
                error: taskData?.error || taskData?.run?.error || prev.error || (st === 'CANCELED' ? 'Manually stopped by user' : st === 'FAILED' ? 'Task execution failed' : null),
              }
            })
            onCompleteRef.current?.({ status: st, taskData })
          }
        } catch (err) {
          console.error('Polling fallback error:', err)
        }
      }, 2000)
    }

    const connectSSE = async () => {
      try {
        const token = localStorage.getItem('seq-token')
        const activeOrgId = localStorage.getItem('seq_active_org_id')
        const headers = {
          Accept: 'text/event-stream',
        }
        if (token) headers.Authorization = `Bearer ${token}`
        if (activeOrgId) headers['x-organization-id'] = activeOrgId
        if (lastEventId > 0) headers['Last-Event-ID'] = String(lastEventId)

        const response = await fetch(`${API_BASE_URL}/tasks/${taskId}/stream`, {
          method: 'GET',
          headers,
          signal: abortController.signal,
        })

        if (!response.ok || !response.body) {
          throw new Error(`Stream failed with status ${response.status}`)
        }

        setStreamState((prev) => ({
          ...prev,
          status: prev.status === 'completed' || prev.status === 'failed' ? prev.status : 'streaming',
        }))

        const reader = response.body.getReader()
        const decoder = new TextDecoder('utf-8')
        let buffer = ''

        while (!finished) {
          const { value, done } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const frames = buffer.split(/\r?\n\r?\n/)
          buffer = frames.pop() || ''

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(':')) continue

            let eventType = 'message'
            let dataLines = []
            let eventId = null

            for (const line of frame.split(/\r?\n/)) {
              if (line.startsWith('id:')) {
                eventId = line.slice(3).trim()
              } else if (line.startsWith('event:')) {
                eventType = line.slice(6).trim()
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim())
              }
            }

            if (eventId && !Number.isNaN(Number(eventId))) {
              lastEventId = Math.max(lastEventId, Number(eventId))
            }

            if (eventType === 'heartbeat' || dataLines.length === 0) continue

            try {
              const parsed = JSON.parse(dataLines.join('\n'))
              setStreamState((prev) => reduceEvent(prev, parsed))

              if (
                ['task.completed', 'task.failed', 'task.cancelled'].includes(parsed.type) ||
                (parsed.type === 'worker.failed' && ['synthesis', 'planner'].includes(parsed.workerId))
              ) {
                finished = true
                if (pollTimer) clearInterval(pollTimer)
                onCompleteRef.current?.(parsed)
              } else if (parsed.type === 'worker.completed' && parsed.workerId === 'synthesis') {
                // Synthesis finished; verify task completion immediately in case task.completed lags
                setTimeout(async () => {
                  if (finished) return
                  try {
                    const res = await api.getTaskStatus(taskId)
                    const st = res.data?.status || res.data?.run?.status
                    if (st === 'COMPLETED' || st === 'FAILED' || st === 'CANCELED') {
                      finished = true
                      if (pollTimer) clearInterval(pollTimer)
                      setStreamState((prev) => {
                        const completedStages = { ...prev.stages }
                        if (st === 'COMPLETED') {
                          Object.keys(completedStages).forEach((k) => {
                            completedStages[k] = {
                              ...completedStages[k],
                              status: 'completed',
                              completedAt: completedStages[k]?.completedAt || new Date().toISOString(),
                            }
                          })
                        }
                        return {
                          ...prev,
                          status: st === 'COMPLETED' ? 'completed' : 'failed',
                          stages: completedStages,
                        }
                      })
                      onCompleteRef.current?.({ status: st, taskData: res.data })
                    }
                  } catch { /* ignore */ }
                }, 350)
              }
            } catch (parseErr) {
              console.warn('Failed to parse SSE frame:', parseErr)
            }
          }
        }

        // If stream closed before terminal event, fall back to polling
        if (!finished && !abortController.signal.aborted) {
          startPollingFallback()
        }
      } catch (err) {
        if (abortController.signal.aborted) return
        console.warn('SSE stream disconnected, falling back to polling:', err.message)
        onErrorRef.current?.(err)
        startPollingFallback()
      }
    }

    connectSSE()
    // Always run a lightweight safety poll alongside SSE so completed tasks never hang in loading
    pollTimer = setTimeout(() => {
      if (!finished) {
        pollTimer = null
        startPollingFallback()
      }
    }, 2500)

    return () => {
      finished = true
      abortController.abort()
      if (pollTimer) clearInterval(pollTimer)
    }
  }, [taskId, enabled])

  return { streamState, reset }
}
