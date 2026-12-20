function fieldClasses(hasError) {
  return `w-full rounded-xl border bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition focus:outline-none dark:bg-slate-900 dark:text-slate-100 ${
    hasError
      ? "border-rose-400 focus:border-rose-500 dark:border-rose-600"
      : "border-slate-200 focus:border-blue-950 dark:border-slate-700 dark:focus:border-blue-500"
  }`;
}

function FieldWrapper({ id, label, required, error, hint, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : (
        hint && <p className="text-[11px] text-slate-400">{hint}</p>
      )}
    </div>
  );
}

/**
 * Reusable text/email/password/number input with validation error support.
 */
export function FormInput({ id, label, required, error, hint, className = "", ...props }) {
  return (
    <FieldWrapper id={id} label={label} required={required} error={error} hint={hint}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        className={`${fieldClasses(Boolean(error))} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}

/**
 * Reusable select dropdown with validation error support.
 */
export function FormSelect({
  id,
  label,
  required,
  error,
  hint,
  options = [],
  placeholder = "Select an option",
  className = "",
  ...props
}) {
  return (
    <FieldWrapper id={id} label={label} required={required} error={error} hint={hint}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        className={`${fieldClasses(Boolean(error))} ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const value = typeof opt === "string" ? opt : opt.value;
          const text = typeof opt === "string" ? opt : opt.label;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </FieldWrapper>
  );
}

/**
 * Reusable multiline textarea with validation error support.
 */
export function FormTextarea({
  id,
  label,
  required,
  error,
  hint,
  rows = 3,
  className = "",
  ...props
}) {
  return (
    <FieldWrapper id={id} label={label} required={required} error={error} hint={hint}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={`${fieldClasses(Boolean(error))} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}
