"use client";

/*
 * Provenance — Untitled UI React, Select
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/select.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - react-aria-components (AriaSelect / AriaButton / AriaListBox /
 *    AriaSelectValue / ComboBoxStateContext) is not installed here, so the
 *    headless layer is reimplemented locally with plain React. The full APG
 *    contract of the upstream component is preserved: label association,
 *    required / invalid / disabled states, Arrow/Home/End/Escape/Enter
 *    keyboard handling, and the aria-activedescendant listbox pattern.
 *  - @untitledui/icons → lucide-react (ChevronDown, CircleHelp, Search).
 *  - Upstream Label / HintText / Avatar helpers → local token-styled markup.
 *  - `variant` is intentionally absent: native fields use NativeSelect from
 *    ./select-native.tsx (upstream's separate select-native.tsx equivalent).
 *  - Props added for this repo's form API, matching the former
 *    src/components/ui/select.tsx: `name`, `id`, `required`, `invalid`,
 *    `error`, `disabled`, `onValueChange`, `direction`, `options`.
 *  - All upstream utility colours/spacing/radii/shadows/motion → our
 *    --bg-*, --text-*, --border-*, --status-*, --space-*, --radius-*,
 *    --shadow-*, --motion-* tokens. No new tokens were introduced.
 *
 * Calling convention (see also the props-mapping cheat-sheet in the hand-off):
 *   <Select label="Currency" items={[{ id: "usd", label: "USD" }]}
 *           value={value} onChange={setValue} name="currency" required />
 *   <Select.Item /> descriptors may be passed as children instead of `items`.
 */

import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FC, HTMLAttributes, KeyboardEvent, ReactElement, ReactNode } from "react";
import { ChevronDown, CircleHelp, Search } from "lucide-react";

import { FieldContext } from "@/components/ui/form-context";
import { Popover } from "./popover";
import { SelectFooter, SelectFooterSlot } from "./select-footer";
import { itemsFromChildren, SelectItem, SelectItemView } from "./select-item";
import {
  cx,
  LeadingIcon,
  SelectContext,
  type CommonProps,
  type SelectFooterContent,
  type SelectItemType,
  type SelectSize,
  type SelectStateView,
  sizes,
} from "./select-shared";

export { SelectContext, sizes, type CommonProps, type SelectItemType } from "./select-shared";

export interface SelectProps extends CommonProps, Omit<HTMLAttributes<HTMLDivElement>, "children" | "defaultValue" | "onChange"> {
  /** Options to render. `Select.Item` children are an alternative to this prop. */
  items?: readonly SelectItemType[];
  /** Option descriptors (`Select.Item`) used when `items` is not supplied. */
  children?: ReactNode;
  /** Controlled selected id. */
  value?: string;
  /** Uncontrolled initial selected id. */
  defaultValue?: string;
  /** Fires with the newly selected id (upstream React Aria `onChange`). */
  onChange?: (value: string) => void;
  /** Alias of `onChange`, kept for the previous localSelect API. */
  onValueChange?: (value: string) => void;
  /** Deprecated React Aria aliases. */
  selectedKey?: string;
  onSelectionChange?: (value: string) => void;
  /** Submitted field name; also read from FieldContext. */
  name?: string;
  /** Trigger id; also read from FieldContext (label `htmlFor` target). */
  id?: string;
  required?: boolean;
  disabled?: boolean;
  isDisabled?: boolean;
  invalid?: boolean;
  isInvalid?: boolean;
  /** Error text; presence marks the control invalid and joins aria-describedby. */
  error?: string;
  /** Fallback trigger icon when the selected item has none. */
  icon?: FC | ReactNode;
  /** Extra classes for the dropdown popover. */
  popoverClassName?: string;
  /** Actions pinned below the options; a function receives the local select state. */
  footer?: SelectFooterContent;
  /** Opens the dropdown above the trigger instead of below. */
  direction?: "down" | "up";
  /** Search/filter input mode (used by `Select.ComboBox`). */
  searchable?: boolean;
  /** Visual ⌘K hint for searchable mode (no shortcut is wired). */
  shortcut?: boolean;
}

interface SelectValueProps {
  size: SelectSize;
  placeholder: string;
  selectedItem?: SelectItemType;
  fallbackIcon?: FC | ReactNode;
  isOpen: boolean;
}

/** Token-styled content of the trigger (upstream: AriaButton + AriaSelectValue). */
const SelectValue = ({ size, placeholder, selectedItem, fallbackIcon, isOpen }: SelectValueProps) => (
  <>
    <LeadingIcon icon={selectedItem?.icon ?? fallbackIcon} />
    {selectedItem ? (
      <span className={cx("flex w-full truncate", sizes[size].textContainer)}>
        <span className={cx("truncate font-medium text-[color:var(--text-primary)]", sizes[size].text)}>{selectedItem.label}</span>
        {selectedItem.supportingText ? (
          <span className={cx("text-[color:var(--text-secondary)]", sizes[size].text)}>{selectedItem.supportingText}</span>
        ) : null}
      </span>
    ) : (
      <span className={cx("text-[color:var(--text-muted)]", sizes[size].text)}>{placeholder}</span>
    )}
    <ChevronDown
      aria-hidden="true"
      className={cx("ms-auto shrink-0 text-[color:var(--text-muted)] transition-transform duration-[var(--motion-base)]", isOpen && "rotate-180", size === "lg" ? "h-[var(--space-5)] w-[var(--space-5)]" : "h-[var(--space-4)] w-[var(--space-4)]")}
    />
  </>
);

/** Roves across enabled options; DOM focus stays on the combobox (APG pattern). */
function nextEnabledIndex(items: readonly SelectItemType[], current: number, step: 1 | -1): number {
  const enabled = items.flatMap((item, index) => (item.isDisabled ? [] : [index]));
  if (enabled.length === 0) return -1;
  const position = enabled.indexOf(current);
  if (position === -1) return step > 0 ? enabled[0] : enabled[enabled.length - 1];
  return enabled[(position + step + enabled.length) % enabled.length];
}

function optionId(listId: string, index: number) {
  return `${listId}-option-${index}`;
}

/** Locally mirrors upstream React Aria HiddenSelect for form submission. */
function HiddenSelect({ name, value, required, disabled, items }: {
  name?: string;
  value: string;
  required: boolean;
  disabled: boolean;
  items: readonly SelectItemType[];
}) {
  if (!name) return null;
  const hasValue = items.some((item) => String(item.id) === value);
  return (
    <select
      aria-hidden="true"
      className="sr-only"
      disabled={disabled}
      name={name}
      onChange={() => {}}
      required={required}
      tabIndex={-1}
      value={value}
    >
      <option value="" />
      {value !== "" && !hasValue ? <option value={value}>{value}</option> : null}
      {items.map((item) => (
        <option disabled={item.isDisabled} key={String(item.id)} value={String(item.id)}>
          {item.label ?? String(item.id)}
        </option>
      ))}
    </select>
  );
}

const Select = ({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  children,
  className,
  defaultValue,
  direction = "down",
  disabled,
  error,
  footer,
  hideRequiredIndicator,
  hint,
  icon,
  id,
  invalid,
  isDisabled,
  isInvalid,
  items,
  label,
  name,
  onSelectionChange,
  onValueChange,
  onChange,
  placeholder = "Select",
  popoverClassName,
  required,
  searchable = false,
  selectedKey,
  shortcut = false,
  size = "md",
  tooltip,
  value: valueProp,
}: SelectProps) => {
  const field = useContext(FieldContext);
  const generatedId = useId().replace(/:/g, "");
  const controlId = id ?? field?.id ?? `select-${generatedId}`;
  const listId = `select-listbox-${generatedId}`;
  const labelId = `select-label-${generatedId}`;
  const hintId = `select-hint-${generatedId}`;

  const fieldName = name ?? field?.name;
  const isRequired = required ?? field?.required ?? false;
  const isDisabledState = disabled ?? isDisabled ?? false;
  const errorMessage = error ?? field?.error;
  const isInvalidState = invalid ?? isInvalid ?? Boolean(errorMessage);

  const describedBy = [
    ariaDescribedBy,
    errorMessage ? field?.errorId : field?.helpText ? field?.helpId : undefined,
    hint ? hintId : undefined,
  ].filter(Boolean).join(" ") || undefined;

  const sourceItems = useMemo<readonly SelectItemType[]>(
    () => items ?? itemsFromChildren(children),
    [items, children],
  );
  const [query, setQuery] = useState("");
  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return sourceItems;
    return sourceItems.filter((item) => `${item.label ?? ""} ${item.supportingText ?? ""}`.toLocaleLowerCase().includes(normalized));
  }, [sourceItems, query]);

  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const selectedValue = valueProp ?? selectedKey ?? internalValue;
  const selectedItem = sourceItems.find((item) => String(item.id) === selectedValue);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  const commit = useCallback((next: string) => {
    if (valueProp === undefined && selectedKey === undefined) setInternalValue(next);
    onChange?.(next);
    onValueChange?.(next);
    onSelectionChange?.(next);
  }, [onChange, onValueChange, onSelectionChange, selectedKey, valueProp]);

  const openList = useCallback((preferredDirection: "down" | "up") => {
    const selectedIndex = filteredItems.findIndex((item) => String(item.id) === selectedValue && !item.isDisabled);
    const firstEnabled = filteredItems.findIndex((item) => !item.isDisabled);
    const lastEnabled = filteredItems.reduce((last, item, index) => (!item.isDisabled ? index : last), -1);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : preferredDirection === "down" ? firstEnabled : lastEnabled);
    setIsOpen(true);
  }, [filteredItems, selectedValue]);

  const choose = useCallback((index: number) => {
    const item = filteredItems[index];
    if (!item || item.isDisabled) return;
    commit(String(item.id));
    setQuery("");
    setIsOpen(false);
    (searchable ? inputRef.current : buttonRef.current)?.focus();
  }, [commit, filteredItems, searchable]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!isOpen) openList("down");
        else setActiveIndex((current) => nextEnabledIndex(filteredItems, current, 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (!isOpen) openList("up");
        else setActiveIndex((current) => nextEnabledIndex(filteredItems, current, -1));
        break;
      case "Home":
        if (!isOpen) return;
        event.preventDefault();
        setActiveIndex(nextEnabledIndex(filteredItems, filteredItems.length, 1));
        break;
      case "End":
        if (!isOpen) return;
        event.preventDefault();
        setActiveIndex(nextEnabledIndex(filteredItems, -1, -1));
        break;
      case "Escape":
        if (!isOpen) return;
        event.preventDefault();
        setQuery("");
        setIsOpen(false);
        break;
      case "Enter":
        event.preventDefault();
        if (!isOpen) openList("down");
        else if (activeIndex >= 0) choose(activeIndex);
        break;
      case " ":
        if (searchable) return;
        event.preventDefault();
        if (!isOpen) openList("down");
        else if (activeIndex >= 0) choose(activeIndex);
        break;
      case "Tab":
        if (isOpen) setIsOpen(false);
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeIndex >= 0) optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, isOpen]);

  const activeItemId = isOpen && activeIndex >= 0 && filteredItems[activeIndex] ? optionId(listId, activeIndex) : undefined;
  const state: SelectStateView = {
    isOpen,
    value: selectedValue,
    setValue: commit,
    open: () => openList("down"),
    close: () => setIsOpen(false),
    toggle: () => (isOpen ? setIsOpen(false) : openList("down")),
  };

  const triggerClass = cx(
    "relative flex w-full cursor-pointer items-center rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid bg-[var(--bg-surface)] text-left shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)] outline-hidden ring-inset transition-colors duration-[var(--motion-fast)]",
    sizes[size].root,
    isOpen && "ring-[length:var(--focus-ring-width)] ring-[color:var(--border-focus)]",
    isInvalidState && "ring-[color:var(--status-danger-text)]",
    isDisabledState && "cursor-not-allowed opacity-50",
    "*:[&[data-icon]]:shrink-0",
  );

  const labelledBy = label ? labelId : undefined;
  const triggerA11y = {
    "aria-activedescendant": activeItemId,
    "aria-controls": listId,
    "aria-describedby": describedBy,
    "aria-expanded": isOpen,
    "aria-haspopup": "listbox" as const,
    "aria-invalid": isInvalidState || undefined,
    "aria-label": ariaLabel,
    "aria-labelledby": labelledBy,
    "aria-required": isRequired || undefined,
    disabled: isDisabledState,
    id: controlId,
    onKeyDown: handleKeyDown,
  };

  const textValue = searchable ? (query || selectedItem?.label || "") : (selectedItem?.label ?? "");

  return (
    <SelectContext.Provider value={{ size }}>
      <div className={cx("relative flex flex-col gap-[var(--space-2)]", className)} ref={containerRef}>
        {label ? (
          <label className="text-[length:var(--font-size-label)] leading-[var(--line-height-label)] font-semibold text-[color:var(--text-primary)]" htmlFor={controlId} id={labelId}>
            {label}
            {isRequired && !hideRequiredIndicator ? (
              <span aria-hidden="true" className="ms-[var(--space-1)] text-[color:var(--status-danger-text)]">*</span>
            ) : null}
            {tooltip ? (
              <span aria-label={tooltip} className="ms-[var(--space-1)] inline-flex text-[color:var(--text-muted)]" title={tooltip}>
                <CircleHelp aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
              </span>
            ) : null}
          </label>
        ) : null}

        {searchable ? (
          <div className={triggerClass}>
            {!selectedItem?.icon && !icon && !query ? (
              <Search aria-hidden="true" className="h-[var(--space-5)] w-[var(--space-5)] shrink-0 text-[color:var(--text-muted)]" data-icon />
            ) : (
              <LeadingIcon icon={selectedItem?.icon ?? icon} />
            )}
            <input
              {...triggerA11y}
              autoComplete="off"
              className="z-10 w-full min-w-0 appearance-none bg-transparent text-[color:var(--text-primary)] outline-hidden placeholder:text-[color:var(--text-muted)] disabled:cursor-not-allowed"
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                setQuery(event.target.value);
                if (!isOpen) openList("down");
              }}
              onClick={() => { if (!isOpen) openList("down"); }}
              placeholder={placeholder}
              ref={inputRef}
              role="combobox"
              type="text"
              value={textValue}
            />
            {shortcut ? (
              <span aria-hidden="true" className={cx("ms-auto hidden rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] px-[var(--space-2)] text-[length:var(--font-size-caption)] text-[color:var(--text-muted)] md:inline-block", sizes[size].shortcut)}>
                ⌘K
              </span>
            ) : null}
            <ChevronDown aria-hidden="true" className={cx("shrink-0 text-[color:var(--text-muted)] transition-transform duration-[var(--motion-base)]", isOpen && "rotate-180", "h-[var(--space-4)] w-[var(--space-4)]")} />
          </div>
        ) : (
          <button
            {...triggerA11y}
            className={triggerClass}
            onClick={() => {
              if (isDisabledState) return;
              if (isOpen) setIsOpen(false);
              else openList("down");
            }}
            ref={buttonRef}
            role="combobox"
            type="button"
          >
            <SelectValue fallbackIcon={icon} isOpen={isOpen} placeholder={placeholder} selectedItem={selectedItem} size={size} />
          </button>
        )}

        {isOpen && !isDisabledState ? (
          <Popover className={popoverClassName} direction={direction} size={size}>
            <ul aria-labelledby={labelledBy} className="size-full outline-hidden" id={listId} role="listbox">
              {filteredItems.map((item, index) => (
                <SelectItemView
                  active={activeIndex === index}
                  id={optionId(listId, index)}
                  item={item}
                  key={String(item.id)}
                  onChoose={() => choose(index)}
                  onHover={() => setActiveIndex(index)}
                  registerRef={(element) => { optionRefs.current[index] = element; }}
                  selected={String(item.id) === selectedValue}
                  selectionIndicator={item.selectionIndicator}
                  selectionIndicatorAlign={item.selectionIndicatorAlign}
                  size={size}
                />
              ))}
            </ul>
            {footer !== undefined ? <SelectFooterSlot footer={footer} state={state} /> : null}
          </Popover>
        ) : null}

        {hint ? (
          <span className={cx("text-[length:var(--font-size-label)] leading-[var(--line-height-label)]", isInvalidState ? "text-[color:var(--status-danger-text)]" : "text-[color:var(--text-muted)]")} id={hintId}>
            {hint}
          </span>
        ) : null}

        <HiddenSelect disabled={isDisabledState} items={sourceItems} name={fieldName} required={isRequired} value={selectedValue} />
      </div>
    </SelectContext.Provider>
  );
};

/** Search variant (upstream `Select.ComboBox`). */
export interface ComboBoxProps extends SelectProps {
  shortcut?: boolean;
}

export const SelectComboBox = ({ placeholder = "Search", ...props }: ComboBoxProps) => (
  <Select {...props} placeholder={placeholder} searchable />
);

type SelectComponent = ((props: SelectProps) => ReactElement) & {
  Item: typeof SelectItem;
  ComboBox: typeof SelectComboBox;
  Footer: typeof SelectFooter;
};

const _Select = Select as SelectComponent;
_Select.Item = SelectItem;
_Select.ComboBox = SelectComboBox;
_Select.Footer = SelectFooter;

export { _Select as Select };
