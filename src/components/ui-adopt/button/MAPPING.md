# Button family — adoption & migration cheat-sheet

Staging path: `src/components/ui-adopt/button/`. Source: coss ui (`cosscom/ui`, MIT,
2025 coss.com and Origin UI), https://coss.com/ui/docs/components/button and
https://github.com/cosscom/ui (registry `apps/ui/public/r/button.json`, plus `spinner.json`).
Adopted 2026-11-28. `ui/index.ts` and all call sites are intentionally untouched.

## Exports

| Export | Kind | Notes |
| --- | --- | --- |
| `Button` | component | `useRender`-based; accepts `render={<Link .../>}` for link-styled actions |
| `ButtonProps` | type | native button props + `variant`, `size`, `loading`, `busy`, `pending`, `render` |
| `ButtonVariant` | type | `default \| destructive \| destructive-outline \| ghost \| link \| outline \| secondary` |
| `ButtonSize` | type | `xs \| sm \| default \| lg \| xl \| icon-xs \| icon-sm \| icon \| icon-lg \| icon-xl` |
| `buttonVariants` | function | class builder: `{ busy?, className?, disabled?, size?, variant? }` — replaces `submitButtonClassName` |
| `ButtonVariantsOptions` | type | options for `buttonVariants` |
| `Spinner` | component | loading indicator; `data-slot="button-loading-indicator"` |

## Props

| Prop | Type | Default | Behavior |
| --- | --- | --- | --- |
| `variant` | `ButtonVariant` | `default` | coss visual variants, all token-rewired |
| `size` | `ButtonSize` | `default` | 28/32/36/40/44 px via our height tokens |
| `loading` | `boolean` | `false` | busy state (see below) |
| `busy`, `pending` | `boolean` | `false` | aliases of `loading` (SubmitButton parity) |
| `render` | `ReactElement \| render fn` | — | render as another element/component; sets `type` to undefined |
| `className` | `string` | — | appended after built classes |
| `disabled` | `boolean` | `false` | native disabled; hover styles guarded with `:not(:disabled)` |

Busy contract (parity with old `SubmitButton`): `aria-busy`, `data-busy="true"`,
`data-loading`, `aria-disabled`, native `disabled`, `cursor-wait`, and the **label stays
visible** (a spinner is appended inline instead of hiding the text). Width is preserved
because children are never unmounted.

```tsx
import Link from "next/link";
import { Button } from "@/components/ui-adopt/button";

<Button type="submit" busy={pending} size="lg" variant="default">Simpan</Button>
<Button variant="destructive-outline" size="sm">Hapus</Button>
<Button render={<Link href="/login" />} variant="link">Masuk</Button>
```

## SubmitButton → Button

| Old | New | Required action |
| --- | --- | --- |
| `import { SubmitButton } from "@/components/ui/submit-button"` | `import { Button } from "@/components/ui-adopt/button"` | rename import and tag |
| `variant="primary"` | `variant="default"` | rename |
| `variant="secondary"` | `variant="outline"` | **not** coss `secondary` (that is a tinted fill) |
| `variant="danger"` | `variant="destructive-outline"` | **not** coss `destructive` (that is filled) |
| `variant="ghost"` | `variant="ghost"` | unchanged |
| `size="sm"` / `"md"` / `"lg"` | `size="sm"` / `"default"` / `"lg"` | `md` maps to coss `default` |
| `busy={x}` / `pending={x}` / `loading={x}` | same prop names | all supported; `loading` is the coss-native spelling |
| `busyLabel="Menyimpan..."` | — | delete; the label is always kept visible |
| `fullWidth` | `className="w-full"` | prop not carried over |
| `leadingIcon` / `trailingIcon` | `<Icon />` inside children | SVG auto-sized to `--space-4` |
| no `type` prop | **`type="submit"`** | action required: old `SubmitButton` defaulted to `submit`, coss defaults to `button` |
| `type="button"` | `type="button"` | unchanged (e.g. cancel buttons) |

## `submitButtonClassName` → `buttonVariants`

| Old | New |
| --- | --- |
| `submitButtonClassName({ variant: "secondary" })` | `buttonVariants({ variant: "outline" })` |
| `submitButtonClassName({ variant: "primary" })` | `buttonVariants({ variant: "default" })` |
| `submitButtonClassName({ size: "lg" })` | `buttonVariants({ size: "lg" })` |
| `submitButtonClassName({ busy, disabled, className })` | same option names, supported |

Plain `<Link className={submitButtonClassName(...)}>` call sites stay `<Link>` with
`buttonVariants(...)`; they do not need `render`:

- `src/components/ui/form-footer.tsx` (cancel link with `variant="secondary"` → `outline`)
- `src/modules/core/master/components/master-detail-panel.tsx` (two links: `secondary`/`lg` → `outline`/`lg`, and primary/`lg` → `default`/`lg`)
- `src/app/(app)/laporan/periode/components/daftar-periode.tsx` (two `secondary` buttons → `outline`)
- `src/modules/pengeluaran/invoice/screen.tsx`, `src/modules/pengeluaran/pemilihan/screen.tsx` (back-to-list `secondary` links → `outline`)

## TableActionLink / link-styled actions → `variant="link"` + `render`

Link-styled actions remain **anchors** — do not convert them to buttons. Use the coss
`render` prop so the accessible element and routing stay intact:

```tsx
<Button render={<Link href={PATH_PEMASOK} />} variant="link" size="sm">
  Ubah data
</Button>
```

Applies to the table row actions in `master-table.tsx`, `invoice-table.tsx`,
`penerimaan-table.tsx`, `pemasok-table.tsx`, `pemilihan-table.tsx`, and the back/detail
links in `pemasok-detail.tsx`. `TableActionLink`'s arrow icon should be passed as children
so the token-based SVG sizing applies; the underline behavior comes from `variant="link"`.

## Token mapping (theirs → ours)

| coss value | Our token |
| --- | --- |
| `bg-primary`, `border-primary` | `--brand-500` (hover `--brand-600`) |
| `text-primary-foreground` | `--text-on-brand` (hover `--text-on-brand-pressed`) |
| `bg-destructive`, `border-destructive` | `--status-danger-text` |
| `--destructive-foreground` | `--text-inverse` |
| `bg-popover`, `bg-background` | `--bg-surface` |
| `bg-secondary` | `--ink-50` (hover `--ink-100`) |
| `text-secondary-foreground` | `--text-primary` |
| `bg-accent`, `hover:bg-accent/50` | `--ink-50` |
| `text-accent-foreground` | `--ink-800` |
| `border-input` | `--border-input` |
| `text-foreground` | `--text-primary`; link text → `--text-link` |
| `ring-ring`, `ring-offset-background` | `--border-focus` outline, `--focus-ring-width`, `--focus-ring-offset` |
| `gap-1/1.5/2` | `--space-1`, `--space-2` |
| `px-2/3/4/5` | `--space-2`, `--space-3`, `--space-4`, `--space-5` |
| `h-7/8/9/10/11` | `calc(button-sm-height - space-1)`, `--button-sm-height`, `--control-height`, `--button-lg-height`, `--icon-target-size` |
| `min-w/min-h-11` (touch target) | `--icon-target-size` |
| `rounded-md`, `rounded-lg` | `--radius-sm`, `--radius-md`, `--radius-lg` |
| `underline-offset-4` | `--space-1` |
| `text-xs`, `text-sm`, `text-base`, `text-lg` | `--font-size-caption`, `--font-size-body-sm`, `--font-size-body`, `--font-size-section` |
| `transition-shadow` (default duration) | `--motion-fast` (`transition-colors`) |
| `data-loading:text-transparent` | removed — label stays visible |
| `opacity-64` | `disabled:opacity-70` (our existing value) |

## Gaps reported (no new tokens added)

1. No font-weight token: coss `font-medium` → our `font-semibold` baseline.
2. No darker danger token: filled `destructive` hover uses `opacity-90` on `--status-danger-text`.
3. No colored-shadow tokens: coss `shadow-primary/24`, `inset-shadow-[...]`, `shadow-xs` dropped.
4. No continuous-spin duration token: `animate-spin` keeps Tailwind's 1s default.
5. No 28px height token: `xs` uses `calc(var(--button-sm-height) - var(--space-1))`.
6. Light-only system: coss `dark:` variants dropped (globals.css sets `color-scheme: light`).
