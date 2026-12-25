// A native popover by its trigger. The browser opens and closes it (popovertarget), closes it on
// Escape and on a click outside, and CSS anchor positioning places it. This adds what is missing:
// the placement where anchor positioning is not supported, and aria-expanded where the invoker
// is not a native popovertarget button, and the open/close lifecycle (presence.ts) that CSS and
// glass animate on.
import { presence } from './presence.js';
const GAP = 6;
const MARGIN = 8;
let anchorSupport;
export const supportsAnchor = () => (anchorSupport ??= typeof CSS !== 'undefined' && CSS.supports('position-area: block-end'));
let made = 0;
export function ensureId(el, prefix) {
    if (!el.id)
        el.id = `${prefix}-${++made}`;
    return el.id;
}
/** Places a fixed panel below (or above, when there is no room) its trigger, inside the viewport. */
function place(panel, trigger, align) {
    const t = trigger.getBoundingClientRect();
    panel.style.minWidth = `${Math.max(180, t.width)}px`;
    // offset sizes, not the rect: the panel may be mid-way through its opening scale.
    const p = { width: panel.offsetWidth, height: panel.offsetHeight };
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const rtl = getComputedStyle(trigger).direction === 'rtl';
    const toEnd = (align === 'end') !== rtl;
    let left = toEnd ? t.right - p.width : t.left;
    left = Math.min(Math.max(MARGIN, left), vw - p.width - MARGIN);
    const below = vh - t.bottom - GAP - MARGIN;
    const above = t.top - GAP - MARGIN;
    const top = p.height <= below || below >= above ? t.bottom + GAP : t.top - GAP - Math.min(p.height, above);
    panel.style.top = `${Math.max(MARGIN, top)}px`;
    panel.style.left = `${left}px`;
    panel.dataset.placed = '';
}
export function popover(trigger, panel, options = {}) {
    const align = options.align ?? (panel.dataset.align === 'end' ? 'end' : 'start');
    if (!panel.hasAttribute('popover'))
        panel.setAttribute('popover', 'auto');
    const id = ensureId(panel, 'ui-popover');
    const native = trigger instanceof HTMLButtonElement;
    if (native && !trigger.hasAttribute('popovertarget'))
        trigger.setAttribute('popovertarget', id);
    if (!native) {
        trigger.setAttribute('aria-controls', id);
        trigger.setAttribute('aria-expanded', 'false');
    }
    const life = presence(panel, trigger);
    const fallback = !supportsAnchor();
    const update = () => {
        if (fallback && panel.matches(':popover-open'))
            place(panel, trigger, align);
        life.place();
    };
    const onToggle = (e) => {
        const open = e.newState === 'open';
        if (!native)
            trigger.setAttribute('aria-expanded', String(open));
        if (open)
            life.place();
        if (!fallback)
            return;
        if (open) {
            update();
            window.addEventListener('resize', update);
            window.addEventListener('scroll', update, true);
        }
        else {
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
        }
    };
    // A non-button trigger opens it itself.
    const onClick = () => panel.togglePopover();
    panel.addEventListener('toggle', onToggle);
    if (!native)
        trigger.addEventListener('click', onClick);
    return {
        update,
        destroy() {
            life.destroy();
            panel.removeEventListener('toggle', onToggle);
            if (!native)
                trigger.removeEventListener('click', onClick);
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
            panel.removeAttribute('data-placed');
            panel.style.removeProperty('top');
            panel.style.removeProperty('left');
            panel.style.removeProperty('min-width');
        },
    };
}
/** Typeahead: letters typed within half a second find the next item whose text starts with them. */
export function typeahead() {
    let buffer = '';
    let timer;
    return (key, items, from) => {
        clearTimeout(timer);
        timer = setTimeout(() => (buffer = ''), 500);
        buffer += key.toLowerCase();
        const n = items.length;
        const start = buffer.length === 1 ? from + 1 : from;
        for (let i = 0; i < n; i++) {
            const item = items[(start + i) % n];
            if ((item.textContent ?? '').trim().toLowerCase().startsWith(buffer))
                return (start + i) % n;
        }
        return -1;
    };
}
