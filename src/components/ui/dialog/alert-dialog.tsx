"use client";

/**
 * Provenance: adapted from coss ui Alert Dialog
 * (https://coss.com/ui/docs/components/alert-dialog; source:
 * https://github.com/cosscom/ui/blob/main/apps/ui/registry/default/ui/alert-dialog.tsx).
 * License: MIT, Copyright (c) 2025 coss.com and Origin UI
 * (https://github.com/cosscom/ui/blob/main/LICENSE). Retrieved 2026-11-28.
 *
 * Changed: rewired every color/spacing/radius/motion value to the SIA v2
 * tokens in src/app/globals.css; replaced the registry `cn` helper with the
 * local join helper from ./dialog; dropped raw-value dark-mode/blur shadows
 * (no SIA token for them). Base UI structure, data-slot names, and the public
 * component API are preserved.
 */

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import type React from "react";

import { cn } from "./dialog";

const BACKDROP_CLASS = "fixed inset-0 z-50 bg-[var(--bg-overlay)]";

const VIEWPORT_CLASS =
  "fixed inset-0 z-50 grid grid-rows-[1fr_auto_3fr] justify-items-center p-[var(--space-4)]";

const VIEWPORT_MOBILE_CLASS =
  "max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-[var(--space-12)]";

const POPUP_CLASS = [
  "relative row-start-2 flex max-h-full min-h-0 w-[min(var(--dialog-confirm-width),calc(100vw_-_var(--space-8)))] min-w-0 origin-center flex-col",
  "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)]",
  "bg-[var(--bg-surface)] text-[color:var(--text-primary)] shadow-[var(--shadow-lg)] outline-none",
  "transition-[scale,opacity,translate] duration-[var(--motion-entrance)] ease-out will-change-transform",
  "data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-opacity",
  "sm:scale-[calc(1-0.1*var(--nested-dialogs))] sm:data-ending-style:scale-98 sm:data-starting-style:scale-98",
].join(" ");

const POPUP_MOBILE_BOTTOM_CLASS = [
  "max-sm:max-w-none max-sm:origin-bottom max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0",
  "max-sm:data-ending-style:translate-y-[var(--space-4)] max-sm:data-starting-style:translate-y-[var(--space-4)]",
].join(" ");

const HEADER_CLASS =
  "flex flex-col gap-[var(--space-2)] p-[var(--space-6)] text-center max-sm:pb-[var(--space-4)] sm:text-left";

const FOOTER_CLASS =
  "flex flex-col-reverse gap-[var(--space-2)] px-[var(--space-6)] sm:flex-row sm:justify-end sm:rounded-b-[calc(var(--radius-lg)-var(--border-width-default))]";

const FOOTER_VARIANT_CLASS = {
  default:
    "border-t border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)] bg-[var(--bg-subtle)] py-[var(--space-4)]",
  bare: "pb-[var(--space-6)]",
} as const;

const TITLE_CLASS =
  "font-semibold text-[length:var(--font-size-section)] leading-[var(--line-height-section)]";

const DESCRIPTION_CLASS =
  "text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]";

export const AlertDialogCreateHandle: typeof AlertDialogPrimitive.createHandle =
  AlertDialogPrimitive.createHandle;

export const AlertDialog: typeof AlertDialogPrimitive.Root =
  AlertDialogPrimitive.Root;

export const AlertDialogPortal: typeof AlertDialogPrimitive.Portal =
  AlertDialogPrimitive.Portal;

export function AlertDialogTrigger(
  props: AlertDialogPrimitive.Trigger.Props,
): React.ReactElement {
  return (
    <AlertDialogPrimitive.Trigger
      data-slot="alert-dialog-trigger"
      {...props}
    />
  );
}

export function AlertDialogBackdrop({
  className,
  ...props
}: AlertDialogPrimitive.Backdrop.Props): React.ReactElement {
  return (
    <AlertDialogPrimitive.Backdrop
      className={cn(BACKDROP_CLASS, className)}
      data-slot="alert-dialog-backdrop"
      {...props}
    />
  );
}

export function AlertDialogViewport({
  className,
  ...props
}: AlertDialogPrimitive.Viewport.Props): React.ReactElement {
  return (
    <AlertDialogPrimitive.Viewport
      className={cn(VIEWPORT_CLASS, className)}
      data-slot="alert-dialog-viewport"
      {...props}
    />
  );
}

export function AlertDialogPopup({
  className,
  bottomStickOnMobile = true,
  portalProps,
  ...props
}: AlertDialogPrimitive.Popup.Props & {
  bottomStickOnMobile?: boolean;
  portalProps?: AlertDialogPrimitive.Portal.Props;
}): React.ReactElement {
  return (
    <AlertDialogPortal {...portalProps}>
      <AlertDialogBackdrop />
      <AlertDialogViewport
        className={cn(
          bottomStickOnMobile ? VIEWPORT_MOBILE_CLASS : undefined,
        )}
      >
        <AlertDialogPrimitive.Popup
          className={cn(
            POPUP_CLASS,
            bottomStickOnMobile ? POPUP_MOBILE_BOTTOM_CLASS : undefined,
            className,
          )}
          data-slot="alert-dialog-popup"
          {...props}
        />
      </AlertDialogViewport>
    </AlertDialogPortal>
  );
}

export function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(HEADER_CLASS, className)}
      data-slot="alert-dialog-header"
      {...props}
    />
  );
}

export function AlertDialogFooter({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "bare";
}): React.ReactElement {
  return (
    <div
      className={cn(
        FOOTER_CLASS,
        FOOTER_VARIANT_CLASS[variant],
        className,
      )}
      data-slot="alert-dialog-footer"
      {...props}
    />
  );
}

export function AlertDialogTitle({
  className,
  ...props
}: AlertDialogPrimitive.Title.Props): React.ReactElement {
  return (
    <AlertDialogPrimitive.Title
      className={cn(TITLE_CLASS, className)}
      data-slot="alert-dialog-title"
      {...props}
    />
  );
}

export function AlertDialogDescription({
  className,
  ...props
}: AlertDialogPrimitive.Description.Props): React.ReactElement {
  return (
    <AlertDialogPrimitive.Description
      className={cn(DESCRIPTION_CLASS, className)}
      data-slot="alert-dialog-description"
      {...props}
    />
  );
}

export function AlertDialogClose(
  props: AlertDialogPrimitive.Close.Props,
): React.ReactElement {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-close"
      {...props}
    />
  );
}

export {
  AlertDialogPrimitive,
  AlertDialogBackdrop as AlertDialogOverlay,
  AlertDialogPopup as AlertDialogContent,
};
