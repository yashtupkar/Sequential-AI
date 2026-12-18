import React, { useState, useEffect, useRef } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Skeleton } from 'boneyard-js/react'
import { useAuth } from '@/context/AuthContext'
import { api, API_BASE_URL } from '@/api/client'
import { Skeleton as UiSkeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StatusBadge } from '@/components/StatusBadge'
import {
    Clock,
    ExternalLink,
    Code2,
    Play,
    RotateCw,
    Copy,
    Check,
    Zap,
    Globe,
    Database,
    Cpu,
    Sparkles,
    Search,
    Filter,
    Layers,
    FileCode,
    Terminal,
    Download,
    BookOpen,
    CheckCircle2,
    ChevronRight,
    ChevronDown,
    Info,
    GripVertical,
    Calendar,
    MapPin,
    Languages,
    SlidersHorizontal,
    FileText,
    Maximize2,
    RefreshCw,
    Bot,
    Compass,
    ArrowUpRight,
    Sun,
    Moon,
    ListTodo,
    Crosshair,
    Grid2X2,
    Activity,
    Radio,
    HardDrive,
    Network,
    TrendingUp,
    AlertCircle,
} from 'lucide-react'
import { BsTypescript } from "react-icons/bs";
import { SiCurl } from "react-icons/si";
import { FaPython } from "react-icons/fa";
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useTheme } from '@/context/ThemeContext'
import CodeDialog from '@/components/CodeDialog'
import PlaygroundHistory from '@/components/playground/PlaygroundHistory'
import PlaygroundLeftPane from '@/components/playground/PlaygroundLeftPane'
import PlaygroundRightPane from '@/components/playground/PlaygroundRightPane'
import { useTaskStream } from '@/hooks/useTaskStream'

export const API_CATEGORIES = [
    {
        id: 'task',
        label: 'Task API',
        icon: ListTodo,
        badge: 'v1.tasks',
        subtitle: 'Autonomous reasoning DAGs, multi-agent workflows & structured synthesis',
        defaultPrompt: 'Analyze recent trends in enterprise agentic AI architectures in 2026',
        prompts: [
            'best headless browser frameworks 2026',
            'Analyze recent trends in enterprise agentic AI architectures in 2026',
            'Compare token efficiency and latency across Claude 3.7 Sonnet vs OpenAI o3-mini',
            'Synthesize cross-border regulatory compliance guidelines for FinTech AI deployment',
            'Extract structured security vulnerabilities from API specs',
        ],
    },
    {
        id: 'monitor',
        label: 'Monitor',
        icon: Crosshair,
        badge: 'v1.monitors',
        subtitle: 'Real-time query synthesis, live event monitoring, latency metrics & error stream analysis',
        defaultPrompt: 'https://api.sequential.ai/v1/health - Track latency anomaly spikes & SLA breach',
        prompts: [
            'https://api.sequential.ai/v1/health - Track latency anomaly spikes & SLA breach',
            'Monitor Postgres connection pool saturation & webhook retry timeouts',
            'Audit cross-region LLM worker throughput & rate limit errors (429s)',
            'Track SEC 8-K filings live stream for AI semiconductor companies',
            'Detect synthetic data distribution drift in multi-agent memory store',
        ],
    },
    {
        id: 'memory',
        label: 'Memory',
        icon: Grid2X2,
        badge: 'v1.memory',
        subtitle: 'Persistent contextual knowledge graphs, multi-modal vector search & structured entity extraction',
        defaultPrompt: 'Retrieve user preferences, active project sessions and auth tokens for org_98a72',
        prompts: [
            'Retrieve user preferences, active project sessions and auth tokens for org_98a72',
            'Query cross-session reasoning graph for enterprise compliance constraints',
            'Extract semantic entities and relationships from uploaded system architecture spec',
            'Fetch semantic memory clusters related to distributed cache invalidation',
            'Search vector memory store for high-confidence historical bug resolutions',
        ],
    },
]


const handleCopyCode = () => {
    navigator.clipboard.writeText(getCodeSnippet())
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)

}

function PlaygroundFallback() {
    return (
        <div className="w-full space-y-6 p-1">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <UiSkeleton className="h-8 w-32 rounded-lg" />
                    <UiSkeleton className="h-7 w-24 rounded-lg" />
                </div>
                <UiSkeleton className="h-8 w-44 rounded-lg" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAF8F5] dark:bg-zinc-950 space-y-4">
                    <UiSkeleton className="h-5 w-32 rounded" />
                    <UiSkeleton className="h-28 w-full rounded-xl" />
                    <div className="grid grid-cols-3 gap-2">
                        {[1, 2, 3].map((i) => (
                            <UiSkeleton key={i} className="h-16 rounded-xl" />
                        ))}
                    </div>
                    <UiSkeleton className="h-10 w-full rounded-lg" />
                </div>
                <div className="lg:col-span-7 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAF8F5] dark:bg-zinc-950 space-y-4">
                    <div className="flex justify-between items-center">
                        <UiSkeleton className="h-5 w-36 rounded" />
                        <UiSkeleton className="h-7 w-48 rounded-lg" />
                    </div>
                    <UiSkeleton className="h-64 w-full rounded-xl" />
                </div>
            </div>
        </div>
    )
}

export default function Playground() {
    const { isSyncing } = useAuth()
    const { theme, toggle } = useTheme()
    const { tab, id } = useParams()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()

    // Normalize category: 'task' | 'monitor' | 'memory' (support 'tasks' alias)
    const normalizedCategory = (tab === 'tasks' || tab === 'task')
        ? 'task'
        : (tab === 'monitor' ? 'monitor' : (tab === 'memory' ? 'memory' : 'task'))

    const initialView = searchParams.get('tab') === 'history' ? 'history' : 'playground'
    const [activeView, setActiveView] = useState(initialView)

    const activeCategoryMeta = API_CATEGORIES.find((c) => c.id === normalizedCategory) || API_CATEGORIES[0]

    // Prompt & Input States
    const [prompt, setPrompt] = useState(activeCategoryMeta.defaultPrompt)
    const [mode, setMode] = useState('FAST') // Task: FAST | STANDARD | DEEP, Monitor: REALTIME | CONTINUOUS | CRON, Memory: VECTOR_COSINE | HYBRID | GRAPH_RAG
    const [isStructuredOutput, setIsStructuredOutput] = useState(false)
    const [schemaTemplate, setSchemaTemplate] = useState('{\n  "title": "string",\n  "keyFindings": ["string"],\n  "confidenceScore": 0.95\n}')
    const [responseFormat, setResponseFormat] = useState('markdown') // 'markdown' | 'json'
    const [includeTrace, setIncludeTrace] = useState(true)

    // Task Filter Dropdown States
    const [location, setLocation] = useState('US — United States')
    const [language, setLanguage] = useState('en — English')
    const [dateRange, setDateRange] = useState('Any time')

    // Monitor Specific States
    const [alertThreshold, setAlertThreshold] = useState('Any content change')
    const [webhookUrl, setWebhookUrl] = useState('')
    const [pollingInterval, setPollingInterval] = useState('10s')
    const [activeMonitorId, setActiveMonitorId] = useState(null)
    const monitorStreamAbortRef = useRef(null)

    // Memory Specific States
    const [namespace, setNamespace] = useState('prod-agents')
    const [topK, setTopK] = useState('Top 10')
    const [similarityThreshold, setSimilarityThreshold] = useState('0.85')
    const [extractRelations, setExtractRelations] = useState(true)

    // Output Format Toggle: 'markdown' | 'json' | 'trace' (or 'stream' / 'graph' depending on tab)
    const [outputFormat, setOutputFormat] = useState('markdown')

    // Execution State
    const [isRunning, setIsRunning] = useState(false)
    const [isCanceling, setIsCanceling] = useState(false)
    const [currentResult, setCurrentResult] = useState(null)
    const [executionStep, setExecutionStep] = useState('')
    const [activeTaskId, setActiveTaskId] = useState(null)

    const { streamState, reset: resetStream } = useTaskStream(activeTaskId, {
        enabled: normalizedCategory === 'task' && Boolean(activeTaskId),
        onComplete: async () => {
            if (!activeTaskId) return
            try {
                const statusRes = await api.getTaskStatus(activeTaskId)
                const taskData = statusRes.data
                if (taskData) {
                    setCurrentResult(taskData)
                    setHistoryList((prev) => {
                        const filtered = prev.filter((item) => item.id !== taskData.id)
                        return [taskData, ...filtered]
                    })
                }
            } catch (err) {
                console.error('Failed to fetch completed task status:', err)
            } finally {
                setIsRunning(false)
                setExecutionStep('')
            }
        },
        onError: () => {
            setExecutionStep('Stream interrupted — falling back to status polling...')
        }
    })

    // Resizable Splitter State
    const [leftWidth, setLeftWidth] = useState(38)
    const [isDragging, setIsDragging] = useState(false)
    const containerRef = useRef(null)

    // Code Panel State
    const [isCodeModalOpen, setIsCodeModalOpen] = useState(false)
    const [selectedLanguage, setSelectedLanguage] = useState('python') // 'python' | 'ts' | 'curl'
    const [isCopied, setIsCopied] = useState(false)
    const [showApiKey, setShowApiKey] = useState(false)
    const [isOutputCopied, setIsOutputCopied] = useState(false)

    // History State
    const [historyList, setHistoryList] = useState([])
    const [loadingHistory, setLoadingHistory] = useState(true)
    const [historySearch, setHistorySearch] = useState('')
    const [recentMonitors, setRecentMonitors] = useState([])
    const [loadingMonitors, setLoadingMonitors] = useState(false)

    // Fetch History on Mount
    const fetchHistory = async () => {
        setLoadingHistory(true)
        try {
            const res = await api.getTasks()
            const list = Array.isArray(res.data)
                ? res.data
                : (res.data?.data || res.data?.tasks || [])
            setHistoryList(list)
        } catch (err) {
            console.error("Failed to fetch tasks history:", err)
        } finally {
            setLoadingHistory(false)
        }
    }

    const fetchRecentMonitors = async () => {
        setLoadingMonitors(true)
        try {
            const res = await api.getMonitors({ includeDeleted: true })
            setRecentMonitors((res.data?.data || []).slice(0, 20))
        } catch (err) {
            console.error("Failed to fetch recent monitors:", err)
        } finally {
            setLoadingMonitors(false)
        }
    }

    useEffect(() => {
        if (!isSyncing) {
            fetchHistory()
            fetchRecentMonitors()
        }
    }, [isSyncing])

    // Sync prompt and mode when switching tabs
    useEffect(() => {
        setActiveView('playground')
        if (!id) {
            setPrompt('')
        }
        if (normalizedCategory === 'task') {
            setMode('FAST')
            setOutputFormat('markdown')
        } else if (normalizedCategory === 'monitor') {
            setMode('REALTIME')
            setOutputFormat('markdown')
        } else if (normalizedCategory === 'memory') {
            setMode('GRAPH_RAG')
            setOutputFormat('markdown')
        }
        setCurrentResult(null)
        setActiveTaskId(null)
        setActiveMonitorId(null)
        if (monitorStreamAbortRef.current) {
            monitorStreamAbortRef.current.abort()
            monitorStreamAbortRef.current = null
        }
        resetStream()
    }, [normalizedCategory])

    // Load task if ID is provided in URL
    useEffect(() => {
        if (!id) return;
        // If we just created this task in handleRunTask and navigated here, keep live stream running
        if (id === activeTaskId && isRunning) return;

        const loadTask = async () => {
            try {
                if (normalizedCategory === 'task') {
                    setActiveTaskId(id);
                }
                const res = await api.getTaskStatus(id);
                if (res.data) {
                    const taskData = res.data;
                    const st = taskData?.status || taskData?.run?.status;
                    if (st === 'COMPLETED' || st === 'FAILED' || st === 'CANCELED') {
                        setCurrentResult(taskData);
                        setIsRunning(false);
                    } else {
                        setCurrentResult(null);
                        setIsRunning(true);
                    }
                    if (taskData.query || taskData.input?.query) {
                        setPrompt(taskData.query || taskData.input?.query);
                    }
                    const loadedMode = String(taskData.mode || taskData.run?.mode || '').toUpperCase();
                    if (['FAST', 'STANDARD', 'DEEP'].includes(loadedMode)) {
                        setMode(loadedMode);
                    }
                    const loadedFormat = String(taskData.responseFormat || taskData.output?.type || '').toLowerCase();
                    if (loadedFormat === 'markdown' || loadedFormat === 'json') {
                        setResponseFormat(loadedFormat);
                    }
                    if (typeof taskData.includeTrace === 'boolean') {
                        setIncludeTrace(taskData.includeTrace);
                    }
                    if (taskData.taskSpec) {
                        setSchemaTemplate(
                            typeof taskData.taskSpec === 'string'
                                ? taskData.taskSpec
                                : JSON.stringify(taskData.taskSpec, null, 2)
                        );
                    }
                }
            } catch (err) {
                console.error("Failed to load task by ID:", err);
            }
        };
        loadTask();
    }, [id, normalizedCategory]);

    // Dragging logic for Resizable Split Pane
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDragging || !containerRef.current) return
            const rect = containerRef.current.getBoundingClientRect()
            const newWidth = ((e.clientX - rect.left) / rect.width) * 100
            if (newWidth >= 25 && newWidth <= 70) {
                setLeftWidth(newWidth)
            }
        }

        const handleMouseUp = () => {
            if (isDragging) {
                setIsDragging(false)
                document.body.style.cursor = 'default'
                document.body.style.userSelect = 'auto'
            }
        }

        if (isDragging) {
            document.body.style.cursor = 'col-resize'
            document.body.style.userSelect = 'none'
            window.addEventListener('mousemove', handleMouseMove)
            window.addEventListener('mouseup', handleMouseUp)
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove)
            window.removeEventListener('mouseup', handleMouseUp)
        }
    }, [isDragging])

    // Tab Navigation Switcher
    const handleCategorySelect = (categoryId) => {
        navigate(`/dashboard/playground/${categoryId}`)
    }

    // Run Execution handler based on active category
    const handleRunTask = async () => {
        if (!prompt.trim() || isRunning) return

        setIsRunning(true)
        setCurrentResult(null)

        if (normalizedCategory === 'task') {
            setActiveTaskId(null)
            resetStream()
            setExecutionStep('Initializing task...')
            try {
                // Determine taskSpec to pass
                let taskSpec = null
                if (isStructuredOutput) {
                    try {
                        taskSpec = JSON.parse(schemaTemplate)
                    } catch (e) {
                        alert("Invalid JSON in Schema Template")
                        setIsRunning(false)
                        return
                    }
                }

                const res = await api.createTask({
                    query: prompt,
                    mode,
                    taskSpec,
                    responseFormat,
                    includeTrace
                })

                const taskId = res.data?.id || res.data?.run_id || res.data?.run?.run_id
                if (!taskId) {
                    throw new Error("No task ID returned")
                }

                setExecutionStep('Streaming live execution...')
                setActiveTaskId(taskId)
                navigate(`/dashboard/playground/task/${taskId}`)

            } catch (err) {
                console.error("Error creating task:", err)
                const apiMessage = err.response?.data?.message || err.response?.data?.error || 'Error starting task'
                setIsRunning(false)
                setExecutionStep(apiMessage)
                if (err.response?.status === 402) {
                    setCurrentResult({
                        id: null,
                        category: 'task',
                        query: prompt,
                        run: { status: 'failed', error: apiMessage },
                        output: { content: `### Insufficient Credits\n\n${apiMessage}\n\nGo to **Billing** in the sidebar to add credits.` },
                    })
                }
            }
        } else if (normalizedCategory === 'monitor') {
            try {
                if (monitorStreamAbortRef.current) {
                    monitorStreamAbortRef.current.abort()
                    monitorStreamAbortRef.current = null
                }

                setExecutionStep('Validating target URL & registering monitor...')

                // Parse URL and optional instruction from prompt (e.g. "https://example.com - Extract price")
                const trimmed = prompt.trim()
                const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i)
                if (!urlMatch) {
                    throw new Error('Please enter a valid http:// or https:// URL to monitor.')
                }
                const targetUrl = urlMatch[0]
                const extraInstruction = trimmed.replace(targetUrl, '').replace(/^[\s\-:]+/, '').trim()

                const intervalMap = {
                    '10s': 10000,
                    '30s': 30000,
                    '1m': 60000,
                    '5m': 300000,
                    '1h': 3600000,
                    '1d': 86400000,
                    '10 seconds': 10000,
                    '30 seconds': 30000,
                    '1 minute': 60000,
                    '5 minutes': 300000,
                }
                const intervalMs = intervalMap[pollingInterval] || 15000
                const backendMode = mode === 'CRON' ? 'SCHEDULED' : 'CONTINUOUS'

                let parsedSchema = null
                if (isStructuredOutput && schemaTemplate) {
                    try { parsedSchema = JSON.parse(schemaTemplate) } catch { /* ignore */ }
                }

                const useLlm = Boolean(extraInstruction || parsedSchema)
                const extractionMode = useLlm ? 'LLM_SCHEMA' : 'FULL_TEXT'
                const extractionConfig = useLlm
                    ? { prompt: extraInstruction || 'Extract key structured fields.', schema: parsedSchema || undefined }
                    : {}

                const cleanWebhook = webhookUrl && /^https?:\/\//i.test(webhookUrl.trim())
                    ? webhookUrl.trim()
                    : undefined

                const createRes = await api.createMonitor({
                    name: `Monitor: ${new URL(targetUrl).hostname}`,
                    url: targetUrl,
                    mode: backendMode,
                    targetType: 'AUTO',
                    extractionMode,
                    intervalMs,
                    extractionConfig,
                    webhookUrl: cleanWebhook,
                    runImmediately: true,
                })

                const monitor = createRes.data?.data
                if (!monitor?.id) {
                    throw new Error('Failed to create monitor')
                }
                setActiveMonitorId(monitor.id)
                setExecutionStep('Running initial fetch & subscribing to real-time SSE stream...')

                const formatMonitorEnvelope = (mon, runs = [], latestSnap = null) => {
                    const latestRun = runs[0] || null
                    const totalCost = runs.reduce((acc, r) => acc + Number(r.cost || 0), 0)
                    const totalTokens = runs.reduce((acc, r) => acc + Number(r.tokensUsed || 0), 0)
                    const snapPreview = latestSnap?.data
                        ? `\n\n#### Latest Extracted Snapshot\n\`\`\`json\n${JSON.stringify(latestSnap.data, null, 2)}\n\`\`\``
                        : '\n\n_Waiting for first snapshot..._'

                    return {
                        id: mon.id,
                        category: 'monitor',
                        query: mon.url,
                        run: {
                            run_id: mon.id,
                            status: mon.status,
                            mode: mon.mode,
                            processor: mon.extractionMode,
                            metadata: { targetType: mon.targetType, intervalMs: mon.intervalMs },
                            usage: {
                                cost: Number(totalCost.toFixed(6)),
                                tokens: { total: totalTokens },
                                duration_ms: latestRun?.durationMs ?? null,
                            },
                            created_at: mon.createdAt,
                            modified_at: mon.updatedAt,
                            completed_at: null,
                        },
                        output: {
                            type: 'markdown',
                            content: `### Active Monitor: ${mon.url}\n\n- **Status**: ${mon.status}\n- **Mode**: \`${mon.mode}\` (every ${Math.round((mon.intervalMs || 15000) / 1000)}s)\n- **Extraction**: \`${mon.extractionMode}\`\n- **Webhook**: ${mon.webhookUrl ? `\`${mon.webhookUrl}\`` : 'None'}${snapPreview}`,
                            events: runs.map((r) => ({
                                time: new Date(r.startedAt).toLocaleTimeString(),
                                status: r.httpStatus ? `${r.httpStatus} ${r.status}` : r.status,
                                latency: r.durationMs != null ? `${r.durationMs}ms` : '-',
                                note: r.errorMessage || (r.diff ? `Changed: ${JSON.stringify(r.diff.changed || r.diff.added)}` : `Run ${r.status}`),
                            })),
                        },
                    }
                }

                // Poll briefly for initial run completion
                let detail = monitor
                let runs = []
                let snapshots = []
                for (let attempt = 0; attempt < 6; attempt++) {
                    await new Promise((r) => setTimeout(r, 600))
                    const detailRes = await api.getMonitor(monitor.id)
                    detail = detailRes.data?.data || monitor
                    runs = detail.runs || []
                    snapshots = detail.snapshots || []
                    if (runs.length > 0 && runs[0].status !== 'RUNNING') break
                }

                const initialEnvelope = formatMonitorEnvelope(detail, runs, snapshots[0])
                setCurrentResult(initialEnvelope)
                setHistoryList((prev) => [initialEnvelope, ...prev.filter((x) => x.id !== initialEnvelope.id)])
                setIsRunning(false)
                setExecutionStep('')

                // Subscribe to real-time SSE stream for live updates
                const controller = new AbortController()
                monitorStreamAbortRef.current = controller
                const token = localStorage.getItem('seq-token')
                const activeOrgId = localStorage.getItem('seq_active_org_id')
                const streamHeaders = {}
                if (token) streamHeaders.Authorization = `Bearer ${token}`
                if (activeOrgId) streamHeaders['x-organization-id'] = activeOrgId

                ;(async () => {
                    try {
                        const resp = await fetch(`${API_BASE_URL}/monitors/${monitor.id}/stream`, {
                            headers: streamHeaders,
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
                                if (!frame.includes('data: ')) continue
                                try {
                                    const detailRes = await api.getMonitor(monitor.id)
                                    const d = detailRes.data?.data
                                    if (d) {
                                        setCurrentResult(formatMonitorEnvelope(d, d.runs || [], (d.snapshots || [])[0]))
                                    }
                                } catch { /* ignore */ }
                            }
                        }
                    } catch { /* stream closed */ }
                })()
            } catch (err) {
                console.error('Monitor run error:', err)
                const msg = err.response?.data?.error || err.message || 'Failed to start monitor'
                setCurrentResult({
                    id: null,
                    category: 'monitor',
                    query: prompt,
                    run: { status: 'FAILED', error: msg },
                    output: { content: `### Monitor Error\n\n${msg}` },
                })
                setIsRunning(false)
                setExecutionStep('')
            }
        } else if (normalizedCategory === 'memory') {
            setExecutionStep(`Querying vector space in namespace [${namespace}]...`)
            setTimeout(() => {
                setExecutionStep('Traversing knowledge graph entity nodes...')
            }, 600)
            setTimeout(() => {
                setExecutionStep('Computing cosine similarity & semantic rank...')
            }, 1200)
            setTimeout(() => {
                const now = new Date().toISOString()
                const generatedResult = {
                    id: `mem_${Date.now().toString(36)}`,
                    category: 'memory',
                    query: prompt,
                    run: {
                        run_id: `mem_${Date.now().toString(36)}`,
                        status: 'COMPLETED',
                        mode,
                        processor: mode,
                        metadata: { responseFormat: 'markdown', includeTrace: false },
                        usage: { cost: 0.0072, tokens: { total: 7200 }, duration_ms: 1100 },
                        created_at: now,
                        modified_at: now,
                        completed_at: now,
                    },
                    output: {
                        type: 'markdown',
                        content: `### Memory Context Graph Retrieval\n\nRetrieved high-confidence semantic entities from collection \`${namespace}\` matching query **"${prompt}"** with threshold \`>= ${similarityThreshold}\`.\n\n1. **Semantic Density**: 12 entity clusters identified with 0 contradiction markers.\n2. **Graph Traversal**: Linked cross-session tokens to verified organization identity.\n3. **Context Injection**: Memory payload formatted for zero-latency prompt augmentation.`,
                        entities: [
                            { name: 'Entity: Sequential Enterprise Org Record', score: 0.982, type: 'Organization' },
                            { name: 'AgentSession: sess_77b912 (Active Orchestration)', score: 0.954, type: 'Session' },
                            { name: 'PolicyConfig: cross_border_compliance_v2', score: 0.918, type: 'Policy' },
                            { name: 'VectorNode: embedding_dim_1536_cosine', score: 0.895, type: 'Embedding' },
                        ],
                    },
                }
                setCurrentResult(generatedResult)
                setHistoryList([generatedResult, ...historyList])
                setIsRunning(false)
                setExecutionStep('')
            }, 1800)
        }
    }

    // Reset to a fresh task in the playground
    const handleNewTask = () => {
        setActiveTaskId(null)
        setCurrentResult(null)
        setIsRunning(false)
        setExecutionStep('')
        resetStream()
        setPrompt('')
        navigate(`/dashboard/playground/${normalizedCategory}`)
    }

    // Cancel a running task
    const handleCancelTask = async () => {
        if (!activeTaskId || isCanceling) return
        setIsCanceling(true)
        try {
            await api.cancelTask(activeTaskId)
            const stoppedResult = {
                id: activeTaskId,
                category: 'task',
                query: prompt,
                status: 'CANCELED',
                error: 'Manually stopped by user',
                run: {
                    run_id: activeTaskId,
                    status: 'CANCELED',
                    mode,
                    error: 'Manually stopped by user',
                },
                output: {
                    type: 'markdown',
                    content: '### Task Manually Stopped\n\nExecution was stopped by the user.',
                },
            }
            setCurrentResult(stoppedResult)
            setHistoryList((prev) => {
                const filtered = prev.filter((item) => item.id !== activeTaskId)
                return [stoppedResult, ...filtered]
            })
            setIsRunning(false)
            setExecutionStep('')
        } catch (err) {
            console.error('Failed to cancel task:', err)
        } finally {
            setIsCanceling(false)
        }
    }

    // Keyboard shortcut Ctrl+Enter / Cmd+Enter
    const handleKeyDown = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            handleRunTask()
        }
    }

    // Copy Output — reads from the new output.content key
    const handleCopyCurrentOutput = () => {
        if (!currentResult) return
        const textToCopy =
            outputFormat === 'json'
                ? JSON.stringify(currentResult, null, 2)
                : currentResult.output?.content || ''

        navigator.clipboard.writeText(textToCopy)
        setIsOutputCopied(true)
        setTimeout(() => setIsOutputCopied(false), 2000)
    }



    const playgroundState = {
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
        isCanceling,
        currentResult,
        isOutputCopied,
        outputFormat,
        executionStep,
        streamState,
        isCodeModalOpen,
        recentMonitors,
        loadingMonitors,
        recentTasks: historyList,
        loadingHistory,
        activeTaskId,
    }

    const playgroundSetters = {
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
        setOutputFormat,
        setIsCodeModalOpen,
    }

    const playgroundHandlers = {
        handleKeyDown,
        handleRunTask,
        handleCancelTask,
        handleNewTask,
        handleCopyCurrentOutput,
    }

    if (isSyncing) {
        return <PlaygroundFallback />
    }

    return (
        <div className="w-full h-full flex-1 flex flex-col min-h-0 overflow-hidden bg-background">
                {activeView === 'playground' && (
                    <div
                        ref={containerRef}
                        className="relative flex flex-col lg:flex-row w-full flex-1 min-h-0 bg-background text-foreground overflow-hidden"
                    >
                        <PlaygroundLeftPane
                            leftWidth={leftWidth}
                            state={playgroundState}
                            setters={playgroundSetters}
                            handlers={playgroundHandlers}
                            onOpenHistory={() => {
                                if (normalizedCategory === 'monitor') {
                                    navigate('/dashboard/monitor/history')
                                } else {
                                    navigate('/dashboard/tasks/history')
                                }
                            }}
                        />

                        {/* DRAGGABLE DIVIDER / RESIZER HANDLE */}
                        <div
                            onMouseDown={(e) => {
                                e.preventDefault()
                                setIsDragging(true)
                            }}
                            onDoubleClick={() => setLeftWidth(38)}
                            title="Drag to resize pane (Double-click to reset)"
                            className={`hidden lg:flex items-center justify-center w-1.5 relative cursor-col-resize z-20 group transition-colors select-none shrink-0 h-full ${isDragging ? 'bg-primary' : 'bg-muted/40 hover:bg-muted'
                                }`}
                        >
                            <div className="w-[1px] h-full bg-border group-hover:bg-muted-foreground/40" />
                            <div className="absolute w-4 h-7 rounded-full bg-card border border-border flex items-center justify-center text-muted-foreground opacity-80 group-hover:opacity-100 transition-opacity pointer-events-none shadow-xs">
                                <GripVertical className="h-3 w-3" />
                            </div>
                        </div>

                        <PlaygroundRightPane
                            leftWidth={leftWidth}
                            state={playgroundState}
                            setters={playgroundSetters}
                            handlers={playgroundHandlers}
                        />
                    </div>
                )}

                {activeView === 'history' && (
                    <PlaygroundHistory
                        historyList={historyList}
                        historySearch={historySearch}
                        setHistorySearch={setHistorySearch}
                        navigate={navigate}
                        setPrompt={setPrompt}
                        setCurrentResult={setCurrentResult}
                        setActiveView={setActiveView}
                    />
                )}
            </div>
    )

}