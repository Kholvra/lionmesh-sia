"use client";

/**
 * Provenance: adapted from coss ui Dialog
 * (https://coss.com/ui/docs/components/dialog; source:
 * https://github.com/cosscom/ui/blob/main/apps/ui/registry/default/ui/dialog.tsx).
 * License: MIT, Copyright (c) 2025 coss.com and Origin UI
 * (https://github.com/cosscom/ui/blob/main/LICENSE). Retrieved 2026-11-28.
 *
 * Changed: rewired every color/spacing/radius/motion value to the SIA v2
 * tokens in src/app/globals.css; replaced the coss Button with a local
 * token-styled close button, the ScrollArea wrapper with a native overflow
 * container, and the registry `cn` helper with a local join helper; dropped
 * raw-value dark-mode/blur shadows (no SIA token for them). Base UI structure,
 * data-slot names, and the public component API are preserved.
 */

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { XIcon } from "lucide-react";
import type React from "react";

type ClassNameValue<State> =
  | string
  | ((state: State) => string | undefined)
  | false
  | null
  | undefined;

export function cn(...values: Array<string | false | null | undefined>): string;
export function cn<State>(
  ...values: Array<ClassNameValue<State>>
): string | ((state: State) => string | undefined) | undefined;
export function cn<State>(
  ...values: Array<ClassNameValue<State>>
): string | ((state: State) => string | undefined) | undefined {
  if (values.some((value) => typeof value === "function")) {
    return (state: State) =>
      values
        .map((value) => (typeof value === "function" ? value(state) : value))
        .filter(Boolean)
        .join(" ");
  }

  return values.filter(Boolean).join(" ");
}

const BACKDROP_CLASS = "fixed inset-0 z-50 bg-[var(--bg-overlay)]";

const VIEWPORT_CLASS =
  "fixed inset-0 z-50 grid grid-rows-[1fr_auto_3fr] justify-items-center p-[var(--space-4)]";

const VIEWPORT_MOBILE_CLASS =
  "max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-[var(--space-12)]";

const POPUP_CLASS = [
  "relative row-start-2 flex max-h-full min-h-0 w-[min(var(--dialog-form-width),calc(100vw_-_var(--space-8)))] min-w-0 origin-center flex-col",
  "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)]",
  "bg-[var(--bg-surface)] text-[color:var(--text-primary)] shadow-[var(--shadow-lg)] outline-none",
  "opacity-[calc(1-var(--nested-dialogs))] transition-[scale,opacity,translate] duration-[var(--motion-entrance)] ease-out will-change-transform",
  "data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-opacity",
  "sm:scale-[calc(1-0.1*var(--nested-dialogs))] motion-safe:sm:data-ending-style:scale-98 motion-safe:sm:data-starting-style:scale-98",
].join(" ");

const POPUP_MOBILE_BOTTOM_CLASS = [
  "max-sm:max-w-none max-sm:origin-bottom max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0",
  "motion-safe:max-sm:data-ending-style:translate-y-[var(--space-4)] motion-safe:max-sm:data-starting-style:translate-y-[var(--space-4)]",
].join(" ");

const CLOSE_BUTTON_CLASS = [
  "absolute end-[var(--space-2)] top-[var(--space-2)] inline-grid h-[var(--icon-target-size)] w-[var(--icon-target-size)] place-items-center",
  "cursor-pointer rounded-[var(--radius-md)] border-0 bg-transparent text-[color:var(--text-secondary)]",
  "transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:not-disabled:bg-[var(--bg-subtle)] hover:not-disabled:text-[color:var(--text-primary)] disabled:opacity-70",
  "focus-visible:outline focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
].join(" ");

const HEADER_CLASS = [
  "flex flex-col gap-[var(--space-2)] p-[var(--space-6)]",
  "in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pb-[var(--space-3)] max-sm:pb-[var(--space-4)]",
].join(" ");

const FOOTER_CLASS = [
  "flex flex-col-reverse gap-[var(--space-2)] px-[var(--space-6)] sm:flex-row sm:justify-end",
  "sm:rounded-b-[calc(var(--radius-lg)-var(--border-width-default))]",
].join(" ");

const FOOTER_VARIANT_CLASS = {
  default:
    "border-t border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)] bg-[var(--bg-subtle)] py-[var(--space-4)]",
  bare:
    "in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pt-[var(--space-3)] pt-[var(--space-4)] pb-[var(--space-6)]",
} as const;

const TITLE_CLASS =
  "font-semibold text-[length:var(--font-size-section)] leading-[var(--line-height-section)]";

const DESCRIPTION_CLASS =
  "text-[color:var(--text-secondary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]";

const PANEL_CLASS = [
  "p-[var(--space-6)]",
  "in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-[var(--space-1)]",
  "in-[[data-slot=dialog-popup]:has([data-slot=dialog-footer]:not(.border-t))]:pb-[var(--space-1)]",
].join(" ");

export const DialogCreateHandle: typeof DialogPrimitive.createHandle =
  DialogPrimitive.createHandle;

export const Dialog: typeof DialogPrimitive.Root = DialogPrimitive.Root;

export const DialogPortal: typeof DialogPrimitive.Portal = DialogPrimitive.Portal;

export function DialogTrigger(
  props: DialogPrimitive.Trigger.Props,
): React.ReactElement {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

export function DialogClose(
  props: DialogPrimitive.Close.Props,
): React.ReactElement {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

export function DialogBackdrop({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props): React.ReactElement {
  return (
    <DialogPrimitive.Backdrop
      className={cn(BACKDROP_CLASS, className)}
      data-slot="dialog-backdrop"
      {...props}
    />
  );
}

export function DialogViewport({
  className,
  ...props
}: DialogPrimitive.Viewport.Props): React.ReactElement {
  return (
    <DialogPrimitive.Viewport
      className={cn(VIEWPORT_CLASS, className)}
      data-slot="dialog-viewport"
      {...props}
    />
  );
}

export function DialogPopup({
  className,
  children,
  showCloseButton = true,
  bottomStickOnMobile = true,
  closeProps,
  portalProps,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  bottomStickOnMobile?: boolean;
  closeProps?: DialogPrimitive.Close.Props;
  portalProps?: DialogPrimitive.Portal.Props;
}): React.ReactElement {
  return (
    <DialogPortal {...portalProps}>
      <DialogBackdrop />
      <DialogViewport
        className={cn(
          bottomStickOnMobile ? VIEWPORT_MOBILE_CLASS : undefined,
        )}
      >
        <DialogPrimitive.Popup
          className={cn(
            POPUP_CLASS,
            bottomStickOnMobile ? POPUP_MOBILE_BOTTOM_CLASS : undefined,
            className,
          )}
          data-slot="dialog-popup"
          {...props}
        >
          {children}
          {showCloseButton && (
            <DialogPrimitive.Close
              aria-label="Close dialog"
              className={CLOSE_BUTTON_CLASS}
              {...closeProps}
            >
              <XIcon
                aria-hidden="true"
                className="h-[var(--space-4)] w-[var(--space-4)]"
              />
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Popup>
      </DialogViewport>
    </DialogPortal>
  );
}

export function DialogHeader({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">): React.ReactElement {
  const defaultProps = {
    className: cn(HEADER_CLASS, className),
    "data-slot": "dialog-header",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export function DialogFooter({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  variant?: "default" | "bare";
}): React.ReactElement {
  const defaultProps = {
    className: cn(FOOTER_CLASS, FOOTER_VARIANT_CLASS[variant], className),
    "data-slot": "dialog-footer",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export function DialogTitle({
  className,
  ...props
}: DialogPrimitive.Title.Props): React.ReactElement {
  return (
    <DialogPrimitive.Title
      className={cn(TITLE_CLASS, className)}
      data-slot="dialog-title"
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props): React.ReactElement {
  return (
    <DialogPrimitive.Description
      className={cn(DESCRIPTION_CLASS, className)}
      data-slot="dialog-description"
      {...props}
    />
  );
}

export function DialogPanel({
  className,
  scrollFade = true,
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  scrollFade?: boolean;
}): React.ReactElement {
  const defaultProps = {
    className: cn(PANEL_CLASS, className),
    "data-slot": "dialog-panel",
    "data-scroll-fade": scrollFade ? "true" : "false",
  };

  return (
    <div className="max-h-full min-h-0 overflow-y-auto [overscroll-behavior:contain]">
      {useRender({
        defaultTagName: "div",
        props: mergeProps<"div">(defaultProps, props),
        render,
      })}
    </div>
  );
}

export {
  DialogPrimitive,
  DialogBackdrop as DialogOverlay,
  DialogPopup as DialogContent,
};
