"use client";

/*
 * Provenance — Untitled UI React, Select combobox
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/combobox.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - The searchable variant lives in ./select.tsx as `SelectComboBox` (and is
 *    exposed there as `Select.ComboBox`) because it reuses the same APG
 *    combobox/listbox state. This file is the upstream-named entry point.
 *  - Upstream `useResizeObserver`-driven popover width measurement is handled
 *    by the shared full-width Popover in ./popover.tsx; the ⌘K chip remains a
 *    visual-only hint, as documented upstream.
 *  - No separate package was installed; this ships with the same select CLI
 *    component family.
 */

export { SelectComboBox as ComboBox } from "./select";
export type { ComboBoxProps } from "./select";
