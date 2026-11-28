"use client";
/*
 * Provenance — source: https://github.com/untitleduico/react/tree/main/components/base/select/popover.tsx
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Rewire: colors/spacing/radius/shadow/motion utilities → globals.css v2 tokens;
 * tailwindcss-animate enter/exit utilities → globals.css animate-slide-down / reversed
 * fadeIn keyframe (that plugin is not installed here); CLI @/utils/cx path → ./_upstream/cx.
 */

import type { RefAttributes } from "react";
import type { PopoverProps as AriaPopoverProps } from "react-aria-components";
import { Popover as AriaPopover } from "react-aria-components";
import { cx } from "./_upstream/cx";

interface PopoverProps extends AriaPopoverProps, RefAttributes<HTMLElement> {
    /** Caps how tall the popover can grow before its list starts scrolling: 14rem for `sm`, 16rem for `md`, and 20rem for `lg`. */
    size: "sm" | "md" | "lg";
}

export const Popover = (props: PopoverProps) => {
    return (
        <AriaPopover
            placement="bottom"
            containerPadding={0}
            offset={4}
            {...props}
            className={(state) =>
                cx(
                    "w-(--trigger-width) origin-(--trigger-anchor-point) overflow-x-hidden overflow-y-auto rounded-[var(--radius-md)] bg-[var(--bg-surface)] py-[var(--space-1)] shadow-[var(--shadow-lg)] ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)] outline-hidden will-change-transform",

                    state.isEntering &&
                        "duration-[var(--motion-base)] ease-out animate-slide-down",
                    state.isExiting &&
                        "duration-[var(--motion-fast)] ease-in [animation:fadeIn_var(--motion-fast)_ease-in_reverse_forwards]",

                    props.size === "sm" && "max-h-[calc(var(--space-16)*3.5)]!",
                    props.size === "md" && "max-h-[calc(var(--space-16)*4)]!",
                    props.size === "lg" && "max-h-[calc(var(--space-16)*5)]!",

                    typeof props.className === "function" ? props.className(state) : props.className,
                )
            }
        />
    );
};
