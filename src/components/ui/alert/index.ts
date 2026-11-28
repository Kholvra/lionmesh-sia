/*
 * Provenance: local barrel for the adopted alert family.
 * Sources: ./alert.tsx (Untitled UI React Alert, MIT) and ./notice.tsx
 * (local SIA notice/action-state notice adapted onto Alert).
 * Adopted: 2026-11-28
 * No visual or behavioural changes here; this file re-exports the family's
 * public API (the local `cn` join helper stays internal).
 */

export {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  resolveAlertTone,
} from "./alert";
export type { AlertProps, AlertTone, AlertVariant } from "./alert";
export { ActionStateNotice, Notice } from "./notice";
export type {
  ActionStateNoticeProps,
  ActionStateNoticeState,
  ActionStateNoticeVariant,
  NoticeProps,
  NoticeTone,
  NoticeVariant,
} from "./notice";
