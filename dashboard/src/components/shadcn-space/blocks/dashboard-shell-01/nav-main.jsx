import React from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

export function NavMain({ sections }) {
  const { pathname, search } = useLocation();
  const currentUrl = pathname + search;

  const isItemActive = (href) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href.includes("?")) return currentUrl === href;
    if (href === "/dashboard/playground/task") {
      return (
        pathname === "/dashboard/playground" ||
        pathname === "/dashboard/playground/task" ||
        pathname.startsWith("/dashboard/playground/task/") ||
        pathname === "/dashboard/tasks" ||
        pathname.startsWith("/dashboard/tasks/")
      );
    }
    if (href === "/dashboard/playground/monitor") {
      return (
        pathname === "/dashboard/playground/monitor" ||
        pathname.startsWith("/dashboard/playground/monitor/") ||
        pathname === "/dashboard/monitor" ||
        pathname.startsWith("/dashboard/monitor/")
      );
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <nav aria-label="Sidebar Navigation" className="space-y-5 py-1">
      {sections.map((section, idx) => {
        if (section.isSingle) {
          const item = section.item;
          const Icon = item.icon;
          const active = isItemActive(item.href);

          return (
            <div key={item.title || idx} className="space-y-0.5">
              <Link
                to={item.href}
                className={cn(
                  "relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-all duration-150 group",
                  active
                    ? "bg-primary/[0.08] text-foreground font-semibold"
                    : "text-sidebar-foreground/75 font-medium hover:text-sidebar-foreground hover:bg-sidebar-accent/70"
                )}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-primary" />
                )}
                {Icon && (
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors stroke-[1.8]",
                      active
                        ? "text-primary"
                        : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"
                    )}
                  />
                )}
                <span className="truncate">{item.title}</span>
              </Link>
            </div>
          );
        }

        return (
          <div key={section.title || idx} className="space-y-1">
            {section.title && (
              <div className="flex items-center justify-between px-2.5 pb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/75">
                  {section.title}
                </span>
                {section.hasArrow && (
                  <ChevronDown className="h-3 w-3 text-muted-foreground/60" />
                )}
              </div>
            )}

            <div className="space-y-0.5">
              {section.items?.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.href);

                return (
                  <Link
                    key={item.title}
                    to={item.href}
                    className={cn(
                      "relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-all duration-150 group",
                      active
                        ? "bg-primary/[0.08] text-foreground font-semibold"
                        : "text-sidebar-foreground/75 font-medium hover:text-sidebar-foreground hover:bg-sidebar-accent/70"
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-primary" />
                    )}
                    {Icon && (
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors stroke-[1.8]",
                          active
                            ? "text-primary"
                            : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"
                        )}
                      />
                    )}
                    <span className="truncate">{item.title}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export default NavMain;
