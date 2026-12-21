// Share only simultaneous reads. Fulfilled balances and credentials never stay cached.
export function shareRead<T>(load: (key: string) => Promise<T>) {
  const pending = new Map<string, Promise<T>>()
  return (key: string) => {
    if (typeof window === 'undefined') return load(key)
    const existing = pending.get(key)
    if (existing) return existing
    const request = load(key).finally(() => pending.delete(key))
    pending.set(key, request)
    return request
  }
}
