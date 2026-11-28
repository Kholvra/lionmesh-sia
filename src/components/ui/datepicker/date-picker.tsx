/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/date-picker.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/date-picker.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: react-aria-components DatePicker/Group/Popover/Dialog and @react-stately/utils are replaced
 *   by local controlled state + @base-ui/react Popover; @untitledui/icons -> lucide-react; cx ->
 *   inline class assembly; useDateFormatter -> Intl with the SIA locale/time zone. Every color,
 *   spacing, radius, typography, shadow and motion value is rewired to our tokens; "Select date",
 *   "Cancel" and "Apply" are Indonesian (./labels). The ISO adapter lives in ./adapter.tsx.
 */

"use client";

import { useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import type { CalendarDate } from "@internationalized/date";
import { CalendarDays } from "lucide-react";

import { Calendar } from "./calendar";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatDateLabel,
  todayInZone,
} from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";

export type DatePickerSize = "sm" | "md" | "lg";

export interface DatePickerProps {
  value?: CalendarDate | null;
  defaultValue?: CalendarDate | null;
  onChange?: (value: CalendarDate | null) => void;
  /** Called with the draft value when "Terapkan" is pressed. */
  onApply?: (value: CalendarDate | null) => void;
  /** Reverts the draft to the value at open time when "Batal" is pressed. */
  onCancel?: () => void;
  minValue?: CalendarDate | null;
  maxValue?: CalendarDate | null;
  highlightedDates?: readonly CalendarDate[];
  size?: DatePickerSize;
  isDisabled?: boolean;
  isInvalid?: boolean;
  isRequired?: boolean;
  locale?: string;
  timeZone?: string;
  labels?: Partial<DatePickerLabels>;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
}

const TRIGGER_SIZE_CLASS: Record<DatePickerSize, string> = {
  sm: "h-[var(--button-sm-height)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
  md: "h-[var(--control-height)] px-[var(--space-3)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
  lg: "h-[var(--button-lg-height)] px-[var(--space-4)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
};

const TRIGGER_CLASS = [
  "inline-flex items-center gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[length:var(--border-width-default)]",
  "border-[var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)]",
  "transition-colors duration-[var(--motion-fast)] hover:bg-[var(--bg-subtle)]",
  "focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "aria-invalid:border-[var(--status-danger-text)] aria-invalid:ring-[length:var(--focus-ring-width)] aria-invalid:ring-[var(--status-danger-bg)]",
  "disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--text-muted)]",
].join(" ");

const SECONDARY_BUTTON_CLASS = [
  "h-[var(--control-height)] rounded-[var(--radius-md)] border border-[length:var(--border-width-default)] border-[var(--border-input)]",
  "bg-[var(--bg-surface)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] font-medium text-[color:var(--text-primary)]",
  "transition-colors duration-[var(--motion-fast)] hover:bg-[var(--bg-subtle)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
].join(" ");

const PRIMARY_BUTTON_CLASS = [
  "h-[var(--control-height)] rounded-[var(--radius-md)] bg-[var(--brand-500)] px-[var(--space-3)]",
  "text-[length:var(--font-size-body-sm)] font-semibold text-[color:var(--text-on-brand-pressed)]",
  "transition-colors duration-[var(--motion-fast)] hover:bg-[var(--brand-700)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
].join(" ");

export function DatePicker({
  value: valueProp,
  defaultValue,
  onChange,
  onApply,
  onCancel,
  minValue,
  maxValue,
  highlightedDates,
  size = "sm",
  isDisabled = false,
  isInvalid = false,
  isRequired = false,
  locale = DEFAULT_LOCALE,
  timeZone = DEFAULT_TIME_ZONE,
  labels: labelOverrides,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  className,
}: DatePickerProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CalendarDate | null>(
    valueProp ?? defaultValue ?? null,
  );
  const committed = useRef<CalendarDate | null>(draft);
  const highlighted = highlightedDates ?? [todayInZone(timeZone)];

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      committed.current = valueProp ?? draft;
      setDraft(committed.current);
    }
    setOpen(nextOpen);
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        aria-describedby={ariaDescribedBy}
        aria-invalid={isInvalid}
        aria-label={ariaLabel ?? labels.selectDate}
        aria-labelledby={ariaLabelledBy}
        aria-required={isRequired || undefined}
        className={`${TRIGGER_CLASS} ${TRIGGER_SIZE_CLASS[size]} ${className ?? ""}`}
        disabled={isDisabled}
        id={id}
        type="button"
      >
        <CalendarDays aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
        <span>{draft ? formatDateLabel(draft, locale, timeZone) : labels.selectDate}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" side="bottom">
          <Popover.Popup
            aria-label={labels.calendar}
            className="animate-fade-in z-50 mt-[var(--space-2)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] focus:outline-none"
            role="dialog"
          >
            <div className="px-[var(--space-6)] py-[var(--space-5)]">
              <Calendar
                highlightedDates={highlighted}
                isDisabled={isDisabled}
                isInvalid={isInvalid}
                labels={labels}
                locale={locale}
                maxValue={maxValue}
                onChange={setDraft}
                timeZone={timeZone}
                value={draft}
              />
            </div>
            <div className="grid grid-cols-2 gap-[var(--space-3)] border-t border-[var(--border-subtle)] p-[var(--space-4)]">
              <button
                className={SECONDARY_BUTTON_CLASS}
                type="button"
                onClick={() => {
                  onChange?.(committed.current);
                  setDraft(committed.current);
                  onCancel?.();
                  setOpen(false);
                }}
              >
                {labels.cancel}
              </button>
              <button
                className={PRIMARY_BUTTON_CLASS}
                type="button"
                onClick={() => {
                  onChange?.(draft);
                  onApply?.(draft);
                  setOpen(false);
                }}
              >
                {labels.apply}
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
