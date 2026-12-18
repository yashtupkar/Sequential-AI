import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Skeleton as UiSkeleton } from '@/components/ui/skeleton'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    DropdownMenuGroup,
} from '@/components/ui/dropdown-menu'
import { ExternalLink, ChevronDown, Play, RotateCw, Calendar, Link2, GitFork, Network, Workflow, GitPullRequest, Check, Zap, Clock, Square, Plus, ArrowUpRight } from 'lucide-react'

export default function PlaygroundLeftPane({
    leftWidth,
    state,
    setters,
    handlers,
    onOpenHistory,
}) {
    const navigate = useNavigate()
    const {
        activeCategoryMeta,
        normalizedCategory,
        prompt,
        mode,
        isStructuredOutput,
        schemaTemplate,
        responseFormat,
        includeTrace,
        location,
        language,
        dateRange,
        alertThreshold,
        webhookUrl,
        pollingInterval,
        namespace,
        topK,
        similarityThreshold,
        extractRelations,
        isRunning,
        isCanceling = false,
        currentResult,
        recentTasks = [],
        loadingHistory = false,
        activeTaskId,
    } = state

    const {
        setPrompt,
        setMode,
        setIsStructuredOutput,
        setSchemaTemplate,
        setResponseFormat,
        setIncludeTrace,
        setLocation,
        setLanguage,
        setDateRange,
        setAlertThreshold,
        setWebhookUrl,
        setPollingInterval,
        setNamespace,
        setTopK,
        setSimilarityThreshold,
        setExtractRelations,
    } = setters

    const { handleKeyDown, handleRunTask, handleCancelTask, handleNewTask } = handlers

    const MODELS = [
        { id: 'FAST', label: 'Fast', desc: 'Lightweight and faster (1 worker)', time: '10s - 20s', icon: Link2 },
        { id: 'STANDARD', label: 'Standard', desc: 'Efficient for standard tasks (4 workers)', time: '15s - 50s', icon: GitFork },
        { id: 'DEEP', label: 'Deep', desc: 'Balanced and strong at many tasks (6 DAGs)', time: '15s - 2min', icon: Network },
    ]
    const activeModel = MODELS.find(m => m.id === mode) || MODELS[0]

    return (
        <div
            style={{ width: `${leftWidth}%` }}
            className="w-full lg:w-auto h-full flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-border/80 bg-background shrink-0 overflow-y-auto space-y-5 p-5 sm:p-6"
        >
            <div className="space-y-5">
                {/* Header: API Title, New Task & History Buttons, Subtitle */}
                <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <h1 className="text-xl font-bold tracking-tight text-foreground truncate">
                                {activeCategoryMeta.label}
                            </h1>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {onOpenHistory && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={onOpenHistory}
                                    className="font-mono uppercase"
                                >
                                    <Clock className="h-3 w-3" />
                                    History
                                </Button>
                            )}
                            {normalizedCategory === 'task' && (activeTaskId || currentResult) && handleNewTask && (
                                <Button
                                    type="button"
                                    variant="primary"
                                    size="xs"
                                    onClick={handleNewTask}
                                    className="font-mono"
                                >
                                    <Plus className="h-3 w-3" />
                                    New Task
                                </Button>
                            )}
                        </div>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                        {activeCategoryMeta.subtitle}
                    </p>
                </div>

                {/* Query Input Card */}
                <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground/90 flex items-center gap-1">
                        {normalizedCategory === 'task' && 'Task Query & Spec'}
                        {normalizedCategory === 'monitor' && 'Target Stream / Endpoint'}
                        {normalizedCategory === 'memory' && 'Semantic Memory Query'}
                        <span className="text-red-500 font-bold">*</span>
                    </label>

                    <div className="rounded-xl border border-border bg-card p-3 shadow-2xs focus-within:border-primary/50 transition-all space-y-3">
                        <Textarea
                            placeholder={
                                activeCategoryMeta.defaultPrompt ||
                                (normalizedCategory === 'task'
                                    ? 'Ask any question, summary, extraction, or research topic...'
                                    : 'Enter endpoint URL or telemetry stream spec to monitor...')
                            }
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            onKeyDown={handleKeyDown}
                            rows={8}
                            className="min-h-[150px] resize-none border-0 p-1.5 text-xs font-sans bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none leading-relaxed"
                        />

                        {/* Bottom row inside Query box: Model + Monitor Controls & Run Button */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                            {/* Model Dropdown */}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-muted/50 hover:bg-muted transition-colors cursor-pointer border border-border text-xs font-semibold text-foreground"
                                    >
                                        <activeModel.icon className="h-3.5 w-3.5 text-foreground" strokeWidth={1.75} />
                                        <span>{activeModel.label}</span>
                                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align="start"
                                    className="w-[320px] bg-popover border-border rounded-xl p-1 shadow-2xl"
                                >
                                    <DropdownMenuGroup>
                                        {MODELS.map((item) => (
                                            <DropdownMenuItem
                                                key={item.id}
                                                onClick={() => setMode(item.id)}
                                                className={`group flex items-start justify-between p-3 cursor-pointer rounded-lg transition-colors ${
                                                    mode === item.id 
                                                        ? 'bg-muted/80' 
                                                        : 'hover:bg-muted/50'
                                                }`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    {/* Left Icon */}
                                                    <div className={`mt-0.5 transition-colors ${mode === item.id ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground'}`}>
                                                        <item.icon className="h-5 w-5 stroke-[1.5]" />
                                                    </div>
                                                    {/* Text content */}
                                                    <div className="flex flex-col gap-0.5">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[14px] font-bold text-foreground">{item.label}</span>
                                                        </div>
                                                        <span className="text-[12px] text-muted-foreground font-medium">{item.desc}</span>
                                                        <span className="text-[11px] text-muted-foreground/80 mt-0.5">{item.time}</span>
                                                    </div>
                                                </div>
                                                {/* Right Checkmark */}
                                                {mode === item.id && (
                                                    <Check className="h-4 w-4 text-emerald-500 mt-1" />
                                                )}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuGroup>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Monitor-only inline controls: Stream Mode & Time Interval */}
                            {normalizedCategory === 'monitor' && (
                                <>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <button
                                                type="button"
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-muted/50 hover:bg-muted transition-colors cursor-pointer border border-border text-xs font-medium text-foreground"
                                            >
                                                <Zap className="h-3.5 w-3.5 text-primary" />
                                                <span>
                                                    {mode === 'CONTINUOUS' ? 'Continuous' : mode === 'CRON' ? 'Scheduled' : 'Realtime'}
                                                </span>
                                                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                            </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="w-44 p-1">
                                            {[
                                                { id: 'REALTIME', label: 'Realtime' },
                                                { id: 'CONTINUOUS', label: 'Continuous' },
                                                { id: 'CRON', label: 'Scheduled' },
                                            ].map((m) => (
                                                <DropdownMenuItem
                                                    key={m.id}
                                                    onClick={() => setMode(m.id)}
                                                    className="text-xs cursor-pointer justify-between"
                                                >
                                                    <span>{m.label}</span>
                                                    {mode === m.id && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <button
                                                type="button"
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-muted/50 hover:bg-muted transition-colors cursor-pointer border border-border text-xs font-medium text-foreground"
                                            >
                                                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                                <span>{pollingInterval}</span>
                                                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                            </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="w-28 p-1">
                                            {['10s', '30s', '1m', '5m', '1h', '1d'].map((item) => (
                                                <DropdownMenuItem
                                                    key={item}
                                                    onClick={() => setPollingInterval(item)}
                                                    className="text-xs font-mono cursor-pointer justify-between"
                                                >
                                                    <span>{item}</span>
                                                    {pollingInterval === item && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </>
                            )}
                            </div>

                            {/* ▶ Run / ■ Stop Button */}
                            <div className="shrink-0">
                            {isRunning && normalizedCategory === 'task' && handleCancelTask ? (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={isCanceling}
                                    onClick={handleCancelTask}
                                    className="h-7 px-3.5 text-xs font-bold uppercase font-mono gap-1.5"
                                >
                                    {isCanceling ? (
                                        <>
                                            <RotateCw className="h-3 w-3 animate-spin" />
                                            <span>Stopping...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Square className="h-3 w-3 fill-current" />
                                            <span>Stop</span>
                                        </>
                                    )}
                                </Button>
                            ) : (
                                <Button
                                    size="sm"
                                    disabled={!prompt.trim() || isRunning || (normalizedCategory === 'task' && Boolean(activeTaskId))}
                                    onClick={handleRunTask}
                                    title={normalizedCategory === 'task' && activeTaskId ? 'Click New Task to run a new query' : undefined}
                                    className="h-7 px-3.5 text-xs font-bold uppercase text-white shadow-xs cursor-pointer flex items-center gap-1.5 font-mono transition-all hover:scale-102 active:scale-98 bg-primary hover:bg-primary/90"
                                >
                                    {isRunning ? (
                                        <>
                                            <RotateCw className="h-3 w-3 animate-spin" />
                                            <span>Running</span>
                                        </>
                                    ) : (
                                        <>
                                            <Play className="h-3 w-3 fill-current" />
                                            <span>Run {activeCategoryMeta.label.split(' ')[0]}</span>
                                        </>
                                    )}
                                </Button>
                            )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* ===================================================
                    CATEGORY-SPECIFIC CONTROLS & FILTERS
                =================================================== */}

                {normalizedCategory === 'task' && (
                    /* Task Controls */
                    <div className="space-y-3 pt-1">
                        {/* Compact Response Format & Trace Row */}
                        <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border/60">
                            <span className="text-xs font-medium text-muted-foreground">Response Format</span>
                            <div className="inline-flex rounded-md border border-border bg-muted/50 p-0.5">
                                {[
                                    { id: 'markdown', label: 'Markdown' },
                                    { id: 'json', label: 'JSON' },
                                ].map((fmt) => (
                                    <button
                                        key={fmt.id}
                                        type="button"
                                        onClick={() => setResponseFormat(fmt.id)}
                                        className={`px-2.5 py-0.5 rounded text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                                            responseFormat === fmt.id
                                                ? 'bg-card text-primary shadow-2xs font-semibold'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {fmt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* JSON Schema Template (only when format = json) */}
                        {responseFormat === 'json' && (
                            <div className="p-2.5 rounded-lg bg-muted/40 border border-border space-y-1">
                                <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                                    <span>TaskSpec Schema</span>
                                    <span>JSON</span>
                                </div>
                                <Textarea
                                    value={schemaTemplate}
                                    onChange={(e) => setSchemaTemplate(e.target.value)}
                                    rows={3}
                                    className="font-mono text-[11px] rounded bg-card border-border p-2 text-foreground resize-none focus-visible:ring-0"
                                />
                            </div>
                        )}

                        {/* Compact Include Trace Toggle (default active) */}
                        <label className="flex items-center justify-between cursor-pointer select-none py-1 text-xs text-foreground/85 hover:text-foreground">
                            <span className="font-medium text-muted-foreground">Include Reasoning Trace</span>
                            <Switch
                                checked={includeTrace}
                                onCheckedChange={setIncludeTrace}
                                className="scale-90 shrink-0"
                            />
                        </label>

                        {/* Compact Recents List (no cards, with skeleton loader) */}
                        <div className="pt-2 border-t border-border/60 space-y-1.5">
                            <div className="flex items-center justify-between px-0.5">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Recents
                                </span>
                                <button
                                    type="button"
                                    onClick={() => navigate('/dashboard/tasks/history')}
                                    className="text-[11px] font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                                >
                                    View all <ArrowUpRight className="h-3 w-3" />
                                </button>
                            </div>
                            {loadingHistory ? (
                                <div className="space-y-1.5 py-1">
                                    {[1, 2, 3, 4].map((i) => (
                                        <div key={i} className="flex items-center justify-between gap-2 px-1.5 py-1">
                                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                                <UiSkeleton className="h-1.5 w-1.5 rounded-full shrink-0" />
                                                <UiSkeleton className="h-3.5 w-full rounded" />
                                            </div>
                                            <UiSkeleton className="h-3 w-10 rounded shrink-0" />
                                        </div>
                                    ))}
                                </div>
                            ) : recentTasks.filter((t) => Boolean(t.query || t.prompt)).length === 0 ? (
                                <p className="text-xs text-muted-foreground px-1.5 py-1">
                                    No recent tasks yet.
                                </p>
                            ) : (
                                <div className="divide-y divide-border/50">
                                    {recentTasks.filter((t) => Boolean(t.query || t.prompt)).slice(0, 5).map((t) => {
                                        const tid = t.id || t.run?.run_id
                                        const queryText = t.query || t.prompt
                                        const st = String(t.status || t.run?.status || '').toUpperCase()
                                        const isActiveRow = tid === activeTaskId
                                        const dotClass =
                                            st === 'COMPLETED'
                                                ? 'bg-emerald-500'
                                                : st === 'CANCELED'
                                                    ? 'bg-amber-500'
                                                    : st === 'FAILED'
                                                        ? 'bg-destructive'
                                                        : 'bg-primary animate-pulse'
                                        return (
                                            <button
                                                key={tid}
                                                type="button"
                                                onClick={() => navigate(`/dashboard/playground/task/${tid}`)}
                                                className={`w-full flex items-center justify-between gap-2 px-1.5 py-1.5 text-left transition-colors cursor-pointer rounded hover:bg-muted/50 ${
                                                    isActiveRow ? 'bg-muted/60 font-semibold' : ''
                                                }`}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
                                                    <span className="text-xs text-foreground/85 truncate">
                                                        {queryText}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-mono text-muted-foreground shrink-0 uppercase">
                                                    {t.mode || t.run?.mode || 'FAST'}
                                                </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {normalizedCategory === 'monitor' && (
                    /* Monitor Controls: User-friendly Notify condition & Webhook */
                    <div className="space-y-3 pt-1">
                        <div className="flex items-center justify-between gap-3 py-1 border-b border-border/60">
                            <span className="text-xs font-medium text-muted-foreground">Notify Me When</span>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs bg-card border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                                    >
                                        <span className="truncate">{alertThreshold}</span>
                                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56 p-1">
                                    {[
                                        'Any content change',
                                        'Page is down or returns error',
                                        'Response is slow (> 1s)',
                                        'Any change or error',
                                    ].map((item) => (
                                        <DropdownMenuItem
                                            key={item}
                                            onClick={() => setAlertThreshold(item)}
                                            className="text-xs cursor-pointer justify-between"
                                        >
                                            <span>{item}</span>
                                            {alertThreshold === item && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        {/* Webhook Dispatch Target */}
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-muted-foreground">Webhook URL (Optional)</label>
                            <Input
                                value={webhookUrl}
                                onChange={(e) => setWebhookUrl(e.target.value)}
                                placeholder="https://api.yourdomain.com/webhooks/alerts"
                                className="h-8 text-xs font-mono"
                            />
                        </div>
                    </div>
                )}

                {normalizedCategory === 'memory' && (
                    /* Memory Controls */
                    <div className="space-y-3 pt-1">
                        {/* Retrieval Engine Mode */}
                        <div className="space-y-1">
                            <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Context Retrieval Engine</label>
                            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                                {[
                                    { id: 'GRAPH_RAG', label: 'GRAPH RAG', desc: 'Entity graph' },
                                    { id: 'HYBRID', label: 'HYBRID', desc: 'Dense + BM25' },
                                    { id: 'VECTOR_COSINE', label: 'VECTOR', desc: 'Cosine' },
                                ].map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setMode(item.id)}
                                        className={`py-1.5 px-2 rounded-lg text-[10px] font-mono font-semibold uppercase transition-all cursor-pointer text-center ${mode === item.id
                                            ? 'bg-white dark:bg-zinc-800 text-primary shadow-xs border border-zinc-200 dark:border-zinc-700/60 font-bold'
                                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                                            }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Namespace & Top-K Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Collection Namespace</label>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button
                                            type="button"
                                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors text-left shadow-xs"
                                        >
                                            <span className="truncate font-mono">{namespace}</span>
                                            <ChevronDown className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500 shrink-0 ml-1" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent className="w-56 bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-xl p-1 shadow-xl">
                                        {['prod-agents', 'user-context', 'knowledge-base', 'system-logs'].map((item) => (
                                            <DropdownMenuItem
                                                key={item}
                                                onClick={() => setNamespace(item)}
                                                className="text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer font-mono"
                                            >
                                                {item}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Top-K Density</label>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button
                                            type="button"
                                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors text-left shadow-xs"
                                        >
                                            <span className="truncate">{topK}</span>
                                            <ChevronDown className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500 shrink-0 ml-1" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent className="w-44 bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-xl p-1 shadow-xl">
                                        {['Top 5', 'Top 10', 'Top 25', 'Top 50'].map((item) => (
                                            <DropdownMenuItem
                                                key={item}
                                                onClick={() => setTopK(item)}
                                                className="text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                                            >
                                                {item}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </div>

                        {/* Similarity Threshold & Graph Triples */}
                        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/60 space-y-2">
                            <label className="flex items-center justify-between cursor-pointer select-none text-xs text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white">
                                <span className="font-mono text-xs">Extract Entity Relations & Graph</span>
                                <Switch
                                    checked={extractRelations}
                                    onCheckedChange={setExtractRelations}
                                    className="scale-90"
                                />
                            </label>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
