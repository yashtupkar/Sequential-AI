import React, { useState, useEffect, useRef } from 'react'
import { Badge } from '@/components/ui/badge'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  Clock,
  Cpu,
  Coins,
  AlertOctagon,
} from 'lucide-react'

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function getRootDomain(domain) {
  if (!domain) return ''
  const parts = domain.split('.').filter(Boolean)
  if (parts.length <= 2) return domain
  return parts.slice(-2).join('.')
}

export function SourceFavicon({ url, domain, className = 'w-4 h-4' }) {
  const [failed, setFailed] = useState(false)
  const rawDomain = domain || getDomain(url)
  const resolvedDomain = getRootDomain(rawDomain)

  if (!resolvedDomain || failed) {
    const letter = (resolvedDomain || rawDomain || '?').charAt(0).toUpperCase()
    return (
      <span
        className={`${className} rounded-full bg-zinc-200 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center text-[9px] font-mono font-bold shrink-0 select-none`}
        title={rawDomain}
      >
        {letter}
      </span>
    )
  }

  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(resolvedDomain)}&sz=64`}
      alt={resolvedDomain}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} rounded-full object-contain shrink-0 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 p-0.5`}
    />
  )
}

function StageNode({ status }) {
  if (status === 'completed') {
    return (
      <div className="w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
      </div>
    )
  }
  if (status === 'active') {
    return (
      <div className="w-6 h-6 rounded-full bg-zinc-200/70 dark:bg-zinc-800 border border-zinc-400 dark:border-zinc-600 flex items-center justify-center shrink-0">
        <Loader2 className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-200 animate-spin" />
      </div>
    )
  }
  if (status === 'failed') {
    return (
      <div className="w-6 h-6 rounded-full bg-rose-500/15 border border-rose-500/50 flex items-center justify-center shrink-0">
        <XCircle className="h-3.5 w-3.5 text-rose-500" />
      </div>
    )
  }
  return (
    <div className="w-6 h-6 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 flex items-center justify-center shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600" />
    </div>
  )
}

function SourceStatusBadge({ status }) {
  switch (status) {
    case 'fetched':
      return (
        <Badge variant="outline" className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10 gap-1">
          <CheckCircle2 className="h-2.5 w-2.5" /> Fetched
        </Badge>
      )
    case 'fetching':
      return (
        <Badge variant="outline" className="text-[10px] font-mono text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800/70 gap-1">
          <Loader2 className="h-2.5 w-2.5 animate-spin" /> Fetching
        </Badge>
      )
    case 'failed':
      return (
        <Badge variant="outline" className="text-[10px] font-mono text-rose-600 dark:text-rose-400 border-rose-500/30 bg-rose-500/10 gap-1">
          <XCircle className="h-2.5 w-2.5" /> Failed
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="text-[10px] font-mono text-zinc-500 border-zinc-300 dark:border-zinc-700">
          Discovered
        </Badge>
      )
  }
}

const STAGE_DEFS = [
  {
    key: 'planning',
    title: 'Planning & Query Decomposition',
    subtitle: 'Analyzing intent and breaking main query into targeted sub-queries',
  },
  {
    key: 'search',
    title: 'Web Search & Source Discovery',
    subtitle: 'Querying search indices and ranking high-authority domains',
  },
  {
    key: 'scraping',
    title: 'Source Fetching & Ingestion',
    subtitle: 'Fetching page content and chunking into semantic memory',
  },
  {
    key: 'extraction',
    title: 'Fact Extraction & Evidence',
    subtitle: 'Extracting verified claims and scoring source confidence',
  },
  {
    key: 'evaluation',
    title: 'Gap Evaluation & Verification',
    subtitle: 'Checking evidence coverage and verifying cross-source claims',
  },
  {
    key: 'synthesis',
    title: 'Synthesis & Quality Guardrails',
    subtitle: 'Compiling structured report and validating citations',
  },
]

export default function TaskExecutionProgress({
  streamState,
  isRunning = false,
  isFailed = false,
  errorMessage = '',
  fallbackQuery = '',
}) {
  const {
    stages = {},
    subQueries = [],
    searchQueries = [],
    sources = [],
    facts = [],
    guardrails = [],
    metrics = {},
    startedAt,
    durationMs,
    mainQuery,
    status: streamStatus,
    error: streamError,
  } = streamState || {}

  const hasFailed = isFailed || streamStatus === 'failed'
  const resolvedError = errorMessage || streamError || ''

  const [elapsedMs, setElapsedMs] = useState(0)
  const [expandedStages, setExpandedStages] = useState({
    planning: true,
    search: false,
    scraping: false,
    extraction: false,
    evaluation: false,
    synthesis: false,
  })
  const [userToggled, setUserToggled] = useState({})
  const stageRefs = useRef({})
  const factsContainerRef = useRef(null)
  const sourcesContainerRef = useRef(null)

  useEffect(() => {
    if (!isRunning || !startedAt) {
      if (durationMs != null) setElapsedMs(durationMs)
      return
    }
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startedAt)
    }, 100)
    return () => clearInterval(interval)
  }, [isRunning, startedAt, durationMs])

  // Keep completed stages open; auto-expand active/failed stages
  useEffect(() => {
    setExpandedStages((prev) => {
      const next = { ...prev }
      let changed = false
      for (const s of STAGE_DEFS) {
        if (userToggled[s.key]) continue
        const st = stages[s.key]?.status
        const shouldBeOpen = st === 'active' || st === 'failed' || st === 'completed'
        if (shouldBeOpen && !next[s.key]) {
          next[s.key] = true
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [stages, userToggled])

  // Auto-scroll to active/failed stage card when running
  useEffect(() => {
    if (!isRunning && !hasFailed) return
    const targetKey = STAGE_DEFS.find(
      (s) => stages[s.key]?.status === 'active' || stages[s.key]?.status === 'failed'
    )?.key
    if (targetKey && stageRefs.current[targetKey]) {
      stageRefs.current[targetKey].scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [stages, isRunning, hasFailed])

  // Auto-scroll internal lists (sources / facts) as new items arrive
  useEffect(() => {
    if (!isRunning) return
    if (sourcesContainerRef.current) {
      sourcesContainerRef.current.scrollTop = sourcesContainerRef.current.scrollHeight
    }
  }, [sources.length, isRunning])

  useEffect(() => {
    if (!isRunning) return
    if (factsContainerRef.current) {
      factsContainerRef.current.scrollTop = factsContainerRef.current.scrollHeight
    }
  }, [facts.length, isRunning])

  const toggleStage = (key) => {
    setUserToggled((prev) => ({ ...prev, [key]: true }))
    setExpandedStages((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const completedCount = STAGE_DEFS.filter((s) => stages[s.key]?.status === 'completed').length
  const activeCount = STAGE_DEFS.filter((s) => stages[s.key]?.status === 'active').length
  const progressPct = Math.min(
    100,
    Math.round(((completedCount + activeCount * 0.5) / STAGE_DEFS.length) * 100)
  )

  const fetchedCount = sources.filter((s) => s.status === 'fetched').length
  const failedSourcesCount = sources.filter((s) => s.status === 'failed').length
  const displayDuration = durationMs != null ? durationMs : elapsedMs

  return (
    <div className="w-full space-y-4">
      {/* Live Telemetry Bar */}
      <div
        className={`rounded-xl border p-4 space-y-3 shadow-xs ${
          hasFailed
            ? 'border-rose-500/40 bg-rose-500/[0.04] dark:bg-rose-950/20'
            : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {hasFailed ? (
              <AlertOctagon className="h-4 w-4 text-rose-500 shrink-0" />
            ) : isRunning ? (
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-zinc-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-zinc-700 dark:bg-zinc-200" />
              </span>
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            )}
            <span className="text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100">
              {hasFailed
                ? 'Pipeline Execution Failed'
                : isRunning
                  ? 'Live Pipeline Execution'
                  : 'Execution Pipeline Complete'}
            </span>
            <Badge
              variant="outline"
              className={`text-[10px] font-mono ${
                hasFailed
                  ? 'border-rose-500/40 text-rose-500 bg-rose-500/10'
                  : ''
              }`}
            >
              {completedCount}/{STAGE_DEFS.length} stages
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-zinc-500 dark:text-zinc-400" />
              {(displayDuration / 1000).toFixed(1)}s
            </span>
            <span className="flex items-center gap-1">
              <Globe className="h-3 w-3 text-zinc-500 dark:text-zinc-400" />
              {fetchedCount}/{sources.length} sources
            </span>
            <span className="flex items-center gap-1">
              <Layers className="h-3 w-3 text-zinc-500 dark:text-zinc-400" />
              {metrics.factsFound || facts.length} facts
            </span>
            {metrics.tokens > 0 && (
              <span className="flex items-center gap-1">
                <Cpu className="h-3 w-3 text-zinc-500 dark:text-zinc-400" />
                {metrics.tokens.toLocaleString()} tok
              </span>
            )}
            {metrics.cost > 0 && (
              <span className="flex items-center gap-1 text-zinc-700 dark:text-zinc-200">
                <Coins className="h-3 w-3" />
                ${Number(metrics.cost).toFixed(4)}
              </span>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hasFailed ? 'bg-rose-500' : isRunning ? 'bg-zinc-700 dark:bg-zinc-300' : 'bg-emerald-500'
            }`}
            style={{ width: `${hasFailed ? Math.max(progressPct, 15) : isRunning ? Math.max(progressPct, 8) : 100}%` }}
          />
        </div>

        {hasFailed && resolvedError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-mono text-rose-600 dark:text-rose-300">
            {resolvedError}
          </div>
        )}
      </div>

      {/* 5-Stage Timeline Accordion Stepper */}
      <div className="relative space-y-2.5">
        {STAGE_DEFS.map((stage, idx) => {
          const rawStatus = stages[stage.key]?.status || 'pending'
          const st = !isRunning && !hasFailed && rawStatus === 'active' ? 'completed' : rawStatus
          const isOpen = Boolean(expandedStages[stage.key])
          const isLast = idx === STAGE_DEFS.length - 1

          let countBadge = null
          if (stage.key === 'planning' && subQueries.length > 0) {
            countBadge = `${subQueries.length} sub-queries`
          } else if (stage.key === 'search' && sources.length > 0) {
            countBadge = `${sources.length} sources`
          } else if (stage.key === 'scraping' && sources.length > 0) {
            countBadge = failedSourcesCount > 0
              ? `${fetchedCount}/${sources.length} fetched · ${failedSourcesCount} failed`
              : `${fetchedCount}/${sources.length} fetched`
          } else if (stage.key === 'extraction' && (facts.length > 0 || metrics.factsFound > 0)) {
            countBadge = `${Math.max(facts.length, metrics.factsFound || 0)} facts`
          } else if (stage.key === 'evaluation' && st === 'completed') {
            countBadge = 'Verified'
          } else if (stage.key === 'synthesis' && guardrails.length > 0) {
            countBadge = `${guardrails.length} checks`
          }

          return (
            <div
              key={stage.key}
              ref={(el) => { stageRefs.current[stage.key] = el }}
              className="relative flex gap-3"
            >
              {/* Vertical Connector Rail */}
              <div className="flex flex-col items-center pt-3">
                <StageNode status={st} />
                {!isLast && (
                  <div
                    className={`w-px flex-1 mt-1.5 ${
                      st === 'completed'
                        ? 'bg-emerald-500/40'
                        : st === 'failed'
                          ? 'bg-rose-500/40'
                          : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                  />
                )}
              </div>

              {/* Stage Card */}
              <div
                className={`flex-1 min-w-0 rounded-xl border transition-colors overflow-hidden ${
                  st === 'failed'
                    ? 'border-rose-500/40 bg-rose-500/[0.03] dark:bg-rose-950/15'
                    : st === 'active'
                      ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-50/70 dark:bg-zinc-900/60'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleStage(stage.key)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {stage.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {stage.subtitle}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {countBadge && (
                      <Badge variant="secondary" className="text-[10px] font-mono">
                        {countBadge}
                      </Badge>
                    )}
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-3.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/70 space-y-2.5 text-xs">
                    {/* Stage 1: Planning & Sub-queries */}
                    {stage.key === 'planning' && (
                      <div className="space-y-2">
                        {(mainQuery || fallbackQuery) && (
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                            Query: <span className="text-zinc-800 dark:text-zinc-200">{mainQuery || fallbackQuery}</span>
                          </div>
                        )}
                        {subQueries.length > 0 ? (
                          <div className="grid grid-cols-1 gap-1.5">
                            {subQueries.map((sq, sqIdx) => (
                              <div
                                key={sqIdx}
                                className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 flex items-start gap-2.5"
                              >
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 shrink-0">
                                  Q{sqIdx + 1}
                                </span>
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                                    {sq.query}
                                  </p>
                                  {sq.purpose && (
                                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                      {sq.purpose}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] font-mono text-zinc-400">
                            {st === 'active' ? 'Decomposing query into sub-queries...' : 'Waiting to start planning...'}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Stage 2: Search */}
                    {stage.key === 'search' && (
                      <div className="space-y-2">
                        {searchQueries.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {searchQueries.map((sq, i) => (
                              <Badge key={i} variant="outline" className="text-[10px] font-mono gap-1 py-0.5">
                                <Search className="h-2.5 w-2.5 text-zinc-500" />
                                <span className="truncate max-w-[260px]">{sq.query}</span>
                              </Badge>
                            ))}
                          </div>
                        )}
                        {sources.length > 0 ? (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                            Discovered and ranked {sources.length} candidate source URLs.
                          </p>
                        ) : (
                          <p className="text-[11px] font-mono text-zinc-400">
                            {st === 'active' ? 'Searching web indices...' : 'Waiting for search stage...'}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Stage 3: Sources & Logos */}
                    {stage.key === 'scraping' && (
                      <div className="space-y-1.5">
                        {sources.length > 0 ? (
                          <div
                            ref={sourcesContainerRef}
                            className="divide-y divide-zinc-100 dark:divide-zinc-800/70 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-y-auto max-h-72 bg-zinc-50/40 dark:bg-zinc-950/40"
                          >
                            {sources.map((src, srcIdx) => (
                              <div
                                key={src.url || srcIdx}
                                className="p-2.5 flex items-start justify-between gap-3 hover:bg-white dark:hover:bg-zinc-900/70 transition-colors"
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <div className="mt-0.5 p-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0">
                                    <SourceFavicon url={src.url} domain={src.domain} className="w-5 h-5" />
                                  </div>
                                  <div className="min-w-0 space-y-0.5">
                                    <a
                                      href={src.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="flex items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white transition-colors group"
                                    >
                                      <span className="truncate">{src.title || src.domain || src.url}</span>
                                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" />
                                    </a>
                                    <div className="text-[10px] font-mono text-zinc-400 truncate">
                                      {src.domain || getDomain(src.url)} • {src.url}
                                    </div>
                                    {src.snippet && (
                                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1">
                                        {src.snippet}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="shrink-0 pt-0.5">
                                  <SourceStatusBadge status={src.status} />
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] font-mono text-zinc-400">
                            {st === 'active' ? 'Fetching source pages...' : 'No sources queued yet...'}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Stage 4: Fact Extraction */}
                    {stage.key === 'extraction' && (
                      <div className="space-y-1.5">
                        {facts.length > 0 ? (
                          <div
                            ref={factsContainerRef}
                            className="space-y-1.5 max-h-64 overflow-y-auto pr-1"
                          >
                            {facts.map((fact, factIdx) => {
                              const srcDomain = getDomain(fact.sourceUrl || fact.sourceId || '')
                              return (
                                <div
                                  key={fact.id || factIdx}
                                  className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      {fact.sourceUrl && (
                                        <SourceFavicon url={fact.sourceUrl} domain={srcDomain} className="w-5 h-5" />
                                      )}
                                      <span className="text-[10px] font-mono text-zinc-500 truncate">
                                        {srcDomain || fact.sourceId || `Fact #${factIdx + 1}`}
                                      </span>
                                    </div>
                                    {fact.confidence != null && (() => {
                                      const c = fact.confidence
                                      const num = typeof c === 'number' ? c : Number(c)
                                      const isNumeric = !Number.isNaN(num) && String(c).trim() !== ''
                                      const label = isNumeric
                                        ? `${num <= 1 ? Math.round(num * 100) : Math.round(num)}% conf`
                                        : String(c).toUpperCase()
                                      const upper = String(c).toUpperCase()
                                      const colorCls =
                                        upper === 'LOW' || (isNumeric && (num <= 1 ? num < 0.5 : num < 50))
                                          ? 'text-rose-600 dark:text-rose-400 border-rose-500/30'
                                          : upper === 'MEDIUM' || (isNumeric && (num <= 1 ? num < 0.75 : num < 75))
                                            ? 'text-amber-600 dark:text-amber-400 border-amber-500/30'
                                            : 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                      return (
                                        <Badge variant="outline" className={`text-[10px] font-mono shrink-0 ${colorCls}`}>
                                          {label}
                                        </Badge>
                                      )
                                    })()}
                                  </div>
                                  <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
                                    {fact.claim}
                                  </p>
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] font-mono text-zinc-400">
                            {st === 'active' ? 'Extracting structured claims from scraped chunks...' : 'Waiting for scraped content...'}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Stage 5: Gap Evaluation & Verification */}
                    {stage.key === 'evaluation' && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-mono text-zinc-400">
                          {st === 'failed'
                            ? 'Evaluation failed.'
                            : st === 'active'
                              ? 'Evaluating evidence gaps and verifying cross-source claims...'
                              : st === 'completed'
                                ? 'Evidence coverage evaluated and claims verified.'
                                : 'Waiting for fact extraction...'}
                        </p>
                      </div>
                    )}

                    {/* Stage 6: Synthesis & Guardrails */}
                    {stage.key === 'synthesis' && (
                      <div className="space-y-2">
                        {guardrails.length > 0 ? (
                          <div className="space-y-1.5">
                            {guardrails.map((g, gIdx) => (
                              <div
                                key={gIdx}
                                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {g.passed ? (
                                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                  ) : (
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                  )}
                                  <span className="text-xs text-zinc-700 dark:text-zinc-300 truncate">
                                    {g.details || g.checkType}
                                  </span>
                                </div>
                                <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                                  {g.passed ? 'Passed' : g.severity || 'Warning'}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] font-mono text-zinc-400">
                            {st === 'failed'
                              ? 'Synthesis failed before completion.'
                              : st === 'active'
                                ? 'Synthesizing final report from verified facts...'
                                : st === 'completed'
                                  ? 'Report synthesis completed.'
                                  : 'Waiting for fact extraction...'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
