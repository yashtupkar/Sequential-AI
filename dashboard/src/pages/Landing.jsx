import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SignedIn, SignedOut } from '@clerk/clerk-react'
import {
  ArrowRight,
  ChevronRight,
  Layers,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Terminal,
  X,
} from 'lucide-react'
import Logo from '@/assets/logo/logo'
import { useTheme } from '@/context/ThemeContext'
import {
  ArchitecturalLines,
  BentoMemoryMockup,
  BentoMonitorMockup,
  BentoPlaywrightMockup,
  BentoSchemaMockup,
  BentoTaskMockup,
  BentoWebhookMockup,
  HeroProductMockup,
  HeroTelemetryCard,
  SdkCodeShowcase,
  UseCaseVisual,
} from '@/components/landing/LandingVisuals'

const SERIF = { fontFamily: 'var(--font-serif)' }

const FEATURE_CARDS = [
  {
    title: 'Parallel Task API',
    description:
      'Fan a single query out across concurrent search and synthesis workers with FAST, STANDARD, or DEEP execution modes.',
    href: '/dashboard/playground/task',
    surface: 'bg-[#E3EBF2] dark:bg-[#14181F]',
    mockup: <BentoTaskMockup />,
  },
  {
    title: 'Structured JSON & citations',
    description:
      'Enforce deterministic JSON schemas alongside inline source citations so downstream agents never hallucinate.',
    href: '/dashboard/playground/task',
    surface: 'bg-[#F0F0EE] dark:bg-[#161618]',
    mockup: <BentoSchemaMockup />,
  },
  {
    title: 'Live SSE Monitor',
    description:
      'Stream every sub-query, worker latency spike, and retry over Server-Sent Events backed by Redis pub/sub.',
    href: '/dashboard/playground/monitor',
    surface: 'bg-[#EBE4D4] dark:bg-[#1B1813]',
    mockup: <BentoMonitorMockup />,
  },
  {
    title: 'Playwright SPA extraction',
    description:
      'Defeat plain-fetch coverage gaps with headless browser workers that hydrate SPAs and extract clean Markdown.',
    href: '/dashboard/playground/task',
    surface: 'bg-[#F2F2F2] dark:bg-[#151517]',
    mockup: <BentoPlaywrightMockup />,
  },
  {
    title: 'Graph & vector memory',
    description:
      'Persist cross-session context in PostgreSQL + pgvector with hybrid cosine search and entity relation graphs.',
    href: '/dashboard/playground/memory',
    surface: 'bg-[#DCE8DD] dark:bg-[#131A15]',
    mockup: <BentoMemoryMockup />,
  },
  {
    title: 'Signed webhooks & RBAC',
    description:
      'Trigger HMAC-verified webhooks on task completion and manage scoped API keys, audit logs, and team roles.',
    href: '/dashboard/webhooks',
    surface: 'bg-[#EFEFEF] dark:bg-[#181719]',
    mockup: <BentoWebhookMockup />,
  },
]

const USE_CASES = [
  {
    title: 'Deep research agents',
    description:
      'Replace 30-second sequential fetch loops with parallel 16-worker DAGs that synthesize cited reports in seconds.',
    variant: 'research',
    href: '/dashboard/playground/task',
  },
  {
    title: 'Real-time market monitors',
    description:
      'Track filings, pricing changes, and API health endpoints continuously with threshold alerts and SSE streams.',
    variant: 'monitor',
    href: '/dashboard/playground/monitor',
  },
  {
    title: 'Coding & docs copilots',
    description:
      'Give IDE agents instant, up-to-date library documentation extracted cleanly from JS-rendered developer portals.',
    variant: 'copilot',
    href: '/dashboard/playground/task',
  },
  {
    title: 'Persistent agent memory',
    description:
      'Store user preferences, session graphs, and historical resolutions in isolated org namespaces with pgvector.',
    variant: 'memory',
    href: '/dashboard/playground/memory',
  },
]

const SECURITY_PILLARS = [
  {
    title: 'Scoped keys & RBAC',
    description:
      'Issue environment-scoped API keys with granular permissions, rate limits, and Clerk-backed organization RBAC.',
    icon: Lock,
  },
  {
    title: 'Zero training on your data',
    description:
      'Queries, extracted pages, and memory vectors are strictly isolated per workspace and never used to train models.',
    icon: ShieldCheck,
  },
  {
    title: 'Full audit trail',
    description:
      'Every task execution, webhook delivery, and key rotation is logged with timestamps and actor metadata.',
    icon: Layers,
  },
  {
    title: 'Isolated worker sandboxes',
    description:
      'Headless Playwright extractors run in ephemeral, isolated containers with strict egress and timeout controls.',
    icon: Terminal,
  },
]

const ECOSYSTEM_STACK = [
  'OpenRouter',
  'Playwright',
  'PostgreSQL',
  'pgvector',
  'BullMQ',
  'Redis SSE',
  'TypeScript SDK',
  'Clerk Auth',
]

export default function Landing() {
  const { theme, toggle } = useTheme()
  const [showBanner, setShowBanner] = useState(true)
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)

  return (
    <div
      className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0C0E] text-foreground selection:bg-[#F2541B]/15 selection:text-[#F2541B]"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      {/* Top Announcement Bar */}
      {showBanner && (
        <div className="relative bg-[#111214] text-zinc-200 text-[11px] h-8 px-4 flex items-center justify-center gap-2 border-b border-white/10">
          <span>Sequential v1.4 is live — Parallel Task DAGs, Live SSE Monitor &amp; Graph Memory</span>
          <Link
            to="/dashboard/playground/task"
            className="text-white underline underline-offset-2 hover:text-[#FF7A3D] inline-flex items-center gap-0.5 ml-1 font-medium"
          >
            Open Playground <ChevronRight className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={() => setShowBanner(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 text-zinc-400 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-black/6 dark:border-white/8 bg-[#FAF9F6]/90 dark:bg-[#0B0C0E]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-[13px] font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Product
            </a>
            <a href="#use-cases" className="hover:text-foreground transition-colors">
              Solutions
            </a>
            <a href="#architecture" className="hover:text-foreground transition-colors">
              SDK
            </a>
            <a href="#security" className="hover:text-foreground transition-colors">
              Security
            </a>
            <Link to="/dashboard/playground/task" className="hover:text-foreground transition-colors">
              Playground
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggle}
              aria-label="Toggle theme"
              className="p-2 rounded-md border border-border bg-card hover:bg-muted transition-colors text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <SignedOut>
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center px-3 py-1.5 text-[13px] font-medium text-foreground hover:bg-muted rounded-md transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center px-4 py-2 text-[13px] font-medium rounded-md bg-[#F2541B] text-white hover:bg-[#e04812] transition-colors"
              >
                Get started
              </Link>
            </SignedOut>

            <SignedIn>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium rounded-md bg-[#F2541B] text-white hover:bg-[#e04812] transition-colors"
              >
                Open Dashboard
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </SignedIn>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 sm:pt-24 pb-16 sm:pb-24">
        <ArchitecturalLines className="pointer-events-none absolute top-4 right-0 w-[440px] sm:w-[580px] text-black/10 dark:text-white/10" />

        <div className="max-w-7xl mx-auto px-5 sm:px-8 relative z-10">
          <div className="max-w-2xl space-y-5">
            <h1
              className="text-[2.75rem] sm:text-[3.75rem] lg:text-[4.25rem] font-normal tracking-[-0.03em] leading-[1.04] text-foreground"
              style={SERIF}
            >
              Transform the way
              <br />
              your agents research
            </h1>

            <p className="text-base sm:text-[17px] text-muted-foreground leading-relaxed max-w-lg">
              Fan a single query across parallel search, Playwright extraction, and synthesis workers—delivering cited, schema-validated answers in seconds.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/dashboard/playground/task"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#F2541B] text-white text-[13px] font-medium hover:bg-[#e04812] transition-colors"
              >
                Launch Playground
              </Link>
              <a
                href="#architecture"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md border border-border bg-card text-foreground text-[13px] font-medium hover:bg-muted transition-colors"
              >
                View SDK
              </a>
            </div>
          </div>

          {/* 2-Column Hero Visual */}
          <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-8">
              <HeroProductMockup />
            </div>
            <div className="lg:col-span-4 flex">
              <HeroTelemetryCard />
            </div>
          </div>
        </div>
      </section>

      {/* Sub-Hero Editorial Statement */}
      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6">
            <h2
              className="text-2xl sm:text-[2rem] font-normal tracking-[-0.025em] text-foreground max-w-md leading-[1.15]"
              style={SERIF}
            >
              Use purpose-built parallel workers to eliminate research latency
            </h2>
          </div>
          <div className="lg:col-span-6 space-y-5 max-w-lg">
            <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
              Today&apos;s AI agents research the web one URL at a time—turning a 10-source job into a 30-second bottleneck where plain{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted text-foreground">fetch</code>{' '}
              fails on SPAs. Sequential orchestrates concurrent BullMQ workers, headless Playwright browsers, and live SSE traces in one unified API.
            </p>
            <Link
              to="/dashboard/playground/task"
              className="inline-flex items-center px-4 py-2 rounded-md bg-[#F2541B] text-white text-[13px] font-medium hover:bg-[#e04812] transition-colors"
            >
              See Task API
            </Link>
          </div>
        </div>
      </section>

      {/* Trust / Infrastructure Strip */}
      <section className="py-12 border-y border-black/6 dark:border-white/8">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <p className="text-center text-xs text-muted-foreground mb-8">
            Built on production-grade agent infrastructure
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-6 items-center text-center">
            {ECOSYSTEM_STACK.map((item) => (
              <div
                key={item}
                className="text-sm font-semibold tracking-tight text-foreground/60 hover:text-foreground transition-colors"
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6-Card Product Features Grid */}
      <section id="features" className="py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-xl">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Platform Capabilities
              </div>
              <h2
                className="text-3xl sm:text-[2.5rem] font-normal tracking-[-0.025em] leading-[1.1] text-foreground"
                style={SERIF}
              >
                Everything your team needs to deliver fast, cited research
              </h2>
            </div>
            <Link
              to="/dashboard/playground/task"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border bg-card text-[13px] font-medium text-foreground hover:bg-muted transition-colors self-start sm:self-auto"
            >
              Explore Playground <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURE_CARDS.map((card) => (
              <div
                key={card.title}
                className={`rounded-xl border border-black/6 dark:border-white/8 ${card.surface} p-7 flex flex-col justify-between transition-shadow hover:shadow-md`}
              >
                <div className="min-h-[190px] flex items-center justify-center py-4">
                  {card.mockup}
                </div>
                <div className="pt-5 space-y-2">
                  <h3 className="text-[15px] font-semibold text-foreground">{card.title}</h3>
                  <p className="text-[13px] text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                  <Link
                    to={card.href}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-foreground hover:text-[#F2541B] transition-colors pt-1"
                  >
                    Learn more <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Centered Quote Band */}
      <section className="py-20 sm:py-24 bg-[#EFECE3] dark:bg-[#151412] border-y border-black/6 dark:border-white/8">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center space-y-6">
          <blockquote
            className="text-2xl sm:text-[1.85rem] font-normal tracking-[-0.02em] text-foreground leading-[1.32]"
            style={SERIF}
          >
            &ldquo;Sequential integrates parallel search, Playwright extraction, and SSE trace observability into one controlled, traceable pipeline.&rdquo;
          </blockquote>
          <div className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Sequential Platform Architecture</span> · Task, Monitor &amp; Memory APIs
          </div>
        </div>
      </section>

      {/* Mid-Page Action Band */}
      <section className="py-16 sm:py-20 text-center border-b border-black/6 dark:border-white/8">
        <div className="max-w-xl mx-auto px-5 space-y-5">
          <h2
            className="text-3xl sm:text-[2.25rem] font-normal tracking-[-0.02em] text-foreground"
            style={SERIF}
          >
            See Sequential in action
          </h2>
          <div>
            <Link
              to="/dashboard/playground/task"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#F2541B] text-white text-[13px] font-medium hover:bg-[#e04812] transition-colors"
            >
              Open Playground
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Column Use Cases */}
      <section id="use-cases" className="py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="space-y-2 mb-12">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Solutions
            </div>
            <h2
              className="text-3xl sm:text-[2.5rem] font-normal tracking-[-0.025em] text-foreground"
              style={SERIF}
            >
              Built for research &amp; autonomous ops
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {USE_CASES.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-black/8 dark:border-white/8 bg-card overflow-hidden flex flex-col justify-between hover:border-foreground/25 transition-colors"
              >
                <UseCaseVisual variant={item.variant} />
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h3 className="text-[15px] font-semibold text-foreground">{item.title}</h3>
                    <p className="text-[13px] text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <Link
                    to={item.href}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-foreground hover:text-[#F2541B] pt-3"
                  >
                    Learn more <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Deep Warm Espresso Editorial Section (SDK & Standards) */}
      <section
        id="architecture"
        className="relative bg-[#171311] text-zinc-100 py-20 sm:py-28 overflow-hidden"
      >
        <ArchitecturalLines
          stroke="rgba(242,84,27,0.16)"
          className="pointer-events-none absolute top-8 right-0 w-[520px]"
        />

        <div className="max-w-7xl mx-auto px-5 sm:px-8 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-3">
              <h2
                className="text-3xl sm:text-[2.5rem] font-normal tracking-[-0.025em] leading-[1.1] text-white"
                style={SERIF}
              >
                Built for the standards your agents are held to
              </h2>
              <p className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed max-w-lg">
                Sequential is engineered around observability, deterministic schemas, and horizontal worker throughput—not fragile prompt wrappers.
              </p>
            </div>

            <div className="space-y-5 border-t border-white/15 pt-6">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Transparent and traceable—never black-box AI
                </h3>
                <p className="text-xs text-zinc-300/80 mt-1 leading-relaxed">
                  Every sub-query, Playwright extraction, and synthesis step streams over SSE with millisecond timings and source URLs.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Schema-first structured synthesis
                </h3>
                <p className="text-xs text-zinc-300/80 mt-1 leading-relaxed">
                  Pass any JSON schema and receive validated, typed payloads ready for downstream tool calls.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  One SDK across TypeScript, Python &amp; REST
                </h3>
                <p className="text-xs text-zinc-300/80 mt-1 leading-relaxed">
                  Drop <code className="font-mono text-[#FF7A3D]">@sequential-ai/sdk</code> into your agent framework in under two minutes.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <SdkCodeShowcase />
          </div>
        </div>
      </section>

      {/* Dark Charcoal 4-Column Security Section */}
      <section id="security" className="bg-[#111113] text-zinc-100 py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 max-w-xl">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400">
                Security
              </div>
              <h2
                className="text-3xl sm:text-[2.5rem] font-normal tracking-[-0.025em] leading-[1.1] text-white"
                style={SERIF}
              >
                Enterprise-grade security for agentic workloads
              </h2>
            </div>
            <Link
              to="/dashboard/audit-logs"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-white/15 bg-white/5 text-[13px] font-medium text-white hover:bg-white/10 transition-colors self-start sm:self-auto"
            >
              View Audit Logs <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SECURITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-white/12 bg-[#16171A] p-6 flex flex-col justify-between min-h-[250px]"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-white">{pillar.title}</h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                  <div className="pt-8">
                    <div className="w-10 h-10 rounded-full border border-dashed border-white/25 flex items-center justify-center text-zinc-300">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 2-Column Customer / Engineering Proof */}
      <section className="py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="space-y-2 mb-10">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Customer Stories
            </div>
            <h2
              className="text-3xl sm:text-[2.25rem] font-normal tracking-[-0.025em] text-foreground"
              style={SERIF}
            >
              Used by teams building autonomous products
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-black/8 dark:border-white/8 bg-[#F2F1ED] dark:bg-[#141518] p-8 flex flex-col justify-between space-y-8">
              <p
                className="text-lg sm:text-xl font-normal text-foreground leading-relaxed"
                style={SERIF}
              >
                &ldquo;Moving from sequential scraping to Sequential&apos;s parallel Task API cut our research agent&apos;s p95 latency from 26 seconds to under 2.4 seconds—with every claim linked to a verified source.&rdquo;
              </p>
              <div>
                <div className="text-xs font-semibold text-foreground">Principal AI Architect</div>
                <div className="text-[11px] text-muted-foreground">Financial Research Automation</div>
              </div>
            </div>

            <div className="rounded-xl border border-black/8 dark:border-white/8 bg-[#F2F1ED] dark:bg-[#141518] p-8 flex flex-col justify-between space-y-8">
              <p
                className="text-lg sm:text-xl font-normal text-foreground leading-relaxed"
                style={SERIF}
              >
                &ldquo;The live SSE Monitor and Playwright SPA extractor saved us weeks of maintaining custom proxy queues. We can inspect every worker step directly inside the dashboard.&rdquo;
              </p>
              <div>
                <div className="text-xs font-semibold text-foreground">VP of Engineering</div>
                <div className="text-[11px] text-muted-foreground">Enterprise Workflow Platform</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Dark Navy CTA Banner */}
      <section className="relative bg-[#0E1629] text-white py-20 sm:py-24 overflow-hidden">
        <ArchitecturalLines
          stroke="rgba(255,255,255,0.14)"
          className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[540px]"
        />
        <div className="max-w-7xl mx-auto px-5 sm:px-8 relative z-10 max-w-xl space-y-5">
          <h2
            className="text-3xl sm:text-[2.5rem] font-normal tracking-[-0.025em] leading-[1.1]"
            style={SERIF}
          >
            Research infrastructure built for innovative teams
          </h2>
          <p className="text-sm sm:text-[15px] text-zinc-300">
            Start running parallel tasks, live SSE monitors, and persistent graph memory in minutes.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <SignedOut>
              <Link
                to="/signup"
                className="inline-flex items-center px-5 py-2.5 rounded-md bg-[#F2541B] text-white text-[13px] font-medium hover:bg-[#e04812] transition-colors"
              >
                Get started
              </Link>
            </SignedOut>
            <SignedIn>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-[#F2541B] text-white text-[13px] font-medium hover:opacity-90 transition-opacity"
              >
                Go to Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </SignedIn>
            <Link
              to="/dashboard/playground/task"
              className="inline-flex items-center px-5 py-2.5 rounded-md border border-white/20 text-white text-[13px] font-medium hover:bg-white/10 transition-colors"
            >
              Open Playground
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/8 dark:border-white/8 bg-[#FAF9F6] dark:bg-[#0B0C0E] py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 pb-12 border-b border-black/8 dark:border-white/8">
            <div className="col-span-2 sm:col-span-3 lg:col-span-2 space-y-3">
              <Logo />
              <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                Parallel web-research, Playwright extraction, and live SSE observability for autonomous AI agents.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="font-semibold text-foreground">Product</div>
              <ul className="space-y-2 text-muted-foreground">
                <li><Link to="/dashboard/playground/task" className="hover:text-foreground">Task API</Link></li>
                <li><Link to="/dashboard/playground/monitor" className="hover:text-foreground">Monitor API</Link></li>
                <li><Link to="/dashboard/playground/memory" className="hover:text-foreground">Memory API</Link></li>
              </ul>
            </div>

            <div className="space-y-3 text-xs">
              <div className="font-semibold text-foreground">Platform</div>
              <ul className="space-y-2 text-muted-foreground">
                <li><Link to="/dashboard/api-keys" className="hover:text-foreground">API Keys</Link></li>
                <li><Link to="/dashboard/webhooks" className="hover:text-foreground">Webhooks</Link></li>
                <li><Link to="/dashboard/audit-logs" className="hover:text-foreground">Audit Logs</Link></li>
              </ul>
            </div>

            <div className="space-y-3 text-xs">
              <div className="font-semibold text-foreground">Account</div>
              <ul className="space-y-2 text-muted-foreground">
                <li><Link to="/dashboard" className="hover:text-foreground">Dashboard</Link></li>
                <li><Link to="/dashboard/usage" className="hover:text-foreground">Usage</Link></li>
                <li><Link to="/dashboard/billing" className="hover:text-foreground">Billing</Link></li>
              </ul>
            </div>

            <div className="space-y-3 text-xs">
              <div className="font-semibold text-foreground">Access</div>
              <ul className="space-y-2 text-muted-foreground">
                <li><Link to="/login" className="hover:text-foreground">Sign in</Link></li>
                <li><Link to="/signup" className="hover:text-foreground">Create account</Link></li>
                <li><Link to="/dashboard/team" className="hover:text-foreground">Team</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>&copy; 2026 Sequential AI. All rights reserved.</span>
            <span className="font-mono">v1.tasks · v1.monitors · v1.memory</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
