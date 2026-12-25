/** Says `text` to screen readers. The same words twice are read twice (the text is put in anew a frame later). */
export declare function announce(text: string, { priority, doc }?: {
    priority?: 'polite' | 'assertive';
    doc?: Document;
}): void;
