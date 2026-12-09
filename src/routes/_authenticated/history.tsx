import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Download, FileText, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard, PageHeader, SentimentBadge } from "@/components/app/ui";
import { deleteAnalysis, listAnalyses } from "@/lib/history";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "History — SentimentAI" },
      { name: "description", content: "Browse, filter and export your past sentiment analyses." },
      { property: "og:title", content: "History — SentimentAI" },
      { property: "og:description", content: "Your past sentiment analyses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["analyses"], queryFn: listAnalyses });
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [sent, setSent] = useState("all");
  const del = useMutation({ mutationFn: deleteAnalysis, onSuccess: () => { toast.success("Deleted"); void qc.invalidateQueries({ queryKey: ["analyses"] }); }, onError: () => toast.error("Couldn't delete that record.") });
  const rows = data.filter((r) => (kind === "all" || r.kind === kind) && (sent === "all" || r.sentiment === sent) && r.input_preview.toLowerCase().includes(q.toLowerCase()));

  function exportCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = ["date,type,input,sentiment,confidence,model,processing_ms", ...rows.map((r) => [r.created_at, r.kind, esc(r.input_preview), r.sentiment, ((r.confidence ?? 0) * 100).toFixed(1), esc(r.model), r.processing_ms].join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "sentiment-history.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const sel = "h-9 rounded-md border border-input bg-background/40 px-3 text-sm";

  return (
    <div>
      <PageHeader title="History" subtitle="Every analysis saved to your account, on any device." />
      <GlassCard>
        <div className="mb-4 flex flex-wrap gap-2">
          <Input aria-label="Search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs bg-background/40" />
          <select aria-label="Type" className={sel} value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">All types</option><option value="text">Text</option><option value="video">Video</option></select>
          <select aria-label="Sentiment" className={sel} value={sent} onChange={(e) => setSent(e.target.value)}><option value="all">All sentiments</option><option value="positive">Positive</option><option value="negative">Negative</option><option value="neutral">Neutral</option><option value="undetermined">Undetermined</option></select>
          <Button variant="outline" className="ml-auto" onClick={exportCsv} disabled={!rows.length}><Download className="size-4" /> Export CSV</Button>
        </div>
        {isLoading ? <p className="py-10 text-center text-muted-foreground">Loading…</p> : rows.length === 0 ? <p className="py-10 text-center text-muted-foreground">No analyses found.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2">Date</th><th>Type</th><th>Input</th><th>Sentiment</th><th>Confidence</th><th>Model</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/50">
                    <td className="py-3 whitespace-nowrap text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                    <td>{r.kind === "video" ? <Video className="size-4" aria-label="Video" /> : <FileText className="size-4" aria-label="Text" />}</td>
                    <td className="max-w-xs truncate pr-3">{r.input_preview}</td>
                    <td><SentimentBadge value={r.sentiment} /></td>
                    <td className="tabular-nums">{((r.confidence ?? 0) * 100).toFixed(0)}%</td>
                    <td className="text-muted-foreground">{r.model}</td>
                    <td><Button size="icon" variant="ghost" aria-label="Delete" onClick={() => del.mutate(r.id)}><Trash2 className="size-4" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
