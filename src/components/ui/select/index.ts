/*
 * Provenance — family barrel for the raw Untitled UI React Select adoption.
 * Sources: https://github.com/untitleduico/react/tree/main/components/base/select
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Only the public exports of the upstream select family are re-exported here;
 * ported-only symbols were removed after verifying zero references.
 */

export { Select } from "./select";
export type { SelectProps } from "./select";
export { ComboBox } from "./combobox";
export { NativeSelect } from "./select-native";
export { Popover } from "./popover";
export { SelectItem } from "./select-item";
export { SelectFooter, SelectFooterSlot } from "./select-footer";
export { MultiSelect } from "./multi-select";
export { SelectContext, sizes, getSelectableKeys } from "./select-shared";
export type { CommonProps, SelectFooterContent, SelectItemType } from "./select-shared";
export { useSelectFieldProps, useNativeSelectFieldProps } from "./field-adapter";
