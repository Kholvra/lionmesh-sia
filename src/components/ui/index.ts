/*
 * Shared UI public barrel. Provenance for each adopted family stays in that
 * family's own barrel; kept local components are exported here as before.
 */

// Adopted families
export * from "@/components/ui/alert";
export * from "@/components/ui/badge";
export * from "@/components/ui/button";
export * from "@/components/ui/datepicker";
export * from "@/components/ui/dialog";
export * from "@/components/ui/dropdown";
export * from "@/components/ui/input";
export * from "@/components/ui/select";
export * from "@/components/ui/table";

// Kept local components
export { ArrowIcon } from "@/components/ui/arrow-icon";
export { DocumentActionForm } from "@/components/ui/document-action-form";
export type {
  DocumentActionFormProps,
  DocumentActionState,
  DocumentActionVariant,
} from "@/components/ui/document-action-form";
export { ErrorToast } from "@/components/ui/error-toast";
export type { ErrorToastProps } from "@/components/ui/error-toast";
export { ForbiddenState } from "@/components/ui/forbidden-state";
export type { ForbiddenStateProps } from "@/components/ui/forbidden-state";
export { Form } from "@/components/ui/form";
export type { FormProps } from "@/components/ui/form";
export { FormField } from "@/components/ui/form-field";
export type { FormFieldProps } from "@/components/ui/form-field";
export { FormFooter } from "@/components/ui/form-footer";
export type { FormFooterProps } from "@/components/ui/form-footer";
export { MetricCard, MetricCardGrid, Ringkasan } from "@/components/ui/metric-card";
export { LoadingIndicator } from "@/components/ui/loading-indicator";
export type { LoadingIndicatorProps } from "@/components/ui/loading-indicator";
export type {
  MetricCardData,
  MetricCardGridProps,
  MetricCardHover,
  MetricCardProps,
  MetricCardStatus,
  MetricCardVariant,
  MetricTone,
  RingkasanItem,
} from "@/components/ui/metric-card";
export { NoPermissionState } from "@/components/ui/no-permission-state";
export type { NoPermissionStateProps } from "@/components/ui/no-permission-state";
export { PageHeader } from "@/components/ui/page-header";
export type {
  PageHeaderBackLink,
  PageHeaderBreadcrumbItem,
  PageHeaderProps,
  PageHeaderVariant,
} from "@/components/ui/page-header";
export { PanelHeader } from "@/components/ui/panel-header";
export type { PanelHeaderProps } from "@/components/ui/panel-header";
export { SegmentedTabs } from "@/components/ui/segmented-tabs";
export type { SegmentedTab, SegmentedTabsProps } from "@/components/ui/segmented-tabs";
export { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
export type {
  EmptyStateProps,
  ErrorStateProps,
  LoadingStateProps,
  StateVariant,
} from "@/components/ui/states";
export { SpkStepper, SPK_STEPS } from "@/components/ui/spk-stepper";
export type { SpkStep, SpkStepperProps } from "@/components/ui/spk-stepper";
export { ROWS_PER_PAGE, useTableState } from "@/components/ui/use-table-state";
export type {
  DataTableColumn,
  FilterRowsOptions,
  SortableColumn,
  SortRowsOptions,
  SortValueAccessor,
  TableCellValue,
  TableFilterState,
  TableSort,
  TableState,
  UseTableStateOptions,
} from "@/components/ui/use-table-state";
