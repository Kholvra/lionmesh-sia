"use client";

/**
 * Provenance: adapted from coss ui Alert Dialog
 * (https://coss.com/ui/docs/components/alert-dialog; source:
 * https://github.com/cosscom/ui/blob/main/apps/ui/registry/default/ui/alert-dialog.tsx).
 * License: MIT, Copyright (c) 2025 coss.com and Origin UI
 * (https://github.com/cosscom/ui/blob/main/LICENSE). Retrieved 2026-11-28.
 *
 * Vanilla rule (2026-11-29): upstream verbatim except color values. Structure,
 * props, data-slot names, spacing/size literals, radii, shadows, motion and
 * the `before:` glow-shadow recipe are the upstream ones; only colors are
 * mapped to SIA v2 tokens in src/app/globals.css. Registry `cn` is replaced
 * by the local join helper from ./dialog (no dependency added); no re-platform
 * of the Base UI primitives.
 */

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import type React from "react";

import { cn } from "./dialog";

const BACKDROP_CLASS =
  "fixed inset-0 z-50 bg-[var(--bg-overlay)] backdrop-blur-sm transition-all duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-[-webkit-touch-callout:none]:absolute";

const VIEWPORT_CLASS =
  "fixed inset-0 z-50 grid grid-rows-[1fr_auto_3fr] justify-items-center p-4";

const POPUP_CLASS = [
  "relative row-start-2 flex max-h-full min-h-0 w-full min-w-0 max-w-lg origin-center flex-col rounded-2xl",
  "border border-[color:var(--border-subtle)] bg-[var(--bg-surface)] not-dark:bg-clip-padding text-[color:var(--text-primary)]",
  "opacity-[calc(1-var(--nested-dialogs))] shadow-lg/5 transition-[scale,opacity,translate] duration-200 ease-in-out will-change-transform",
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-2xl)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)]",
  "data-ending-style:opacity-0 data-starting-style:opacity-0",
  "sm:scale-[calc(1-0.1*var(--nested-dialogs))] sm:data-ending-style:scale-98 sm:data-starting-style:scale-98",
  "dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
].join(" ");

const POPUP_MOBILE_BOTTOM_CLASS = [
  "max-sm:max-w-none max-sm:origin-bottom max-sm:rounded-none max-sm:border-x-0 max-sm:border-t max-sm:border-b-0",
  "max-sm:data-ending-style:translate-y-4 max-sm:data-starting-style:translate-y-4",
  "max-sm:before:hidden max-sm:before:rounded-none",
].join(" ");

const HEADER_CLASS =
  "flex flex-col gap-2 p-6 text-center max-sm:pb-4 sm:text-left";

const TITLE_CLASS = "font-bold font-heading text-xl leading-none";

const DESCRIPTION_CLASS = "text-[color:var(--text-secondary)] text-sm";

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
          bottomStickOnMobile &&
            "max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-12",
        )}
      >
        <AlertDialogPrimitive.Popup
          className={cn(
            POPUP_CLASS,
            bottomStickOnMobile && POPUP_MOBILE_BOTTOM_CLASS,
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
        "flex flex-col-reverse gap-2 px-6 sm:flex-row sm:justify-end sm:rounded-b-[calc(var(--radius-2xl)-1px)]",
        variant === "default" &&
          "border-t border-t-[color:var(--border-subtle)] bg-[var(--bg-subtle)] py-4",
        variant === "bare" && "pb-6",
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
    <AlertDialogPrimitive.Close data-slot="alert-dialog-close" {...props} />
  );
}

export {
  AlertDialogPrimitive,
  AlertDialogBackdrop as AlertDialogOverlay,
  AlertDialogPopup as AlertDialogContent,
};
