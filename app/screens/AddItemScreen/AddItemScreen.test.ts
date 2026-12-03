import {
  isValidIntervalDays,
  isValidPositiveQuantity,
  isValidStartingQuantity,
} from "./addItemValidation"

describe("isValidStartingQuantity", () => {
  it("accepts zero and positive quantities", () => {
    expect(isValidStartingQuantity("0")).toBe(true)
    expect(isValidStartingQuantity("45")).toBe(true)
    expect(isValidStartingQuantity("1.5")).toBe(true)
  })

  it("rejects empty, negative, and non-numeric quantities", () => {
    expect(isValidStartingQuantity("")).toBe(false)
    expect(isValidStartingQuantity("   ")).toBe(false)
    expect(isValidStartingQuantity("-1")).toBe(false)
    expect(isValidStartingQuantity("many")).toBe(false)
  })
})

describe("schedule validation helpers", () => {
  it("validates positive schedule quantities", () => {
    expect(isValidPositiveQuantity("1")).toBe(true)
    expect(isValidPositiveQuantity("0.5")).toBe(true)
    expect(isValidPositiveQuantity("0")).toBe(false)
    expect(isValidPositiveQuantity("-2")).toBe(false)
    expect(isValidPositiveQuantity("")).toBe(false)
  })

  it("validates interval days as integers >= 1", () => {
    expect(isValidIntervalDays("1")).toBe(true)
    expect(isValidIntervalDays("7")).toBe(true)
    expect(isValidIntervalDays("0")).toBe(false)
    expect(isValidIntervalDays("1.5")).toBe(false)
    expect(isValidIntervalDays("")).toBe(false)
  })
})
