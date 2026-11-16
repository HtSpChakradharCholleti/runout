import { isValidStartingQuantity } from "./addItemValidation"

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
