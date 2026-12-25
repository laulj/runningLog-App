// One pair of live regions per page (polite, assertive) that every controller speaks through:
// the toast region's batched news, the combobox's result counts.
/** Says `text` to screen readers. The same words twice are read twice (the text is put in anew a frame later). */
export function announce(text, { priority = 'polite', doc = document } = {}) {
    const id = `ui-live-${priority}`;
    let node = doc.getElementById(id);
    if (!node) {
        node = doc.createElement('div');
        node.id = id;
        node.className = 'ui-sr-only';
        node.setAttribute('aria-live', priority);
        node.setAttribute('aria-atomic', 'true');
        if (priority === 'assertive')
            node.setAttribute('role', 'alert');
        doc.body.append(node);
    }
    const live = node;
    live.textContent = '';
    requestAnimationFrame(() => (live.textContent = text));
}
