# Input family — adoption cheat-sheet (staging)

Source: Untitled UI React (`https://github.com/untitleduico/react`, MIT, 2025),
`components/base/input/input.tsx` and `components/base/textarea/textarea.tsx`.
Adopted 2026-11-28. Staging path is temporary; the migration wave renames/moves it.

## Exports

From `src/components/ui-adopt/input` (barrel) or `./input` / `./textarea`:

| Export | What it is |
| --- | --- |
| `Input` | Field-aware native input; FormField-compatible; adornments, sizes, optional standalone label/hint |
| `InputBase` | Bare control only (no label/hint), for custom composition |
| `TextArea` | Field-aware native textarea; FormField-compatible; optional standalone label/hint/tooltip |
| `TextAreaBase` | Bare textarea only |
| Types | `InputProps`, `InputBaseProps`, `InputSize`, `AdornmentIcon`, `TextAreaProps`, `TextAreaBaseProps`, `TextAreaSize` |

## Props

`Input` / `InputBase`: every native `InputHTMLAttributes<HTMLInputElement>` prop
(`id`, `name`, `type`, `value`, `defaultValue`, `placeholder`, `required`,
`disabled`, `readOnly`, `className`, `onChange`, all `aria-*`, ...) plus:

| Prop | Type | Notes |
| --- | --- | --- |
| `size` | `"sm" \| "md" \| "lg"` | Replaces Untitled UI `md` default; maps to our control heights |
| `icon` | lucide-style component | Leading icon; `AdornmentIcon` accepts `className` + `aria-hidden` |
| `prefix` | `ReactNode` | Untitled UI `prefix`, inside the same box |
| `leadingAdornment` / `trailingAdornment` | `ReactNode` | Untitled UI `leadingAddon` / `trailingAddon` |
| `shortcut` | `string \| boolean` | Trailing shortcut badge (`true` → `⌘K`); auto right padding |
| `tooltip` | `string` | Trailing help button with native `title` (replaces Tooltip) |
| `isInvalid` | `boolean` | Optional explicit invalid styling |
| `wrapperClassName` / `inputClassName` / `iconClassName` | `string` | Untitled UI `*ClassName` props |
| `groupRef` / `ref` | `Ref<HTMLDivElement>` / `Ref<HTMLInputElement>` | Wrapper / input refs |
| `label` / `hint` / `hideRequiredIndicator` | `string` / `ReactNode` / `boolean` | Standalone only; ignored inside FormField |

`type="password"` adds Untitled UI's Eye/EyeOff visibility toggle automatically.
`TextArea` / `TextAreaBase`: native `TextareaHTMLAttributes<HTMLTextAreaElement>`
props plus `size` (`"sm" | "md"`), `isInvalid`, `label`, `hint`, `tooltip`,
`hideRequiredIndicator`, `textAreaClassName`, `ref`.

## FormField compatibility (verified against `form-field.tsx` + `form-context.ts`)

| Contract | Adopted behavior |
| --- | --- |
| `id` | `FieldContext.id` wins; caller `id` used outside a field; else generated `useId()` (colons stripped) |
| `name` | `FieldContext.name` wins; caller `name` otherwise |
| `required` | `FieldContext.required` wins; caller `required` otherwise |
| `aria-invalid` | `true` when `FieldContext.error` is set; caller value otherwise; also styles wrapper/textarea |
| `aria-describedby` | Caller IDs + `FieldContext.errorId` (error) or `helpId` (help text); standalone `hint` id appended |
| duplicate label/hint | Adopted `label`/`hint` are suppressed inside a field so FormField's own label/error/help remain the single source |

Native attributes are spread onto the real `<input>`/`<textarea>`, so all other
call-site props keep working.

## Usage snippets

Inside the existing FormField (no changes to call sites beyond the import):

```tsx
import { FormField } from "@/components/ui/form-field";
import { Input, TextArea } from "@/components/ui-adopt/input";

<FormField label="Nama" name="nama" required>
  <Input placeholder="Nama lengkap" />
</FormField>

<FormField label="Catatan" name="catatan" helpText="Opsional">
  <TextArea rows={3} />
</FormField>
```

Standalone with adornments (no FormField):

```tsx
import { Search } from "lucide-react";
import { Input } from "@/components/ui-adopt/input";

<Input
  icon={Search}
  label="Cari"
  placeholder="Cari produk..."
  prefix="ID"
  trailingAdornment={<span>/ 100</span>}
  shortcut="⌘K"
  size="md"
/>
```

## Ours → new prop mapping (migration wave)

| Old | New |
| --- | --- |
| `@/components/ui/input` `Input` | `@/components/ui-adopt/input` `Input` (same native props; `className` still targets the input element) |
| raw `<textarea className="...">` inside `FormField` | `<TextArea />` (keeps `id`/`name`/`required` from field; className moves to `className`/`textAreaClassName`; `resize-y`, focus ring and min-height are built in) |
| need an icon in the field | `icon={<LucideIcon />}`-style component (pass the component, not the element) |
| need a currency/unit label | `prefix="Rp"` or `trailingAdornment={<span>kg</span>}` |
| need a password field | `<Input type="password" />` (toggle included) |
| need helper/hint outside FormField | `label` + `hint` props (id wiring is automatic) |

## Token mapping (theirs → ours)

| Untitled UI | Ours |
| --- | --- |
| `bg-primary` | `bg-[var(--bg-surface)]` |
| `text-primary` | `text-[color:var(--text-primary)]` |
| `text-secondary`, `text-tertiary`, `text-fg-quaternary` | `text-[color:var(--text-secondary)]` / `text-[color:var(--text-muted)]` |
| `text-fg-quaternary_hover` | `text-[color:var(--text-secondary)]` |
| `placeholder:text-placeholder` | `placeholder:text-[color:var(--text-muted)]` |
| `text-error-primary` | `text-[color:var(--status-danger-text)]` |
| `ring-1 ring-primary ring-inset`, `ring-border-primary` | `border-[length:var(--border-width-default)] border-solid border-[var(--border-input)]` |
| `ring-2 ring-brand` (focus) | `focus-within:border-[var(--border-focus)]` + `outline-[length:var(--focus-ring-width)]` / `outline-[color:var(--border-focus)]` / `outline-offset-[var(--focus-ring-offset)]` |
| `ring-error_subtle`, `ring-error` | `border-[var(--status-danger-text)]`, danger focus outline |
| `disabled:opacity-50` | `disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--text-muted)]` |
| `bg-linear-to-r ...` (shortcut) | `bg-[var(--bg-subtle)]` |
| `rounded-lg`, `rounded-r-[inherit]` | `rounded-[var(--radius-md)]` |
| `px-3`, `py-2`, `p-3`, `px-3.5` | `var(--space-3)`, `var(--space-4)` |
| `pl-10`, `pl-9`, `pr-9` | `ps-[var(--space-8)]`, `ps-[var(--space-10)]`, `pe-[var(--space-10)]` |
| `size-4`, `size-5` | `h/w-[var(--space-4)]`, `h/w-[var(--space-5)]` |
| `gap-1.5` | `gap-[var(--space-2)]` |
| `text-xs`, `text-sm`, `text-md` | `var(--font-size-label)` / `var(--font-size-caption)`, `var(--font-size-body-sm)`, `var(--font-size-body)` |
| `duration-100 ease-linear` | `duration-[var(--motion-fast)] ease-out` + `motion-reduce:duration-[var(--motion-none)]` |
| `shadow-xs` | dropped (our controls are flat) |
| `getResizeHandleBg(...)` | dropped; native `resize-y` handle (no raw hex) |

## Dependencies used

`lucide-react` (icons), `@/components/ui/form-context` (existing FieldContext),
React built-ins. No `react-aria-components`, no `@untitledui/icons`, no new tokens.

## Gaps / deviations

- `react-aria-components` is not installed and `package.json` is off-limits, so
  `AriaTextField`/`Group`/`Input`/`TextArea` render-prop state classes were
  replaced by native elements with computed state classes; `className` is a
  string, not a state callback.
- `Tooltip` is not staged; `tooltip` uses a native `title`-bearing help button.
- Untitled UI's `TextField`, `Label`, `HintText` and `InputGroup` exports are not
  staged: our FormField owns label/help/error, and adornments live on `Input`.
- The SVG resize handle's hard-coded colors were dropped (token rule).
- No new CSS tokens were needed.
