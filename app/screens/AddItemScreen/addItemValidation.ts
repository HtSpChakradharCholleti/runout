export function isValidStartingQuantity(value: string): boolean {
  const quantity = Number(value)
  return value.trim().length > 0 && Number.isFinite(quantity) && quantity >= 0
}

export function isValidPositiveQuantity(value: string): boolean {
  const quantity = Number(value)
  return value.trim().length > 0 && Number.isFinite(quantity) && quantity > 0
}

export function isValidIntervalDays(value: string): boolean {
  const days = Number(value)
  return value.trim().length > 0 && Number.isInteger(days) && days >= 1
}
