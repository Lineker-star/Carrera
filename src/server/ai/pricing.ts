/** USD per 1M tokens (input, output). Approximate list prices; override with AI_PRICE_IN_PER_M / AI_PRICE_OUT_PER_M. */
const TABLE: [RegExp, [number, number]][] = [
  [/gemini-2\.5-flash-lite/, [0.1, 0.4]],
  [/gemini-.*flash/, [0.3, 2.5]],
  [/gemini-.*pro/, [1.25, 10]],
  [/llama-3\.1-8b/, [0.05, 0.08]],
  [/llama-3\.3-70b/, [0.59, 0.79]],
  [/gpt-4\.1-mini/, [0.4, 1.6]],
  [/text-embedding|gemini-embedding/, [0.1, 0]],
  [/^mock/, [0, 0]],
];
const FALLBACK: [number, number] = [1, 3];

/** Cost in micro-USD (1e-6 USD) for one call. Unknown models use a conservative fallback. */
export function costMicroUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  override?: { inPerM?: number; outPerM?: number },
): number {
  const hit = TABLE.find(([re]) => re.test(model))?.[1] ?? FALLBACK;
  const inRate = override?.inPerM ?? hit[0];
  const outRate = override?.outPerM ?? hit[1];
  // tokens * (USD / 1e6 tokens) * 1e6 micro = tokens * rate
  return Math.round(
    Math.max(inputTokens, 0) * inRate + Math.max(outputTokens, 0) * outRate,
  );
}
