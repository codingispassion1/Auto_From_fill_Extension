import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import styles from './Primitives.module.css';

function joinClasses(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  fullWidth?: boolean;
}

export function Button({
  variant = 'default',
  size = 'md',
  fullWidth = false,
  type = 'button',
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={joinClasses(
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'danger' && styles.buttonDanger,
        variant === 'ghost' && styles.buttonGhost,
        size === 'sm' && styles.buttonSm,
        fullWidth && styles.buttonFull,
        className
      )}
      {...rest}
    />
  );
}

export interface FieldProps {
  id: string;
  label: string;
  requiredForAutofill?: boolean;
  hint?: string;
  error?: string;
  children: (ariaProps: {
    id: string;
    'aria-invalid': 'true' | 'false';
    'aria-describedby': string | undefined;
  }) => ReactNode;
}

export function Field({
  id,
  label,
  requiredForAutofill = false,
  hint,
  error,
  children,
}: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
          {requiredForAutofill && (
            <span className={styles.requiredMark} title="Core autofill field" aria-hidden="true">
              •
            </span>
          )}
        </label>
      </div>
      {hint && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      {children({
        id,
        'aria-invalid': error ? 'true' : 'false',
        'aria-describedby': describedBy,
      })}
      {error && (
        <p id={errorId} className={styles.errorText}>
          Error: {error}
        </p>
      )}
    </div>
  );
}

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function TextInput({ invalid = false, className, ...rest }: TextInputProps) {
  return (
    <input
      className={joinClasses(styles.control, invalid && styles.controlInvalid, className)}
      {...rest}
    />
  );
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function TextArea({ invalid = false, className, ...rest }: TextAreaProps) {
  return (
    <textarea
      className={joinClasses(
        styles.control,
        styles.textarea,
        invalid && styles.controlInvalid,
        className
      )}
      {...rest}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export function Select({ invalid = false, className, ...rest }: SelectProps) {
  return (
    <select
      className={joinClasses(styles.control, invalid && styles.controlInvalid, className)}
      {...rest}
    />
  );
}

export interface StatusPillProps {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  children: ReactNode;
}

export function StatusPill({ tone = 'neutral', children }: StatusPillProps) {
  return (
    <span
      className={joinClasses(
        styles.pill,
        tone === 'success' && styles.pillSuccess,
        tone === 'warning' && styles.pillWarning,
        tone === 'danger' && styles.pillDanger,
        tone === 'info' && styles.pillInfo
      )}
    >
      {children}
    </span>
  );
}

export interface CalloutProps {
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
  role?: 'status' | 'alert';
  children: ReactNode;
}

export function Callout({ tone = 'neutral', role, children }: CalloutProps) {
  return (
    <div
      role={role}
      className={joinClasses(
        styles.callout,
        tone === 'warning' && styles.calloutWarning,
        tone === 'danger' && styles.calloutDanger,
        tone === 'success' && styles.calloutSuccess
      )}
    >
      {children}
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className={styles.emptyState}>
      <p className={styles.emptyTitle}>{title}</p>
      <p className={styles.emptyDescription}>{description}</p>
      {action}
    </div>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
      }}
    >
      <div className={styles.dialogBody}>
        <h1 id={titleId} className={styles.dialogTitle}>
          {title}
        </h1>
        <p id={descId} className={styles.dialogMessage}>
          {message}
        </p>
        <div className={styles.dialogActions}>
          <Button autoFocus onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
