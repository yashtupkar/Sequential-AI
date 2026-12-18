import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  Database,
  FileCode2,
  Globe,
  Radio,
  Search,
  ShieldCheck,
  Terminal,
  Webhook,
} from 'lucide-react'

/**
 * Subtle horizontal architectural line motif used in the hero and bottom CTA banner.
 */
export function ArchitecturalLines({ className = '', stroke = 'currentColor' }) {
  const rows = [
    { y: 12, x1: 120, x2: 420 },
    { y: 26, x1: 80, x2: 440 },
    { y: 40, x1: 150, x2: 460 },
    { y: 54, x1: 40, x2: 410 },
    { y: 68, x1: 110, x2: 450 },
    { y: 82, x1: 60, x2: 390 },
    { y: 96, x1: 170, x2: 460 },
    { y: 110, x1: 30, x2: 420 },
    { y: 124, x1: 130, x2: 440 },
    { y: 138, x1: 90, x2: 400 },
    { y: 152, x1: 190, x2: 460 },
    { y: 166, x1: 70, x2: 430 },
  ]
  return (
    <svg viewBox="0 0 460 180" fill="none" className={className} aria-hidden="true">
      {rows.map((r, i) => (
        <line
          key={i}
          x1={r.x1}
          y1={r.y}
          x2={r.x2}
          y2={r.y}
          stroke={stroke}
          strokeWidth="1"
          strokeDasharray={i % 3 === 0 ? '48 12 96 14' : i % 2 === 0 ? '84 16' : undefined}
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}

/**
 * Hero left-column: Studio slate backdrop with a floating Research Document
 * and an overlapping Task Execution Inspector (mirroring the reference layout).
 */
export function HeroProductMockup() {
  const [mode, setMode] = useState('STANDARD')

  const modeStats = {
    FAST: { latency: '1.4s', workers: '4 workers', sources: '6 sources' },
    STANDARD: { latency: '2.1s', workers: '8 workers', sources: '14 sources' },
    DEEP: { latency: '4.6s', workers: '16 workers', sources: '28 sources' },
  }

  const active = modeStats[mode]

  return (
    <div className="relative rounded-xl bg-[#DCE4EC] dark:bg-[#161920] border border-border/70 p-6 sm:p-9 overflow-hidden min-h-[380px] flex items-center">
      {/* Main Document Window */}
      <div className="relative z-10 w-full max-w-[540px] rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#111317] shadow-[0_18px_50px_-12px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Document Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-black/8 dark:border-white/10 bg-[#FAFAFA] dark:bg-[#16181D]">
          <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-[#F2541B]" />
            <span>Task Synthesis</span>
            <span className="text-zinc-400">·</span>
            <span className="font-mono text-[10px] text-zinc-500">{active.latency}</span>
          </div>
          <div className="flex items-center gap-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800/80 p-0.5">
            {['FAST', 'STANDARD', 'DEEP'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-2 py-0.5 text-[10px] font-mono rounded transition-colors cursor-pointer ${
                  mode === m
                    ? 'bg-[#F2541B] text-white shadow-xs font-medium'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Document Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              Query · {active.workers}
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Enterprise Agentic AI Architectures &amp; Latency Benchmarks
            </h3>
          </div>

          <div className="space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            <p>
              1. <strong className="text-zinc-900 dark:text-zinc-200 font-medium">Parallel DAG Fan-Out.</strong>{' '}
              Splitting research queries across concurrent search and Playwright workers reduces p95 latency from 28.4s to{' '}
              <span className="underline decoration-[#F2541B]/60 underline-offset-2 text-zinc-900 dark:text-zinc-100 font-medium">
                {active.latency}
              </span>{' '}
              <span className="inline-block px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] text-zinc-700 dark:text-zinc-300">
                arxiv.org
              </span>
            </p>
            <p>
              2. <strong className="text-zinc-900 dark:text-zinc-200 font-medium">Headless SPA Extraction.</strong>{' '}
              Dynamic documentation portals are hydrated via isolated Chromium workers before Markdown chunking{' '}
              <span className="inline-block px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-[10px] text-zinc-700 dark:text-zinc-300">
                {active.sources}
              </span>
            </p>
          </div>

          <div className="pt-2 border-t border-black/6 dark:border-white/8 flex items-center justify-between text-[11px] text-zinc-500">
            <span>Schema validated · JSON</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">200 OK</span>
          </div>
        </div>
      </div>

      {/* Overlapping Floating Inspector Card (bottom-right, matching reference) */}
      <div className="hidden sm:block absolute bottom-6 right-6 z-20 w-[268px] rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#14161B] shadow-[0_20px_50px_-10px_rgba(15,23,42,0.22)] p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-black/6 dark:border-white/8 pb-2.5">
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Worker Trace
          </span>
          <span className="text-[10px] font-mono text-zinc-500">SSE · live</span>
        </div>
        <div className="space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
              <span className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Check className="w-2.5 h-2.5" />
              </span>
              Sub-query fan-out
            </span>
            <span className="font-mono text-zinc-400">140ms</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
              <span className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Check className="w-2.5 h-2.5" />
              </span>
              Playwright extract
            </span>
            <span className="font-mono text-zinc-400">680ms</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-zinc-900 dark:text-white font-medium">
              <span className="w-4 h-4 rounded-full bg-[#F2541B]/15 text-[#F2541B] flex items-center justify-center">
                <Check className="w-2.5 h-2.5" />
              </span>
              Cited synthesis
            </span>
            <span className="font-mono text-zinc-500">410ms</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Hero right-column: Warm editorial sand/linen panel with clean Worker Waterfall
 */
export function HeroTelemetryCard() {
  const workers = [
    { label: 'Search Worker 01', pct: 28, offset: 0, time: '310ms' },
    { label: 'Search Worker 02', pct: 34, offset: 4, time: '390ms' },
    { label: 'Playwright SPA', pct: 48, offset: 18, time: '680ms' },
    { label: 'Vector Memory', pct: 22, offset: 12, time: '190ms' },
    { label: 'JSON Synthesis', pct: 32, offset: 64, time: '410ms' },
  ]

  return (
    <div className="w-full rounded-xl bg-[#EAE3D5] dark:bg-[#191714] border border-border/70 p-6 sm:p-7 flex flex-col justify-between min-h-[380px]">
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Execution Waterfall
        </div>
        <div
          className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          4.6× faster than sequential fetch
        </div>
      </div>

      {/* Crisp horizontal waterfall bars */}
      <div className="my-6 space-y-3">
        {workers.map((w, idx) => (
          <div key={w.label} className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-700 dark:text-zinc-300 font-medium">{w.label}</span>
              <span className="font-mono text-zinc-500">{w.time}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-black/6 dark:bg-white/8 relative overflow-hidden">
              <div
                className="absolute top-0 bottom-0 rounded-full"
                style={{
                  left: `${w.offset}%`,
                  width: `${w.pct}%`,
                  backgroundColor: idx === 4 ? '#F2541B' : '#18181B',
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400">
        <span>BullMQ + Redis Pub/Sub</span>
        <span className="font-mono">p95 · 1.9s</span>
      </div>
    </div>
  )
}

/**
 * 6 Bento Feature Card Mockups
 */
export function BentoTaskMockup() {
  return (
    <div className="w-full max-w-[260px] rounded-lg border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] shadow-sm p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 rounded-md border border-black/8 dark:border-white/10 bg-zinc-50 dark:bg-zinc-900 px-2.5 py-1.5 text-[11px]">
        <Search className="w-3 h-3 text-[#F2541B] shrink-0" />
        <span className="truncate font-mono text-zinc-700 dark:text-zinc-200">POST /v1/tasks</span>
      </div>
      <div className="space-y-1.5 pl-2.5 border-l border-zinc-200 dark:border-zinc-700 text-[10px] font-mono text-zinc-500">
        <div className="flex justify-between">
          <span>worker_01 · search</span>
          <span className="text-emerald-600 dark:text-emerald-400">200</span>
        </div>
        <div className="flex justify-between">
          <span>worker_02 · extract</span>
          <span className="text-emerald-600 dark:text-emerald-400">200</span>
        </div>
        <div className="flex justify-between text-zinc-800 dark:text-zinc-200">
          <span>worker_03 · synth</span>
          <span>210ms</span>
        </div>
      </div>
    </div>
  )
}

export function BentoSchemaMockup() {
  return (
    <div className="w-full max-w-[250px] rounded-lg border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] shadow-sm p-3.5 font-mono text-[10px] space-y-1.5">
      <div className="flex items-center justify-between text-zinc-400 pb-1.5 border-b border-black/6 dark:border-white/8">
        <span>output.schema.json</span>
        <span className="text-emerald-600 dark:text-emerald-400">valid</span>
      </div>
      <div className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
        <div>{'{'}</div>
        <div className="pl-3">
          <span className="text-[#F2541B]">"summary"</span>: <span className="text-zinc-400">"string"</span>,
        </div>
        <div className="pl-3">
          <span className="text-[#F2541B]">"citations"</span>: <span className="text-zinc-400">["url"]</span>,
        </div>
        <div className="pl-3">
          <span className="text-[#F2541B]">"confidence"</span>: <span className="text-emerald-600 dark:text-emerald-400">0.96</span>
        </div>
        <div>{'}'}</div>
      </div>
    </div>
  )
}

export function BentoMonitorMockup() {
  return (
    <div className="w-full max-w-[260px] rounded-lg border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] shadow-sm p-3.5 space-y-2.5">
      <div className="flex items-center justify-between text-[10px] font-mono">
        <span className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
          <Radio className="w-3 h-3 text-[#F2541B]" />
          SSE Event Stream
        </span>
        <span className="text-zinc-400">10s poll</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
        <div className="rounded bg-zinc-50 dark:bg-zinc-900 border border-black/5 dark:border-white/5 p-1.5">
          <div className="text-[9px] text-zinc-400">P95</div>
          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">1.8s</div>
        </div>
        <div className="rounded bg-zinc-50 dark:bg-zinc-900 border border-black/5 dark:border-white/5 p-1.5">
          <div className="text-[9px] text-zinc-400">429s</div>
          <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">0.0%</div>
        </div>
        <div className="rounded bg-zinc-50 dark:bg-zinc-900 border border-black/5 dark:border-white/5 p-1.5">
          <div className="text-[9px] text-zinc-400">SLA</div>
          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">99.9%</div>
        </div>
      </div>
    </div>
  )
}

export function BentoPlaywrightMockup() {
  return (
    <div className="w-full max-w-[250px] space-y-1.5 font-mono text-[10px]">
      <div className="rounded-md border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] px-3 py-2 flex items-center justify-between shadow-xs">
        <span className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
          <Globe className="w-3 h-3 text-[#F2541B]" />
          SPA Hydrated
        </span>
        <span className="text-emerald-600 dark:text-emerald-400">DOM ready</span>
      </div>
      <div className="rounded-md border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] px-3 py-2 flex items-center justify-between shadow-xs">
        <span className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
          <FileCode2 className="w-3 h-3 text-zinc-500" />
          Markdown Clean
        </span>
        <span className="text-zinc-400">4.2 KB</span>
      </div>
      <div className="rounded-md border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] px-3 py-2 flex items-center justify-between shadow-xs">
        <span className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          Token Chunked
        </span>
        <span className="text-zinc-400">1,080 tok</span>
      </div>
    </div>
  )
}

export function BentoMemoryMockup() {
  return (
    <div className="w-full max-w-[250px] rounded-lg border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] shadow-sm p-3.5 space-y-2">
      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
        <span className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200 font-medium">
          <Database className="w-3 h-3 text-[#F2541B]" />
          pgvector + Graph
        </span>
        <span>topK: 10</span>
      </div>
      <div className="space-y-1 text-[10px] font-mono">
        <div className="flex items-center justify-between rounded bg-zinc-50 dark:bg-zinc-900 px-2.5 py-1.5">
          <span className="text-zinc-700 dark:text-zinc-300">org_98a72 · session</span>
          <span className="text-[#F2541B]">0.94</span>
        </div>
        <div className="flex items-center justify-between rounded bg-zinc-50 dark:bg-zinc-900 px-2.5 py-1.5">
          <span className="text-zinc-700 dark:text-zinc-300">cache_invalidation</span>
          <span className="text-emerald-600 dark:text-emerald-400">0.89</span>
        </div>
      </div>
    </div>
  )
}

export function BentoWebhookMockup() {
  return (
    <div className="w-full max-w-[250px] space-y-2">
      <div className="flex items-center gap-2 rounded-full border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] px-3.5 py-2 shadow-xs text-[11px]">
        <Webhook className="w-3.5 h-3.5 text-[#F2541B]" />
        <span className="font-mono text-zinc-800 dark:text-zinc-200 truncate">task.completed → 200</span>
      </div>
      <div className="flex items-center justify-end">
        <div className="rounded-full border border-black/8 dark:border-white/10 bg-white dark:bg-[#121317] px-3.5 py-2 shadow-xs text-[11px] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="font-mono text-zinc-500">HMAC-SHA256</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Clean architectural visual headers for the 4-column Use Cases section
 */
export function UseCaseVisual({ variant }) {
  if (variant === 'research') {
    return (
      <div className="h-44 bg-[#E6ECF2] dark:bg-[#161920] p-5 flex items-end justify-center border-b border-border/60">
        <div className="w-full rounded-t-lg border border-b-0 border-black/10 dark:border-white/10 bg-white dark:bg-[#111317] p-3.5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>DAG · 16 workers</span>
            <span className="text-[#F2541B]">cited</span>
          </div>
          <div className="h-2 w-4/5 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-2 w-3/5 rounded bg-zinc-100 dark:bg-zinc-800/60" />
        </div>
      </div>
    )
  }
  if (variant === 'monitor') {
    return (
      <div className="h-44 bg-[#EFECE6] dark:bg-[#191714] p-5 flex items-end justify-center border-b border-border/60">
        <div className="w-full rounded-t-lg border border-b-0 border-black/10 dark:border-white/10 bg-white dark:bg-[#111317] p-3.5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>SSE · stream</span>
            <span className="text-emerald-600 dark:text-emerald-400">healthy</span>
          </div>
          <div className="flex items-end gap-1 h-8 pt-1">
            {[40, 55, 48, 72, 60, 88, 65, 92].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-xs"
                style={{
                  height: `${h}%`,
                  backgroundColor: i === 7 ? '#F2541B' : 'rgba(113,113,122,0.28)',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    )
  }
  if (variant === 'copilot') {
    return (
      <div className="h-44 bg-[#E8ECE9] dark:bg-[#141816] p-5 flex items-end justify-center border-b border-border/60">
        <div className="w-full rounded-t-lg border border-b-0 border-black/10 dark:border-white/10 bg-white dark:bg-[#111317] p-3.5 space-y-1.5 font-mono text-[10px] shadow-xs">
          <div className="text-zinc-400">// docs.extract</div>
          <div className="text-zinc-800 dark:text-zinc-200">await client.tasks.run(...)</div>
          <div className="text-[#F2541B]">→ 1,240 tokens clean MD</div>
        </div>
      </div>
    )
  }
  return (
    <div className="h-44 bg-[#ECE9EF] dark:bg-[#17151B] p-5 flex items-end justify-center border-b border-border/60">
      <div className="w-full rounded-t-lg border border-b-0 border-black/10 dark:border-white/10 bg-white dark:bg-[#111317] p-3.5 space-y-2 font-mono text-[10px] shadow-xs">
        <div className="flex justify-between text-zinc-400">
          <span>namespace: prod</span>
          <span>pgvector</span>
        </div>
        <div className="flex justify-between text-zinc-700 dark:text-zinc-300">
          <span>entity_graph</span>
          <span className="text-emerald-600 dark:text-emerald-400">0.94 sim</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Interactive SDK Code Switcher for the dark editorial section
 */
const SDK_SNIPPETS = {
  TypeScript: [
    <>
      <span className="text-[#FF8A5B]">import</span> {'{ '}Sequential{' }'} <span className="text-[#FF8A5B]">from</span> <span className="text-emerald-300">&quot;@sequential-ai/sdk&quot;</span>;
    </>,
    <></>,
    <>
      <span className="text-[#FF8A5B]">const</span> client = <span className="text-[#FF8A5B]">new</span> Sequential({'{'}
    </>,
    <>
      {'  '}apiKey: process.env.<span className="text-amber-200">SEQUENTIAL_API_KEY</span>,
    </>,
    <>{'});'}</>,
    <></>,
    <>
      <span className="text-[#FF8A5B]">const</span> result = <span className="text-[#FF8A5B]">await</span> client.tasks.<span className="text-amber-200">run</span>({'{'}
    </>,
    <>
      {'  '}query: <span className="text-emerald-300">&quot;Compare enterprise agentic AI architectures&quot;</span>,
    </>,
    <>
      {'  '}mode: <span className="text-emerald-300">&quot;STANDARD&quot;</span>,
    </>,
    <>
      {'  '}includeTrace: <span className="text-[#FF8A5B]">true</span>,
    </>,
    <>{'});'}</>,
    <></>,
    <>
      console.<span className="text-amber-200">log</span>(result.answer, result.citations);
    </>,
  ],
  Python: [
    <>
      <span className="text-[#FF8A5B]">from</span> sequential <span className="text-[#FF8A5B]">import</span> Sequential
    </>,
    <></>,
    <>client = Sequential()</>,
    <></>,
    <>
      result = client.tasks.<span className="text-amber-200">run</span>(
    </>,
    <>
      {'    '}query=<span className="text-emerald-300">&quot;Compare enterprise agentic AI architectures&quot;</span>,
    </>,
    <>
      {'    '}mode=<span className="text-emerald-300">&quot;STANDARD&quot;</span>,
    </>,
    <>
      {'    '}include_trace=<span className="text-[#FF8A5B]">True</span>,
    </>,
    <>)</>,
    <></>,
    <>
      <span className="text-amber-200">print</span>(result.answer, result.citations)
    </>,
  ],
  cURL: [
    <>
      <span className="text-[#FF8A5B]">curl</span> -X POST https://api.sequential.ai/v1/tasks \
    </>,
    <>
      {'  '}-H <span className="text-emerald-300">&quot;Authorization: Bearer seq_live_...&quot;</span> \
    </>,
    <>
      {'  '}-H <span className="text-emerald-300">&quot;Content-Type: application/json&quot;</span> \
    </>,
    <>
      {'  '}-d <span className="text-emerald-300">&apos;{'{'}&quot;query&quot;: &quot;Compare enterprise agentic AI&quot;, &quot;mode&quot;: &quot;STANDARD&quot;{'}'}&apos;</span>
    </>,
  ],
}

export function SdkCodeShowcase() {
  const [lang, setLang] = useState('TypeScript')

  return (
    <div className="rounded-xl border border-[#F2541B]/20 bg-[#1F1A17] text-zinc-100 overflow-hidden shadow-[0_24px_60px_-15px_rgba(0,0,0,0.55)]">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#27211D]">
        <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
          <Terminal className="w-3.5 h-3.5 text-[#F2541B]" />
          <span>@sequential-ai/sdk</span>
        </div>
        <div className="flex items-center gap-1 rounded-md bg-black/25 p-0.5 border border-white/8">
          {Object.keys(SDK_SNIPPETS).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setLang(key)}
              className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                lang === key
                  ? 'bg-[#F2541B] text-white font-medium'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <pre className="p-5 sm:p-6 text-xs font-mono leading-relaxed overflow-x-auto text-zinc-200">
        <code>
          {SDK_SNIPPETS[lang].map((line, i) => (
            <div key={i} className="min-h-[1.25rem]">
              {line}
            </div>
          ))}
        </code>
      </pre>
      <div className="px-4 py-2.5 border-t border-white/8 bg-[#1A1513] flex items-center justify-between text-[11px] font-mono text-zinc-400">
        <span>POST /v1/tasks · SSE trace enabled</span>
        <span className="text-emerald-400">200 OK · 1.9s</span>
      </div>
    </div>
  )
}
