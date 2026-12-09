// Client-safe sentiment types, the lexicon baseline model and the multimodal fusion rule.
export type Sentiment = "positive" | "negative" | "neutral";
export const SENTIMENTS: Sentiment[] = ["positive", "negative", "neutral"];
export type Expression = "happy" | "sad" | "angry" | "surprised" | "fearful" | "disgusted" | "neutral";
export const EXPRESSIONS: Expression[] = ["happy", "sad", "angry", "surprised", "fearful", "disgusted", "neutral"];

export interface TextResult {
  sentiment: Sentiment;
  confidence: number;
  scores: Record<Sentiment, number>;
  keywords: string[];
  explanation: string;
  model: string;
  processingMs: number;
}

export interface FrameResult {
  index: number;
  timeSec: number;
  faceDetected: boolean;
  expression: Expression | null;
  confidence: number;
}

export interface FusionResult {
  sentiment: Sentiment | "undetermined";
  confidence: number;
  scores: Record<Sentiment, number>;
  explanation: string;
  usedVisual: boolean;
  usedSpeech: boolean;
}

const EXPRESSION_TO_SENTIMENT: Record<Expression, Sentiment> = {
  happy: "positive",
  surprised: "neutral",
  neutral: "neutral",
  sad: "negative",
  angry: "negative",
  fearful: "negative",
  disgusted: "negative",
};

export function expressionSentiment(e: Expression): Sentiment {
  return EXPRESSION_TO_SENTIMENT[e];
}

function argmax(s: Record<Sentiment, number>): Sentiment {
  return SENTIMENTS.reduce((a, b) => (s[b] > s[a] ? b : a), "neutral" as Sentiment);
}

/** Visual sentiment distribution from frames with a detected face, weighted by confidence. */
export function visualScores(frames: FrameResult[]): Record<Sentiment, number> | null {
  const usable = frames.filter((f) => f.faceDetected && f.expression);
  if (usable.length === 0) return null;
  const s: Record<Sentiment, number> = { positive: 0, negative: 0, neutral: 0 };
  let total = 0;
  for (const f of usable) {
    const w = Math.max(f.confidence, 0.05);
    s[expressionSentiment(f.expression as Expression)] += w;
    total += w;
  }
  for (const k of SENTIMENTS) s[k] = s[k] / total;
  return s;
}

/**
 * Weighted late fusion: visual weight 0.5 and speech weight 0.5, each scaled by the
 * branch's reliability (visual: share of frames with a face; speech: model confidence).
 * Falls back to the single available branch, or "undetermined" when neither is usable.
 */
export function fuse(frames: FrameResult[], speech: TextResult | null): FusionResult {
  const v = visualScores(frames);
  const faceShare = frames.length ? frames.filter((f) => f.faceDetected).length / frames.length : 0;
  if (!v && !speech) {
    return { sentiment: "undetermined", confidence: 0, scores: { positive: 0, negative: 0, neutral: 0 }, explanation: "No face was detected and no speech was found, so a result cannot be determined.", usedVisual: false, usedSpeech: false };
  }
  if (v && !speech) {
    const s = argmax(v);
    return { sentiment: s, confidence: v[s], scores: v, explanation: "Only facial expressions were usable (no speech detected), so the result comes from the visual branch.", usedVisual: true, usedSpeech: false };
  }
  if (!v && speech) {
    return { sentiment: speech.sentiment, confidence: speech.confidence, scores: speech.scores, explanation: "No face was detected in the sampled frames, so the result comes from the spoken transcript.", usedVisual: false, usedSpeech: true };
  }
  const vw = 0.5 * faceShare;
  const sw = 0.5 * (speech as TextResult).confidence;
  const total = vw + sw || 1;
  const scores = { positive: 0, negative: 0, neutral: 0 } as Record<Sentiment, number>;
  for (const k of SENTIMENTS) scores[k] = ((v as Record<Sentiment, number>)[k] * vw + (speech as TextResult).scores[k] * sw) / total;
  const s = argmax(scores);
  return {
    sentiment: s,
    confidence: scores[s],
    scores,
    explanation: `Combined facial expressions (weight ${(vw / total * 100).toFixed(0)}%) with transcript sentiment (weight ${(sw / total * 100).toFixed(0)}%).`,
    usedVisual: true,
    usedSpeech: true,
  };
}

// ---------- Lexicon baseline (runs instantly in the browser) ----------
const POS = "good great excellent amazing love loved wonderful best fantastic happy enjoy enjoyed brilliant awesome perfect beautiful recommend like nice superb delightful pleased glad impressive fun favorite outstanding masterpiece".split(" ");
const NEG = "bad terrible awful worst hate hated boring poor disappointing disappointed horrible waste sad angry ugly broken annoying dull mediocre slow fail failed useless never painful worse problem".split(" ");
const NEGATORS = new Set(["not", "no", "never", "isn't", "wasn't", "don't", "didn't", "doesn't", "can't", "won't", "hardly"]);

export function lexiconSentiment(text: string): TextResult {
  const t0 = typeof performance !== "undefined" ? performance.now() : 0;
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  let pos = 0, neg = 0;
  const hits: string[] = [];
  words.forEach((w, i) => {
    const prev = words[i - 1] ?? "";
    const flip = NEGATORS.has(prev);
    if (POS.includes(w)) { flip ? neg++ : pos++; hits.push(w); }
    else if (NEG.includes(w)) { flip ? pos++ : neg++; hits.push(w); }
  });
  const total = pos + neg;
  let scores: Record<Sentiment, number>;
  if (total === 0) scores = { positive: 0.15, negative: 0.15, neutral: 0.7 };
  else {
    const margin = Math.abs(pos - neg) / total;
    const neutral = Math.max(0.1, 0.6 * (1 - margin));
    const rest = 1 - neutral;
    scores = { positive: (rest * pos) / total, negative: (rest * neg) / total, neutral };
  }
  const s = argmax(scores);
  return { sentiment: s, confidence: scores[s], scores, keywords: [...new Set(hits)].slice(0, 8), explanation: total ? `Found ${pos} positive and ${neg} negative cue words.` : "No strong opinion words found.", model: "Lexicon baseline", processingMs: Math.round((typeof performance !== "undefined" ? performance.now() : 0) - t0) };
}

export interface LabeledSample { text: string; label: Sentiment }
export const EVAL_SET: LabeledSample[] = [
  { text: "An absolute masterpiece. The acting was brilliant and I loved every minute.", label: "positive" },
  { text: "Worst film I have seen this year, a complete waste of time.", label: "negative" },
  { text: "The movie runs for two hours and was released in March.", label: "neutral" },
  { text: "I didn't expect much, but it turned out to be surprisingly fun and heartfelt.", label: "positive" },
  { text: "The plot was dull and the ending made no sense at all.", label: "negative" },
  { text: "It's a sequel to the 2019 film and stars the same cast.", label: "neutral" },
  { text: "Not bad at all, I'd happily watch it again.", label: "positive" },
  { text: "The service was not good and the staff seemed annoyed.", label: "negative" },
  { text: "The package arrived on Tuesday in a brown box.", label: "neutral" },
  { text: "Honestly the soundtrack alone is worth the ticket.", label: "positive" },
  { text: "I wanted to like it, but it dragged on and I nearly fell asleep.", label: "negative" },
  { text: "The app has a settings page and a profile page.", label: "neutral" },
];

export interface Metrics { accuracy: number; precision: number; recall: number; f1: number; matrix: number[][] }
/** Macro-averaged metrics; matrix[actual][predicted] in SENTIMENTS order. */
export function computeMetrics(labels: Sentiment[], preds: Sentiment[]): Metrics {
  const matrix = SENTIMENTS.map(() => SENTIMENTS.map(() => 0));
  labels.forEach((l, i) => {
    const p = preds[i];
    if (p) { const row = matrix[SENTIMENTS.indexOf(l)]; if (row) row[SENTIMENTS.indexOf(p)] = (row[SENTIMENTS.indexOf(p)] ?? 0) + 1; }
  });
  let correct = 0, P = 0, R = 0, F = 0;
  SENTIMENTS.forEach((_, k) => {
    const tp = matrix[k]?.[k] ?? 0;
    correct += tp;
    const predK = matrix.reduce((a, r) => a + (r[k] ?? 0), 0);
    const actK = (matrix[k] ?? []).reduce((a, b) => a + b, 0);
    const p = predK ? tp / predK : 0, r = actK ? tp / actK : 0;
    P += p; R += r; F += p + r ? (2 * p * r) / (p + r) : 0;
  });
  return { accuracy: labels.length ? correct / labels.length : 0, precision: P / 3, recall: R / 3, f1: F / 3, matrix };
}
