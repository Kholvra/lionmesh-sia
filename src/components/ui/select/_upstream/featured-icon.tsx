/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/foundations/featured-icon/featured-icon.tsx
 * Docs: https://untitledui.com/react/components/featured-icon
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ./cx, `@/utils/is-react-component` →
 *   ./is-react-component; all Untitled UI semantic backgrounds/text/borders →
 *   --brand-*, --status-*, --text-*, --bg-*, --border-* tokens; sizes/paddings
 *   → --space-*; radii → --radius-* (intermediate pixel radii use calc with
 *   radius tokens); shadow-xs-skeuomorphic → --shadow-sm; modern-neue raw
 *   multi-layer/rgba shadow → --shadow-md (no raw visual value remains);
 *   `z-1` → `z-[1]`; ring-1 → ring-[length:var(--border-width-default)],
 *   outline-2 → outline-[length:var(--focus-ring-width)].
 *   No icon imports to swap (icons are props).
 */
import type { FC, ReactNode, Ref } from "react";
import { isValidElement } from "react";
import { cx, sortCx } from "./cx";
import { isReactComponent } from "./is-react-component";

const iconsSizes = {
    sm: "*:data-icon:size-[var(--space-4)] *:data-icon:stroke-[2.25px]",
    md: "*:data-icon:size-[var(--space-5)]",
    lg: "*:data-icon:size-[var(--space-6)]",
    xl: "*:data-icon:size-[calc(var(--space-6)+var(--space-1))]",
};

const styles = sortCx({
    light: {
        base: "rounded-[var(--radius-full)]",
        sizes: {
            sm: "size-[var(--space-8)]",
            md: "size-[var(--space-10)]",
            lg: "size-[var(--space-12)]",
            xl: "size-[calc(var(--space-16)-var(--space-2))]",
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
        base: "rounded-[var(--radius-full)] text-[color:var(--text-on-brand)] before:absolute before:inset-0 before:size-full before:rounded-[var(--radius-full)] before:border before:mask-b-from-0% after:absolute after:block after:rounded-[var(--radius-full)]",
        sizes: {
            sm: "size-[var(--space-8)] after:size-[var(--space-6)] *:data-icon:size-[var(--space-4)]",
            md: "size-[var(--space-10)] after:size-[calc(var(--space-6)+var(--space-1))] *:data-icon:size-[var(--space-4)]",
            lg: "size-[var(--space-12)] after:size-[var(--space-8)] *:data-icon:size-[var(--space-5)]",
            xl: "size-[calc(var(--space-16)-var(--space-2))] after:size-[var(--space-10)] *:data-icon:size-[var(--space-5)]",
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
        base: "text-[color:var(--text-on-brand)] shadow-[var(--shadow-sm)] before:absolute before:inset-[calc(var(--space-1)/4)] before:border before:border-[color:var(--text-on-brand)]/12 before:mask-b-from-0%",
        sizes: {
            sm: "size-[var(--space-8)] rounded-[var(--radius-sm)] before:rounded-[calc(var(--radius-sm)+var(--space-1)/4)]",
            md: "size-[var(--space-10)] rounded-[var(--radius-md)] before:rounded-[calc(var(--radius-md)-var(--space-1)/4)]",
            lg: "size-[var(--space-12)] rounded-[calc(var(--radius-md)+var(--space-1)/2)] before:rounded-[calc(var(--radius-md)+var(--space-1)*0.75)]",
            xl: "size-[calc(var(--space-16)-var(--space-2))] rounded-[var(--radius-lg)] before:rounded-[calc(var(--radius-lg)-var(--space-1)/4)]",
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
        base: "bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--border-input)] ring-inset",
        sizes: {
            sm: "size-[var(--space-8)] rounded-[var(--radius-sm)]",
            md: "size-[var(--space-10)] rounded-[var(--radius-md)]",
            lg: "size-[var(--space-12)] rounded-[calc(var(--radius-md)+var(--space-1)/2)]",
            xl: "size-[calc(var(--space-16)-var(--space-2))] rounded-[var(--radius-lg)]",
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
            "bg-[var(--bg-subtle)] ring-[length:var(--border-width-default)] ring-inset before:absolute before:inset-[var(--space-1)]",
            // Shadow
            "before:shadow-[var(--shadow-md)] before:ring-[length:var(--border-width-default)] before:ring-[color:var(--border-subtle)]",
        ].join(" "),
        sizes: {
            sm: "size-[var(--space-8)] rounded-[var(--radius-md)] before:rounded-[var(--radius-sm)]",
            md: "size-[var(--space-10)] rounded-[calc(var(--radius-md)+var(--space-1)/2)] before:rounded-[calc(var(--radius-sm)+var(--space-1)/2)]",
            lg: "size-[var(--space-12)] rounded-[var(--radius-lg)] before:rounded-[var(--radius-md)]",
            xl: "size-[calc(var(--space-16)-var(--space-2))] rounded-[calc(var(--radius-lg)+var(--space-1)/2)] before:rounded-[calc(var(--radius-md)+var(--space-1)/2)]",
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
        base: "before:absolute before:rounded-[var(--radius-full)] before:border-2 after:absolute after:rounded-[var(--radius-full)] after:border-2",
        sizes: {
            sm: "size-[var(--space-4)] before:size-[var(--space-6)] after:size-[calc(var(--space-8)+var(--space-1)/2)]",
            md: "size-[var(--space-5)] before:size-[calc(var(--space-6)+var(--space-1))] after:size-[calc(var(--space-8)+var(--space-1)*1.5)]",
            lg: "size-[var(--space-6)] before:size-[var(--space-8)] after:size-[calc(var(--space-10)+var(--space-1)/2)]",
            xl: "size-[calc(var(--space-6)+var(--space-1))] before:size-[calc(var(--space-8)+var(--space-1))] after:size-[calc(var(--space-10)+var(--space-2)+var(--space-1)/2)]",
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
            {isReactComponent(Icon) && <Icon data-icon className="z-[1]" />}
            {isValidElement(Icon) && <div className="z-[1]">{Icon}</div>}

            {props.children}
        </div>
    );
};
