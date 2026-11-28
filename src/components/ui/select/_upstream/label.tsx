/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/input/label.tsx
 * Docs: https://untitledui.com/react/components/input
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ./cx; CLI tooltip path → ./tooltip; icon swap
 *   HelpCircle → CircleHelp (lucide-react, same question-mark help glyph);
 *   brand/error/quaternary text → --brand-700 / --status-danger-text /
 *   --text-muted tokens; size-4 → --space-4; duration-200 → --motion-entrance.
 */
"use client";

import type { ReactNode, Ref } from "react";
import { CircleHelp } from "lucide-react";
import type { LabelProps as AriaLabelProps } from "react-aria-components";
import { Label as AriaLabel } from "react-aria-components";
import { Tooltip, TooltipTrigger } from "./tooltip";
import { cx } from "./cx";

interface LabelProps extends AriaLabelProps {
    /** The label text, rendered before the required asterisk and the tooltip trigger. */
    children: ReactNode;
    /** Whether the required asterisk is tinted with the error color. When left undefined, it follows the invalid state of the surrounding field instead. */
    isInvalid?: boolean;
    /** Whether the required asterisk is shown. When left undefined, it appears only if the surrounding field is marked required. */
    isRequired?: boolean;
    /** Title text for a help tooltip. Setting it renders a help icon after the label that stays interactive even when the field is disabled. */
    tooltip?: string;
    /** Supporting text shown under the tooltip title. Only rendered when `tooltip` is set. */
    tooltipDescription?: string;
    /** Ref to the underlying label element. */
    ref?: Ref<HTMLLabelElement>;
}

export const Label = ({ isInvalid, isRequired, tooltip, tooltipDescription, className, ...props }: LabelProps) => {
    return (
        <AriaLabel
            // Used for conditionally hiding/showing the label element via CSS:
            // <Input label="Visible only on mobile" className="lg:**:data-label:hidden" />
            // or
            // <Input label="Visible only on mobile" className="lg:label:hidden" />
            data-label="true"
            {...props}
            className={cx("flex cursor-default items-center gap-[calc(var(--space-1)/2)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] font-medium text-[color:var(--text-secondary)]", className)}
        >
            {props.children}

            <span
                className={cx(
                    "hidden text-[color:var(--brand-700)]",
                    isRequired && "block",
                    typeof isRequired === "undefined" && "group-required:block",

                    isInvalid && "text-[color:var(--status-danger-text)]",
                    typeof isInvalid === "undefined" && "group-invalid:text-[color:var(--status-danger-text)]",
                )}
            >
                *
            </span>

            {tooltip && (
                <Tooltip title={tooltip} description={tooltipDescription} placement="top">
                    <TooltipTrigger
                        // Fields like Select and ComboBox pass their trigger props (id, aria-haspopup, onPress)
                        // to every button inside them. `slot={null}` opts out, so the help icon doesn't become
                        // a second dropdown trigger.
                        slot={null}
                        // `TooltipTrigger` inherits the disabled state from the parent form field
                        // but we don't that. We want the tooltip be enabled even if the parent
                        // field is disabled.
                        isDisabled={false}
                        className="cursor-pointer text-[color:var(--text-muted)] transition duration-[var(--motion-entrance)] hover:text-[color:var(--text-primary)] focus:text-[color:var(--text-primary)]"
                    >
                        <CircleHelp className="size-[var(--space-4)]" />
                    </TooltipTrigger>
                </Tooltip>
            )}
        </AriaLabel>
    );
};

Label.displayName = "Label";
