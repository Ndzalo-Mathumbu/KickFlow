"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function AuthTextInput({
  id,
  name,
  type = "text",
  label,
  placeholder,
  autoComplete,
  value,
  onChange,
  error,
  disabled = false,
  icon: Icon = null,
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-(--color-text-secondary)">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-(--color-text-muted)"
          />
        )}
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-12 w-full rounded-xl border bg-[#171720] text-sm text-white placeholder:text-(--color-text-muted) outline-none transition ${
            Icon ? "pl-10 pr-4" : "px-4"
          } ${
            error
              ? "border-red-500/75 focus:border-red-400 focus:ring-2 focus:ring-red-500/25"
              : "border-white/[0.1] hover:border-white/[0.2] focus:border-(--color-brand) focus:ring-2 focus:ring-(--color-brand)/30"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function AuthPasswordInput({
  id,
  name,
  label,
  placeholder = "Enter password",
  autoComplete = "current-password",
  value,
  onChange,
  error,
  hint,
  disabled = false,
  blockCopyCut = false,
  icon: Icon = null,
}) {
  const [visible, setVisible] = useState(false);

  const preventCopyOrCut = (event) => {
    if (blockCopyCut) {
      event.preventDefault();
    }
  };

  const handleKeyDown = (event) => {
    if (!blockCopyCut) return;
    if ((event.ctrlKey || event.metaKey) && ["c", "x"].includes(event.key.toLowerCase())) {
      event.preventDefault();
    }
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-(--color-text-secondary)">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-(--color-text-muted)"
          />
        )}
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          onCopy={preventCopyOrCut}
          onCut={preventCopyOrCut}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-12 w-full rounded-xl border bg-[#171720] pr-12 text-sm text-white placeholder:text-(--color-text-muted) outline-none transition ${
            Icon ? "pl-10" : "pl-4"
          } ${
            error
              ? "border-red-500/75 focus:border-red-400 focus:ring-2 focus:ring-red-500/25"
              : "border-white/[0.1] hover:border-white/[0.2] focus:border-(--color-brand) focus:ring-2 focus:ring-(--color-brand)/30"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-(--color-text-muted) transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-(--color-brand)"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && !error && <p className="text-[11px] text-(--color-text-muted)">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
