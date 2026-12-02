/** The value a stored string holds as JSON: null when the key is absent or the text is not valid JSON. */
export function parseStoredJson(raw: string | null): unknown {
  try {
    return JSON.parse(String(raw))
  } catch {
    return null
  }
}
