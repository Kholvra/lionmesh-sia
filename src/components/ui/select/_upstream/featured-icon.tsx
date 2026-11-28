/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/foundations/featured-icon/featured-icon.tsx
 * Docs: https://untitledui.com/react/components/featured-icon
 * Adopted: 2026-11-28
 * Rewire: colors only → globals.css v2 tokens; upstream structure, spacing, radii,
 *          shadows, motion and behavior kept verbatim; lucide icon swaps and local
 *          import paths only; provenance header added.
 */
import type { FC, ReactNode, Ref } from "react";
import { isValidElement } from "react";
import { cx, sortCx } from "./cx";
import { isReactComponent } from "./is-react-component";

const iconsSizes = {
    sm: "*:data-icon:size-4 *:data-icon:stroke-[2.25px]",
    md: "*:data-icon:size-5",
    lg: "*:data-icon:size-6",
    xl: "*:data-icon:size-7",
};

const styles = sortCx({
    light: {
        base: "rounded-full",
        sizes: {
            sm: "size-8",
            md: "size-10",
            lg: "size-12",
            xl: "size-14",
        },
        colors: {
            brand: "bg-[var(--brand-50)] text-[color:var(--brand-700)]",
            gray: "bg-[var(--bg-subtle)] text-[color:var(--text-secondary)]",
            error: "bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)]",
            warning: "bg-[var(--status-warning-bg)] text-[color:var(--status-warning-text)]",
            success: "bg-[var(--status-success-bg)] text-[color:var(--status-success-text)]",
        },
    },

    gradient: {
        base: "rounded-full text-[color:var(--text-on-brand)] before:absolute before:inset-0 before:size-full before:rounded-full before:border before:mask-b-from-0% after:absolute after:block after:rounded-full",
        sizes: {
            sm: "size-8 after:size-6 *:data-icon:size-4",
            md: "size-10 after:size-7 *:data-icon:size-4",
            lg: "size-12 after:size-8 *:data-icon:size-5",
            xl: "size-14 after:size-10 *:data-icon:size-5",
        },
        colors: {
            brand: "before:border-[color:var(--brand-100)] before:bg-[var(--brand-50)] after:bg-[var(--brand-500)]",
            gray: "before:border-[color:var(--border-subtle)] before:bg-[var(--bg-subtle)] after:bg-[var(--bg-sidebar)]",
            error: "before:border-[color:var(--status-danger-bg)] before:bg-[var(--status-danger-bg)] after:bg-[var(--status-danger-text)]",
            warning: "before:border-[color:var(--status-warning-bg)] before:bg-[var(--status-warning-bg)] after:bg-[var(--status-warning-text)]",
            success: "before:border-[color:var(--status-success-bg)] before:bg-[var(--status-success-bg)] after:bg-[var(--status-success-text)]",
        },
    },

    dark: {
        base: "text-[color:var(--text-on-brand)] shadow-xs-skeuomorphic before:absolute before:inset-px before:border before:border-[color:var(--text-on-brand)]/12 before:mask-b-from-0%",
        sizes: {
            sm: "size-8 rounded-md before:rounded-[5px]",
            md: "size-10 rounded-lg before:rounded-[7px]",
            lg: "size-12 rounded-[10px] before:rounded-[9px]",
            xl: "size-14 rounded-xl before:rounded-[11px]",
        },
        colors: {
            brand: "bg-[var(--brand-500)] before:border-[color:var(--brand-100)]/12",
            gray: "bg-[var(--bg-sidebar)] before:border-[color:var(--border-subtle)]/12",
            error: "bg-[var(--status-danger-text)] before:border-[color:var(--status-danger-bg)]/12",
            warning: "bg-[var(--status-warning-text)] before:border-[color:var(--status-warning-bg)]/12",
            success: "bg-[var(--status-success-text)] before:border-[color:var(--status-success-bg)]/12",
        },
    },

    modern: {
        base: "bg-[var(--bg-surface)] shadow-xs-skeuomorphic ring-1 ring-[color:var(--border-input)] ring-inset",
        sizes: {
            sm: "size-8 rounded-md",
            md: "size-10 rounded-lg",
            lg: "size-12 rounded-[10px]",
            xl: "size-14 rounded-xl",
        },
        colors: {
            brand: "text-[color:var(--brand-700)]",
            gray: "text-[color:var(--text-secondary)]",
            error: "text-[color:var(--status-danger-text)]",
            warning: "text-[color:var(--status-warning-text)]",
            success: "text-[color:var(--status-success-text)]",
        },
    },
    "modern-neue": {
        base: [
            "bg-[var(--bg-subtle)] ring-1 ring-inset before:absolute before:inset-1",
            // Shadow
            "before:shadow-[var(--shadow-md)] before:ring-1 before:ring-[color:var(--border-subtle)]",
        ].join(" "),
        sizes: {
            sm: "size-8 rounded-[8px] before:rounded-[4px]",
            md: "size-10 rounded-[10px] before:rounded-[6px]",
            lg: "size-12 rounded-[12px] before:rounded-[8px]",
            xl: "size-14 rounded-[14px] before:rounded-[10px]",
        },
        colors: {
            brand: "",
            gray: "text-[color:var(--text-secondary)] ring-[color:var(--border-input)]",
            error: "",
            warning: "",
            success: "",
        },
    },

    outline: {
        base: "before:absolute before:rounded-full before:border-2 after:absolute after:rounded-full after:border-2",
        sizes: {
            sm: "size-4 before:size-6 after:size-8.5",
            md: "size-5 before:size-7 after:size-9.5",
            lg: "size-6 before:size-8 after:size-10.5",
            xl: "size-7 before:size-9 after:size-11.5",
        },
        colors: {
            brand: "text-[color:var(--brand-700)] before:border-[color:var(--brand-700)]/30 after:border-[color:var(--brand-700)]/10",
            gray: "text-[color:var(--text-secondary)] before:border-[color:var(--text-secondary)]/30 after:border-[color:var(--text-secondary)]/10",
            error: "text-[color:var(--status-danger-text)] before:border-[color:var(--status-danger-text)]/30 after:border-[color:var(--status-danger-text)]/10",
            warning: "text-[color:var(--status-warning-text)] before:border-[color:var(--status-warning-text)]/30 after:border-[color:var(--status-warning-text)]/10",
            success: "text-[color:var(--status-success-text)] before:border-[color:var(--status-success-text)]/30 after:border-[color:var(--status-success-text)]/10",
        },
    },
});

interface FeaturedIconProps {
    /** A ref to the wrapper element. */
    ref?: Ref<HTMLDivElement>;
    /** Extra content rendered inside the wrapper, alongside the icon. */
    children?: ReactNode;
    /** The class name applied to the wrapper. */
    className?: string;
    /** The icon to display. Accepts a component reference or a rendered element. */
    icon?: FC<{ className?: string }> | ReactNode;
    /** Controls the dimensions of the wrapper and the icon inside it. */
    size?: "sm" | "md" | "lg" | "xl";
    /** The semantic color used for the background, icon and border of the current theme. The `modern` and `modern-neue` themes are only styled for `gray`. */
    color: "brand" | "gray" | "success" | "warning" | "error";
    /** The visual treatment of the icon container, from a subtle tinted circle to a solid, outlined or skeuomorphic surface. */
    theme?: "light" | "gradient" | "dark" | "outline" | "modern" | "modern-neue";
}

export const FeaturedIcon = (props: FeaturedIconProps) => {
    const { size = "sm", theme: variant = "light", color = "brand", icon: Icon, ...otherProps } = props;

    return (
        <div
            {...otherProps}
            data-featured-icon
            className={cx(
                "relative flex shrink-0 items-center justify-center",

                iconsSizes[size],
                styles[variant].base,
                styles[variant].sizes[size],
                styles[variant].colors[color],

                props.className,
            )}
        >
            {isReactComponent(Icon) && <Icon data-icon className="z-1" />}
            {isValidElement(Icon) && <div className="z-1">{Icon}</div>}

            {props.children}
        </div>
    );
};
