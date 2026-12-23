import { localDay, shortDay } from "./dates"

describe("dates", () => {
    test("keeps an early morning run on the runner's own day", () => {
        // The API sends this moment in UTC, which is the day before in Malaysia
        const stored = new Date(2026, 11, 23, 6, 30).toISOString()

        expect(localDay(stored)).toBe("2026-12-23")
        expect(shortDay(stored)).toBe("23/12/26")
    })

    test("pads the month and the day", () => {
        expect(localDay(new Date(2026, 0, 5, 12))).toBe("2026-01-05")
        expect(shortDay(new Date(2026, 0, 5, 12))).toBe("5/1/26")
    })
})
