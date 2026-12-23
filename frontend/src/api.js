// The API answers at the app's own address. REACT_APP_API_URL is only needed when it lives elsewhere.
export const BASE_URL = `${process.env.REACT_APP_API_URL || ""}/`

// Turn an error body from the API into one line of text
export function errorText(status, data) {
    if (status >= 500) {
        return "The server ran into a problem. Please try again."
    }
    if (data && typeof data.detail === "string") {
        return data.detail
    }
    if (data && typeof data === "object") {
        const lines = Object.entries(data).map(([field, messages]) => {
            const text = [].concat(messages).join(" ")
            return field === "non_field_errors" ? text : `${field.charAt(0).toUpperCase()}${field.slice(1)}: ${text}`
        })
        if (lines.length !== 0) {
            return lines.join(" ")
        }
    }
    return "The request was not accepted."
}

// Send a signed-in request. Returns the response data, or throws an Error whose message can be shown.
export async function request(path, method = "GET", values) {
    let response
    try {
        response = await fetch(BASE_URL + path, {
            method,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${localStorage.getItem("access")}`,
            },
            body: values === undefined ? undefined : JSON.stringify(values),
        })
    } catch {
        throw new Error("The server can't be reached. Please try again.")
    }

    // A deletion answers with no body, and a server error may answer with a web page
    const data = await response.json().catch(() => null)
    if (!response.ok) {
        throw new Error(errorText(response.status, data))
    }
    return data
}
