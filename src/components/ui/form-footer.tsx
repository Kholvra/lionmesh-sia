"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import {
  Button,
  buttonVariants,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";

type FooterSize = "sm" | "md" | "lg";
type FooterVariant = "primary" | "secondary" | "ghost" | "danger";

const FOOTER_SIZE: Record<FooterSize, ButtonSize> = {
  md: "default",
  sm: "sm",
  lg: "lg",
};
const FOOTER_VARIANT: Record<FooterVariant, ButtonVariant> = {
  primary: "default",
  secondary: "outline",
  ghost: "ghost",
  danger: "destructive",
};

export type FormFooterProps = {
  busy?: boolean;
  busyLabel?: ReactNode;
  cancelClassName?: string;
  cancelDisabled?: boolean;
  /** Dialog-style footers put the cancel action first. */
  cancelFirst?: boolean;
  cancelHref?: string;
  cancelLabel?: ReactNode;
  children?: ReactNode;
  className?: string;
  loading?: boolean;
  onCancel?: () => void;
  pending?: boolean;
  size?: FooterSize;
  submitDisabled?: boolean;
  submitLabel?: ReactNode;
  submitProps?: Omit<ButtonProps, "children" | "className" | "disabled" | "type">;
  variant?: FooterVariant;
};

/** Submit and cancel actions in the same row used by every form. */
export function FormFooter({
  busy,
  busyLabel,
  cancelClassName,
  cancelDisabled,
  cancelFirst = false,
  cancelHref,
  cancelLabel = "Batal",
  children,
  className,
  loading,
  onCancel,
  pending,
  size = "md",
  submitDisabled,
  submitLabel = "Simpan",
  submitProps,
  variant = "primary",
}: FormFooterProps) {
  void busyLabel;
  let cancelNode: ReactNode = null;
  if (cancelHref) {
    cancelNode = (
      <Link
        className={buttonVariants({
          className: cancelClassName,
          size: FOOTER_SIZE[size],
          variant: "outline",
        })}
        href={cancelHref}
        onClick={onCancel}
      >
        {cancelLabel}
      </Link>
    );
  } else if (onCancel) {
    cancelNode = (
      <Button
        className={cancelClassName}
        disabled={cancelDisabled}
        onClick={onCancel}
        size={FOOTER_SIZE[size]}
        type="button"
        variant="outline"
      >
        {cancelLabel}
      </Button>
    );
  }

  const submitNode = (
    <Button
      {...submitProps}
      busy={busy}
      disabled={submitDisabled}
      loading={loading}
      pending={pending}
      size={FOOTER_SIZE[size]}
      type="submit"
      variant={FOOTER_VARIANT[variant]}
    >
      {submitLabel}
    </Button>
  );

  return (
    <footer
      className={`flex flex-wrap items-center gap-[var(--space-3)] pt-[var(--space-2)]${className ? ` ${className}` : ""}`}
    >
      {cancelFirst ? cancelNode : null}
      {submitNode}
      {cancelFirst ? null : cancelNode}
      {children}
    </footer>
  );
}
