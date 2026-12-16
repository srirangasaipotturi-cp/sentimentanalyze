import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProfile } from "@/lib/profile";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BarChart3, Brain, LogIn, LogOut, User, FileText, History, Home, LayoutDashboard, Video } from "lucide-react";
import type { ReactNode } from "react";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/text", label: "Text", icon: FileText },
  { to: "/video", label: "Video", icon: Video },
  { to: "/models", label: "Models", icon: Brain },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/history", label: "History", icon: History },
] as const;

function AccountControl() {
  const { session, ready } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: getProfile, enabled: !!session });
  if (!ready) return <span className="w-20 shrink-0" />;
  if (!session) return <Button asChild size="sm" className="shrink-0 bg-brand"><Link to="/auth"><LogIn className="size-4" /> Sign in</Link></Button>;
  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Link to="/account" className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-secondary" aria-label="Your account">
        {profile?.avatarSrc ? <img src={profile.avatarSrc} alt="" className="size-7 rounded-full object-cover" /> : <span className="grid size-7 place-items-center rounded-full bg-secondary"><User className="size-4" aria-hidden="true" /></span>}
        <span className="hidden max-w-32 truncate text-sm lg:inline">{profile?.display_name ?? session.user.email}</span>
      </Link>
      <Button size="sm" variant="outline" onClick={() => void signOut()}><LogOut className="size-4" /><span className="sr-only sm:not-sr-only">Sign out</span></Button>
    </div>
  );
}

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
          <AccountControl />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-10">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        SentimentAI — facial expression results are model estimates, not evidence of a person's actual emotional state.
      </footer>
    </div>
  );
}
