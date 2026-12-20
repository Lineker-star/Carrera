type Json = { [k: string]: unknown };

const isObj = (v: unknown): v is Json =>
  v !== null && typeof v === "object" && !Array.isArray(v);

/** Deep merge: values from `over` win; anything missing falls back to `base`. */
export function mergeMessages(base: Json, over: Json): Json {
  const out: Json = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = out[k];
    out[k] = isObj(b) && isObj(v) ? mergeMessages(b, v) : v;
  }
  return out;
}
