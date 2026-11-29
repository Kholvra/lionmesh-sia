"use client";

/*
 * Provenance: Untitled UI React — dropdown primitives and examples (vanilla adoption)
 *   https://github.com/untitleduico/react/tree/main/components/base/dropdown
 *   https://untitledui.com/react/components/dropdowns
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28; vanilla-ized: 2026-11-29.
 * Changes from source (locked rule: upstream structure/behavior/props/spacing-px/radius/shadow/
 * motion verbatim; ONLY color values rewired to the v2 tokens in src/app/globals.css):
 *   - Foundation stays on the installed @base-ui/react v1.9 Menu primitives (no RAC re-platform):
 *     Menu.Root/Trigger/Portal/Positioner/Popup/List/Group/GroupLabel/Item/CheckboxItem/
 *     RadioGroup/RadioItem/SubmenuRoot/SubmenuTrigger/FilterProvider/Input/Empty and Separator.
 *     Untitled UI's Root/Popover/Menu/Section/SectionHeader/Item/Separator/DotsButton names are
 *     preserved; Trigger/Filter/SearchInput/Empty/CheckboxItem/RadioGroup/RadioItem/Submenu and
 *     SubmenuTrigger expose the features the installed library ships.
 *   - @untitledui/icons → lucide-react (Check, ChevronRight, EllipsisVertical, Search).
 *   - Untitled UI's checkbox/radio/toggle base components are not adopted here; the inline
 *     indicators keep upstream sizes/geometry with our color tokens.
 *   - Upstream `selectionMode`/`selectedKeys` is not ported (use CheckboxItem/RadioGroup/RadioItem).
 *     Upstream `placement` is expressed as Base UI `side` + `align`; `sideOffset` stays as a compat
 *     prop with upstream's default of 0. Default popover width is upstream's `w-62` (248px) and
 *     callers can override it with `className` (upstream examples use w-54/w-60/w-50).
 *   - `danger` item variant (status-danger tokens) is kept for the row-action recipe.
 *   - `animate-in`/`animate-out` (tailwindcss-animate, not installed) are expressed with Base UI
 *     starting/ending-style transitions using the same upstream durations/easings and 2px slide.
 */

import type { ComponentProps, ComponentType, ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import type {
  MenuCheckboxItemProps,
  MenuCheckboxItemState,
  MenuEmptyProps,
  MenuGroupLabelProps,
  MenuGroupProps,
  MenuInputProps,
  MenuItemProps,
  MenuItemState,
  MenuListProps,
  MenuPopupState,
  MenuPositionerProps,
  MenuRadioGroupProps,
  MenuRadioItemProps,
  MenuRadioItemState,
  MenuSubmenuTriggerProps,
  MenuSubmenuTriggerState,
} from "@base-ui/react/menu";
import { Separator as BaseSeparator } from "@base-ui/react/separator";
import type { SeparatorProps } from "@base-ui/react/separator";
import { Check, ChevronRight, EllipsisVertical, Search } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

type ClassName<State> = string | ((state: State) => string | undefined) | undefined;
type ItemIcon = ComponentType<{ className?: string }>;

function cx(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

function withClass<State>(base: string, className?: ClassName<State>) {
  return (state: State) => cx(base, typeof className === "function" ? className(state) : className);
}

/* Upstream DropdownItem: outer AriaMenuItem + inner div (px-1.5 py-px / px-2.5 py-2). */
const ITEM_ROOT_BASE = "group block cursor-pointer px-1.5 py-px outline-hidden";
const ITEM_INNER_BASE = [
  "relative flex items-center rounded-md px-2.5 py-2 outline-[color:var(--brand-500)]",
  "transition duration-100 ease-linear",
].join(" ");
const ITEM_HOVER = [
  "group-not-data-[disabled]:group-hover:bg-[var(--bg-subtle)]",
  "group-data-[highlighted]:bg-[var(--bg-subtle)]",
  "group-data-[variant=danger]:group-hover:bg-[var(--status-danger-bg)]",
  "group-data-[variant=danger]:group-data-[highlighted]:bg-[var(--status-danger-bg)]",
].join(" ");
const ITEM_FOCUS = "group-focus-visible:outline-2 group-focus-visible:-outline-offset-2";
const ITEM_ICON = [
  "mr-2 size-4 shrink-0 stroke-[2.25px] text-[color:var(--text-muted)]",
  "group-data-[variant=danger]:text-[color:var(--status-danger-text)]",
].join(" ");
const ITEM_LABEL = [
  "grow truncate text-sm font-semibold text-[color:var(--text-secondary)]",
  "group-data-[highlighted]:text-[color:var(--text-primary)]",
  "group-data-[variant=danger]:text-[color:var(--status-danger-text)]",
].join(" ");
const ITEM_TRAILING = "ml-1 shrink-0 pr-1 text-xs font-medium text-[color:var(--text-muted)]";
const CHECKBOX_BASE = [
  "relative flex size-4 shrink-0 items-center justify-center rounded bg-[var(--bg-surface)]",
  "ring-1 ring-[color:var(--border-input)] ring-inset",
  "group-data-[checked]:bg-[var(--brand-500)] group-data-[checked]:ring-[color:var(--brand-500)]",
].join(" ");
const RADIO_BASE = [
  "flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)]",
  "ring-1 ring-[color:var(--border-input)] ring-inset",
  "group-data-[checked]:bg-[var(--brand-500)] group-data-[checked]:ring-[color:var(--brand-500)]",
].join(" ");

export type DropdownItemProps = Omit<MenuItemProps, "className"> & {
  /** Right-aligned hint such as a keyboard shortcut. */
  addon?: string;
  className?: ClassName<MenuItemState>;
  /** Uses status-danger tokens; intended for destructive row actions. */
  danger?: boolean;
  /** Icon component rendered before the label (lucide-react icons work directly). */
  icon?: ItemIcon;
};

function DropdownItem({ addon, children, className, danger = false, icon: Icon, label, ...props }: DropdownItemProps) {
  return (
    <Menu.Item
      {...props}
      className={(state) =>
        cx(
          ITEM_ROOT_BASE,
          state.disabled && "cursor-not-allowed opacity-50",
          typeof className === "function" ? className(state) : className,
        )
      }
      data-variant={danger ? "danger" : "default"}
      label={label}
    >
      <div className={cx(ITEM_INNER_BASE, ITEM_HOVER, ITEM_FOCUS)}>
        {Icon ? <Icon aria-hidden="true" className={ITEM_ICON} /> : null}
        <span className={ITEM_LABEL}>{children ?? label}</span>
        {addon ? <span className={ITEM_TRAILING}>{addon}</span> : null}
      </div>
    </Menu.Item>
  );
}

export type DropdownCheckboxItemProps = Omit<MenuCheckboxItemProps, "className"> & {
  className?: ClassName<MenuCheckboxItemState>;
  danger?: boolean;
};

function DropdownCheckboxItem({ children, className, danger = false, label, ...props }: DropdownCheckboxItemProps) {
  return (
    <Menu.CheckboxItem
      {...props}
      className={(state) =>
        cx(
          ITEM_ROOT_BASE,
          state.disabled && "cursor-not-allowed opacity-50",
          typeof className === "function" ? className(state) : className,
        )
      }
      data-variant={danger ? "danger" : "default"}
      label={label}
    >
      <div className={cx(ITEM_INNER_BASE, ITEM_HOVER, ITEM_FOCUS)}>
        <span aria-hidden="true" className={CHECKBOX_BASE}>
          <Check
            className="absolute h-3 w-2.5 text-[color:var(--text-on-brand)] opacity-0 group-data-[checked]:opacity-100 [transition:inherit]"
            strokeWidth={2.25}
          />
        </span>
        <span className={ITEM_LABEL}>{children ?? label}</span>
      </div>
    </Menu.CheckboxItem>
  );
}

export type DropdownRadioGroupProps = Omit<MenuRadioGroupProps, "className"> & { className?: string };

function DropdownRadioGroup({ className, ...props }: DropdownRadioGroupProps) {
  return <Menu.RadioGroup {...props} className={cx("py-1", className)} />;
}

export type DropdownRadioItemProps = Omit<MenuRadioItemProps, "className"> & {
  className?: ClassName<MenuRadioItemState>;
};

function DropdownRadioItem({ children, className, label, ...props }: DropdownRadioItemProps) {
  return (
    <Menu.RadioItem
      {...props}
      className={(state) =>
        cx(
          ITEM_ROOT_BASE,
          state.disabled && "cursor-not-allowed opacity-50",
          typeof className === "function" ? className(state) : className,
        )
      }
      label={label}
    >
      <div className={cx(ITEM_INNER_BASE, ITEM_HOVER, ITEM_FOCUS)}>
        <span aria-hidden="true" className={RADIO_BASE}>
          <span className="size-1.5 rounded-full bg-[var(--text-on-brand)] opacity-0 group-data-[checked]:opacity-100 [transition:inherit]" />
        </span>
        <span className={ITEM_LABEL}>{children ?? label}</span>
      </div>
    </Menu.RadioItem>
  );
}

export type DropdownSubmenuTriggerProps = Omit<MenuSubmenuTriggerProps, "className"> & {
  addon?: string;
  className?: ClassName<MenuSubmenuTriggerState>;
  icon?: ItemIcon;
};

function DropdownSubmenuTrigger({ addon, children, className, icon: Icon, label, ...props }: DropdownSubmenuTriggerProps) {
  return (
    <Menu.SubmenuTrigger {...props} className={withClass(ITEM_ROOT_BASE, className)} label={label}>
      <div className={cx(ITEM_INNER_BASE, ITEM_HOVER, ITEM_FOCUS, "pr-1.5")}>
        {Icon ? <Icon aria-hidden="true" className={ITEM_ICON} /> : null}
        <span className={ITEM_LABEL}>{children ?? label}</span>
        {addon ? <span className={ITEM_TRAILING}>{addon}</span> : null}
        <ChevronRight aria-hidden="true" className="ml-auto size-4 shrink-0 stroke-[2.25px] text-[color:var(--text-muted)]" />
      </div>
    </Menu.SubmenuTrigger>
  );
}

export type DropdownPopoverProps = {
  align?: MenuPositionerProps["align"];
  ariaLabel?: string;
  children?: ReactNode;
  className?: ClassName<MenuPopupState>;
  container?: ComponentProps<typeof Menu.Portal>["container"];
  keepMounted?: boolean;
  positionerClassName?: string;
  side?: MenuPositionerProps["side"];
  /** Compat prop for Base UI's numeric px offset; upstream default is 0. */
  sideOffset?: number;
};

/* Upstream DropdownPopover: w-62, rounded-lg, shadow-lg, ring-1 ring-secondary_alt;
   entering duration-150 ease-out, exiting duration-100 ease-in, 2px directional slide. */
const POPOVER_BASE = [
  "w-62 origin-(--trigger-anchor-point) overflow-auto rounded-lg bg-[var(--bg-surface)]",
  "shadow-[0px_12px_16px_-4px_color-mix(in_srgb,var(--ink-900)_8%,transparent),0px_4px_6px_-2px_color-mix(in_srgb,var(--ink-900)_3%,transparent),0px_2px_2px_-1px_color-mix(in_srgb,var(--ink-900)_4%,transparent)]",
  "ring-1 ring-[color:var(--border-subtle)] will-change-transform",
  "transition-[opacity,transform] duration-150 ease-out",
  "data-[ending-style]:duration-100 data-[ending-style]:ease-in",
  "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
  "data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:translate-y-0.5",
  "data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:-translate-y-0.5",
  "data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:translate-x-0.5",
  "data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:-translate-x-0.5",
].join(" ");

function DropdownPopover({
  align = "end",
  ariaLabel,
  children,
  className,
  container,
  keepMounted,
  positionerClassName,
  side = "bottom",
  sideOffset = 0,
}: DropdownPopoverProps) {
  return (
    <Menu.Portal container={container} keepMounted={keepMounted}>
      <Menu.Positioner
        align={align}
        className={cx("z-50", positionerClassName)}
        side={side}
        sideOffset={sideOffset}
      >
        <Menu.Popup aria-label={ariaLabel} className={withClass(POPOVER_BASE, className)}>
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

export type DropdownMenuProps = Omit<MenuListProps, "className"> & { className?: string };

function DropdownMenu({ className, ...props }: DropdownMenuProps) {
  return <Menu.List {...props} className={cx("h-min overflow-y-auto py-1 outline-hidden select-none", className)} />;
}

export type DropdownSectionProps = Omit<MenuGroupProps, "className"> & {
  className?: string;
  /** Optional accessible heading rendered with Dropdown.SectionHeader styles. */
  label?: string;
};

function DropdownSection({ children, className, label, ...props }: DropdownSectionProps) {
  return (
    <Menu.Group {...props} className={className}>
      {label ? <Menu.GroupLabel className={SECTION_HEADER_CLASS}>{label}</Menu.GroupLabel> : null}
      {children}
    </Menu.Group>
  );
}

const SECTION_HEADER_CLASS = [
  "px-[var(--space-3)] py-[var(--space-2)]",
  "text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] font-medium",
  "text-[color:var(--text-muted)]",
].join(" ");

export type DropdownSectionHeaderProps = Omit<MenuGroupLabelProps, "className"> & { className?: string };

function DropdownSectionHeader({ className, ...props }: DropdownSectionHeaderProps) {
  return <Menu.GroupLabel {...props} className={className} />;
}

export type DropdownSeparatorProps = Omit<SeparatorProps, "className"> & { className?: string };

function DropdownSeparator({ className, ...props }: DropdownSeparatorProps) {
  return <BaseSeparator {...props} className={cx("my-1 h-px w-full bg-[var(--border-subtle)]", className)} />;
}

export type DropdownDotsButtonProps = ComponentProps<typeof Menu.Trigger>;

function DropdownDotsButton({ children, className, ...props }: DropdownDotsButtonProps) {
  return (
    <Menu.Trigger
      {...props}
      aria-label={props["aria-label"] ?? "Open menu"}
      className={withClass(
        [
          "cursor-pointer rounded-md text-[color:var(--text-muted)] outline-[color:var(--brand-500)]",
          "transition duration-100 ease-linear",
          "hover:text-[color:var(--text-secondary)] data-[pressed]:text-[color:var(--text-secondary)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 data-[pressed]:outline-2 data-[pressed]:outline-offset-2",
        ].join(" "),
        className,
      )}
    >
      {children ?? <EllipsisVertical aria-hidden="true" className="size-5 [transition:inherit]" />}
    </Menu.Trigger>
  );
}

export type DropdownTriggerProps = ComponentProps<typeof Menu.Trigger>;

export type DropdownSearchInputProps = Omit<MenuInputProps, "className"> & { className?: string };

function DropdownSearchInput({ className, placeholder = "Search", ...props }: DropdownSearchInputProps) {
  return (
    <div className="flex gap-3 border-b border-[var(--border-subtle)] p-3">
      <Search aria-hidden="true" className="mr-2 size-4 shrink-0 stroke-[2.25px] text-[color:var(--text-muted)]" />
      <Menu.Input
        {...props}
        className={cx(
          "w-full bg-transparent text-sm text-[color:var(--text-secondary)] outline-hidden",
          "placeholder:text-[color:var(--text-muted)]",
          className,
        )}
        placeholder={placeholder}
      />
    </div>
  );
}

export type DropdownEmptyProps = Omit<MenuEmptyProps, "className"> & { className?: string };

function DropdownEmpty({ children, className, ...props }: DropdownEmptyProps) {
  return (
    <Menu.Empty {...props} className={cx("px-3 py-4 text-center text-sm text-[color:var(--text-muted)]", className)}>
      {children ?? "No results"}
    </Menu.Empty>
  );
}

/**
 * Untitled UI-shaped menu API backed by @base-ui/react.
 * Root/Trigger/Popover/Menu/Section/SectionHeader/Item/Separator/DotsButton mirror the source;
 * the remaining parts expose the search, selection and submenu features the installed library ships.
 */
export const Dropdown = {
  Root: Menu.Root,
  Trigger: Menu.Trigger,
  Popover: DropdownPopover,
  Menu: DropdownMenu,
  Section: DropdownSection,
  SectionHeader: DropdownSectionHeader,
  Item: DropdownItem,
  Separator: DropdownSeparator,
  DotsButton: DropdownDotsButton,
  Filter: Menu.FilterProvider,
  SearchInput: DropdownSearchInput,
  Empty: DropdownEmpty,
  CheckboxItem: DropdownCheckboxItem,
  RadioGroup: DropdownRadioGroup,
  RadioItem: DropdownRadioItem,
  Submenu: Menu.SubmenuRoot,
  SubmenuTrigger: DropdownSubmenuTrigger,
};
