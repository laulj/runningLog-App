export const PILL_TARGET = ':scope > :has(:checked), [aria-current="page"], [aria-selected="true"], [aria-pressed="true"]';
/** Pill duration for a jump of `items` option widths. */
export const pillDuration = (items) => Math.round(250 + 50 * Math.min(Math.max(items, 0), 4));
export function slidingPill(track, options = {}) {
    const target = options.target ?? PILL_TARGET;
    let frame = 0;
    const place = () => {
        const el = track.querySelector(target);
        if (!el || el.offsetWidth === 0) {
            track.style.setProperty('--ui-pill-on', '0');
            return;
        }
        // Offsets relative to the track, summed up through any wrappers inside it.
        let x = 0;
        let y = 0;
        for (let node = el; node && node !== track; node = node.offsetParent) {
            x += node.offsetLeft;
            y += node.offsetTop;
        }
        const from = Number.parseFloat(track.style.getPropertyValue('--ui-pill-x'));
        const items = Number.isFinite(from) ? Math.abs(x - from) / el.offsetWidth : 0;
        track.style.setProperty('--ui-pill-dur', `${pillDuration(items)}ms`);
        track.style.setProperty('--ui-pill-x', `${x}px`);
        track.style.setProperty('--ui-pill-y', `${y}px`);
        track.style.setProperty('--ui-pill-w', `${el.offsetWidth}px`);
        track.style.setProperty('--ui-pill-h', `${el.offsetHeight}px`);
        track.style.setProperty('--ui-pill-on', '1');
    };
    track.setAttribute('data-pill', '');
    place();
    // Slide only after the first placement has painted, so the pill never flies in from the corner.
    frame = requestAnimationFrame(() => track.setAttribute('data-pill', 'ready'));
    const resize = new ResizeObserver(place);
    resize.observe(track);
    for (const child of Array.from(track.children))
        resize.observe(child);
    const attributes = new MutationObserver(place);
    attributes.observe(track, { subtree: true, attributes: true, attributeFilter: ['aria-selected', 'aria-current', 'aria-pressed', 'checked'] });
    track.addEventListener('change', place);
    return {
        update: place,
        destroy() {
            cancelAnimationFrame(frame);
            resize.disconnect();
            attributes.disconnect();
            track.removeEventListener('change', place);
            track.removeAttribute('data-pill');
            for (const name of ['--ui-pill-on', '--ui-pill-x', '--ui-pill-y', '--ui-pill-w', '--ui-pill-h', '--ui-pill-dur'])
                track.style.removeProperty(name);
        },
    };
}
