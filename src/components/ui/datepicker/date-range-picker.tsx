/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/date-range-picker.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/date-range-picker.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: react-aria-components DateRangePicker/Group/Popover/Dialog, useControlledState and
 *   useBreakpoint are replaced by local controlled state + @base-ui/react Popover; @untitledui/icons
 *   -> lucide-react, cx -> inline assembly, useDateFormatter -> Intl with SIA locale/time zone.
 *   All colors/spacing/radius/typography/motion/shadow values are rewired to our tokens; the nine
 *   English preset labels plus Cancel/Apply/"Select dates" are Indonesian (./labels).
 */

"use client";

import { useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import type { CalendarDate } from "@internationalized/date";
import { CalendarDays } from "lucide-react";

import {
  createRangePresets,
  RangeCalendar,
} from "./range-calendar";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatDateLabel,
} from "./date-utils";
import type { DateRange } from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";
import type { DatePickerSize } from "./date-picker";

export interface DateRangePickerProps {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (value: DateRange | null) => void;
  /** Called with the draft range when "Terapkan" is pressed. */
  onApply?: (value: DateRange | null) => void;
  /** Reverts the draft to the range at open time when "Batal" is pressed. */
  onCancel?: () => void;
  minValue?: CalendarDate | null;
  maxValue?: CalendarDate | null;
  highlightedDates?: readonly CalendarDate[];
  size?: DatePickerSize;
  visibleMonths?: 1 | 2;
  showPresets?: boolean;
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
  "transition-colors duration-[var(--motion-fast)] hover:bg-[var(--brand-600)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
].join(" ");

export function DateRangePicker({
  value: valueProp,
  defaultValue,
  onChange,
  onApply,
  onCancel,
  minValue,
  maxValue,
  highlightedDates,
  size = "sm",
  visibleMonths = 1,
  showPresets = true,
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
}: DateRangePickerProps) {
  const labels = { ...DATE_PICKER_LABELS_ID, ...labelOverrides };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | null>(
    valueProp ?? defaultValue ?? null,
  );
  const committed = useRef<DateRange | null>(draft);
  const presets = createRangePresets(timeZone, labels);
  const triggerLabel = draft
    ? `${formatDateLabel(draft.start, locale, timeZone)} – ${formatDateLabel(draft.end, locale, timeZone)}`
    : labels.selectDates;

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
        aria-label={ariaLabel ?? labels.dateRange}
        aria-labelledby={ariaLabelledBy}
        aria-required={isRequired || undefined}
        className={`${TRIGGER_CLASS} ${TRIGGER_SIZE_CLASS[size]} ${className ?? ""}`}
        disabled={isDisabled}
        id={id}
        type="button"
      >
        <CalendarDays aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
        <span>{triggerLabel}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" side="bottom">
          <Popover.Popup
            aria-label={labels.dateRange}
            className="animate-fade-in z-50 mt-[var(--space-2)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] focus:outline-none"
            role="dialog"
          >
            <RangeCalendar
              highlightedDates={highlightedDates}
              isDisabled={isDisabled}
              labels={labels}
              locale={locale}
              maxValue={maxValue}
              minValue={minValue}
              onChange={(next) => {
                setDraft(next);
                onChange?.(next);
              }}
              presets={showPresets ? presets : undefined}
              timeZone={timeZone}
              value={draft}
              visibleMonths={visibleMonths}
            />
            <div className="flex justify-end gap-[var(--space-3)] border-t border-[var(--border-subtle)] p-[var(--space-4)]">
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
