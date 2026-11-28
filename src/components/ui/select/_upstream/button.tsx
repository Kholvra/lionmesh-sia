/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/buttons/button.tsx
 * Docs: https://untitledui.com/react/components/buttons
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ./cx, `@/utils/is-react-component` →
 *   ./is-react-component; all Untitled UI semantic colors → --brand-*,
 *   --status-*, --text-*, --bg-*, --border-* tokens (darkened hover states use
 *   color-mix against those tokens where no hover token exists); spacing/sizes
 *   → --space-*; radii → --radius-*; shadows (incl. shadow-xs-skeuomorphic) → --shadow-sm; text sizes →
 *   --font-size-* / --line-height-* pairs; duration-100 → --motion-fast;
 *   `transition-inherit-all` (Untitled UI utility, unavailable) →
 *   `[transition:inherit]`. Raw stroke widths and `p-0!` are unchanged.
 *   No icon imports to swap (icons are props).
 *   ring-1 → ring-[length:var(--border-width-default)], outline-2 → outline-[length:var(--focus-ring-width)].
 */
"use client";

import type { FC, ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import type { ButtonProps as AriaButtonProps, LinkProps as AriaLinkProps } from "react-aria-components";
import { Button as AriaButton, Link as AriaLink } from "react-aria-components";
import { cx, sortCx } from "./cx";
import { isReactComponent } from "./is-react-component";

export const styles = sortCx({
    common: {
        root: [
            "group relative inline-flex h-max cursor-pointer items-center justify-center whitespace-nowrap outline-[color:var(--brand-500)] transition duration-[var(--motion-fast)] ease-linear before:absolute focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-offset-2",
            // When button is used within `InputGroup`
            "in-data-input-wrapper:shadow-[var(--shadow-sm)] in-data-input-wrapper:focus:!z-50 in-data-input-wrapper:in-data-leading:-mr-[calc(var(--space-1)/4)] in-data-input-wrapper:in-data-leading:rounded-r-none in-data-input-wrapper:in-data-leading:before:rounded-r-none in-data-input-wrapper:in-data-trailing:-ml-[calc(var(--space-1)/4)] in-data-input-wrapper:in-data-trailing:rounded-l-none in-data-input-wrapper:in-data-trailing:before:rounded-l-none",
            // Disabled styles
            "disabled:cursor-not-allowed disabled:opacity-50 in-data-input-wrapper:disabled:opacity-100",
            // Same as `icon` but for SSR icons that cannot be passed to the client as functions.
            "*:data-icon:pointer-events-none *:data-icon:size-[var(--space-5)] *:data-icon:shrink-0 *:data-icon:[transition:inherit]",
        ].join(" "),
        icon: "pointer-events-none size-[var(--space-5)] shrink-0 [transition:inherit]",
    },
    sizes: {
        xs: {
            root: [
                "gap-[var(--space-1)] rounded-[var(--radius-md)] px-[calc(var(--space-2)+var(--space-1)/2)] py-[calc(var(--space-1)*1.5)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] font-semibold before:rounded-[calc(var(--radius-md)-var(--space-1)/4)] data-icon-only:p-[var(--space-2)]",
                "in-data-input-wrapper:px-[calc(var(--space-3)+var(--space-1)/2)] in-data-input-wrapper:py-[calc(var(--space-2)+var(--space-1)/2)] in-data-input-wrapper:data-icon-only:p-[calc(var(--space-2)+var(--space-1)/2)]",
                "*:data-icon:size-[var(--space-4)] *:data-icon:stroke-[2.25px]",
            ].join(" "),
            linkRoot: "gap-[var(--space-1)] *:data-text:underline-offset-3",
        },
        sm: {
            root: [
                "gap-[var(--space-1)] rounded-[var(--radius-md)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] font-semibold before:rounded-[calc(var(--radius-md)-var(--space-1)/4)] data-icon-only:p-[var(--space-2)]",
                "in-data-input-wrapper:px-[calc(var(--space-3)+var(--space-1)/2)] in-data-input-wrapper:py-[calc(var(--space-2)+var(--space-1)/2)] in-data-input-wrapper:data-icon-only:p-[calc(var(--space-2)+var(--space-1)/2)]",
            ].join(" "),
            linkRoot: "gap-[var(--space-1)] *:data-text:underline-offset-3",
        },
        md: {
            root: [
                "gap-[var(--space-1)] rounded-[var(--radius-md)] px-[calc(var(--space-3)+var(--space-1)/2)] py-[calc(var(--space-2)+var(--space-1)/2)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] font-semibold before:rounded-[calc(var(--radius-md)-var(--space-1)/4)] data-icon-only:p-[calc(var(--space-2)+var(--space-1)/2)]",
                "in-data-input-wrapper:gap-[calc(var(--space-1)*1.5)] in-data-input-wrapper:px-[var(--space-4)] in-data-input-wrapper:text-[length:var(--font-size-body)] in-data-input-wrapper:leading-[var(--line-height-body)] in-data-input-wrapper:data-icon-only:p-[var(--space-3)]",
            ].join(" "),
            linkRoot: "gap-[var(--space-1)] *:data-text:underline-offset-4",
        },
        lg: {
            root: "gap-[calc(var(--space-1)*1.5)] rounded-[var(--radius-md)] px-[var(--space-4)] py-[calc(var(--space-2)+var(--space-1)/2)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] font-semibold before:rounded-[calc(var(--radius-md)-var(--space-1)/4)] data-icon-only:p-[var(--space-3)]",
            linkRoot: "gap-[calc(var(--space-1)*1.5)] *:data-text:underline-offset-4",
        },
        xl: {
            root: "gap-[calc(var(--space-1)*1.5)] rounded-[var(--radius-md)] px-[calc(var(--space-4)+var(--space-1)/2)] py-[var(--space-3)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] font-semibold before:rounded-[calc(var(--radius-md)-var(--space-1)/4)] data-icon-only:p-[calc(var(--space-3)+var(--space-1)/2)]",
            linkRoot: "gap-[calc(var(--space-1)*1.5)] *:data-text:underline-offset-4",
        },
    },

    colors: {
        primary: {
            root: [
                "bg-[var(--brand-500)] text-[color:var(--text-on-brand)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-transparent ring-inset hover:bg-[var(--brand-700)] data-loading:bg-[var(--brand-700)]",
                // Inner border gradient
                "before:absolute before:inset-[calc(var(--space-1)/4)] before:border before:border-[color:var(--text-on-brand)]/12 before:mask-b-from-0%",
                // Icon styles
                "*:data-icon:text-[color:var(--text-on-brand)]/60 hover:*:data-icon:text-[color:var(--text-on-brand)]/70",
            ].join(" "),
        },
        secondary: {
            root: [
                "bg-[var(--bg-surface)] text-[color:var(--text-secondary)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--border-input)] ring-inset hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)] data-loading:bg-[var(--bg-subtle)]",
                // Icon styles
                "*:data-icon:text-[color:var(--text-muted)] hover:*:data-icon:text-[color:var(--text-primary)]",
            ].join(" "),
        },
        tertiary: {
            root: [
                "text-[color:var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)] data-loading:bg-[var(--bg-subtle)]",
                // Icon styles
                "*:data-icon:text-[color:var(--text-muted)] hover:*:data-icon:text-[color:var(--text-primary)]",
            ].join(" "),
        },
        "link-color": {
            root: [
                "justify-normal rounded-[var(--radius-sm)] p-0! text-[color:var(--brand-700)] hover:text-[color:var(--brand-600)]",
                // Inner text underline
                "*:data-text:underline *:data-text:decoration-transparent hover:*:data-text:decoration-[color:var(--brand-700)]",
                // Icon styles
                "*:data-icon:text-[color:var(--brand-700)] hover:*:data-icon:text-[color:var(--brand-600)]",
            ].join(" "),
        },
        "link-gray": {
            root: [
                "justify-normal rounded-[var(--radius-sm)] p-0! text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]",
                // Inner text underline
                "*:data-text:underline *:data-text:decoration-transparent hover:*:data-text:decoration-[color:var(--text-muted)]",
                // Icon styles
                "*:data-icon:text-[color:var(--text-muted)] hover:*:data-icon:text-[color:var(--text-primary)]",
            ].join(" "),
        },
        "primary-destructive": {
            root: [
                "bg-[var(--status-danger-text)] text-[color:var(--text-on-brand)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-transparent outline-[color:var(--status-danger-text)] ring-inset hover:bg-[color-mix(in_srgb,var(--status-danger-text)_85%,black)] data-loading:bg-[color-mix(in_srgb,var(--status-danger-text)_85%,black)]",
                // Inner border gradient
                "before:absolute before:inset-[calc(var(--space-1)/4)] before:border before:border-[color:var(--text-on-brand)]/12 before:mask-b-from-0%",
                // Icon styles
                "*:data-icon:text-[color:var(--text-on-brand)]/60 hover:*:data-icon:text-[color:var(--text-on-brand)]/70",
            ].join(" "),
        },
        "secondary-destructive": {
            root: [
                "bg-[var(--bg-surface)] text-[color:var(--status-danger-text)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--status-danger-bg)] outline-[color:var(--status-danger-text)] ring-inset hover:bg-[var(--status-danger-bg)] hover:text-[color:color-mix(in_srgb,var(--status-danger-text)_85%,black)] data-loading:bg-[var(--status-danger-bg)]",
                // Icon styles
                "*:data-icon:text-[color:var(--status-danger-text)] hover:*:data-icon:text-[color:color-mix(in_srgb,var(--status-danger-text)_85%,black)]",
            ].join(" "),
        },
        "tertiary-destructive": {
            root: [
                "text-[color:var(--status-danger-text)] outline-[color:var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] hover:text-[color:color-mix(in_srgb,var(--status-danger-text)_85%,black)] data-loading:bg-[var(--status-danger-bg)]",
                // Icon styles
                "*:data-icon:text-[color:var(--status-danger-text)] hover:*:data-icon:text-[color:color-mix(in_srgb,var(--status-danger-text)_85%,black)]",
            ].join(" "),
        },
        "link-destructive": {
            root: [
                "justify-normal rounded-[var(--radius-sm)] p-0! text-[color:var(--status-danger-text)] outline-[color:var(--status-danger-text)] hover:text-[color:color-mix(in_srgb,var(--status-danger-text)_85%,black)]",
                // Inner text underline
                "*:data-text:underline *:data-text:decoration-transparent *:data-text:underline-offset-2 hover:*:data-text:decoration-current",
                // Icon styles
                "*:data-icon:text-[color:var(--status-danger-text)] hover:*:data-icon:text-[color:color-mix(in_srgb,var(--status-danger-text)_85%,black)]",
            ].join(" "),
        },
    },
});

/**
 * Common props shared between button and anchor variants
 */
export interface CommonProps {
    /** Disables the button and shows a disabled state */
    isDisabled?: boolean;
    /** Shows a loading spinner and disables the button */
    isLoading?: boolean;
    /** The size variant of the button */
    size?: keyof typeof styles.sizes;
    /** The color variant of the button */
    color?: keyof typeof styles.colors;
    /** Icon component or element to show before the text */
    iconLeading?: FC<{ className?: string }> | ReactNode;
    /** Icon component or element to show after the text */
    iconTrailing?: FC<{ className?: string }> | ReactNode;
    /** Removes horizontal padding from the text content */
    noTextPadding?: boolean;
    /** When true, keeps the text visible during loading state */
    showTextWhileLoading?: boolean;

    /** The button label. Omitting it while passing an icon renders a square, icon-only button. */
    children?: ReactNode;
    /** The class name applied to the button. */
    className?: string;
}

/**
 * Props for the button variant (non-link)
 */
export interface ButtonProps extends CommonProps, Omit<AriaButtonProps, "children" | "className"> {}
/**
 * Props for the link variant (anchor tag)
 */
interface LinkProps extends CommonProps, Omit<AriaLinkProps, "children" | "className"> {
    href: NonNullable<AriaLinkProps["href"]>;
}

/** Union type of button and link props */
export type Props = ButtonProps | LinkProps;

export const Button: {
    (props: LinkProps): ReactElement<LinkProps>;
    (props: ButtonProps): ReactElement<ButtonProps>;
} = ({
    size = "sm",
    color = "primary",
    children,
    className,
    noTextPadding,
    iconLeading: IconLeading,
    iconTrailing: IconTrailing,
    isDisabled: disabled,
    isLoading: loading,
    showTextWhileLoading,
    ...props
}) => {
    const href = "href" in props ? props.href : undefined;

    const isIcon = (IconLeading || IconTrailing) && !children;
    const isLinkType = ["link-gray", "link-color", "link-destructive"].includes(color);

    noTextPadding = isLinkType || noTextPadding;

    const commonChildren = (
        <>
            {/* Leading icon */}
            {isValidElement(IconLeading) && IconLeading}
            {isReactComponent(IconLeading) && <IconLeading data-icon="leading" className={styles.common.icon} />}

            {loading && (
                <svg
                    fill="none"
                    data-icon="loading"
                    viewBox="0 0 20 20"
                    className={cx(styles.common.icon, !showTextWhileLoading && "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2")}
                >
                    {/* Background circle */}
                    <circle className="stroke-current opacity-30" cx="10" cy="10" r="8" fill="none" strokeWidth="2" />
                    {/* Spinning circle */}
                    <circle
                        className="origin-center animate-spin stroke-current"
                        cx="10"
                        cy="10"
                        r="8"
                        fill="none"
                        strokeWidth="2"
                        strokeDasharray="12.5 50"
                        strokeLinecap="round"
                    />
                </svg>
            )}

            {children && (
                <span data-text className={cx("[transition:inherit]", !noTextPadding && "px-[calc(var(--space-1)/2)]")}>
                    {children}
                </span>
            )}

            {/* Trailing icon */}
            {isValidElement(IconTrailing) && IconTrailing}
            {isReactComponent(IconTrailing) && <IconTrailing data-icon="trailing" className={styles.common.icon} />}
        </>
    );

    const commonProps = {
        "data-loading": loading ? true : undefined,
        "data-icon-only": isIcon ? true : undefined,
        ...props,
        isDisabled: disabled,
        className: cx(
            styles.common.root,
            styles.sizes[size].root,
            styles.colors[color].root,
            isLinkType && styles.sizes[size].linkRoot,
            (loading || (href && (disabled || loading))) && "pointer-events-none",
            // If in `loading` state, hide everything except the loading icon (and text if `showTextWhileLoading` is true).
            loading && (showTextWhileLoading ? "[&>*:not([data-icon=loading]):not([data-text])]:hidden" : "[&>*:not([data-icon=loading])]:invisible"),
            className,
        ),
        children: commonChildren,
    };

    if ("href" in commonProps) {
        return <AriaLink {...commonProps} href={disabled ? undefined : href} />;
    }

    return <AriaButton {...commonProps} type={commonProps.type || "button"} isPending={loading} />;
};
