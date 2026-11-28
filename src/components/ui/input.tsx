"use client";

import { useContext } from "react";
import type { InputHTMLAttributes } from "react";

import { FieldContext } from "@/components/ui/form-context";
import styles from "@/components/ui/form.module.css";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

const INPUT_CLASS = [
  "h-[var(--control-height)] w-full px-[var(--space-3)]",
  "border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)]",
  "bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
  "transition-[border-color,background-color] duration-[var(--motion-fast)] ease-out",
  "placeholder:text-[color:var(--text-muted)]",
  "hover:not-disabled:not-read-only:border-[var(--ink-400)]",
  "focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "aria-invalid:border-[var(--status-danger-text)]",
  "disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--text-muted)]",
  "read-only:border-transparent read-only:bg-[var(--bg-subtle)]",
  "[&[type=number]]:tabular-nums [&[type=number]]:text-end",
].join(" ");

export function Input({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  id,
  name,
  required,
  ...props
}: InputProps) {
  const field = useContext(FieldContext);
  const describedBy = [
    ariaDescribedBy,
    field?.error ? field.errorId : field?.helpText ? field.helpId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <input
      {...props}
      aria-describedby={describedBy || undefined}
      aria-invalid={field?.error ? true : ariaInvalid}
      className={`${INPUT_CLASS} ${styles.input}${className ? ` ${className}` : ""}`}
      id={field?.id ?? id}
      name={field?.name ?? name}
      required={field ? field.required : required}
    />
  );
}
