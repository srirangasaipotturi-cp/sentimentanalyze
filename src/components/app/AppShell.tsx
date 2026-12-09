import { Link } from "@tanstack/react-router";
import { BarChart3, Brain, FileText, History, Home, Video } from "lucide-react";
import type { ReactNode } from "react";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/text", label: "Text", icon: FileText },
  { to: "/video", label: "Video", icon: Video },
  { to: "/models", label: "Models", icon: Brain },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/history", label: "History", icon: History },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-background/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-display text-lg font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-brand shadow-glow"><Brain className="size-4 text-primary-foreground" aria-hidden="true" /></span>
            <span>Sentiment<span className="text-gradient">AI</span></span>
          </Link>
          <nav aria-label="Main" className="ml-auto flex min-w-0 gap-1 overflow-x-auto">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
                className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "bg-secondary text-foreground" }}>
                <n.icon className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">{n.label}</span>
                <span className="sr-only sm:hidden">{n.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-10">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        SentimentAI — facial expression results are model estimates, not evidence of a person's actual emotional state.
      </footer>
    </div>
  );
}
