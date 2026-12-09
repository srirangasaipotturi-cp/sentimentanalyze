import type { Expression } from "./sentiment";
// Chart colors reference the theme tokens in src/styles.css.
export const SENTIMENT_COLORS = { positive: "var(--positive)", negative: "var(--negative)", neutral: "var(--neutral)" } as const;
export const EXPRESSION_COLORS: Record<Expression, string> = {
  happy: "var(--expr-happy)", sad: "var(--expr-sad)", angry: "var(--expr-angry)", surprised: "var(--expr-surprised)",
  fearful: "var(--expr-fearful)", disgusted: "var(--expr-disgusted)", neutral: "var(--neutral)",
};
