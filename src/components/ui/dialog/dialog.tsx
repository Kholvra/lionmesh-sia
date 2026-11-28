"use client";

/**
 * Provenance: adapted from coss ui Dialog
 * (https://coss.com/ui/docs/components/dialog; source:
 * https://github.com/cosscom/ui/blob/main/apps/ui/registry/default/ui/dialog.tsx).
 * License: MIT, Copyright (c) 2025 coss.com and Origin UI
 * (https://github.com/cosscom/ui/blob/main/LICENSE). Retrieved 2026-11-28.
 *
 * Vanilla rule (2026-11-29): upstream verbatim except color values. Structure,
 * props, data-slot names, spacing/size literals, radii, shadows, motion and
 * the `before:` glow-shadow recipe are the upstream ones; only colors are
 * mapped to SIA v2 tokens in src/app/globals.css. Local substitutions that are
 * not re-platforming: registry `cn` → local join helper, registry Button →
 * the adopted local Button via `render`, registry ScrollArea → native overflow
 * container. lucide `XIcon` and `backdrop-blur` stay.
 */

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { XIcon } from "lucide-react";
import type React from "react";

import { Button } from "../button";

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

const BACKDROP_CLASS =
  "fixed inset-0 z-50 bg-[var(--bg-overlay)] backdrop-blur-sm transition-all duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-[-webkit-touch-callout:none]:absolute";

const VIEWPORT_CLASS =
  "fixed inset-0 z-50 grid grid-rows-[1fr_auto_3fr] justify-items-center p-4";

const POPUP_CLASS = [
  "relative row-start-2 flex max-h-full min-h-0 w-full min-w-0 max-w-lg origin-center flex-col rounded-2xl",
  "border border-[color:var(--border-subtle)] bg-[var(--bg-surface)] not-dark:bg-clip-padding text-[color:var(--text-primary)]",
  "opacity-[calc(1-var(--nested-dialogs))] shadow-lg/5 outline-none transition-[scale,opacity,translate] duration-200 ease-in-out will-change-transform",
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-2xl)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)]",
  "data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-opacity",
  "sm:scale-[calc(1-0.1*var(--nested-dialogs))] motion-safe:sm:data-ending-style:scale-98 motion-safe:sm:data-starting-style:scale-98",
  "dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
].join(" ");

const POPUP_MOBILE_BOTTOM_CLASS = [
  "max-sm:max-w-none max-sm:origin-bottom max-sm:rounded-none max-sm:border-x-0 max-sm:border-t max-sm:border-b-0",
  "motion-safe:max-sm:data-ending-style:translate-y-4 motion-safe:max-sm:data-starting-style:translate-y-4",
  "max-sm:before:hidden max-sm:before:rounded-none",
].join(" ");

const HEADER_CLASS =
  "flex flex-col gap-2 p-6 in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pb-3 max-sm:pb-4";

const TITLE_CLASS = "font-bold font-heading text-xl leading-none";

const DESCRIPTION_CLASS = "text-[color:var(--text-secondary)] text-sm";

const PANEL_CLASS =
  "p-6 in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-1 in-[[data-slot=dialog-popup]:has([data-slot=dialog-footer]:not(.border-t))]:pb-1";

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
          bottomStickOnMobile &&
            "max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-12",
        )}
      >
        <DialogPrimitive.Popup
          className={cn(
            POPUP_CLASS,
            bottomStickOnMobile && POPUP_MOBILE_BOTTOM_CLASS,
            className,
          )}
          data-slot="dialog-popup"
          {...props}
        >
          {children}
          {showCloseButton && (
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute end-2 top-2"
              render={<Button size="icon" variant="ghost" />}
              {...closeProps}
            >
              <XIcon />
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
    className: cn(
      "flex flex-col-reverse gap-2 px-6 sm:flex-row sm:justify-end sm:rounded-b-[calc(var(--radius-2xl)-1px)]",
      variant === "default" &&
        "border-t border-t-[color:var(--border-subtle)] bg-[var(--bg-subtle)] py-4",
      variant === "bare" &&
        "in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pt-3 pt-4 pb-6",
      className,
    ),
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
