/** Rice identity is supplied by the backend, never inferred from a display code. */
export function prioritizeAccounts<T extends { is_rice: boolean; is_default: boolean }>(accounts: T[]): T[] {
  return [...accounts].sort((a, b) => Number(b.is_rice) - Number(a.is_rice) || Number(b.is_default) - Number(a.is_default))
}
