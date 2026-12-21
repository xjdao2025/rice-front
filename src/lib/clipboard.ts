// Call directly from the tap handler. A permission preflight can lose user activation.
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!text || typeof navigator.clipboard?.writeText !== 'function') return false
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Permission errors may include sensitive text. Never render or log them.
    return false
  }
}
