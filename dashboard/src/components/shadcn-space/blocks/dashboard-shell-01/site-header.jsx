import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import NotificationDropdown from "@/components/shadcn-space/blocks/dashboard-shell-01/notification-dropdown";
import { UserButton } from "@clerk/clerk-react";
import {
  BellRing,
  Sun,
  Moon,
  SearchIcon,
  Home,
  FlaskConical,
  ListTodo,
  Crosshair,
  Database,
  KeyRound,
  Webhook,
  Users,
  ChartNoAxesCombined,
  Settings,
  CreditCard,
  Bell,
  ScrollText,
  ArrowRight,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const QUICK_ROUTES = [
  { title: "Overview", subtitle: "Workspace metrics & quick launch", href: "/dashboard", icon: Home },
  { title: "Task", subtitle: "Interactive Task API playground", href: "/dashboard/playground/task", icon: ListTodo },
  { title: "Monitor", subtitle: "Live stream & endpoint change detection", href: "/dashboard/playground/monitor", icon: Crosshair },
  { title: "API Keys", subtitle: "Manage secret keys & permissions", href: "/dashboard/api-keys", icon: KeyRound },
  { title: "Webhooks", subtitle: "Event endpoints & delivery logs", href: "/dashboard/webhooks", icon: Webhook },
  { title: "Team Members", subtitle: "Roles, invites & access control", href: "/dashboard/team", icon: Users },
  { title: "Usage", subtitle: "Request telemetry & credit consumption", href: "/dashboard/usage", icon: ChartNoAxesCombined },
  { title: "Billing", subtitle: "Balance, cards & invoices", href: "/dashboard/billing", icon: CreditCard },
  { title: "Settings", subtitle: "Workspace preferences & danger zone", href: "/dashboard/settings", icon: Settings },
  { title: "Notifications", subtitle: "Activity alerts & system events", href: "/dashboard/notifications", icon: Bell },
  { title: "Audit Logs", subtitle: "Security events & compliance trail", href: "/dashboard/audit-logs", icon: ScrollText },
];

export function SiteHeader() {
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const filtered = query.trim()
    ? QUICK_ROUTES.filter(
        (r) =>
          r.title.toLowerCase().includes(query.toLowerCase()) ||
          r.subtitle.toLowerCase().includes(query.toLowerCase())
      )
    : QUICK_ROUTES.slice(0, 6);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (href) => {
    setIsOpen(false);
    setQuery("");
    navigate(href);
  };

  const handleInputKeyDown = (e) => {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "Enter")) {
      setIsOpen(true);
      return;
    }
    if (e.key === "Escape") {
      setIsOpen(false);
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % Math.max(filtered.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + Math.max(filtered.length, 1)) % Math.max(filtered.length, 1));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex].href);
    }
  };

  return (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <SidebarTrigger className="-ml-1 h-8 w-8 rounded-lg cursor-pointer hover:bg-muted" />
        <div ref={containerRef} className="relative hidden sm:block w-full max-w-xs">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            ref={inputRef}
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to page… (Ctrl+K)"
            className="pl-8 pr-12 h-8 w-full rounded-lg bg-muted/45 border border-border/60 focus-visible:ring-1 focus-visible:border-primary/50 text-xs"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden md:inline-flex h-5 select-none items-center gap-0.5 rounded border border-border/70 bg-background px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            ⌘K
          </kbd>

          {isOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-80 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl p-1.5 z-50">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {query.trim() ? "Matching Pages" : "Quick Navigation"}
              </div>
              {filtered.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No pages match "{query}"
                </div>
              ) : (
                <div className="space-y-0.5 max-h-64 overflow-y-auto">
                  {filtered.map((item, idx) => {
                    const Icon = item.icon;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelect(item.href)}
                        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          isActive ? "bg-muted text-foreground" : "hover:bg-muted/60 text-foreground/90"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/70 bg-card text-muted-foreground">
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{item.title}</p>
                            <p className="text-[11px] text-muted-foreground truncate">{item.subtitle}</p>
                          </div>
                        </div>
                        <ArrowRight className={`h-3.5 w-3.5 shrink-0 transition-opacity ${isActive ? "opacity-80 text-primary" : "opacity-0"}`} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Theme toggle */}
        <Button variant="ghost" size="icon" onClick={toggle} className="h-8 w-8 rounded-lg" title="Toggle theme">
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </Button>

        {/* Notifications */}
        <NotificationDropdown
          defaultOpen={false}
          align="end"
          trigger={
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg relative" title="Notifications">
              <BellRing className="size-3.5" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-primary" />
            </Button>
          }
        />

        {/* Clerk user button */}
        <UserButton afterSignOutUrl="/login" />
      </div>
    </div>
  );
}
