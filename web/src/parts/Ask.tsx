import { useEffect, useId, useRef, type ReactNode } from 'react';

/** A question in the browser's own dialog, which keeps the focus inside and closes on Escape. */
export function Ask({ title, confirm, danger, busy, error, close, submit, children }: {
  title: string;
  confirm: string;
  danger?: boolean;
  busy: boolean;
  /** What stopped it, when no field says so already. */
  error?: string | undefined;
  close: () => void;
  submit: (form: FormData) => void;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="ui-card ask"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(new FormData(event.currentTarget));
        }}
      >
        <h2 className="ui-card-title" id={id}>{title}</h2>
        {children}
        {error && <p className="ui-field-error" role="alert">{error}</p>}
        <div className="ak-answers">
          <button type="button" className="ui-button" onClick={close}>Cancel</button>
          <button type="submit" className="ui-button" data-variant={danger ? 'danger' : 'primary'} disabled={busy}>
            {confirm}
          </button>
        </div>
      </form>
    </dialog>
  );
}
