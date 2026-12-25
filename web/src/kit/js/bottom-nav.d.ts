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
/** What moves the highlight in glass (shared-ui/glass glassBottomNav): a lens over the bar. */
export interface BottomNavLens {
    update(): void;
    destroy(): void;
}
export interface BottomNavOptions {
    /** Makes the lens, given what holds the highlight; null where it may not start. */
    lens?: (nav: HTMLElement, current: () => HTMLElement | null) => BottomNavLens | null;
}
export interface BottomNav {
    /** Follow the current page and the items' names again now (after a change the controller can't see). */
    update(): void;
    destroy(): void;
}
/** The spring the bar moves on: the glass lens's own (SPRINGS.slide in glass/engine.ts), so that tabs and glass go together. */
export declare const BOTTOM_NAV_SPRING: {
    omega: number;
    zeta: number;
};
export declare function bottomNav(nav: HTMLElement, options?: BottomNavOptions): BottomNav;
