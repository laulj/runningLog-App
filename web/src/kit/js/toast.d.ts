export type ToastType = 'default' | 'success' | 'error' | 'info' | 'warning' | 'loading';
export type ToastContent = string | Node;
export type DismissReason = 'timeout' | 'swipe' | 'escape-key' | 'close-press' | 'action' | 'imperative';
export interface ToastAction {
    label: string;
    /** A Promise keeps the toast up, its button pending, until it settles; it closes once it resolves. */
    onAction?: (event: Event) => unknown;
    /** The name it had in shared-ui 0.2: the same as onAction. */
    onClick?: (event: Event) => unknown;
}
export interface ToastOptions {
    id?: string;
    type?: ToastType;
    title?: ToastContent;
    description?: ToastContent;
    action?: ToastAction;
    /** A plain-text button beside the action that closes the toast (Dismiss, Got it). */
    cancel?: {
        label: string;
        onCancel?: (event: Event) => unknown;
    };
    /** ms on screen (default 5000; a loading toast stays). Infinity, or 0, keeps it until dismissed. */
    duration?: number;
    priority?: 'polite' | 'assertive';
    /** false: no swipe, no Escape, no close button. */
    dismissible?: boolean;
    /** Called before it closes; `cancel()` keeps it. */
    onDismiss?: (details: {
        reason: DismissReason;
        event?: Event;
        cancel: () => void;
    }) => void;
    /** Anything of yours, for a renderer of your own. */
    data?: unknown;
    /** shared-ui 0.2: ok | bad | warn, the same as type success | error | warning. */
    tone?: 'ok' | 'bad' | 'warn';
    /** shared-ui 0.2: the region to show it in, made a region if it is not one yet. */
    region?: HTMLElement;
}
export interface ToastData extends Omit<ToastOptions, 'tone' | 'region' | 'type' | 'duration' | 'priority'> {
    id: string;
    type: ToastType;
    duration: number;
    priority: 'polite' | 'assertive';
    version: number;
    order: number;
}
/** What toast() returns: its id, and a way to change or close it. */
export interface ToastHandle {
    id: string;
    update(options: ToastOptions | ToastContent): boolean;
    dismiss(): void;
}
type Typed = (message: ToastOptions | ToastContent, options?: ToastOptions) => ToastHandle;
export interface Toaster extends Typed {
    success: Typed;
    error: Typed;
    info: Typed;
    warning: Typed;
    loading: Typed;
    /** A loading toast for a Promise that turns into a success or an error one when it settles. */
    promise<T>(work: Promise<T> | (() => Promise<T>), messages: {
        loading: ToastOptions | ToastContent;
        success?: ToastOptions | ToastContent | ((value: T) => ToastOptions | ToastContent);
        error?: ToastOptions | ToastContent | ((error: unknown) => ToastOptions | ToastContent);
    }, options?: ToastOptions): ToastHandle;
    update(id: string, options: ToastOptions | ToastContent): boolean;
    /** Closes one toast, or every one without an id. */
    dismiss(id?: string): void;
    /** The queue, newest first: the same array until something changes. */
    toasts(): readonly ToastData[];
    subscribe(listener: () => void): () => void;
}
export declare function createToaster({ duration: defaultDuration }?: {
    duration?: number;
}): Toaster;
/** The page's queue. One per page, whatever copies of shared-ui it loads. */
export declare const toast: Toaster;
export interface ToastRegionOptions {
    toaster?: Toaster;
    side?: 'top' | 'bottom';
    align?: 'start' | 'center' | 'end';
    /** How many show at once (default 3); the rest wait in the queue. */
    maxVisible?: number;
    /** Always laid out as a list (data-expanded), not only while pointed at or focused. */
    expanded?: boolean;
    /** The key that moves focus to the newest toast and back (default F6; null for none). */
    shortcut?: string | null;
    /** The region's name (default Notifications). */
    label?: string;
    /** Puts in the toast's content (default: the CSS look's text, action and close button). Called again when the toast is updated. */
    render?: (data: ToastData, el: HTMLElement) => void;
    /** A toast was put on the page (after its first render). */
    shown?: (el: HTMLElement, data: ToastData) => void;
    /** Stack measures were written. */
    laidOut?: () => void;
    /** Put the region in the top layer (UI SDK's way). Default: only in upstream glass mode. */
    topLayer?: boolean;
}
export interface ToastRegion {
    readonly el: HTMLElement;
    readonly list: HTMLElement;
    readonly toaster: Toaster;
    /** Moves focus to the newest toast, or back where it was; returns whether it moved. */
    focus(): boolean;
    /** Holds every countdown for a reason of your own, until resume(reason). */
    pause(reason: string): void;
    resume(reason: string): void;
    /** The ms a toast has left, for tests. */
    remaining(id: string): number | undefined;
    destroy(): void;
}
export declare function toastRegion(el: HTMLElement, options?: ToastRegionOptions): ToastRegion;
export {};
