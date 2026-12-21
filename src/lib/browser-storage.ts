// Never share fallback credentials across windows or SSR requests. A null entry
// masks stale disk credentials when the browser refuses to delete them.
const temporary = new WeakMap<Window, Map<string, string | null>>()

export function readLocal(key: string) {
  if (typeof window === 'undefined') return null
  const values = temporary.get(window)
  if (values?.has(key)) return values.get(key) ?? null
  try { return window.localStorage.getItem(key) }
  catch { return null }
}

export function temporaryValue(key: string) {
  return typeof window !== 'undefined' && temporary.get(window)?.has(key) === true
}

export function writeLocal(key: string, value: string | null, clearStale = false): boolean {
  if (typeof window === 'undefined') return false
  try {
    const storage = window.localStorage
    if (value === null) storage.removeItem(key)
    else storage.setItem(key, value)
    if ((storage.getItem(key) ?? null) === value) {
      temporary.get(window)?.delete(key)
      return true
    }
  } catch { /* WebViews may deny even the localStorage getter. */ }
  if (clearStale) {
    try { window.localStorage.removeItem(key) } catch { /* Keep the in-memory override. */ }
  }
  const values = temporary.get(window) ?? new Map<string, string | null>()
  values.set(key, value)
  temporary.set(window, values)
  return false
}
