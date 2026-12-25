/**
 * The sliding pill: one indicator behind a group of options that glides to the selected one
 * (CSS in components/pill.css). From thefi's useSlidingPill, without React.
 *
 * - Appears in place on first paint; slides only on later changes (data-pill="ready" a frame later).
 * - The farther it travels, the faster it moves: 250 + 50 × min(items, 4) ms (0.3s for one, 0.45s for four).
 * - Follows the selection by itself: radio `change` events, and aria-selected / aria-current /
 *   aria-pressed changes. Follows reflow (fonts, resizing, a badge appearing) with a ResizeObserver.
 * - Hides (--ui-pill-on: 0) when nothing is selected or the selection is hidden.
 */
export type SlidingPillOptions = {
    /** What the pill covers inside the selected option; the whole option by default. */
    target?: string;
};
export type SlidingPill = {
    /** Place the pill again now (after a change the controller can't see). */
    update(): void;
    destroy(): void;
};
export declare const PILL_TARGET = ":scope > :has(:checked), [aria-current=\"page\"], [aria-selected=\"true\"], [aria-pressed=\"true\"]";
/** Pill duration for a jump of `items` option widths. */
export declare const pillDuration: (items: number) => number;
export declare function slidingPill(track: HTMLElement, options?: SlidingPillOptions): SlidingPill;
