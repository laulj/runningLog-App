export interface Presence {
    /** Measure the side and the anchor's size again. */
    place(): void;
    destroy(): void;
}
export declare function presence(panel: HTMLElement, trigger: HTMLElement): Presence;
