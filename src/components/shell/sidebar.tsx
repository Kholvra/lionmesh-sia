"use client";

import { useId, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarClock,
  ChevronRight,
  Factory,
  FileText,
  LayoutDashboard,
  Settings,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { SignOutButton } from "@/components/sign-out-button";
import { SubmitButton } from "@/components/ui/submit-button";
import { cekIzin } from "@/lib/auth/permissions";
import type { Peran } from "@/lib/auth/types";
import {
  bobotCocokRute,
  cocokRute,
  NAV_CYCLES,
  NAV_LEAVES,
  NAV_UTILITY,
  type NavCycle,
  type NavIcon,
  type NavItem,
} from "./nav";

import styles from "./sidebar.module.css";

export type NavStatus = "ready" | "loading" | "error" | "empty";

type SidebarProps = {
  nama: string;
  peran: Peran | null;
  status?: NavStatus;
  onRetry?: () => void;
};

// COMPONENTS.md specifies 16px icons on the primary sidebar.
const ICON_SIZE = 16;

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  notifikasi: Bell,
  pendapatan: TrendingUp,
  pengeluaran: TrendingDown,
  produksi: Factory,
  penggajian: Wallet,
  laporan: FileText,
  periode: CalendarClock,
  pengaturan: Settings,
};

const SKELETON_ROWS = 7;
const FOCUS_RING =
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus-dark)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]";
const ICON_CLASS = "flex-none";
const GROUP_CLASS = "m-0 flex list-none flex-col gap-[var(--space-1)] p-0";
const UTILITY_CLASS = "mt-auto";
const ROW_BASE =
  "flex min-h-[var(--button-lg-height)] items-center gap-[var(--space-2)] rounded-[var(--radius-md)] px-[var(--space-3)] text-start text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] no-underline";
const ROW_INTERACTIVE =
  "cursor-pointer border-0 bg-transparent text-[color:var(--sidebar-text)] transition-[background-color,color] duration-[var(--motion-fast)] ease-out hover:bg-[var(--sidebar-hover)] hover:text-[color:var(--white)] motion-reduce:transition-none";
const ROW = `${ROW_BASE} ${ROW_INTERACTIVE} m-0 w-full ${FOCUS_RING}`;
const ROW_ACTIVE = `${ROW} bg-[var(--sidebar-active-bg)]! text-[color:var(--sidebar-active-text)]! font-semibold! hover:bg-[var(--sidebar-active-bg)]! hover:text-[color:var(--sidebar-active-text)]!`;
const PARENT_ACTIVE = `${ROW} bg-[var(--sidebar-hover)]! text-[color:var(--white)]! font-semibold! hover:bg-[var(--sidebar-hover)]! hover:text-[color:var(--white)]!`;
const CHILD_BASE = `${ROW_BASE} items-start py-[var(--space-2)] ps-[calc(var(--space-3)_+_var(--space-5)_+_var(--space-2)_+_var(--space-3))]`;
const CHILD_ROW = `${CHILD_BASE} ${ROW_INTERACTIVE} ${FOCUS_RING}`;
const CHILD_ACTIVE = `${CHILD_ROW} bg-[var(--sidebar-hover)]! text-[color:var(--brand-500)]! font-semibold! hover:bg-[var(--sidebar-hover)]! hover:text-[color:var(--brand-500)]!`;
const CHILD_DISABLED = `${CHILD_BASE} flex-wrap cursor-not-allowed text-[color:var(--sidebar-muted)] ${FOCUS_RING}`;
const LABEL_CLASS = "min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap";
const BADGE_CLASS =
  "flex-none rounded-[var(--radius-sm)] border-[length:var(--border-width-default)] border-solid border-[var(--ink-700)] px-[var(--space-1)] text-[color:var(--sidebar-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] tracking-[var(--letter-spacing-caption)] uppercase";
const PANEL_INNER_CLASS = "min-h-0 overflow-hidden pt-[var(--space-1)]";
const LOADING_CLASS = "grid gap-[var(--space-3)] px-[var(--space-3)]";
const LOADING_TEXT_CLASS =
  "m-0 text-[color:var(--sidebar-text)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]";
const SKELETON_LIST_CLASS = "m-0 grid list-none gap-[var(--space-3)] p-0";
const SKELETON_ITEM_CLASS = "flex min-h-[var(--space-5)] items-center";
const NOTICE_CLASS =
  "grid gap-[var(--space-2)] rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--ink-700)] p-[var(--space-3)]";
const NOTICE_TEXT_BASE = "m-0 text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]";
const NOTICE_TITLE_CLASS = `${NOTICE_TEXT_BASE} font-semibold text-[color:var(--white)]`;
const NOTICE_TEXT_CLASS = `${NOTICE_TEXT_BASE} text-[color:var(--sidebar-muted)]`;
const SIDEBAR_CLASS =
  "fixed inset-y-0 start-0 z-10 flex w-[var(--layout-sidebar-width)] flex-col gap-[var(--space-6)] overflow-hidden bg-[var(--bg-sidebar)] px-[var(--space-3)] py-[var(--space-6)] text-[color:var(--sidebar-text)]";
const BRAND_CLASS = "flex flex-none flex-col gap-[var(--space-1)] px-[var(--space-3)]";
const WORDMARK_CLASS =
  "text-[color:var(--white)] text-[length:var(--font-size-section)] font-bold leading-[var(--line-height-section)] tracking-[-0.01em]";
const CAPTION_CLASS =
  "text-[color:var(--sidebar-muted)] text-[length:var(--font-size-caption)] uppercase leading-[var(--line-height-caption)] tracking-[var(--letter-spacing-caption)]";
const NAV_SCROLL_CLASS =
  "flex min-h-0 flex-1 flex-col gap-[var(--space-6)] overflow-y-auto [scrollbar-color:var(--ink-700)_var(--bg-sidebar)] [scrollbar-gutter:stable] [scrollbar-width:thin]";
const FOOTER_CLASS =
  "flex flex-none flex-col gap-[var(--space-1)] border-t-[length:var(--border-width-default)] border-solid border-t-[var(--ink-700)] p-[var(--space-3)]";
const USER_NAME_CLASS =
  "m-0 text-[color:var(--white)] text-[length:var(--font-size-body-sm)] font-semibold leading-[var(--line-height-body-sm)]";
const USER_ROLE_CLASS =
  "m-0 text-[color:var(--sidebar-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]";
const COMPANY_CLASS = `${USER_ROLE_CLASS} mb-[var(--space-2)]`;


function NavIconView({ name }: { name: NavIcon }) {
  const IconComponent = ICONS[name];
  return (
    <IconComponent aria-hidden="true" className={ICON_CLASS} size={ICON_SIZE} />
  );
}

function Leaf({ item, aktif }: { item: NavItem; aktif: boolean }) {
  return (
    <li>
      <Link
        aria-current={aktif ? "page" : undefined}
        className={aktif ? ROW_ACTIVE : ROW}
        href={item.href}
      >
        <NavIconView name={item.icon} />
        <span className={LABEL_CLASS}>{item.label}</span>
      </Link>
    </li>
  );
}

function Child({ item, aktif }: { item: NavItem; aktif: boolean }) {
  if (!item.tersedia) {
    return (
      <li>
        <span
          aria-disabled="true"
          aria-label={`${item.label} — belum tersedia, segera hadir`}
          className={`${CHILD_DISABLED} ${styles.childDisabled}`}
          role="link"
          tabIndex={0}
          title={`${item.label} — segera hadir`}
        >
          <span className={LABEL_CLASS}>{item.label}</span>
          <span aria-hidden="true" className={BADGE_CLASS}>
            BELUM
          </span>
        </span>
      </li>
    );
  }

  return (
    <li>
      <Link
        aria-current={aktif ? "page" : undefined}
        className={aktif ? CHILD_ACTIVE : CHILD_ROW}
        href={item.href}
      >
        <span className={LABEL_CLASS}>{item.label}</span>
      </Link>
    </li>
  );
}

type CycleProps = {
  cycle: NavCycle;
  dibuka: boolean;
  aktif: boolean;
  aktifHref: string | undefined;
  panelId: string;
  onToggle: () => void;
};

function Cycle({ cycle, dibuka, aktif, aktifHref, panelId, onToggle }: CycleProps) {
  const tampilBadge = !cycle.tersedia && !dibuka && !aktif;

  return (
    <li>
      <button
        aria-controls={panelId}
        aria-expanded={dibuka}
        className={aktif ? PARENT_ACTIVE : ROW}
        onClick={onToggle}
        type="button"
      >
        <NavIconView name={cycle.icon} />
        <span className={LABEL_CLASS}>{cycle.label}</span>
        {tampilBadge ? <span className={BADGE_CLASS}>BELUM</span> : null}
        <span
          aria-hidden="true"
          className={`${styles.chevron} ${dibuka ? styles.chevronOpen : ""}`}
        >
          <ChevronRight className={ICON_CLASS} size={ICON_SIZE} />
        </span>
      </button>
      <div
        className={dibuka ? `${styles.panel} ${styles.panelOpen}` : styles.panel}
        id={panelId}
        inert={!dibuka}
      >
        <div className={PANEL_INNER_CLASS}>
          <ul aria-label={`Halaman ${cycle.label}`} className={`${GROUP_CLASS} ${styles.children}`}>
            {cycle.children.map((child) => (
              <Child aktif={child.href === aktifHref} item={child} key={child.href} />
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

function NavLoading() {
  return (
    <div aria-busy="true" className={`${LOADING_CLASS} ${styles.loading}`} role="status">
      <p className={LOADING_TEXT_CLASS}>Memuat navigasi…</p>
      <ul aria-hidden="true" className={SKELETON_LIST_CLASS}>
        {Array.from({ length: SKELETON_ROWS }, (_, indeks) => (
          <li className={`${SKELETON_ITEM_CLASS} ${styles.skeletonItem}`} key={indeks}>
            <span
              className={styles.skeletonBar}
              style={{ "--skeleton-index": indeks } as CSSProperties}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function NavNotice({
  busy,
  kind,
  onRetry,
}: {
  busy: boolean;
  kind: "error" | "empty";
  onRetry: () => void;
}) {
  const gagal = kind === "error";

  return (
    <div className={NOTICE_CLASS} role={gagal ? "alert" : "status"}>
      <p className={NOTICE_TITLE_CLASS}>
        {gagal ? "Navigasi gagal dimuat." : "Belum ada navigasi tersedia."}
      </p>
      <p className={NOTICE_TEXT_CLASS}>
        {gagal
          ? "Periksa koneksi, lalu coba muat ulang navigasi."
          : "Peran ini belum memiliki halaman yang dapat dibuka."}
      </p>
      <SubmitButton
        busy={busy}
        busyLabel="Memuat ulang..."
        onClick={onRetry}
        size="sm"
        type="button"
        variant="secondary"
      >
        Coba lagi
      </SubmitButton>
    </div>
  );
}

type NavTreeProps = {
  cycles: readonly NavCycle[];
  leaves: readonly NavItem[];
  utility: readonly NavItem[];
  aktifHref: string | undefined;
  siklusAktif: string | undefined;
  siklusAwal: string | undefined;
  panelPrefix: string;
};

function NavTree({
  cycles,
  leaves,
  utility,
  aktifHref,
  siklusAktif,
  siklusAwal,
  panelPrefix,
}: NavTreeProps) {
  const [dibuka, setDibuka] = useState<string | null>(siklusAwal ?? null);

  return (
    <>
      <ul aria-label="Navigasi siklus" className={GROUP_CLASS}>
        {leaves.map((item) =>
          item.href === "/" ? (
            <Leaf aktif={item.href === aktifHref} item={item} key={item.href} />
          ) : null,
        )}
        {cycles.map((cycle) => (
          <Cycle
            aktif={cycle.id === siklusAktif}
            aktifHref={aktifHref}
            cycle={cycle}
            dibuka={cycle.id === dibuka}
            key={cycle.id}
            onToggle={() =>
              setDibuka((sekarang) => (sekarang === cycle.id ? null : cycle.id))
            }
            panelId={`${panelPrefix}-${cycle.id}`}
          />
        ))}
        {leaves.map((item) =>
          item.href !== "/" ? (
            <Leaf aktif={item.href === aktifHref} item={item} key={item.href} />
          ) : null,
        )}
      </ul>

      <ul aria-label="Navigasi pendukung" className={`${GROUP_CLASS} ${UTILITY_CLASS}`}>
        {utility.map((item) => (
          <Leaf aktif={item.href === aktifHref} item={item} key={item.href} />
        ))}
      </ul>
    </>
  );
}

export function Sidebar({
  nama,
  peran,
  status = "ready",
  onRetry,
}: SidebarProps) {
  const pathname = usePathname();
  const panelPrefix = useId();
  const [retrying, setRetrying] = useState(false);
  const bolehLihat = (aksi: NavItem["aksi"]) => {
    if (!aksi) return true;
    const daftar = typeof aksi === "string" ? [aksi] : aksi;
    return daftar.some((a) => cekIzin(peran, a));
  };
  const cycles = NAV_CYCLES.filter(
    (cycle) => bolehLihat(cycle.aksi),
  ).map((cycle) => ({
    ...cycle,
    children: cycle.children.filter(
      (child) => bolehLihat(child.aksi),
    ),
  }));
  const leaves = NAV_LEAVES.filter(
    (item) => bolehLihat(item.aksi),
  );
  const utility = NAV_UTILITY.filter(
    (item) => bolehLihat(item.aksi),
  );

  const items = [
    ...cycles.flatMap((cycle) => cycle.children),
    ...cycles,
    ...leaves,
    ...utility,
  ];
  const aktifHref = items
    .map((item) => ({
      href: item.href,
      bobot: item.tersedia ? bobotCocokRute(pathname, item.href) : 0,
    }))
    .filter((kandidat) => kandidat.bobot > 0)
    .sort((a, b) => b.bobot - a.bobot)[0]?.href;
  const siklusAktif = cycles.find(
    (cycle) =>
      cycle.href === aktifHref ||
      cycle.children.some((child) => child.href === aktifHref),
  )?.id;
  const siklusAwal = cycles.find((cycle) => cocokRute(pathname, cycle.href))?.id;

  const kosong =
    cycles.length === 0 && leaves.length === 0 && utility.length === 0;
  const tampilan = status === "ready" && kosong ? "empty" : status;
  const cobaLagi = onRetry ?? (() => window.location.reload());
  const handleRetry = () => {
    if (retrying) return;
    setRetrying(true);
    try {
      const hasil: unknown = cobaLagi();
      if (hasil instanceof Promise) {
        void hasil.then(
          () => setRetrying(false),
          () => setRetrying(false),
        );
      }
    } catch {
      setRetrying(false);
    }
  };

  return (
    <nav aria-label="Navigasi utama" className={SIDEBAR_CLASS}>
      <div className={BRAND_CLASS}>
        <span className={WORDMARK_CLASS}>Lionmesh</span>
        <span className={CAPTION_CLASS}>Sistem Informasi Akuntansi</span>
      </div>

      <div className={`${NAV_SCROLL_CLASS} ${styles.navScroll}`}>
        {tampilan === "ready" ? (
          <NavTree
            aktifHref={aktifHref}
            cycles={cycles}
            key={siklusAwal ?? "tanpa-siklus"}
            leaves={leaves}
            panelPrefix={panelPrefix}
            siklusAktif={siklusAktif}
            siklusAwal={siklusAwal}
            utility={utility}
          />
        ) : tampilan === "loading" ? (
          <NavLoading />
        ) : (
          <NavNotice
            busy={retrying}
            kind={tampilan === "error" ? "error" : "empty"}
            onRetry={handleRetry}
          />
        )}
      </div>

      <div className={FOOTER_CLASS}>
        <p className={USER_NAME_CLASS}>{nama}</p>
        <p className={USER_ROLE_CLASS}>{peran ?? "Belum memiliki peran"}</p>
        <p className={COMPANY_CLASS}>PT Lionmesh Prima Tbk</p>
        <SignOutButton />
      </div>
    </nav>
  );
}
