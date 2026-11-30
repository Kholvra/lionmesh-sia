import type { KeyboardEvent } from "react";

/** Shared row interaction props for single-select master/queue tables in Pengeluaran. */
export function rowSelectionProps(isSelected: boolean, onSelect: () => void) {
  return {
    className: isSelected
      ? "cursor-pointer bg-[var(--bg-selected)] hover:bg-[var(--bg-selected)]"
      : "cursor-pointer",
    onClick: onSelect,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect();
      }
    },
    tabIndex: 0,
  };
}
