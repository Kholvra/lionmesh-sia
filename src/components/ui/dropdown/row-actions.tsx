"use client";

/*
 * Provenance: Untitled UI React — row-action menu recipe
 *   https://github.com/untitleduico/react/tree/main/components/base/dropdown
 *   https://untitledui.com/react/components/dropdowns
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Note: the open-source repository has no table family (its `components/base/table` and any
 *   TableRowActionsDropdown pattern are not published), so this recipe is composed from the
 *   documented Untitled UI icon-dropdown example (`dropdown-icon-simple.tsx`) and the
 *   `Dropdown.DotsButton` primitive in `dropdown.tsx`. It is the migration target for the
 *   existing table row action cells.
 * Changes from source (locked vanilla rule: upstream structure/behavior/props/spacing-px/radius/
 * shadow/motion verbatim; ONLY color values rewired to our tokens):
 *   - Foundation stays on @base-ui/react via ./dropdown (no RAC re-platform).
 *   - Replaced @untitledui/icons with lucide-react (Pencil, Copy, Trash2).
 *   - `danger` variant for Delete uses our status-danger tokens (in ./dropdown); this recipe has
 *     no local styles of its own, so no other source deviation exists here.
 *   - Public props are unchanged for the migration wave (API-compatible alias surface).
 */

import type { ComponentProps } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";

import { Dropdown } from "./dropdown";

export type RowActionsDropdownProps = {
  /** Labels are overridable so callers can localize them. */
  copyLabel?: string;
  deleteLabel?: string;
  disabled?: boolean;
  editLabel?: string;
  menuAriaLabel?: string;
  onCopy?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  triggerClassName?: ComponentProps<typeof Dropdown.DotsButton>["className"];
  triggerLabel?: string;
};

/** Dots-button row menu: Edit / Copy / separator / destructive Delete. */
export function RowActionsDropdown({
  copyLabel = "Copy",
  deleteLabel = "Delete",
  disabled = false,
  editLabel = "Edit",
  menuAriaLabel = "Row actions",
  onCopy,
  onDelete,
  onEdit,
  triggerClassName,
  triggerLabel = "Open row actions",
}: RowActionsDropdownProps) {
  return (
    <Dropdown.Root>
      <Dropdown.DotsButton aria-label={triggerLabel} className={triggerClassName} disabled={disabled} />

      <Dropdown.Popover align="end" ariaLabel={menuAriaLabel} className="w-54">
        <Dropdown.Menu aria-label={menuAriaLabel}>
          <Dropdown.Item icon={Pencil} onClick={onEdit}>
            {editLabel}
          </Dropdown.Item>
          <Dropdown.Item icon={Copy} onClick={onCopy}>
            {copyLabel}
          </Dropdown.Item>
          <Dropdown.Separator />
          <Dropdown.Item danger icon={Trash2} onClick={onDelete}>
            {deleteLabel}
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown.Root>
  );
}
