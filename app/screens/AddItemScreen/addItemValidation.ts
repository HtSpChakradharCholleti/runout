export function isValidStartingQuantity(value: string): boolean {
  const quantity = Number(value)
  return value.trim().length > 0 && Number.isFinite(quantity) && quantity >= 0
}
