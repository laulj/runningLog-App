/**
 * The phone's bottom navigation bar: up to five sections side by side, or up to five groups whose
 * pages take over the bar when the group is chosen (CSS in components/bottom-nav.css).
 *
 *   <nav class="ui-bottom-nav" aria-label="Sections">
 *     <button class="ui-bottom-nav-item" data-group="operate">BODY</button>
 *     <button class="ui-bottom-nav-item" data-in="operate" aria-current="page">BODY</button>
 *     <a class="ui-bottom-nav-item" href="/findings">BODY</a>
 *   </nav>
 *   BODY: <span class="ui-bottom-nav-body"><span class="ui-bottom-nav-icon">SVG</span><span class="ui-bottom-nav-label">Run</span></span>
 *   bottomNav(nav)
 *
 * - The app marks the page's item with aria-current="page" and handles its click; the bar follows.
 *   A group is the bar's own: choosing it opens it, choosing it again (now a way back) closes it.
 * - Opening tells where things went: the group first goes to the bar's left end, taking what was
 *   left of it out, then its pages come out to its right and push the rest off the other end.
 *   Going back is the same the other way. Chosen again half-way, it turns round.
 * - A group whose page is current is current itself while its pages are away.
 * - By keyboard, and with reduced motion, the bar changes at once. What is off the bar is inert.
 *
 * At most 4 or 5 groups, and 4 or 5 pages in a group: every name has to fit on a phone.
 */
/** The spring the bar moves on: the glass lens's own (SPRINGS.slide in glass/engine.ts), so that tabs and glass go together. */
export const BOTTOM_NAV_SPRING = { omega: 14, zeta: 0.75 };
function step(s, to, dt) {
    const { omega, zeta } = BOTTOM_NAV_SPRING;
    const d = s.x - to;
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    s.x = to + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
}
const SVG = 'http://www.w3.org/2000/svg';
/** The way back, in the place of an open group's icon. */
function backIcon() {
    const svg = document.createElementNS(SVG, 'svg');
    for (const [k, v] of Object.entries({ class: 'ui-bottom-nav-back', viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
        svg.setAttribute(k, v);
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', 'm15 6-6 6 6 6');
    svg.append(path);
    return svg;
}
export function bottomNav(nav, options = {}) {
    const items = [...nav.querySelectorAll(':scope > .ui-bottom-nav-item')];
    const tops = items.filter((el) => !el.dataset.in).map((el) => ({ el, pages: el.dataset.group ? items.filter((k) => k.dataset.in === el.dataset.group) : null }));
    const icons = tops.filter((t) => t.pages).map((t) => {
        const icon = backIcon();
        (t.el.querySelector('.ui-bottom-nav-icon') ?? t.el).append(icon);
        return icon;
    });
    // Two boxes of the bar's own: the highlight at rest without a lens, and where the lens is headed while the bar changes.
    const box = (name) => {
        const el = document.createElement('span');
        el.className = name;
        el.setAttribute('aria-hidden', 'true');
        nav.append(el);
        return el;
    };
    const pill = box('ui-bottom-nav-pill');
    const aim = box('ui-bottom-nav-aim');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const label = (el) => el.querySelector('.ui-bottom-nav-label')?.scrollWidth ?? 0;
    const page = () => items.find((el) => !el.dataset.group && el.getAttribute('aria-current') && el.getAttribute('aria-current') !== 'false') ?? null;
    const holder = (of) => tops.find((t) => of && t.pages?.includes(of)) ?? null;
    let shown = page();
    let group = holder(shown);
    let open = !!group;
    /** What holds the highlight: an item, `aim`, or nothing. */
    let lit = null;
    let lens = null;
    let frame = 0;
    let fading = null;
    let pad = 0;
    let width = 0;
    const measure = () => {
        const s = getComputedStyle(nav);
        pad = Number.parseFloat(s.paddingLeft) || 0;
        width = nav.clientWidth - pad - (Number.parseFloat(s.paddingRight) || 0);
    };
    const each = () => width / tops.length;
    const at = () => (group ? tops.indexOf(group) : 0);
    const home = () => [at() * each(), each()];
    const first = () => [0, each()];
    const full = () => [0, width];
    /** An open bar's tabs: what each name needs, the room left over shared equally. */
    const shares = (list) => {
        const least = Number.parseFloat(getComputedStyle(nav).getPropertyValue('--_least')) || 44;
        // 4px each side of a name, 2 where that is what makes them fit.
        const needs = (room) => list.map((el) => Math.max(least, label(el) + room));
        const total = (all) => all.reduce((a, b) => a + b, 0);
        const need = total(needs(8)) <= width ? needs(8) : needs(4);
        const sum = total(need);
        // More than fits: every tab gives way alike, and its name ends in dots.
        return sum > width ? need.map((n) => (n * width) / sum) : need.map((n) => n + (width - sum) / list.length);
    };
    let spread = [];
    // The bar's shape is one span: from the group's left edge to the front its pages have reached.
    const mid = { x: 0, v: 0 };
    const wide = { x: 0, v: 0 };
    const jump = ([x, w]) => {
        mid.x = x + w / 2;
        wide.x = w;
        mid.v = wide.v = 0;
    };
    const put = (el, x, w, on = true) => {
        // Off once most of it is past an end; what is past before that is cut at the bar's edge.
        const show = on && x + w * 0.6 > 0 && x + w * 0.4 < width;
        const left = Math.max(0, -x - pad);
        const right = Math.max(0, x + w - width - pad);
        el.style.left = `${pad + x}px`;
        el.style.width = `${w}px`;
        el.style.clipPath = left || right ? `inset(0 ${right}px 0 ${left}px)` : '';
        if (el.hasAttribute('data-off') === !show)
            return;
        el.toggleAttribute('data-off', !show);
        // A page the front has reached comes up out of a blur, as the items of every glass list do.
        if (show && frame && el.dataset.in)
            el.querySelector('.ui-bottom-nav-body')?.animate([{ filter: 'blur(6px)', opacity: 0, translate: '-10px 0' }, { filter: 'blur(0)', opacity: 1, translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    };
    const layout = () => {
        const one = each();
        if (!group) {
            tops.forEach((t, i) => {
                put(t.el, i * one, one);
                t.el.removeAttribute('data-back');
                for (const p of t.pages ?? [])
                    put(p, 0, 0, false);
            });
            return;
        }
        const g = at();
        const own = spread[0];
        const left = mid.x - wide.x / 2;
        const front = mid.x + wide.x / 2;
        const q = Math.min(1, Math.max(0, (wide.x - one) / Math.max(1, width - one)));
        const w = one + (own - one) * q;
        tops.forEach((t, i) => {
            if (i < g)
                put(t.el, i * one - (g * one - left), one);
            else if (i === g)
                put(t.el, left, w);
            else
                put(t.el, Math.max(i * one, front + (i - g - 1) * one), one, q < 0.98);
            t.el.toggleAttribute('data-back', t === group && q > 0.02);
            if (t !== group)
                for (const p of t.pages ?? [])
                    put(p, 0, 0, false);
        });
        // Its pages, in order, each once the front is past its name and the group's own name is clear of it.
        const named = left + (w + label(group.el)) / 2;
        let x = own;
        let reached = true;
        group.pages.forEach((p, i) => {
            const pw = spread[i + 1];
            const name = Math.min(label(p), pw);
            reached &&= q > 0.999 || (q > 0.08 && front > x + (pw + name) / 2 + 4 && named + 12 < x + (pw - name) / 2);
            put(p, x, pw, reached);
            x += pw;
        });
        group.el.style.setProperty('--_open', String(q));
    };
    /** The tab the highlight belongs on once the bar is still. */
    const current = () => {
        const h = holder(shown);
        if (!open)
            return h?.el ?? shown;
        return h && h === group ? shown : null;
    };
    const light = (el, slide = true) => {
        lit = el;
        aim.toggleAttribute('data-on', el === aim);
        const on = !!el && el !== aim;
        if (on) {
            // Nothing was lit, or the bar itself changed size: it is in its place at once.
            if (!slide || !pill.hasAttribute('data-on'))
                pill.style.transition = 'none';
            pill.style.left = el.style.left;
            pill.style.width = el.style.width;
            void pill.offsetWidth;
            pill.style.transition = '';
        }
        pill.toggleAttribute('data-on', on);
        lens?.update();
    };
    const point = ([x, w]) => {
        aim.style.left = `${pad + x}px`;
        aim.style.width = `${w}px`;
        light(aim);
    };
    const states = () => {
        const moving = !!frame;
        nav.toggleAttribute('data-moving', moving);
        const h = holder(shown);
        for (const t of tops) {
            if (!t.pages)
                continue;
            t.el.setAttribute('aria-expanded', String(open && t === group));
            if (t === h && !(open && t === group))
                t.el.setAttribute('aria-current', 'true');
            else
                t.el.removeAttribute('aria-current');
        }
        for (const el of items) {
            el.inert = el.hasAttribute('data-off') || (moving && el !== group?.el);
            // While the bar moves, what is current keeps a flat light of its own and goes with its tab.
            // (The group that moves is under the lens; without one it fades as its page comes out.)
            el.toggleAttribute('data-lit', moving && (el === shown || (el === h?.el && (h !== group || !lens))));
        }
    };
    const glassOf = () => (lens ? nav.querySelector(':scope > canvas') : null);
    /** The change is nearly done: the glass gathers on the current tab or, with none here, clears away. */
    const gather = () => {
        if (!lens)
            return;
        const to = current();
        const canvas = glassOf();
        if (!canvas || (to && (open || to === group?.el)))
            return light(to);
        const f = canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' });
        fading = f;
        f.onfinish = () => {
            light(null);
            light(current());
            f.cancel();
            if (fading === f)
                fading = null;
        };
    };
    const stop = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        fading?.cancel();
        fading = null;
    };
    /** At once: the bar as it is when still. */
    const settle = () => {
        stop();
        measure();
        if (width <= 0)
            return;
        if (group)
            spread = shares([group.el, ...group.pages]);
        jump(open ? full() : home());
        layout();
        states();
        light(current(), false);
    };
    const toggle = (t, still) => {
        const busy = !!frame;
        if (busy && t !== group)
            return;
        stop();
        if (busy || open)
            open = !open;
        else {
            group = t;
            open = true;
        }
        if (still || reduced.matches || !nav.checkVisibility())
            return settle();
        measure();
        spread = shares([group.el, ...group.pages]);
        const own = holder(shown) === group;
        // The label beneath the glass takes the colour it will have where the glass comes to rest.
        aim.toggleAttribute('data-current', own);
        if (!busy) {
            jump(open ? home() : full());
            // The glass rises where the change starts: on the group, or over the whole bar going back.
            if (lens && (!open || !own)) {
                light(null);
                point(open ? home() : full());
                glassOf()?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130, easing: 'ease-out' });
            }
        }
        const inner = at() > 0;
        const path = open ? [...(inner ? [first()] : []), full()] : [first(), ...(inner ? [home()] : [])];
        if (lens)
            point(path[0]);
        else
            light(null);
        let last = performance.now();
        let gathered = false;
        const tick = (now) => {
            const dt = Math.min(0.034, Math.max(0, (now - last) / 1000));
            last = now;
            const [x, w] = path[0];
            step(mid, x + w / 2, dt);
            step(wide, w, dt);
            const away = Math.abs(mid.x - x - w / 2) + Math.abs(wide.x - w);
            layout();
            frame = requestAnimationFrame(tick);
            if (path.length > 1) {
                if (away >= 8)
                    return;
                path.shift();
                if (lens)
                    point(path[0]);
                return;
            }
            // Let the glass go while it is still clear and moving; the tabs end on the same spring.
            if (!gathered && away < w * 0.07) {
                gathered = true;
                gather();
            }
            if (away > 0.6 || Math.abs(mid.v) + Math.abs(wide.v) > 12)
                return;
            cancelAnimationFrame(frame);
            frame = 0;
            jump(path[0]);
            layout();
            states();
            if (!fading)
                light(current());
        };
        frame = requestAnimationFrame(tick);
        states();
    };
    const follow = () => {
        const now = page();
        if (now === shown)
            return;
        const none = !lit;
        shown = now;
        const h = holder(now);
        // A page in the bar as it stands: the highlight goes there. Any other: the bar changes to show it.
        if (frame || (h ? !open || h !== group : open)) {
            if (h)
                group = h;
            open = !!h;
            return settle();
        }
        states();
        // No tab was lit (another group's page is open): the glass comes out of the group.
        if (none && lens && open && group && !reduced.matches) {
            aim.toggleAttribute('data-current', true);
            point([0, spread[0]]);
        }
        light(current());
    };
    const onClick = (e) => {
        const el = e.target.closest('.ui-bottom-nav-item');
        const t = tops.find((x) => x.el === el && x.pages);
        // A press by key or by a script has no pointer to follow: it changes at once.
        if (t)
            toggle(t, e.detail === 0);
    };
    nav.setAttribute('data-nav', '');
    settle();
    lens = options.lens?.(nav, () => lit) ?? null;
    states();
    // The highlight slides only after its first place has painted.
    let ready = requestAnimationFrame(() => {
        ready = requestAnimationFrame(() => nav.setAttribute('data-nav', 'ready'));
    });
    nav.addEventListener('click', onClick);
    const marks = new MutationObserver(follow);
    marks.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    const resize = new ResizeObserver(() => {
        const was = width;
        measure();
        if (width !== was)
            settle();
    });
    resize.observe(nav);
    let gone = false;
    void document.fonts?.ready.then(() => !gone && !frame && settle());
    return {
        update() {
            follow();
            if (!frame)
                settle();
        },
        destroy() {
            gone = true;
            stop();
            cancelAnimationFrame(ready);
            nav.removeEventListener('click', onClick);
            marks.disconnect();
            resize.disconnect();
            lens?.destroy();
            pill.remove();
            aim.remove();
            for (const icon of icons)
                icon.remove();
            nav.removeAttribute('data-nav');
            nav.removeAttribute('data-moving');
            for (const el of items) {
                for (const name of ['left', 'width', 'clip-path', '--_open'])
                    el.style.removeProperty(name);
                for (const name of ['data-off', 'data-back', 'data-lit'])
                    el.removeAttribute(name);
                el.inert = false;
            }
            for (const t of tops) {
                if (!t.pages)
                    continue;
                t.el.removeAttribute('aria-expanded');
                t.el.removeAttribute('aria-current');
            }
        },
    };
}
