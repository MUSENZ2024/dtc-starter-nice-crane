// Workflow engines may throw arrays of { error }, rather than Error instances.
export function trackingErrorMessage(error: unknown): string {
  const seen = new Set<unknown>()
  const read = (value: unknown, depth = 0): string[] => {
    if (depth > 5 || value == null || seen.has(value)) return []
    if (typeof value === "string") return [value]
    if (typeof value !== "object") return []
    seen.add(value)
    if (Array.isArray(value)) return value.flatMap(v => read(v, depth + 1))
    const e = value as Record<string, unknown>
    const messages = typeof e.message === "string" ? [e.message] : []
    return [...messages, ...["error", "errors", "cause"].flatMap(k => read(e[k], depth + 1))]
  }
  return [...new Set(read(error))].join("; ").replace(/https?:\/\/\S+/g, "[URL]").slice(0, 800) || "Unrecognized tracking error"
}
