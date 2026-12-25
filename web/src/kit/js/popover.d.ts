export interface PopoverOptions {
    /** 'start' (default) lines up the start edges; 'end' the end edges. */
    align?: 'start' | 'end';
}
export interface Popover {
    /** Place it again (after the trigger moved while open). */
    update(): void;
    destroy(): void;
}
export declare const supportsAnchor: () => boolean;
export declare function ensureId(el: HTMLElement, prefix: string): string;
export declare function popover(trigger: HTMLElement, panel: HTMLElement, options?: PopoverOptions): Popover;
/** Typeahead: letters typed within half a second find the next item whose text starts with them. */
export declare function typeahead(): (key: string, items: HTMLElement[], from: number) => number;
