/*
 * Provenance: local label catalog for the adopted Untitled UI React date-picker family.
 * Source project: Untitled UI React (free, MIT) — https://github.com/untitleduico/react
 * Source files: components/application/date-picker/{date-picker,date-range-picker,range-calendar}.tsx
 * License: MIT, Copyright (c) 2025 Untitled UI — https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 * Changed: every English UI string from the source ("Select date", "Apply", "Cancel", "Today",
 *   week/month presets) is replaced by its Indonesian counterpart and centralised here; added
 *   validation messages used by the ISO adapter. No visual styles are defined here.
 */

export interface DatePickerLabels {
  calendar: string;
  previousMonth: string;
  nextMonth: string;
  today: string;
  selectDate: string;
  selectDates: string;
  apply: string;
  cancel: string;
  yesterday: string;
  thisWeek: string;
  lastWeek: string;
  thisMonth: string;
  lastMonth: string;
  thisYear: string;
  lastYear: string;
  allTime: string;
  rangeStart: string;
  rangeEnd: string;
  dateRange: string;
  invalidDate: string;
  dateRequired: string;
  dateRangeRequired: string;
  startAfterEnd: string;
}

export const DATE_PICKER_LABELS_ID: DatePickerLabels = {
  calendar: "Kalender",
  previousMonth: "Bulan sebelumnya",
  nextMonth: "Bulan berikutnya",
  today: "Hari ini",
  selectDate: "Pilih tanggal",
  selectDates: "Pilih tanggal",
  apply: "Terapkan",
  cancel: "Batal",
  yesterday: "Kemarin",
  thisWeek: "Minggu ini",
  lastWeek: "Minggu lalu",
  thisMonth: "Bulan ini",
  lastMonth: "Bulan lalu",
  thisYear: "Tahun ini",
  lastYear: "Tahun lalu",
  allTime: "Semua waktu",
  rangeStart: "Tanggal mulai",
  rangeEnd: "Tanggal akhir",
  dateRange: "Rentang tanggal",
  invalidDate: "Tanggal tidak valid.",
  dateRequired: "Tanggal wajib diisi.",
  dateRangeRequired: "Rentang tanggal wajib diisi.",
  startAfterEnd: "Tanggal mulai tidak boleh setelah tanggal akhir.",
};
