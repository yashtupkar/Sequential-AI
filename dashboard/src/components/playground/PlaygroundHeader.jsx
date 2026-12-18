import React from 'react'
import { Link } from 'react-router-dom'
import { Sun, Moon, Clock } from 'lucide-react'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { API_CATEGORIES } from '../../pages/Playground'

export default function PlaygroundHeader({
    normalizedCategory,
    setActiveView,
    activeView,
    theme,
    toggle,
}) {
    return (
        <div className="h-12 flex items-center justify-between px-4 border-b border-border/80 bg-card/90 backdrop-blur-sm shrink-0">
            {/* Top API Mode Tabs + Sidebar Trigger */}
            <div className="flex items-center gap-1 sm:gap-2">
                <SidebarTrigger className="-ml-1 h-7 w-7 mr-1 cursor-pointer text-muted-foreground hover:text-foreground" />
                {API_CATEGORIES.map((cat) => {
                    const Icon = cat.icon
                    const isActive = normalizedCategory === cat.id
                    return (
                        <Link
                            key={cat.id}
                            to={`/dashboard/playground/${cat.id}`}
                            onClick={() => setActiveView('playground')}
                            className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${isActive
                                ? 'text-foreground bg-muted shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                                }`}
                        >
                            <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                            <span>{cat.label}</span>
                            {isActive && (
                                <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-primary rounded-full" />
                            )}
                        </Link>
                    )
                })}
            </div>

            {/* Right Header Controls: Theme Toggle & History */}
            <div className="flex items-center gap-2">
                {/* Theme toggle */}
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggle}
                    className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Toggle theme"
                >
                    {theme === 'dark' ? (
                        <Sun className="h-3.5 w-3.5" />
                    ) : (
                        <Moon className="h-3.5 w-3.5" />
                    )}
                </Button>

                <button
                    type="button"
                    onClick={() => setActiveView(activeView === 'playground' ? 'history' : 'playground')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold font-mono uppercase transition-all cursor-pointer border ${activeView === 'history'
                        ? 'bg-foreground text-background border-foreground shadow-xs'
                        : 'border-border text-muted-foreground hover:text-foreground bg-card hover:bg-muted'
                        }`}
                >
                    <Clock className="h-3.5 w-3.5" />
                    HISTORY
                </button>
            </div>
        </div>
    )
}
