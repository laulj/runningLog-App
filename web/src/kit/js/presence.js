// The open/close lifecycle of a native popover, as UI SDK's popups write it (its presence.ts), so
// that CSS and liquid-glass's popup can animate both ways:
// - opening: data-open (data-closed off), and data-starting-style for the first frame;
// - closing: data-closed (data-open off), data-ending-style and inert until every animation in the
//   panel has finished, then they come off.
// The browser hides a popover at once (Escape, a click outside, hidePopover). A panel stays painted
// while it closes through CSS: a `display` / `overlay` transition with allow-discrete, as long as
// its exit needs (popover.css has the short one; a glass popup holds it open until its glass is
// back in the anchor). Those two transitions are not waited for: taking data-ending-style off ends
// them, and the panel goes.
// Also placement facts a popup's CSS reads: data-side (top | bottom: where it landed against its
// trigger) and --anchor-width / --anchor-height (the trigger's layout size).
const keeper = (a) => 'transitionProperty' in a && ['display', 'overlay'].includes(a.transitionProperty);
export function presence(panel, trigger) {
    let frame = 0;
    let timer = 0;
    let ending = null;
    const wasInert = panel.hasAttribute('inert');
    const place = () => {
        panel.style.setProperty('--anchor-width', `${trigger.offsetWidth}px`);
        panel.style.setProperty('--anchor-height', `${trigger.offsetHeight}px`);
        if (!panel.matches(':popover-open'))
            return;
        const t = trigger.getBoundingClientRect();
        const p = panel.getBoundingClientRect();
        panel.dataset.side = p.top + p.height / 2 < t.top + t.height / 2 ? 'top' : 'bottom';
    };
    const settle = () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        ending?.();
        ending = null;
    };
    const onBefore = (e) => {
        const open = e.newState === 'open';
        settle();
        if (open) {
            panel.removeAttribute('data-ending-style');
            panel.toggleAttribute('inert', wasInert);
            panel.removeAttribute('data-closed');
            panel.setAttribute('data-open', '');
            panel.setAttribute('data-starting-style', '');
            place();
            frame = requestAnimationFrame(() => {
                timer = window.setTimeout(() => panel.removeAttribute('data-starting-style'));
            });
            return;
        }
        panel.removeAttribute('data-starting-style');
        panel.removeAttribute('data-open');
        panel.setAttribute('data-closed', '');
        panel.setAttribute('data-ending-style', '');
        panel.setAttribute('inert', '');
        let done = false;
        const finish = () => {
            if (done)
                return;
            done = true;
            ending = null;
            panel.removeAttribute('data-ending-style');
            panel.toggleAttribute('inert', wasInert);
        };
        ending = finish;
        // After the hide has applied, so the exit's animations exist.
        frame = requestAnimationFrame(() => {
            const running = panel.getAnimations({ subtree: true }).filter((a) => !keeper(a));
            if (!running.length)
                return finish();
            Promise.allSettled(running.map((a) => a.finished)).then(finish);
        });
    };
    const onToggle = (e) => {
        if (e.newState === 'open')
            place();
    };
    panel.addEventListener('beforetoggle', onBefore);
    panel.addEventListener('toggle', onToggle);
    panel.setAttribute(panel.matches(':popover-open') ? 'data-open' : 'data-closed', '');
    return {
        place,
        destroy() {
            settle();
            panel.removeEventListener('beforetoggle', onBefore);
            panel.removeEventListener('toggle', onToggle);
            for (const a of ['data-open', 'data-closed', 'data-starting-style', 'data-ending-style', 'data-side'])
                panel.removeAttribute(a);
            panel.style.removeProperty('--anchor-width');
            panel.style.removeProperty('--anchor-height');
        },
    };
}
