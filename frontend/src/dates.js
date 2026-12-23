const pad = (number) => String(number).padStart(2, "0")

// The API stores a moment in UTC. These read the calendar day it falls on where the runner is.
export function localDay(value) {
    const date = new Date(value)
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function shortDay(value) {
    const date = new Date(value)
    return `${date.getDate()}/${date.getMonth() + 1}/${pad(date.getFullYear() % 100)}`
}
