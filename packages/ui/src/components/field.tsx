import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
}: FieldShellProps) {
  return (
    <label className="ui-field" htmlFor={htmlFor}>
      <span className="ui-field__label">{label}</span>
      {children}
      {hint && !error ? <small className="ui-field__hint">{hint}</small> : null}
      {error ? (
        <small className="ui-field__error" role="alert">
          {error}
        </small>
      ) : null}
    </label>
  );
}

export function TextInput({
  invalid,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={["ui-input", invalid ? "ui-input--invalid" : "", className]
        .filter(Boolean)
        .join(" ")}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export function TextArea({
  invalid,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      className={[
        "ui-input ui-textarea",
        invalid ? "ui-input--invalid" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export function SelectInput({
  invalid,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      className={["ui-select", invalid ? "ui-input--invalid" : "", className]
        .filter(Boolean)
        .join(" ")}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}
