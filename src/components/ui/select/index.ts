/*
 * Provenance: local staging barrel for the adopted select family.
 * Source: Untitled UI React Select (MIT) — see ./select.tsx; the native
 * select, item, footer and popover helpers are local adaptations.
 * Adopted: 2026-11-28
 * No visual or behavioural changes here; this file only re-exports the
 * family's public API for bare-path consumers.
 */

export { Select, SelectComboBox } from "./select";
export type { ComboBoxProps, SelectProps } from "./select";
export { ComboBox } from "./combobox";
export { NativeSelect } from "./select-native";
export type { NativeSelectOption, NativeSelectProps } from "./select-native";
export { itemsFromChildren, SelectItem, SelectItemView } from "./select-item";
export type { SelectItemProps } from "./select-item";
export { SelectFooter, SelectFooterSlot } from "./select-footer";
export { Popover } from "./popover";
export type { SelectPopoverProps } from "./popover";
export { cx, LeadingIcon, SelectContext, sizes } from "./select-shared";
export type {
  CommonProps,
  SelectFooterContent,
  SelectItemType,
  SelectSize,
  SelectStateView,
} from "./select-shared";
