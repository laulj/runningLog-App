import { errorText, request } from "./api"

describe("request", () => {
    const originalFetch = global.fetch
    const answer = (status, json) => {
        global.fetch = jest.fn(() => Promise.resolve({ status, ok: status < 400, json }))
    }

    afterEach(() => {
        global.fetch = originalFetch
    })

    test("calls the app's own address", async () => {
        answer(201, async () => ({ id: 1 }))

        await expect(request("api/strategy/", "POST", { name: "tempo" })).resolves.toEqual({ id: 1 })

        const [url, options] = global.fetch.mock.calls[0]
        expect(url).toBe("/api/strategy/")
        expect(options.method).toBe("POST")
        expect(options.body).toBe('{"name":"tempo"}')
    })

    test("accepts a deletion, which answers with no body", async () => {
        answer(204, async () => {
            throw new SyntaxError("Unexpected end of JSON input")
        })

        await expect(request("api/strategy/1/", "DELETE")).resolves.toBeNull()
    })

    test("throws the message of the API", async () => {
        answer(400, async () => ({ date: ["This strategy already has a run on 2026-12-23."] }))

        await expect(request("api/log/", "POST", {})).rejects.toThrow("Date: This strategy already has a run on 2026-12-23.")
    })

    test("says so when the server can't be reached", async () => {
        global.fetch = jest.fn(() => Promise.reject(new TypeError("Failed to fetch")))

        await expect(request("api/log/")).rejects.toThrow("The server can't be reached. Please try again.")
    })
})

describe("errorText", () => {
    test("reads the shapes that the API answers with", () => {
        expect(errorText(429, { detail: "Request was throttled." })).toBe("Request was throttled.")
        expect(errorText(400, { non_field_errors: ["Not allowed."] })).toBe("Not allowed.")
        expect(errorText(400, null)).toBe("The request was not accepted.")
        expect(errorText(500, null)).toBe("The server ran into a problem. Please try again.")
    })
})
