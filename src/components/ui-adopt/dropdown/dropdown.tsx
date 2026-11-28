"use client";

/*
 * Provenance: Untitled UI React — dropdown primitives and examples
 *   https://github.com/untitleduico/react/tree/main/components/base/dropdown
 *   https://untitledui.com/react/components/dropdowns
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changes from source:
 *   - Replaced the react-aria-components primitive layer (not a project dependency) with the
 *     installed @base-ui/react v1.9 Menu primitives: Menu.Root/Trigger/Portal/Positioner/Popup/
 *     List/Group/GroupLabel/Item/CheckboxItem/RadioGroup/RadioItem/SubmenuRoot/SubmenuTrigger/
 *     FilterProvider/Input/Empty and Separator. Untitled UI's `Root/Popover/Menu/Section/
 *     SectionHeader/Item/Separator/DotsButton` names are preserved; Trigger, Filter, SearchInput,
 *     Empty, CheckboxItem, RadioGroup, RadioItem, Submenu and SubmenuTrigger are added.
 *   - Replaced @untitledui/icons with lucide-react (Check, ChevronRight, EllipsisVertical, Search).
 *   - Replaced Untitled UI's checkbox/radio/toggle base components with inline token-styled
 *     indicators (checkbox and radio; the toggle indicator is not shipped here).
 *   - Rewired all colors, spacing, radius, motion, border widths and shadows to the v2 tokens in
 *     src/app/globals.css; dropped Untitled UI utility classes, size utilities and fixed popover
 *     widths in favour of intrinsic sizing. Added a `danger` item variant using status-danger
 *     tokens for the row-action recipe.
 *   - Untitled UI's `selectionMode`/`selectedKeys` selection API is not ported; use CheckboxItem,
 *     RadioGroup/RadioItem instead. Untitled UI's `placement` string is now `side` + `align`.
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

/** Base UI requires a numeric px offset; this mirrors --space-2 from globals.css. */
const POPOVER_SIDE_OFFSET = 8;

type ClassName<State> = string | ((state: State) => string | undefined) | undefined;
type ItemIcon = ComponentType<{ className?: string }>;

function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

function withClass<State>(base: string, className?: ClassName<State>) {
  return (state: State) => cx(base, typeof className === "function" ? className(state) : className);
}

const ITEM_BASE = [
  "group flex w-full cursor-pointer items-center gap-[var(--space-2)] rounded-[var(--radius-md)]",
  "px-[var(--space-3)] py-[var(--space-2)] text-left",
  "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)]",
  "outline-none transition-colors duration-[var(--motion-fast)]",
  "data-[highlighted]:bg-[var(--bg-subtle)]",
  "data-[disabled]:cursor-not-allowed data-[disabled]:text-[color:var(--text-muted)] data-[disabled]:opacity-60",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)]",
  "data-[variant=danger]:text-[color:var(--status-danger-text)]",
  "data-[variant=danger]:data-[highlighted]:bg-[var(--status-danger-bg)]",
].join(" ");

const ITEM_LABEL = "min-w-0 flex-1 truncate";
const ITEM_ICON = [
  "size-[var(--font-size-section)] shrink-0 text-[color:var(--text-secondary)]",
  "group-data-[variant=danger]:text-[color:var(--status-danger-text)]",
].join(" ");
const ITEM_TRAILING = "shrink-0 text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]";
const INDICATOR_BASE = [
  "flex size-[var(--font-size-body)] shrink-0 items-center justify-center",
  "rounded-[var(--radius-sm)] border border-[var(--border-input)] bg-[var(--bg-surface)]",
  "text-[color:var(--text-on-brand-pressed)]",
  "group-data-[checked]:border-[var(--brand-500)] group-data-[checked]:bg-[var(--brand-500)]",
].join(" ");
const RADIO_INDICATOR_BASE = [
  "flex size-[var(--font-size-body)] shrink-0 items-center justify-center rounded-[var(--radius-full)]",
  "border border-[var(--border-input)] group-data-[checked]:border-[var(--brand-500)]",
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
    <Menu.Item {...props} className={withClass(ITEM_BASE, className)} data-variant={danger ? "danger" : "default"} label={label}>
      {Icon ? <Icon aria-hidden="true" className={ITEM_ICON} /> : null}
      <span className={ITEM_LABEL}>{children ?? label}</span>
      {addon ? <span className={ITEM_TRAILING}>{addon}</span> : null}
    </Menu.Item>
  );
}

export type DropdownCheckboxItemProps = Omit<MenuCheckboxItemProps, "className"> & {
  className?: ClassName<MenuCheckboxItemState>;
  danger?: boolean;
};

function DropdownCheckboxItem({ children, className, danger = false, label, ...props }: DropdownCheckboxItemProps) {
  return (
    <Menu.CheckboxItem {...props} className={withClass(ITEM_BASE, className)} data-variant={danger ? "danger" : "default"} label={label}>
      <span aria-hidden="true" className={INDICATOR_BASE}>
        <Check className="size-[var(--font-size-caption)] opacity-0 group-data-[checked]:opacity-100" strokeWidth={3} />
      </span>
      <span className={ITEM_LABEL}>{children ?? label}</span>
    </Menu.CheckboxItem>
  );
}

export type DropdownRadioGroupProps = Omit<MenuRadioGroupProps, "className"> & { className?: string };

function DropdownRadioGroup({ className, ...props }: DropdownRadioGroupProps) {
  return <Menu.RadioGroup {...props} className={cx("py-[var(--space-1)]", className)} />;
}

export type DropdownRadioItemProps = Omit<MenuRadioItemProps, "className"> & {
  className?: ClassName<MenuRadioItemState>;
};

function DropdownRadioItem({ children, className, label, ...props }: DropdownRadioItemProps) {
  return (
    <Menu.RadioItem {...props} className={withClass(ITEM_BASE, className)} label={label}>
      <span aria-hidden="true" className={RADIO_INDICATOR_BASE}>
        <span className="size-[var(--space-1)] rounded-[var(--radius-full)] bg-[var(--brand-500)] opacity-0 group-data-[checked]:opacity-100" />
      </span>
      <span className={ITEM_LABEL}>{children ?? label}</span>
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
    <Menu.SubmenuTrigger {...props} className={withClass(ITEM_BASE, className)} label={label}>
      {Icon ? <Icon aria-hidden="true" className={ITEM_ICON} /> : null}
      <span className={ITEM_LABEL}>{children ?? label}</span>
      {addon ? <span className={ITEM_TRAILING}>{addon}</span> : null}
      <ChevronRight aria-hidden="true" className={cx(ITEM_ICON, "ml-auto")} />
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
  /** Numeric px offset required by Base UI; mirrors --space-2. */
  sideOffset?: number;
};

function DropdownPopover({
  align = "end",
  ariaLabel,
  children,
  className,
  container,
  keepMounted,
  positionerClassName,
  side = "bottom",
  sideOffset = POPOVER_SIDE_OFFSET,
}: DropdownPopoverProps) {
  return (
    <Menu.Portal container={container} keepMounted={keepMounted}>
      <Menu.Positioner
        align={align}
        className={cx("z-50", positionerClassName)}
        side={side}
        sideOffset={sideOffset}
      >
        <Menu.Popup
          aria-label={ariaLabel}
          className={withClass(
            [
              "max-h-[var(--dialog-confirm-width)] w-max overflow-y-auto rounded-[var(--radius-lg)]",
              "border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-1)]",
              "text-[color:var(--text-primary)] shadow-[var(--shadow-lg)] outline-none",
              "transition-opacity duration-[var(--motion-fast)]",
              "data-[starting-style]:animate-fade-in data-[ending-style]:opacity-0",
            ].join(" "),
            className,
          )}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

export type DropdownMenuProps = Omit<MenuListProps, "className"> & { className?: string };

function DropdownMenu({ className, ...props }: DropdownMenuProps) {
  return <Menu.List {...props} className={cx("select-none py-[var(--space-1)] outline-none", className)} />;
}

export type DropdownSectionProps = Omit<MenuGroupProps, "className"> & {
  className?: string;
  /** Optional accessible heading rendered with Dropdown.SectionHeader styles. */
  label?: string;
};

function DropdownSection({ children, className, label, ...props }: DropdownSectionProps) {
  return (
    <Menu.Group {...props} className={cx("py-[var(--space-1)]", className)}>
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
  return <Menu.GroupLabel {...props} className={cx(SECTION_HEADER_CLASS, className)} />;
}

export type DropdownSeparatorProps = Omit<SeparatorProps, "className"> & { className?: string };

function DropdownSeparator({ className, ...props }: DropdownSeparatorProps) {
  return (
    <BaseSeparator
      {...props}
      className={cx("my-[var(--space-1)] h-[var(--border-width-default)] w-full bg-[var(--border-subtle)]", className)}
    />
  );
}

export type DropdownDotsButtonProps = ComponentProps<typeof Menu.Trigger>;

function DropdownDotsButton({ children, className, ...props }: DropdownDotsButtonProps) {
  return (
    <Menu.Trigger
      {...props}
      aria-label={props["aria-label"] ?? "Open menu"}
      className={withClass(
        [
          "inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-md)]",
          "p-[var(--space-2)] text-[color:var(--text-secondary)] outline-none",
          "transition-colors duration-[var(--motion-fast)]",
          "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
          "data-[open]:bg-[var(--bg-selected)]",
          "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-offset-[var(--focus-ring-offset)] focus-visible:outline-[color:var(--border-focus)]",
          "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60",
        ].join(" "),
        className,
      )}
    >
      {children ?? <EllipsisVertical aria-hidden="true" className="size-[var(--font-size-title)]" />}
    </Menu.Trigger>
  );
}

export type DropdownTriggerProps = ComponentProps<typeof Menu.Trigger>;

export type DropdownSearchInputProps = Omit<MenuInputProps, "className"> & { className?: string };

function DropdownSearchInput({ className, placeholder = "Search", ...props }: DropdownSearchInputProps) {
  return (
    <div className="flex items-center gap-[var(--space-2)] border-b border-[var(--border-subtle)] px-[var(--space-3)] py-[var(--space-2)]">
      <Search aria-hidden="true" className="size-[var(--font-size-section)] shrink-0 text-[color:var(--text-muted)]" />
      <Menu.Input
        {...props}
        className={cx(
          "w-full bg-transparent text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-primary)]",
          "placeholder:text-[color:var(--text-muted)] outline-none",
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
    <Menu.Empty
      {...props}
      className={cx(
        "px-[var(--space-3)] py-[var(--space-4)] text-center text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-muted)]",
        className,
      )}
    >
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
