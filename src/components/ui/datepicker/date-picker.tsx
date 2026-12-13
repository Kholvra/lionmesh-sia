/*
 * Provenance: adopted from Untitled UI React (free, MIT), components/application/date-picker/date-picker.tsx
 * URL: https://github.com/untitleduico/react/blob/main/components/application/date-picker/date-picker.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Vanilla rule (2026-11-29): upstream sizes, spacing, radius, typography, shadow and motion stay
 *   verbatim; only colors map to our globals.css v2 tokens, with upstream's focus-ring recipe
 *   recolored. RAC DatePicker/Group/Popover/Dialog and @react-stately/utils become local state plus
 *   @base-ui/react Popover, @untitledui/icons becomes lucide-react, useDateFormatter becomes Intl,
 *   and labels are Indonesian (./labels). The ISO adapter lives in ./adapter.tsx.
 * Changed (2026-12-07): closing the popover without "Terapkan" commits the draft through
 *   transitionDatePicker(), so the trigger label and the hidden ISO input never disagree.
 */

"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import type { CalendarDate } from "@internationalized/date";
import { CalendarDays } from "lucide-react";

import { Calendar } from "./calendar";
import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatDateLabel,
  todayInZone,
  transitionDatePicker,
} from "./date-utils";
import type { PickerEvent, PickerSelection } from "./date-utils";
import { DATE_PICKER_LABELS_ID } from "./labels";
import type { DatePickerLabels } from "./labels";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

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
  sm: "gap-1 rounded-lg px-3 py-2 text-sm font-semibold",
  md: "gap-1 rounded-lg px-3.5 py-2.5 text-sm font-semibold",
  lg: "gap-1.5 rounded-lg px-4 py-2.5 text-base font-semibold",
};

const TRIGGER_CLASS = [
  "group relative inline-flex h-max cursor-pointer items-center justify-center whitespace-nowrap",
  "bg-[var(--bg-surface)] text-[color:var(--text-secondary)] shadow-[var(--shadow-sm)]",
  "ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear",
  "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2",
  "aria-invalid:ring-[color:var(--status-danger-text)] aria-invalid:outline-[color:var(--status-danger-text)] aria-invalid:focus:ring-2 aria-invalid:focus:ring-[color:var(--status-danger-text)]",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const SECONDARY_BUTTON_CLASS = [
  "group relative inline-flex h-max cursor-pointer items-center justify-center gap-1 rounded-lg px-3.5 py-2.5",
  "bg-[var(--bg-surface)] text-sm font-semibold text-[color:var(--text-secondary)]",
  "shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--border-subtle)] ring-inset",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear",
  "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const PRIMARY_BUTTON_CLASS = [
  "group relative inline-flex h-max cursor-pointer items-center justify-center gap-1 rounded-lg px-3.5 py-2.5",
  "bg-[var(--brand-500)] text-sm font-semibold text-[color:var(--text-on-brand)]",
  "shadow-[var(--shadow-sm)] ring-1 ring-[color:var(--bg-surface)] ring-inset",
  "outline-[color:var(--brand-500)] transition duration-100 ease-linear hover:bg-[color-mix(in_srgb,var(--brand-500)_90%,transparent)]",
  "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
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
  const [selection, setSelection] = useState<PickerSelection>(() => {
    const initial = valueProp ?? defaultValue ?? null;
    return { draft: initial, committed: initial };
  });
  const highlighted = highlightedDates ?? [todayInZone(timeZone)];

  function applyEvent(event: PickerEvent) {
    const next = transitionDatePicker(event, selection, valueProp ?? null);
    setSelection({ draft: next.draft, committed: next.committed });
    if (next.emit !== undefined) onChange?.(next.emit);
  }

  function handleOpenChange(nextOpen: boolean) {
    applyEvent(nextOpen ? "open" : "dismiss");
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
        className={cn(TRIGGER_CLASS, TRIGGER_SIZE_CLASS[size], className)}
        disabled={isDisabled}
        id={id}
        type="button"
      >
        <CalendarDays aria-hidden="true" className="size-5" />
        <span>{selection.draft ? formatDateLabel(selection.draft, locale, timeZone) : labels.selectDate}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" className="z-[60]" side="bottom">
          <Popover.Popup
            aria-label={labels.calendar}
            className="animate-fade-in z-[60] mt-2 origin-(--trigger-anchor-point) will-change-transform rounded-2xl bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] ring-1 ring-[color:var(--border-subtle)] focus:outline-hidden"
            role="dialog"
          >
            <div className="px-6 py-5">
              <Calendar
                highlightedDates={highlighted}
                isDisabled={isDisabled}
                isInvalid={isInvalid}
                labels={labels}
                locale={locale}
                maxValue={maxValue}
                onChange={(next) =>
                  setSelection((previous) => ({ ...previous, draft: next }))
                }
                timeZone={timeZone}
                value={selection.draft}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-[color:var(--border-subtle)] p-4">
              <button
                className={SECONDARY_BUTTON_CLASS}
                type="button"
                onClick={() => {
                  applyEvent("cancel");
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
                  applyEvent("apply");
                  onApply?.(selection.draft);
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
