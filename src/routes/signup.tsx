import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/app/AuthForm";

export const Route = createFileRoute("/signup")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Create your account — SentimentAI" },
      { name: "description", content: "Create a SentimentAI account to keep your analysis history across devices." },
      { property: "og:title", content: "Create your account — SentimentAI" },
      { property: "og:description", content: "Sign up for SentimentAI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const search = Route.useSearch();
  return <AuthForm initialMode="signup" redirect={search.redirect} />;
}
