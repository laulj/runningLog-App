// Toasts: a queue (createToaster, toast) and the region that shows it (toastRegion).
//
//   toast('Event created')                                  // from anywhere
//   toast.success('Changes saved', { description: 'Friday at 10:00' })
//   toast('Message archived', { action: { label: 'Undo', onAction: restore } })
//   toast.promise(save(), { loading: 'Saving…', success: 'Saved', error: 'Could not save' })
//
// The rules are UI SDK's toast (@ui-sdk/core 0.1.0-beta.13, components/toast), which liquid-glass's
// GlassToaster is built on, written again without a framework: the queue and its ids, versions and
// order; a countdown per shown toast that every kind of attention pauses (pointer on the region,
// focus in it, the window in the background, a swipe, a pending action); maxVisible; the stack's
// measures (--toast-index, --toast-offset, --toast-height on each toast; --toast-front-height,
// --toast-stack-height, --toast-count on the region); data-starting-style / data-ending-style
// around each toast's own transitions; the swipe (8 px slop, 40 px or a 0.3 px/ms flick, resisted
// against the wrong way); Escape on a toast; F6 to the newest and back; batched announcements.
//
// One difference, shared-ui's: the region is not put in the top layer (UI SDK makes it a manual
// popover) unless glass runs in upstream mode. A wallet's window drawn in the page (WalletConnect)
// must stay above everything of ours; the region stands on --ui-z-toast instead.
//
// With no region on the page, the first toast makes one: bottom centre, the CSS look (.ui-toast).
// shared-ui/glass glassToaster() is a region with liquid-glass's look and the pile it opens.
import { announce } from './announce.js';
// Shared by every copy of shared-ui on the page, as `toast` is (below): a region from one copy
// shows the toasts of a toaster another copy made.
const internals = (globalThis[Symbol.for('shared-ui.toast-internals@1')] ??= new WeakMap());
let ids = 0;
let orders = 0;
const TONES = { ok: 'success', bad: 'error', warn: 'warning' };
const isContent = (value) => typeof value === 'string' || (typeof Node !== 'undefined' && value instanceof Node);
const resolve = (input, extra) => ({ ...(isContent(input) ? { title: input } : input), ...extra });
export function createToaster({ duration: defaultDuration = 5000 } = {}) {
    let toasts = [];
    const listeners = new Set();
    let regions = 0;
    const notify = () => listeners.forEach((listener) => listener());
    const complete = (options, previous) => {
        const { tone, region: _, ...rest } = options;
        const type = options.type ?? (tone ? TONES[tone] : undefined) ?? previous?.type ?? 'default';
        const changed = !!previous && type !== previous.type;
        let duration = options.duration ?? (changed ? undefined : previous?.duration) ?? (type === 'loading' ? Infinity : defaultDuration);
        if (duration === 0)
            duration = Infinity;
        return {
            ...previous,
            ...rest,
            id: options.id ?? previous?.id ?? `toast-${++ids}`,
            type,
            duration,
            priority: options.priority ?? (changed ? undefined : previous?.priority) ?? (type === 'error' ? 'assertive' : 'polite'),
            version: (previous?.version ?? 0) + 1,
            order: previous?.order ?? ++orders,
        };
    };
    const handle = (id) => ({ id, update: (options) => update(id, options), dismiss: () => api.dismiss(id) });
    const add = (options) => {
        const existing = options.id ? toasts.find((t) => t.id === options.id) : undefined;
        if (existing) {
            update(existing.id, options);
            return handle(existing.id);
        }
        const made = complete(options);
        if (options.region && !regionOf.has(options.region))
            toastRegion(options.region, { toaster: api, side: 'bottom', align: 'center' });
        toasts = [made, ...toasts];
        if (!regions)
            autoRegion(api);
        notify();
        return handle(made.id);
    };
    function update(id, options) {
        const index = toasts.findIndex((t) => t.id === id);
        if (index === -1)
            return false;
        const next = [...toasts];
        next[index] = complete({ ...resolve(options), id }, toasts[index]);
        toasts = next;
        notify();
        return true;
    }
    const close = (id, reason, event) => {
        const found = toasts.find((t) => t.id === id);
        if (!found)
            return false;
        let canceled = false;
        found.onDismiss?.({ reason, event, cancel: () => (canceled = true) });
        if (canceled)
            return false;
        toasts = toasts.filter((t) => t !== found);
        notify();
        return true;
    };
    const typed = (type) => (message, options) => add({ ...resolve(message, options), ...(type ? { type } : null) });
    const api = Object.assign(typed(), {
        success: typed('success'),
        error: typed('error'),
        info: typed('info'),
        warning: typed('warning'),
        loading: typed('loading'),
        promise(work, messages, options) {
            const made = add({ ...resolve(messages.loading, options), type: 'loading' });
            const settle = (type, message, value) => {
                if (message === undefined)
                    return void close(made.id, 'imperative');
                const result = (typeof message === 'function' ? message(value) : message);
                update(made.id, { ...resolve(result), type });
            };
            (typeof work === 'function' ? work() : work).then((value) => settle('success', messages.success, value), (error) => settle('error', messages.error, error));
            return made;
        },
        update,
        dismiss(id) {
            for (const t of id === undefined ? toasts : toasts.filter((item) => item.id === id))
                close(t.id, 'imperative');
        },
        toasts: () => toasts,
        subscribe(listener) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    });
    internals.set(api, {
        close,
        attach() {
            regions++;
            let on = true;
            return () => {
                if (on)
                    regions--;
                on = false;
            };
        },
        attached: () => regions > 0,
    });
    return api;
}
/** The page's queue. One per page, whatever copies of shared-ui it loads. */
export const toast = (globalThis[Symbol.for('shared-ui.toast@1')] ??= createToaster());
/** With nothing showing the queue, the first toast makes a region for it: bottom centre, the CSS look. */
function autoRegion(toaster) {
    if (typeof document === 'undefined')
        return;
    const el = document.createElement('section');
    el.className = 'ui-toast-region';
    document.body.append(el);
    toastRegion(el, { toaster, side: 'bottom', align: 'center' });
}
const regionOf = new WeakMap();
const SLOP = 8;
const THRESHOLD = 40;
const FLICK = 0.3;
const along = (d, x, y) => (d === 'up' ? -y : d === 'down' ? y : d === 'left' ? -x : x);
const resist = (distance) => Math.sign(distance) * 4 * Math.log1p(Math.abs(distance) / 4);
export function toastRegion(el, options = {}) {
    const existing = regionOf.get(el);
    if (existing)
        return existing;
    const toaster = options.toaster ?? toast;
    const side = options.side ?? 'bottom';
    const align = options.align ?? 'end';
    const maxVisible = Math.max(0, options.maxVisible ?? 3);
    const shortcut = options.shortcut === undefined ? 'F6' : options.shortcut;
    const doc = el.ownerDocument;
    const view = doc.defaultView ?? window;
    const inner = internals.get(toaster);
    if (!inner)
        throw new Error('toastRegion: expected a toaster from createToaster().');
    const detach = inner.attach();
    el.dataset.slot = 'toast-region';
    el.dataset.side = side;
    el.dataset.align = align;
    el.setAttribute('tabindex', '-1');
    const list = doc.createElement('ol');
    list.dataset.slot = 'toast-list';
    el.append(list);
    const top = options.topLayer ?? doc.documentElement.dataset.glassMode === 'upstream';
    if (top && 'showPopover' in el) {
        el.setAttribute('popover', 'manual');
        const show = () => (el.isConnected ? el.showPopover() : requestAnimationFrame(show));
        try {
            show();
        }
        catch {
            /* already shown */
        }
    }
    let items = [];
    const nodes = new Map();
    const heights = new Map();
    const exits = new Map();
    const held = new Set();
    const reasons = new Set();
    const countdowns = new Map();
    const announced = new Map();
    const toAnnounce = new Set();
    let announceTimer;
    let waitingSince;
    let hovered = false;
    let focused = false;
    let returnTarget = null;
    let enteredByShortcut = false;
    const cleanups = [];
    // Countdowns: one per shown toast, restarted when the toast is updated, stopped while any reason holds.
    const stop = (c) => {
        if (c.startedAt === undefined)
            return;
        clearTimeout(c.timer);
        c.remaining -= Date.now() - c.startedAt;
        c.startedAt = c.timer = undefined;
    };
    const start = (id, c) => {
        if (c.startedAt !== undefined || !Number.isFinite(c.remaining))
            return;
        c.startedAt = Date.now();
        c.timer = setTimeout(() => {
            c.startedAt = c.timer = undefined;
            c.remaining = 0;
            if (!inner.close(id, 'timeout') && countdowns.get(id) === c) {
                // Its onDismiss kept it: it runs its whole time again.
                c.remaining = toaster.toasts().find((t) => t.id === id)?.duration ?? Infinity;
                timers();
            }
        }, Math.max(0, c.remaining));
    };
    const timers = () => {
        const shown = items.filter((i) => !i.leaving).map((i) => i.data);
        const queued = new Set(toaster.toasts().map((t) => t.id));
        for (const [id, c] of countdowns) {
            if (!queued.has(id)) {
                stop(c);
                countdowns.delete(id);
            }
            else if (!shown.some((t) => t.id === id))
                stop(c);
        }
        for (const t of shown) {
            let c = countdowns.get(t.id);
            if (!c || c.version !== t.version) {
                if (c)
                    stop(c);
                c = { version: t.version, remaining: t.duration };
                countdowns.set(t.id, c);
            }
            if (reasons.size || held.has(t.id))
                stop(c);
            else
                start(t.id, c);
        }
    };
    const pause = (reason) => {
        if (reasons.has(reason))
            return;
        reasons.add(reason);
        timers();
    };
    const resume = (reason) => {
        if (reasons.delete(reason))
            timers();
    };
    // Announcements, batched: what arrives within 100 ms (400 at most) is read as one.
    const textOf = (data) => {
        const node = nodes.get(data.id)?.el;
        const parts = node ? [...node.querySelectorAll('[data-toast-title], [data-toast-description]')].filter((p) => !p.hidden) : [];
        if (parts.length)
            return parts.map((p) => (p.textContent ?? '').trim()).filter(Boolean).join('. ');
        if (node)
            return (node.textContent ?? '').trim();
        return [data.title, data.description].filter((t) => typeof t === 'string').join('. ');
    };
    const flush = () => {
        announceTimer = waitingSince = undefined;
        const texts = { polite: [], assertive: [] };
        for (const item of items) {
            if (item.leaving || !toAnnounce.has(item.data.id))
                continue;
            const text = textOf(item.data);
            if (text)
                texts[item.data.priority].push(text);
        }
        toAnnounce.clear();
        for (const priority of ['assertive', 'polite']) {
            if (texts[priority].length)
                announce(texts[priority].join('. '), { priority, doc });
        }
    };
    // The stack's measures.
    const writeHeight = (target, name, height) => {
        if (height === undefined || Number.isNaN(height))
            target.style.removeProperty(name);
        else
            target.style.setProperty(name, `${height}px`);
    };
    const layout = () => {
        let offset = 0;
        let count = 0;
        let front;
        for (const item of items) {
            if (item.leaving)
                continue;
            const node = nodes.get(item.data.id)?.el;
            const height = heights.get(item.data.id) ?? 0;
            if (front === undefined)
                front = heights.get(item.data.id) ?? 0;
            if (node) {
                node.style.setProperty('--toast-index', String(item.index));
                writeHeight(node, '--toast-offset', offset);
                writeHeight(node, '--toast-height', heights.get(item.data.id));
            }
            offset += height;
            count++;
        }
        if (front !== undefined)
            writeHeight(el, '--toast-front-height', front);
        writeHeight(el, '--toast-stack-height', offset);
        el.style.setProperty('--toast-count', String(count));
        options.laidOut?.();
    };
    const naturalHeight = (node) => {
        const { style } = node;
        const value = style.getPropertyValue('height');
        const priority = style.getPropertyPriority('height');
        style.setProperty('height', 'auto', 'important');
        const css = getComputedStyle(node);
        let height = parseFloat(css.height);
        if (css.boxSizing !== 'border-box')
            height += parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) + parseFloat(css.borderTopWidth) + parseFloat(css.borderBottomWidth);
        style.setProperty('height', value, priority);
        void getComputedStyle(node).height;
        return height;
    };
    const expandedNow = () => !!options.expanded || hovered || focused;
    const paintState = () => {
        const any = items.some((i) => !i.leaving);
        if (any) {
            el.setAttribute('role', 'region');
            el.setAttribute('aria-label', options.label ?? 'Notifications');
            if (shortcut)
                el.setAttribute('aria-keyshortcuts', shortcut);
        }
        else
            for (const a of ['role', 'aria-label', 'aria-keyshortcuts'])
                el.removeAttribute(a);
        el.toggleAttribute('data-expanded', expandedNow());
        for (const item of items) {
            const node = nodes.get(item.data.id)?.el;
            if (!node)
                continue;
            node.toggleAttribute('data-expanded', expandedNow());
            node.toggleAttribute('data-front', item.index === 0);
            node.dataset.type = item.data.type;
        }
    };
    // A toast's element.
    const finite = (a) => {
        const end = a.effect?.getComputedTiming().endTime;
        return typeof end === 'number' && Number.isFinite(end);
    };
    const animateIn = (node) => {
        node.setAttribute('data-starting-style', '');
        let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => node.removeAttribute('data-starting-style'))));
        return () => cancelAnimationFrame(frame);
    };
    const animateOut = (node, done) => {
        node.removeAttribute('data-starting-style');
        node.setAttribute('data-ending-style', '');
        let live = true;
        const frame = requestAnimationFrame(() => {
            const running = node.getAnimations({ subtree: true }).filter(finite);
            Promise.allSettled(running.map((a) => a.finished)).then(() => live && done());
        });
        return () => {
            live = false;
            cancelAnimationFrame(frame);
            node.removeAttribute('data-ending-style');
        };
    };
    const make = (item) => {
        const node = doc.createElement('li');
        node.dataset.slot = 'toast';
        node.dataset.toastId = item.data.id;
        node.tabIndex = 0;
        if (item.data.dismissible !== false)
            node.style.touchAction = 'none';
        renderInto(node, item.data);
        nodes.set(item.data.id, { el: node, version: item.data.version });
        // Newest first in the list, as the queue is.
        const after = items.slice(0, items.indexOf(item)).map((i) => nodes.get(i.data.id)?.el).filter((n) => !!n?.isConnected);
        const before = after.at(-1);
        if (before)
            before.after(node);
        else
            list.prepend(node);
        animateIn(node);
        watchSize(node, item.data.id);
        options.shown?.(node, item.data);
    };
    const renderInto = (node, data) => {
        ;
        (options.render ?? renderPlain)(data, node);
        label(node, data);
    };
    const label = (node, data) => {
        const title = node.querySelector('[data-toast-title]');
        const desc = node.querySelector('[data-toast-description]');
        if (title)
            title.id ||= `${data.id}-title`;
        if (desc)
            desc.id ||= `${data.id}-description`;
        if (title && !title.hidden)
            node.setAttribute('aria-labelledby', title.id);
        else
            node.removeAttribute('aria-labelledby');
        if (desc && !desc.hidden)
            node.setAttribute('aria-describedby', desc.id);
        else
            node.removeAttribute('aria-describedby');
    };
    const watchSize = (node, id) => {
        let waiting = false;
        const measure = () => {
            const item = items.find((i) => i.data.id === id);
            if (waiting || !item || item.leaving || !node.isConnected)
                return;
            const resizing = node.getAnimations().filter((a) => a.transitionProperty === 'height');
            if (resizing.length) {
                waiting = true;
                Promise.allSettled(resizing.map((a) => a.finished)).then(() => {
                    waiting = false;
                    measure();
                });
                return;
            }
            const height = naturalHeight(node);
            if (heights.get(id) === height)
                return;
            heights.set(id, height);
            layout();
        };
        const sizes = new ResizeObserver(measure);
        const watchChildren = () => {
            for (const child of node.children)
                sizes.observe(child);
        };
        sizes.observe(node);
        watchChildren();
        const changes = new MutationObserver(() => {
            watchChildren();
            measure();
        });
        changes.observe(node, { childList: true, subtree: true, characterData: true });
        measure();
        unwatch.set(id, () => {
            sizes.disconnect();
            changes.disconnect();
        });
    };
    const unwatch = new Map();
    const finish = (id) => {
        exits.delete(id);
        items = items.filter((i) => !(i.leaving && i.data.id === id));
        const node = nodes.get(id);
        if (node && !items.some((i) => i.data.id === id)) {
            node.el.remove();
            nodes.delete(id);
            heights.delete(id);
            unwatch.get(id)?.();
            unwatch.delete(id);
        }
        paintState();
    };
    const moveFocusFrom = (closing) => {
        const open = items.filter((i) => !i.leaving || nodes.get(i.data.id)?.el === closing).map((i) => nodes.get(i.data.id)?.el).filter((n) => !!n);
        const index = open.indexOf(closing);
        const rest = open.filter((n) => n !== closing);
        const next = rest.length ? rest[Math.min(Math.max(index, 0), rest.length - 1)] : returnTarget instanceof HTMLElement && returnTarget.isConnected ? returnTarget : undefined;
        next?.focus({ preventScroll: true });
    };
    // The queue changed: who shows, who leaves, who is new or updated.
    const refresh = () => {
        const queued = toaster.toasts();
        const visible = queued.slice(0, maxVisible);
        const shownIds = new Set(visible.map((t) => t.id));
        const leaving = items.filter((i) => !shownIds.has(i.data.id)).map((i) => (i.leaving ? i : { ...i, leaving: true }));
        items = [...visible.map((data, index) => ({ data, index, leaving: false })), ...leaving].sort((a, b) => b.data.order - a.data.order);
        for (const item of items) {
            const id = item.data.id;
            const node = nodes.get(id);
            if (!item.leaving) {
                const running = exits.get(id);
                if (running) {
                    running();
                    exits.delete(id);
                }
                if (!node)
                    make(item);
                else if (node.version !== item.data.version) {
                    node.version = item.data.version;
                    renderInto(node.el, item.data);
                }
                continue;
            }
            if (exits.has(id))
                continue;
            if (!node) {
                exits.set(id, () => undefined);
                queueMicrotask(() => finish(id));
                continue;
            }
            if (node.el.contains(doc.activeElement))
                moveFocusFrom(node.el);
            exits.set(id, animateOut(node.el, () => finish(id)));
        }
        paintState();
        layout();
        timers();
        for (const data of visible) {
            if (announced.get(data.id) === data.version)
                continue;
            announced.set(data.id, data.version);
            toAnnounce.add(data.id);
        }
        const queuedIds = new Set(queued.map((t) => t.id));
        for (const id of announced.keys())
            if (!queuedIds.has(id))
                announced.delete(id);
        if (toAnnounce.size) {
            const now = Date.now();
            waitingSince ??= now;
            clearTimeout(announceTimer);
            announceTimer = setTimeout(flush, Math.max(0, Math.min(100, waitingSince + 400 - now)));
        }
    };
    // Buttons in a toast: [data-toast-action] runs the action, [data-toast-close] closes it.
    const onClick = (event) => {
        const node = event.target.closest('[data-slot="toast"]');
        if (!node || !list.contains(node))
            return;
        const id = node.dataset.toastId;
        const data = toaster.toasts().find((t) => t.id === id);
        if (!data)
            return;
        const button = event.target.closest('[data-toast-action], [data-toast-close]');
        if (!button || button.hasAttribute('data-pending'))
            return;
        const isAction = button.hasAttribute('data-toast-action');
        const run = isAction ? (data.action?.onAction ?? data.action?.onClick) : button.hasAttribute('data-toast-cancel') ? data.cancel?.onCancel : undefined;
        const reason = isAction ? 'action' : 'close-press';
        let result;
        try {
            result = run?.(event);
        }
        catch (error) {
            button.setAttribute('data-error', '');
            throw error;
        }
        if (result instanceof Promise) {
            button.setAttribute('data-pending', '');
            button.setAttribute('aria-busy', 'true');
            held.add(id);
            timers();
            result.then(() => {
                button.removeAttribute('data-pending');
                button.removeAttribute('aria-busy');
                held.delete(id);
                inner.close(id, reason, event);
                timers();
            }, () => {
                button.removeAttribute('data-pending');
                button.removeAttribute('aria-busy');
                button.setAttribute('data-error', '');
                held.delete(id);
                timers();
            });
            return;
        }
        inner.close(id, reason, event);
    };
    const onKey = (event) => {
        if (event.key === 'Escape') {
            const node = event.target.closest('[data-slot="toast"]');
            const data = node && toaster.toasts().find((t) => t.id === node.dataset.toastId);
            if (!data || data.dismissible === false)
                return;
            event.preventDefault();
            inner.close(data.id, 'escape-key', event);
            return;
        }
        // Entered by the shortcut, Tab past either end goes back where focus came from.
        if (event.key !== 'Tab' || !enteredByShortcut)
            return;
        const stops = [...el.querySelectorAll('[tabindex]:not([tabindex="-1"]), button:not([disabled]), a[href], input, select, textarea')].filter((n) => n.offsetParent !== null);
        const edge = event.shiftKey ? stops[0] : stops.at(-1);
        if (event.target !== edge || !(returnTarget instanceof HTMLElement) || !returnTarget.isConnected)
            return;
        event.preventDefault();
        enteredByShortcut = false;
        returnTarget.focus({ preventScroll: true });
    };
    const focus = () => {
        const active = doc.activeElement;
        if (active && el.contains(active)) {
            enteredByShortcut = false;
            if (returnTarget instanceof HTMLElement && returnTarget.isConnected)
                returnTarget.focus({ preventScroll: true });
            return true;
        }
        const first = items.find((i) => !i.leaving);
        const node = first && nodes.get(first.data.id)?.el;
        if (!node)
            return false;
        returnTarget = active;
        enteredByShortcut = true;
        node.focus({ preventScroll: true });
        return true;
    };
    const onShortcut = (event) => {
        if (!shortcut || event.key !== shortcut || event.defaultPrevented)
            return;
        const typing = event.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
        if (typing && !/^F\d+$/i.test(shortcut))
            return;
        if (!items.some((i) => !i.leaving))
            return;
        if (focus())
            event.preventDefault();
    };
    // Attention: each kind holds the countdowns on its own.
    const on = (target, type, fn) => {
        target.addEventListener(type, fn);
        cleanups.push(() => target.removeEventListener(type, fn));
    };
    on(el, 'pointerenter', (e) => {
        if (e.pointerType === 'touch')
            return;
        hovered = true;
        paintState();
        pause('item-hover');
    });
    on(el, 'pointerleave', (e) => {
        if (e.pointerType === 'touch')
            return;
        hovered = false;
        paintState();
        resume('item-hover');
    });
    on(el, 'focusin', (e) => {
        const from = e.relatedTarget;
        if (!focused && from && !el.contains(from))
            returnTarget = from;
        focused = true;
        paintState();
        pause('focus-in');
    });
    const blurred = () => {
        focused = false;
        enteredByShortcut = false;
        paintState();
        resume('focus-in');
    };
    on(el, 'focusout', (e) => {
        const to = e.relatedTarget;
        if (to)
            return void (!el.contains(to) && blurred());
        queueMicrotask(() => (!doc.hasFocus() || !el.contains(doc.activeElement)) && blurred());
    });
    on(view, 'blur', () => setTimeout(() => doc.activeElement?.tagName !== 'IFRAME' && pause('window-blur')));
    on(view, 'focus', () => resume('window-blur'));
    const onVisibility = () => (doc.visibilityState === 'hidden' ? pause('page-hide') : resume('page-hide'));
    on(doc, 'visibilitychange', onVisibility);
    onVisibility();
    on(el, 'click', onClick);
    on(el, 'keydown', onKey);
    on(doc, 'keydown', onShortcut);
    on(list, 'pointerdown', (e) => swipe(e));
    // The swipe: a toast follows the pointer the ways it may leave, and resists the others.
    const swipe = (down) => {
        const node = down.target.closest('[data-slot="toast"]');
        const data = node && toaster.toasts().find((t) => t.id === node.dataset.toastId);
        if (!node || !data || data.dismissible === false || down.button !== 0)
            return;
        if (down.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))
            return;
        if (down.pointerType === 'mouse' && pressedText(down))
            return;
        const rtl = getComputedStyle(node).direction === 'rtl';
        const directions = [side === 'top' ? 'up' : 'down'];
        if (align === 'end')
            directions.push(rtl ? 'left' : 'right');
        if (align === 'start')
            directions.push(rtl ? 'right' : 'left');
        const start = { x: down.clientX, y: down.clientY };
        let samples = [{ x: start.x, y: start.y, t: down.timeStamp }];
        let axis;
        const move = (e) => {
            if (e.pointerId !== down.pointerId)
                return;
            const x = e.clientX - start.x;
            const y = e.clientY - start.y;
            if (axis === undefined) {
                if (Math.hypot(x, y) < SLOP)
                    return;
                const picked = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
                const allowed = directions.some((d) => (picked === 'x' ? d === 'left' || d === 'right' : d === 'up' || d === 'down'));
                axis = allowed ? picked : null;
                if (!axis)
                    return end();
                doc.getSelection()?.removeAllRanges();
                node.setAttribute('data-swiping', '');
                try {
                    node.setPointerCapture(down.pointerId);
                }
                catch {
                    /* gone */
                }
                pause('swipe');
            }
            if (!axis)
                return;
            samples = [...samples.slice(-1), { x: e.clientX, y: e.clientY, t: e.timeStamp }];
            const free = (value, negative, positive) => ((value < 0 && directions.includes(negative)) || (value > 0 && directions.includes(positive)) ? value : resist(value));
            node.style.setProperty('--toast-swipe-x', `${axis === 'x' ? free(x, 'left', 'right') : 0}px`);
            node.style.setProperty('--toast-swipe-y', `${axis === 'y' ? free(y, 'up', 'down') : 0}px`);
        };
        const up = (e) => {
            if (e.pointerId !== down.pointerId)
                return;
            end();
            if (!axis)
                return;
            node.removeAttribute('data-swiping');
            resume('swipe');
            const [from, to] = samples;
            const elapsed = to ? Math.max(1, to.t - from.t) : Infinity;
            const x = axis === 'x' ? e.clientX - start.x : 0;
            const y = axis === 'y' ? e.clientY - start.y : 0;
            const vx = to ? (to.x - from.x) / elapsed : 0;
            const vy = to ? (to.y - from.y) / elapsed : 0;
            const direction = e.type === 'pointercancel' ? null : (directions.find((d) => along(d, x, y) >= THRESHOLD || (along(d, x, y) > SLOP && along(d, vx, vy) >= FLICK)) ?? null);
            if (direction && inner.close(data.id, 'swipe', e)) {
                node.setAttribute('data-swipe-direction', direction);
                return;
            }
            node.style.removeProperty('--toast-swipe-x');
            node.style.removeProperty('--toast-swipe-y');
        };
        const end = () => {
            doc.removeEventListener('pointermove', move);
            doc.removeEventListener('pointerup', up);
            doc.removeEventListener('pointercancel', up);
        };
        doc.addEventListener('pointermove', move);
        doc.addEventListener('pointerup', up);
        doc.addEventListener('pointercancel', up);
    };
    cleanups.push(toaster.subscribe(refresh));
    refresh();
    const region = {
        el,
        list,
        toaster,
        focus,
        pause,
        resume,
        remaining(id) {
            const c = countdowns.get(id);
            if (!c)
                return undefined;
            return c.startedAt === undefined ? c.remaining : c.remaining - (Date.now() - c.startedAt);
        },
        destroy() {
            cleanups.forEach((fn) => fn());
            for (const c of countdowns.values())
                stop(c);
            clearTimeout(announceTimer);
            exits.forEach((fn) => fn());
            unwatch.forEach((fn) => fn());
            list.remove();
            detach();
            regionOf.delete(el);
            if (el.hasAttribute('popover'))
                el.removeAttribute('popover');
        },
    };
    regionOf.set(el, region);
    return region;
}
/** Whether a mouse press landed on text that can be selected (then it selects, it does not swipe). */
function pressedText(event) {
    const doc = event.target.ownerDocument;
    const { clientX: x, clientY: y } = event;
    const caret = doc.caretPositionFromPoint?.(x, y);
    const node = caret ? caret.offsetNode : doc.caretRangeFromPoint?.(x, y)?.startContainer;
    if (node?.nodeType !== Node.TEXT_NODE)
        return false;
    for (let el = node.parentElement; el; el = el.parentElement) {
        const value = getComputedStyle(el).userSelect;
        if (value === 'none')
            return false;
        if (value && value !== 'auto')
            break;
    }
    const range = doc.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
}
/** The CSS look's toast: the text, the action and a close button. */
function renderPlain(data, el) {
    el.classList.add('ui-toast');
    const tone = data.type === 'success' ? 'ok' : data.type === 'error' ? 'bad' : data.type === 'warning' ? 'warn' : '';
    if (tone)
        el.dataset.tone = tone;
    else
        delete el.dataset.tone;
    el.replaceChildren();
    const text = document.createElement('div');
    text.className = 'ui-toast-text';
    if (data.title !== undefined) {
        const title = document.createElement('div');
        title.dataset.toastTitle = '';
        title.append(data.title);
        text.append(title);
    }
    if (data.description !== undefined) {
        const desc = document.createElement('div');
        desc.className = 'ui-toast-desc';
        desc.dataset.toastDescription = '';
        desc.append(data.description);
        text.append(desc);
    }
    el.append(text);
    if (data.cancel)
        el.append(button('ui-toast-action', data.cancel.label, { toastClose: '', toastCancel: '' }));
    if (data.action)
        el.append(button('ui-toast-action', data.action.label, { toastAction: '' }));
    if (data.dismissible !== false) {
        const close = button('ui-toast-close', '×', { toastClose: '' });
        close.setAttribute('aria-label', 'Dismiss');
        el.append(close);
    }
}
function button(className, text, data) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = text;
    Object.assign(b.dataset, data);
    return b;
}
