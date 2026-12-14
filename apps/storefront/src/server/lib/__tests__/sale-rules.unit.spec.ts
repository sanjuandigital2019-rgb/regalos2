import {
  accountRequiredToBuy,
  DEFAULT_MIN_SINGLE_PRICE,
  isBelowSingleMinimum,
  minSingleItemPrice,
  singleMinimumMessage,
} from "../sale-rules"

describe("minimo para comprar suelto", () => {
  it("por defecto es $10.000", () => {
    expect(minSingleItemPrice({})).toBe(DEFAULT_MIN_SINGLE_PRICE)
    expect(minSingleItemPrice({ MIN_SINGLE_ITEM_PRICE: " " })).toBe(10_000)
  })

  it("se puede cambiar o apagar con 0", () => {
    expect(minSingleItemPrice({ MIN_SINGLE_ITEM_PRICE: "15000" })).toBe(15_000)
    expect(minSingleItemPrice({ MIN_SINGLE_ITEM_PRICE: "0" })).toBe(0)
    expect(minSingleItemPrice({ MIN_SINGLE_ITEM_PRICE: "abc" })).toBe(0)
  })

  it("bloquea solo lo que cuesta menos que el minimo", () => {
    expect(isBelowSingleMinimum({ price: 9_999, min: 10_000 })).toBe(true)
    expect(isBelowSingleMinimum({ price: 10_000, min: 10_000 })).toBe(false)
    expect(isBelowSingleMinimum({ price: 25_000, kind: "product", min: 10_000 })).toBe(false)
  })

  it("no bloquea cajas, productos sin precio ni con la regla apagada", () => {
    expect(isBelowSingleMinimum({ price: 3_000, kind: "box", min: 10_000 })).toBe(false)
    expect(isBelowSingleMinimum({ price: null, min: 10_000 })).toBe(false)
    expect(isBelowSingleMinimum({ price: 3_000, min: 0 })).toBe(false)
  })

  it("explica que va dentro de una caja", () => {
    expect(singleMinimumMessage(10_000)).toContain("caja de regalo")
  })
})

describe("cuenta para pagar", () => {
  it("por defecto hace falta", () => {
    expect(accountRequiredToBuy({})).toBe(true)
    expect(accountRequiredToBuy({ REQUIRE_ACCOUNT_TO_BUY: "true" })).toBe(true)
  })

  it("se apaga con false", () => {
    expect(accountRequiredToBuy({ REQUIRE_ACCOUNT_TO_BUY: "false" })).toBe(false)
    expect(accountRequiredToBuy({ REQUIRE_ACCOUNT_TO_BUY: " FALSE " })).toBe(false)
  })
})
