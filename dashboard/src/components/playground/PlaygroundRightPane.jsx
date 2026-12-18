import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton as UiSkeleton } from '@/components/ui/skeleton'
import { Check, Copy, Code2, RotateCw, Search, CheckCircle2, ExternalLink, Brain, ChevronDown, ChevronUp, ChevronRight, Globe, XCircle, RotateCcw, Activity, ArrowUpRight } from 'lucide-react'
import CodeDialog from '@/components/CodeDialog'
import TaskExecutionProgress, { SourceFavicon } from '@/components/tasks/TaskExecutionProgress'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import ReactJsonModule from 'react-json-view'
const ReactJson = ReactJsonModule.default || ReactJsonModule
import { useTheme } from '@/context/ThemeContext'

// ─── Basis & Citations Block (Matches Screenshot) ───────────────────────────
function BasisBlock({ basis }) {
    const [expanded, setExpanded] = React.useState(true)
    if (!basis || basis.length === 0) return null

    const primary = basis[0]
    const confidence = primary.confidence ?? 0.9
    const confidenceLabel =
        confidence >= 0.75 ? 'High confidence' : confidence >= 0.45 ? 'Medium confidence' : 'Low confidence'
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

    const allCitations = basis.flatMap((b) => b.citations || [])
    const uniqueCitations = []
    const seenUrls = new Set()
    for (const c of allCitations) {
        if (c.url && !seenUrls.has(c.url)) {
            seenUrls.add(c.url)
            uniqueCitations.push(c)
        }
    }

    return (
        <div className="space-y-2">
            {/* Top Header Outside Card: BASIS + Confidence */}
            <div className="flex items-center justify-between gap-4 px-0.5">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    BASIS
                </span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${confidenceColor}`}>
                    <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                    {confidenceLabel}
                </span>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] p-4 sm:p-5 space-y-4">
                {/* Reasoning Summary (Always visible even when collapsed) */}
                {basis.map((b, bi) =>
                    b.reasoning ? (
                        <p key={bi} className="text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                            {b.reasoning}
                        </p>
                    ) : null
                )}

                {/* Larger Logo Strip + Collapse/Expand Toggle */}
                {uniqueCitations.length > 0 && (
                    <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center -space-x-2">
                            {uniqueCitations.slice(0, 8).map((cite, idx) => (
                                <a
                                    key={idx}
                                    href={cite.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    title={cite.title || cite.url}
                                    className="ring-2 ring-white dark:ring-[#111113] rounded-full hover:z-10 transition-transform hover:scale-110"
                                >
                                    <SourceFavicon url={cite.url} className="w-7 h-7" />
                                </a>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => setExpanded((v) => !v)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                            <span>{expanded ? 'Collapse' : `Expand (${uniqueCitations.length})`}</span>
                            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>
                    </div>
                )}

                {/* Numbered Citations List */}
                {expanded && uniqueCitations.length > 0 && (
                    <div className="space-y-4 pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70">
                        {uniqueCitations.map((cite, ci) => (
                            <div key={ci} className="flex items-start gap-3 text-xs">
                                <span className="font-mono text-zinc-400 dark:text-zinc-500 pt-1 shrink-0">
                                    [{ci + 1}]
                                </span>
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <SourceFavicon url={cite.url} className="w-5 h-5 shrink-0" />
                                        <a
                                            href={cite.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="font-semibold text-zinc-900 dark:text-zinc-100 hover:text-zinc-700 dark:hover:text-white transition-colors inline-flex items-center gap-1.5 truncate"
                                        >
                                            <span className="truncate">{cite.title || cite.url}</span>
                                            <ExternalLink className="h-3 w-3 text-zinc-400 shrink-0" />
                                        </a>
                                    </div>
                                    <div className="text-[11px] font-mono text-zinc-500 truncate pl-7">
                                        {cite.url}
                                    </div>
                                    {cite.excerpts && cite.excerpts.length > 0 && (
                                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed pl-7 line-clamp-4">
                                            {cite.excerpts[0]}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

export default function PlaygroundRightPane({
    leftWidth,
    state,
    setters,
    handlers
}) {
    const {
        currentResult,
        isOutputCopied,
        outputFormat,
        normalizedCategory,
        isRunning,
        executionStep,
        streamState,
        activeCategoryMeta,
        isCodeModalOpen,
        prompt,
        mode,
        isStructuredOutput,
        schemaTemplate,
        responseFormat,
        includeTrace,
        location,
        language,
        alertThreshold,
        webhookUrl,
        pollingInterval,
        namespace,
        topK,
        similarityThreshold,
        extractRelations,
        recentMonitors = [],
        loadingMonitors = false,
    } = state

    const navigate = useNavigate()
    const { theme } = useTheme()
    const [showInlinePipeline, setShowInlinePipeline] = useState(false)
    const [copiedMonitorId, setCopiedMonitorId] = useState(null)
    const [monitorStatusFilter, setMonitorStatusFilter] = useState('ALL') // 'ALL' | 'ACTIVE' | 'CANCELLED'

    const {
        setOutputFormat,
        setIsCodeModalOpen,
    } = setters

    const {
        handleCopyCurrentOutput,
        handleRunTask,
    } = handlers

    // ── Derived helpers pulling from the new { run, output } envelope ──
    const run = currentResult?.run
    const output = currentResult?.output
    const usage = run?.usage || currentResult?.usage
    const durationMs = usage?.duration_ms
    const durationLabel = durationMs != null ? `${(durationMs / 1000).toFixed(2)}s` : null
    const tokensLabel = usage?.tokens?.total
    const costLabel = usage?.cost
    const taskStatus = (currentResult?.status || run?.status || '').toUpperCase()
    const isTaskCanceled = taskStatus === 'CANCELED' || taskStatus === 'CANCELLED' || streamState?.status === 'canceled'
    const isTaskFailed = !isTaskCanceled && (taskStatus === 'FAILED' || streamState?.status === 'failed')
    const failedErrorMessage = currentResult?.error || run?.error || streamState?.error || 'An unexpected error occurred while executing this task.'

    return (
        <div
            style={{ width: `${100 - leftWidth}%` }}
            className="w-full lg:w-auto flex-1 h-full bg-background px-5 sm:px-6 py-3.5 flex flex-col justify-between relative overflow-hidden min-h-0"
        >
            {/* Top Bar of Results Pane */}
            <div className="flex items-center justify-between pb-3 border-b border-border/80 gap-3 shrink-0">
                {/* Left Actions: Telemetry / Copy / Status */}
                <div className="flex items-center gap-2">
                    {currentResult && (
                        <>
                            {/* Telemetry pill */}
                            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                                {durationLabel && (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{durationLabel}</span>
                                )}
                                {durationLabel && tokensLabel && <span>•</span>}
                                {tokensLabel != null && (
                                    <span>{tokensLabel.toLocaleString()} tok</span>
                                )}
                                {tokensLabel && costLabel && <span>•</span>}
                                {costLabel != null && (
                                    <span className="text-zinc-700 dark:text-zinc-300">${Number(costLabel).toFixed(4)}</span>
                                )}
                            </div>

                            {/* Copy Output Button */}
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleCopyCurrentOutput}
                                className="rounded h-7 px-2.5 text-xs border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono gap-1 cursor-pointer shadow-xs"
                            >
                                {isOutputCopied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                {isOutputCopied ? 'Copied' : 'Copy'}
                            </Button>
                        </>
                    )}
                </div>

                {/* Format Option Toggle: Markdown | JSON | Trace */}
                <div className="flex items-center gap-1 p-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    {[
                        { id: 'markdown', label: normalizedCategory === 'monitor' ? 'Stream' : normalizedCategory === 'memory' ? 'Entities' : 'Markdown' },
                        { id: 'json', label: 'JSON' },
                        { id: 'trace', label: 'Trace' },
                    ].map((fmt) => {
                        const isSelected = outputFormat === fmt.id
                        return (
                            <button
                                key={fmt.id}
                                type="button"
                                onClick={() => setOutputFormat(fmt.id)}
                                className={`px-3 py-1 rounded text-xs font-mono font-medium transition-all cursor-pointer flex items-center gap-1.5 ${isSelected
                                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs border border-zinc-200 dark:border-zinc-700/60 font-semibold'
                                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                                    }`}
                            >
                                <span>{fmt.label}</span>
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* Center Canvas Area: Empty State, Running State, or Rendered Result */}
            <div className="flex-1 overflow-y-auto py-4 min-h-0">
                {isRunning ? (
                    /* Running / Pipeline Progress */
                    normalizedCategory === 'task' ? (
                        <div className="pb-16 px-1">
                            <TaskExecutionProgress
                                streamState={streamState}
                                isRunning={true}
                                fallbackQuery={prompt}
                            />
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-16">
                            <div className="relative mx-auto w-12 h-12 flex items-center justify-center">
                                <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-ping" />
                                <RotateCw className="h-7 w-7 text-primary animate-spin" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                                    Executing {activeCategoryMeta.label}
                                </h3>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono animate-pulse">
                                    {executionStep}
                                </p>
                            </div>
                        </div>
                    )
                ) : currentResult ? (
                    /* Completed Result View */
                    <div className="space-y-4 w-full pb-16 px-2">
                        {/* View: Primary Markdown / Stream / Entities */}
                        {outputFormat === 'markdown' && (
                            <div className="space-y-5">
                                {isTaskCanceled ? (
                                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.05] p-5 space-y-3">
                                        <div className="flex items-start gap-3">
                                            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-500 shrink-0">
                                                <XCircle className="h-5 w-5" />
                                            </div>
                                            <div className="space-y-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-sm font-bold text-foreground">
                                                        Manually Stopped
                                                    </h3>
                                                    <Badge variant="outline" className="text-[10px] font-mono border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10">
                                                        Manually Stopped
                                                    </Badge>
                                                </div>
                                                <p className="text-xs text-muted-foreground font-mono break-words">
                                                    {currentResult?.error || run?.error || 'Execution was stopped by the user.'}
                                                </p>
                                            </div>
                                        </div>
                                        {handleRunTask && (
                                            <div>
                                                <Button
                                                    type="button"
                                                    variant="primary"
                                                    size="sm"
                                                    onClick={handleRunTask}
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    Run Again
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                ) : isTaskFailed && !output?.content ? (
                                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/[0.04] dark:bg-rose-950/20 p-5 space-y-4">
                                        <div className="flex items-start gap-3">
                                            <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-500 shrink-0">
                                                <XCircle className="h-5 w-5" />
                                            </div>
                                            <div className="space-y-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                                                        Task Execution Failed
                                                    </h3>
                                                    <Badge variant="outline" className="text-[10px] font-mono border-rose-500/40 text-rose-500 bg-rose-500/10">
                                                        {taskStatus || 'FAILED'}
                                                    </Badge>
                                                </div>
                                                <p className="text-xs text-zinc-600 dark:text-zinc-400 font-mono break-words">
                                                    {failedErrorMessage}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            {handleRunTask && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={handleRunTask}
                                                    className="rounded h-8 px-3 text-xs font-mono gap-1.5 bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    Retry Task
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setOutputFormat('trace')}
                                                className="rounded h-8 px-3 text-xs font-mono border-zinc-300 dark:border-zinc-700 cursor-pointer"
                                            >
                                                Inspect Failure in Trace
                                            </Button>
                                        </div>
                                    </div>
                                ) : null}

                                {normalizedCategory === 'task' && streamState?.events?.length > 0 && !isTaskFailed && (
                                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden">
                                        <div className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                                            <button
                                                type="button"
                                                onClick={() => setShowInlinePipeline((v) => !v)}
                                                className="flex items-center gap-2 font-mono text-zinc-700 dark:text-zinc-300 hover:text-primary transition-colors cursor-pointer"
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                                <span className="font-semibold">Execution Pipeline</span>
                                                <span className="text-zinc-400">•</span>
                                                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                                                    <Globe className="h-3 w-3" /> {streamState.sources?.length || 0} sources
                                                </span>
                                                <span className="text-zinc-400">•</span>
                                                <span className="text-[11px] text-zinc-500">
                                                    {Math.max(streamState.facts?.length || 0, streamState.metrics?.factsFound || 0)} facts
                                                </span>
                                                {showInlinePipeline ? <ChevronDown className="h-3.5 w-3.5 ml-1" /> : <ChevronRight className="h-3.5 w-3.5 ml-1" />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setOutputFormat('trace')}
                                                className="text-[11px] font-mono text-primary hover:underline cursor-pointer"
                                            >
                                                Open Trace Tab
                                            </button>
                                        </div>
                                        {showInlinePipeline && (
                                            <div className="p-3 border-t border-zinc-200 dark:border-zinc-800">
                                                <TaskExecutionProgress
                                                    streamState={streamState}
                                                    isRunning={false}
                                                    fallbackQuery={prompt}
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                                <div className="prose dark:prose-invert prose-sm max-w-none leading-relaxed font-sans text-zinc-800 dark:text-zinc-200 prose-pre:bg-zinc-100 prose-pre:text-zinc-900 dark:prose-pre:bg-zinc-900 dark:prose-pre:text-zinc-100 prose-p:leading-relaxed prose-a:text-primary">
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{
                                            table: ({ node, ...props }) => <div className="overflow-x-auto my-6 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm"><table className="w-full text-sm text-left border-collapse" {...props} /></div>,
                                            thead: ({ node, ...props }) => <thead className="text-xs uppercase bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" {...props} />,
                                            th: ({ node, ...props }) => <th className="px-5 py-4 font-semibold" {...props} />,
                                            td: ({ node, ...props }) => <td className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800/50 text-zinc-700 dark:text-zinc-300 bg-white dark:bg-[#0a0a0a]" {...props} />,
                                            tr: ({ node, ...props }) => <tr className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors" {...props} />,
                                            h1: ({ node, ...props }) => <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white mt-10 mb-6 tracking-tight leading-tight" {...props} />,
                                            h2: ({ node, ...props }) => <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white mt-8 mb-5 tracking-tight" {...props} />,
                                            h3: ({ node, ...props }) => <h3 className="text-lg sm:text-xl font-semibold text-zinc-900 dark:text-white mt-6 mb-4 tracking-tight" {...props} />,
                                            a: ({ node, href, children, ...props }) => {
                                                if (href && href.startsWith('https://cite.sequential.local/')) {
                                                    const idx = parseInt(href.split('/').pop(), 10) - 1
                                                    const allCites = output?.basis?.[0]?.citations || currentResult?.sources || []
                                                    const cite = allCites[idx]
                                                    if (cite?.url) {
                                                        return (
                                                            <a
                                                                href={cite.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                title={cite.title || cite.url}
                                                                className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700 text-[11px] font-mono text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 no-underline align-baseline transition-colors"
                                                            >
                                                                <SourceFavicon url={cite.url} className="w-3.5 h-3.5" />
                                                                <span>[{idx + 1}]</span>
                                                            </a>
                                                        )
                                                    }
                                                }
                                                return (
                                                    <a href={href} target="_blank" rel="noreferrer" {...props}>
                                                        {children}
                                                    </a>
                                                )
                                            },
                                            img: ({ node, src, alt, ...props }) => (
                                                <figure className="my-5 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60">
                                                    <img
                                                        src={src}
                                                        alt={alt || 'Extracted visual'}
                                                        loading="lazy"
                                                        onError={(e) => {
                                                            if (e.currentTarget.parentElement) {
                                                                e.currentTarget.parentElement.style.display = 'none'
                                                            }
                                                        }}
                                                        className="w-full max-h-96 object-contain bg-white dark:bg-zinc-950"
                                                        {...props}
                                                    />
                                                    {alt && (
                                                        <figcaption className="px-3 py-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-800">
                                                            {alt}
                                                        </figcaption>
                                                    )}
                                                </figure>
                                            ),
                                        }}
                                    >
                                        {(() => {
                                            const raw = output?.content || ''
                                            const allCites = output?.basis?.[0]?.citations || currentResult?.sources || []
                                            if (!allCites.length) return raw
                                            return raw.replace(/\[(\d+)\](?!\()/g, (m, num) => {
                                                const n = parseInt(num, 10)
                                                return n >= 1 && n <= allCites.length
                                                    ? `[${n}](https://cite.sequential.local/${n})`
                                                    : m
                                            })
                                        })()}
                                    </ReactMarkdown>
                                </div>

                                {/* Monitor Specific: Live Event Stream Rows */}
                                {output?.events && (
                                    <div className="pt-2 space-y-2">
                                        <span className="text-[11px] font-mono font-semibold uppercase text-zinc-500 tracking-wider">
                                            Live Stream Ingest ({output.events.length} Events)
                                        </span>
                                        <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-900/50 shadow-xs font-mono text-xs">
                                            {output.events.map((evt, i) => (
                                                <div key={i} className="p-2.5 flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                                        <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                                                            {evt.status}
                                                        </Badge>
                                                        <span className="text-zinc-800 dark:text-zinc-200">{evt.note}</span>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-zinc-500 text-[11px]">
                                                        <span className="text-emerald-600 dark:text-emerald-400">{evt.latency}</span>
                                                        <span>{evt.time}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Memory Specific: Extracted Entities & Graph */}
                                {output?.entities && (
                                    <div className="pt-2 space-y-2">
                                        <span className="text-[11px] font-mono font-semibold uppercase text-zinc-500 tracking-wider">
                                            Matched Entity Nodes ({output.entities.length})
                                        </span>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {output.entities.map((ent, i) => (
                                                <div
                                                    key={i}
                                                    className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs space-y-1.5"
                                                >
                                                    <div className="flex items-center justify-between text-xs">
                                                        <Badge variant="outline" className="text-[10px] font-mono text-primary border-primary/30">
                                                            {ent.type}
                                                        </Badge>
                                                        <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                                            {(ent.score * 100).toFixed(1)}% match
                                                        </span>
                                                    </div>
                                                    <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">{ent.name}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* ── Agent Reasoning Trace (Basis) — Task only, when includeTrace ── */}
                                {output?.basis && output.basis.length > 0 && (
                                    <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
                                        <BasisBlock basis={output.basis} />
                                    </div>
                                )}
                            </div>
                        )}

                        {/* View: Raw JSON */}
                        {outputFormat === 'json' && (
                            <div className="rounded-xl border bg-[#1e1e1e]  dark:border-zinc-800 font-mono text-xs overflow-auto shadow-inner h-[80vh] w-full p-4">
                                <ReactJson
                                    src={currentResult}
                                    theme="monokai"
                                    iconStyle="triangle"
                                    collapsed={false}
                                    shouldCollapse={(field) => {
                                        return field.name === 'execution'
                                    }}
                                    enableClipboard={false}
                                    displayDataTypes={false}
                                    displayObjectSize={true}
                                    style={{ backgroundColor: 'transparent' }}
                                />
                            </div>
                        )}

                        {/* View: Execution Trace */}
                        {outputFormat === 'trace' && (
                            <div className="space-y-3">
                                {/* Run summary row */}
                                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                                        Duration: <strong className="text-zinc-900 dark:text-zinc-100">{durationLabel ?? '—'}</strong>
                                    </span>
                                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                                        Workers: <strong className="text-zinc-900 dark:text-zinc-100">{run?.metadata?.executionSummary?.workers?.total ?? '—'}</strong>
                                    </span>
                                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                                        Format: <strong className="text-zinc-900 dark:text-zinc-100">{responseFormat || '—'}</strong>
                                    </span>
                                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                                        Trace: <strong className={includeTrace ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>{includeTrace ? 'enabled' : 'disabled'}</strong>
                                    </span>
                                </div>
                                {normalizedCategory === 'task' && streamState?.events?.length > 0 ? (
                                    <TaskExecutionProgress
                                        streamState={streamState}
                                        isRunning={false}
                                        isFailed={isTaskFailed}
                                        errorMessage={failedErrorMessage}
                                        fallbackQuery={prompt}
                                    />
                                ) : (
                                    <div className="space-y-2">
                                        {[
                                            { step: '1. Intent & Spec Decomposition', duration: '140ms', status: 'done' },
                                            { step: '2. Multi-Agent Vector & Stream Ingestion', duration: '980ms', status: 'done' },
                                            { step: '3. Verification & Cross-Source Deduplication', duration: '410ms', status: 'done' },
                                            { step: '4. Final Synthesis & Schema Alignment', duration: '520ms', status: 'done' },
                                        ].map((item, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 text-xs font-mono shadow-xs"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                                    <span className="text-zinc-800 dark:text-zinc-200">{item.step}</span>
                                                </div>
                                                <span className="text-zinc-500 text-[11px]">{item.duration}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Show reasoning trace inline in Trace tab as well */}
                                {output?.basis && output.basis.length > 0 && (
                                    <div className="pt-2">
                                        <BasisBlock basis={output.basis} />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ) : normalizedCategory === 'monitor' ? (
                    /* Monitor Empty State: Cardless, Iconless Recent Monitors List with Status Filters */
                    (() => {
                        const filteredMonitors = recentMonitors.filter((m) => {
                            if (monitorStatusFilter === 'ACTIVE') return m.status === 'ACTIVE'
                            if (monitorStatusFilter === 'CANCELLED') return m.status === 'DELETED' || m.status === 'PAUSED'
                            return true
                        })
                        return (
                            <div className="space-y-3 py-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/70">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Recent Monitors
                                        </h3>
                                        {!loadingMonitors && (
                                            <span className="text-[11px] font-mono text-muted-foreground">
                                                ({filteredMonitors.length})
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <div className="inline-flex rounded-md border border-border bg-muted/50 p-0.5">
                                            {[
                                                { id: 'ALL', label: 'All' },
                                                { id: 'ACTIVE', label: 'Active' },
                                                { id: 'CANCELLED', label: 'Cancelled' },
                                            ].map((f) => (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => setMonitorStatusFilter(f.id)}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                                                        monitorStatusFilter === f.id
                                                            ? 'bg-card text-foreground shadow-2xs font-semibold'
                                                            : 'text-muted-foreground hover:text-foreground'
                                                    }`}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => navigate('/dashboard/monitor/history')}
                                            className="text-xs font-mono text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                        >
                                            View all
                                        </button>
                                    </div>
                                </div>

                                {loadingMonitors ? (
                                    <div className="divide-y divide-border/60">
                                        {[1, 2, 3, 4, 5].map((i) => (
                                            <div key={i} className="py-3 flex items-center justify-between gap-4">
                                                <div className="space-y-1.5 flex-1 min-w-0">
                                                    <UiSkeleton className="h-3.5 w-3/4 rounded" />
                                                    <UiSkeleton className="h-3 w-1/3 rounded" />
                                                </div>
                                                <UiSkeleton className="h-5 w-16 rounded-full shrink-0" />
                                            </div>
                                        ))}
                                    </div>
                                ) : filteredMonitors.length === 0 ? (
                                    <div className="py-10 text-center space-y-1.5">
                                        <p className="text-xs font-medium text-foreground">
                                            {recentMonitors.length === 0 ? 'No monitors yet' : 'No monitors match this filter'}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {recentMonitors.length === 0
                                                ? <>Enter any URL on the left and click <strong>Run Monitor</strong> to start tracking changes.</>
                                                : 'Try switching the status filter above.'}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-border/60">
                                        {filteredMonitors.map((m) => (
                                            <div
                                                key={m.id}
                                                onClick={() => navigate(`/dashboard/monitor/${m.id}`)}
                                                className="py-3 px-1.5 flex items-center justify-between gap-4 hover:bg-muted/40 rounded transition-colors cursor-pointer"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="text-xs font-mono font-medium text-foreground truncate">
                                                        {m.url}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
                                                        <span>{m.mode === 'CONTINUOUS' ? 'Stream' : 'Snapshot'}</span>
                                                        <span>·</span>
                                                        <span>{m.intervalMs ? `${Math.round(m.intervalMs / 1000)}s` : '15s'}</span>
                                                        <span>·</span>
                                                        <span>{m._count?.events ?? 0} updates</span>
                                                    </div>
                                                </div>

                                                <span
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                                                        m.status === 'ACTIVE'
                                                            ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                                                            : m.status === 'ERROR'
                                                                ? 'bg-red-500/10 text-red-500 border border-red-500/20'
                                                                : 'bg-muted text-muted-foreground border border-border'
                                                    }`}
                                                >
                                                    <span
                                                        className={`w-1.5 h-1.5 rounded-full ${
                                                            m.status === 'ACTIVE'
                                                                ? 'bg-blue-500'
                                                                : m.status === 'ERROR'
                                                                    ? 'bg-red-500'
                                                                    : 'bg-muted-foreground'
                                                        }`}
                                                    />
                                                    {m.status === 'ACTIVE' ? 'Active' : m.status === 'DELETED' ? 'Cancelled' : m.status}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )
                    })()
                ) : (
                    /* Empty State */
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-16">
                        <div className="w-12 h-12 rounded-full bg-muted border border-border flex items-center justify-center mx-auto text-muted-foreground shadow-inner">
                            <Search className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-sm font-semibold text-foreground">
                                No {activeCategoryMeta.label} results yet
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Enter a query or select an example and hit Run to see results.
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* Floating "Get Code" Button */}
            <div className="absolute bottom-5 right-5 z-10">
                <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setIsCodeModalOpen((v) => !v)}
                    className="font-mono shadow-lg"
                >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{isCodeModalOpen ? 'Hide Code' : 'Get Code'}</span>
                </Button>
            </div>

            {/* Floating Code Panel — bottom-right, no overlay */}
            {isCodeModalOpen &&
                <CodeDialog
                    prompt={prompt}
                    activeCategoryMeta={activeCategoryMeta}
                    normalizedCategory={normalizedCategory}
                    mode={mode}
                    isStructuredOutput={isStructuredOutput}
                    schemaTemplate={schemaTemplate}
                    responseFormat={responseFormat}
                    includeTrace={includeTrace}
                    location={location}
                    language={language}
                    alertThreshold={alertThreshold}
                    webhookUrl={webhookUrl}
                    pollingInterval={pollingInterval}
                    namespace={namespace}
                    topK={topK}
                    similarityThreshold={similarityThreshold}
                    extractRelations={extractRelations}
                    setIsCodeModalOpen={setIsCodeModalOpen}
                />
            }
        </div>
    )
}
