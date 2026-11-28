/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/tooltip/tooltip.tsx
 * Docs: https://untitledui.com/react/components/tooltip
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ./cx; spacing/radius/shadow/text colors → --space-*,
 *   --radius-md, --shadow-lg, --text-* tokens; solid tooltip surface →
 *   --bg-sidebar (dark surface); dependency deviation: tailwindcss-animate is
 *   not installed, so `animate-in fade-in zoom-in-95 slide-in-from-*` becomes
 *   globals.css `animate-slide-down` / `animate-fade-in`, and exit animations
 *   use `[animation:fadeIn_var(--motion-fast)_ease-in_reverse_forwards]`.
 *   Placement-directional slide and zoom are not reproducible with the two
 *   available keyframes; placement rotations are unchanged.
 */
"use client";

import type { ReactNode } from "react";
import type {
    ButtonProps as AriaButtonProps,
    TooltipProps as AriaTooltipProps,
    TooltipTriggerComponentProps as AriaTooltipTriggerComponentProps,
} from "react-aria-components";
import { Button as AriaButton, OverlayArrow as AriaOverlayArrow, Tooltip as AriaTooltip, TooltipTrigger as AriaTooltipTrigger } from "react-aria-components";
import { cx } from "./cx";

export interface TooltipProps extends AriaTooltipTriggerComponentProps, Omit<AriaTooltipProps, "children"> {
    /**
     * The title of the tooltip.
     */
    title: ReactNode;
    /**
     * The description of the tooltip.
     */
    description?: ReactNode;
    /**
     * Whether to show the arrow on the tooltip.
     *
     * @default false
     */
    arrow?: boolean;
    /**
     * Delay in milliseconds before the tooltip is shown.
     *
     * @default 300
     */
    delay?: number;
}

export const Tooltip = ({
    title,
    description,
    children,
    arrow = false,
    delay = 300,
    closeDelay = 0,
    trigger,
    isDisabled,
    isOpen,
    defaultOpen,
    offset = 6,
    crossOffset,
    placement = "top",
    onOpenChange,
    ...tooltipProps
}: TooltipProps) => {
    const isTopOrBottomLeft = ["top left", "top end", "bottom left", "bottom end"].includes(placement);
    const isTopOrBottomRight = ["top right", "top start", "bottom right", "bottom start"].includes(placement);
    // Set negative cross offset for left and right placement to visually balance the tooltip.
    const calculatedCrossOffset = isTopOrBottomLeft ? -12 : isTopOrBottomRight ? 12 : 0;

    return (
        <AriaTooltipTrigger {...{ trigger, delay, closeDelay, isDisabled, isOpen, defaultOpen, onOpenChange }}>
            {children}

            <AriaTooltip
                {...tooltipProps}
                offset={offset}
                placement={placement}
                crossOffset={crossOffset ?? calculatedCrossOffset}
                className={({ isEntering, isExiting }) => cx(isEntering && "ease-out animate-slide-down", isExiting && "ease-in [animation:fadeIn_var(--motion-fast)_ease-in_reverse_forwards]")}
            >
                {({ isEntering, isExiting }) => (
                    <div
                        className={cx(
                            "z-50 flex max-w-[calc(var(--space-16)*5)] origin-(--trigger-anchor-point) flex-col items-start gap-[var(--space-1)] rounded-[var(--radius-md)] bg-[var(--bg-sidebar)] px-[var(--space-3)] shadow-[var(--shadow-lg)] will-change-transform",
                            description ? "py-[var(--space-3)]" : "py-[var(--space-2)]",

                            isEntering &&
                                "ease-out animate-fade-in",
                            isExiting &&
                                "ease-in [animation:fadeIn_var(--motion-fast)_ease-in_reverse_forwards]",
                        )}
                    >
                        <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] font-semibold text-[color:var(--text-on-brand)]">{title}</span>

                        {description && <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] font-medium text-[color:var(--text-secondary)]">{description}</span>}

                        {arrow && (
                            <AriaOverlayArrow>
                                <svg
                                    viewBox="0 0 100 100"
                                    className="size-[calc(var(--space-2)+var(--space-1)/2)] fill-[var(--bg-sidebar)] in-placement-left:-rotate-90 in-placement-right:rotate-90 in-placement-top:rotate-0 in-placement-bottom:rotate-180"
                                >
                                    <path d="M0,0 L35.858,35.858 Q50,50 64.142,35.858 L100,0 Z" />
                                </svg>
                            </AriaOverlayArrow>
                        )}
                    </div>
                )}
            </AriaTooltip>
        </AriaTooltipTrigger>
    );
};

type TooltipTriggerProps = AriaButtonProps;

export const TooltipTrigger = ({ children, className, ...buttonProps }: TooltipTriggerProps) => {
    return (
        <AriaButton {...buttonProps} className={(values) => cx("h-max w-max outline-hidden", typeof className === "function" ? className(values) : className)}>
            {children}
        </AriaButton>
    );
};
