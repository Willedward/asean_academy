"use client";

import {
  Activity,
  BarChart3,
  BookOpenCheck,
  ClipboardList,
  CreditCard,
  FileQuestion,
  FlaskConical,
  Gauge,
  GraduationCap,
  HeartHandshake,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  PenLine,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
  UserCog,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

import { Avatar, focusRing, Tag } from "../components/ui";

type AdminRole = "content_admin" | "academic_admin";

type AdminIdentity = {
  displayName: string;
  email: string;
  role: AdminRole;
  /** Mentoring is switched on (ASEAN_ACADEMY_MENTORING_ENABLED), so its page shows in the menu. */
  mentoring?: boolean;
};

type AdminLink = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  academicOnly?: boolean;
  mentoringOnly?: boolean;
};

const links: AdminLink[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", icon: GraduationCap, academicOnly: true },
  { href: "/admin/questions", label: "Question analytics", icon: BarChart3 },
  { href: "/admin/reports", label: "Reports inbox", icon: FileQuestion },
  { href: "/admin/content", label: "Content review", icon: BookOpenCheck },
  { href: "/admin/gat", label: "GAT inventory", icon: ClipboardList },
  {
    href: "/admin/tutor-evaluation",
    label: "Tutor evaluation",
    icon: FlaskConical,
  },
  { href: "/admin/tutor-usage", label: "Tutor usage", icon: Gauge, academicOnly: true },
  { href: "/admin/essay-marking", label: "Essay marking", icon: PenLine },
  { href: "/admin/feedback-judging", label: "Feedback judging", icon: MessageSquareText },
  { href: "/admin/mentoring", label: "Mentoring", icon: HeartHandshake, academicOnly: true, mentoringOnly: true },
  // Family details and free access: academic administrators only (security audit M1, Jan 2027).
  { href: "/admin/invitations", label: "Invitations", icon: Send, academicOnly: true },
  { href: "/admin/waitlist", label: "Waiting list", icon: ListChecks, academicOnly: true },
  { href: "/admin/deletion-requests", label: "Deletion requests", icon: Trash2, academicOnly: true },
  // Bank details and approvals: full administrators only.
  { href: "/admin/payments", label: "Payments", icon: CreditCard, academicOnly: true },
  { href: "/admin/league", label: "League", icon: Trophy },
  { href: "/admin/audit", label: "Audit history", icon: History, academicOnly: true },
  {
    href: "/admin/users",
    label: "Users & roles",
    icon: UserCog,
    academicOnly: true,
  },
  {
    href: "/admin/essay-feedback",
    label: "Essay feedback gate",
    icon: ShieldCheck,
    academicOnly: true,
  },
  {
    href: "/admin/operations",
    label: "System status",
    icon: Activity,
    academicOnly: true,
  },
];

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "AD"
  );
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Navigation({
  identity,
  onNavigate,
}: {
  identity: AdminIdentity;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administrator navigation" className="flex flex-col gap-1">
      {links
        .filter(
          (item) =>
            (!item.academicOnly || identity.role === "academic_admin") &&
            (!item.mentoringOnly || identity.mentoring === true),
        )
        .map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-2 text-[15px] no-underline",
                active
                  ? "border-[#f2a93b] bg-[#fdf0d5] font-extrabold text-ns-ink"
                  : "border-transparent font-semibold text-ns-ink hover:bg-[#f6f4ee]",
                focusRing,
              )}
              href={href}
              key={href}
              onClick={onNavigate}
            >
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          );
        })}
    </nav>
  );
}

function Account({ identity }: { identity: AdminIdentity }) {
  const roleLabel =
    identity.role === "academic_admin"
      ? "Academic administrator"
      : "Content administrator";
  return (
    <div className="rounded-2xl border border-ns-line bg-[#fbfaf7] p-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar initials={initials(identity.displayName)} size={42} />
        <div className="min-w-0 grow">
          <p className="m-0 truncate text-sm font-extrabold">
            {identity.displayName}
          </p>
          <p
            className="m-0 truncate text-xs text-ns-muted"
            title={identity.email}
          >
            {identity.email}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        <Tag tone="brand" icon={ShieldCheck}>
          {roleLabel}
        </Tag>
        <Link
          className={cn(
            "flex h-9 items-center justify-center gap-2 rounded-full border border-ns-line-strong text-sm font-semibold no-underline hover:bg-ns-sunken",
            focusRing,
          )}
          href="/learn"
        >
          <Users size={16} aria-hidden />
          Learner view
        </Link>
        <form action="/auth/signout" method="post">
          <button
            className={cn(
              "flex h-9 w-full items-center justify-center gap-2 rounded-full border border-ns-line-strong bg-ns-raised text-sm font-semibold hover:bg-ns-sunken",
              focusRing,
            )}
            type="submit"
          >
            <LogOut size={16} aria-hidden />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

/** The learners' mark: two strokes, deep teal and amber. */
function Mark({ size = 34 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <path d="M8 30 L30 8" stroke="#0f3d40" strokeWidth={6} strokeLinecap="round" />
      <path d="M16 34 L34 16" stroke="#c87a1e" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
}

function Brand({ small }: { small?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Mark size={small ? 28 : 34} />
      <span className="flex flex-col leading-none">
        <b className={cn("font-[family-name:var(--font-display)] font-semibold tracking-[-0.01em] text-ns-ink", small ? "text-[19px]" : "text-[22px]")}>NextScholar</b>
        {small ? null : <span className="mt-1 text-[12px] font-bold text-[#8a6a2c]">Staff</span>}
      </span>
    </span>
  );
}

export function AdminShell({
  identity,
  children,
  fontClass,
}: {
  identity: AdminIdentity;
  children: ReactNode;
  /** Sets --font-display (Fraunces) for the page titles. */
  fontClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobilePanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    mobilePanelRef.current
      ?.querySelector<HTMLElement>("a[href], button:not([disabled])")
      ?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButtonRef.current?.focus();
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    function closeAtDesktop(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }
    desktop.addEventListener("change", closeAtDesktop);
    return () => desktop.removeEventListener("change", closeAtDesktop);
  }, []);

  return (
    <div className={cn("ns-root ns-admin-root ns-admin-calm min-h-dvh font-ns text-ns-ink lg:flex", fontClass)}>
      <a
        href="#main-content"
        className={cn(
          "fixed top-3 left-3 z-50 -translate-y-20 rounded-full bg-ns-ink px-4 py-2 text-sm font-bold text-white no-underline transition-transform focus:translate-y-0",
          focusRing,
        )}
      >
        Skip to content
      </a>
      <aside aria-label="Admin sections" className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col overflow-y-auto border-r border-ns-line bg-white px-4 py-5 lg:flex">
        <Link className={cn("mb-6 block rounded-xl px-2 py-1 no-underline", focusRing)} href="/admin">
          <Brand />
        </Link>
        <Navigation identity={identity} />
        <div className="mt-auto">
          <Account identity={identity} />
        </div>
      </aside>

      <div className="min-w-0 grow">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ns-line bg-white px-4 lg:hidden">
          <Link className="no-underline" href="/admin">
            <Brand small />
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            <span className="max-w-24 truncate text-xs font-semibold text-ns-muted sm:max-w-40">
              {identity.displayName}
            </span>
            <Avatar initials={initials(identity.displayName)} size={34} />
            <button
              aria-controls="admin-mobile-navigation"
              aria-expanded={open}
              aria-label={
                open
                  ? "Close administrator navigation"
                  : "Open administrator navigation"
              }
              className={cn(
                "inline-flex size-11 items-center justify-center rounded-full hover:bg-ns-sunken",
                focusRing,
              )}
              onClick={() => setOpen((value) => !value)}
              ref={menuButtonRef}
              type="button"
            >
              {open ? (
                <X size={22} aria-hidden />
              ) : (
                <Menu size={22} aria-hidden />
              )}
            </button>
          </div>
        </header>

        {open ? (
          <div
            className="fixed inset-0 top-16 z-20 bg-ns-dark/30 lg:hidden"
            onClick={(event) => {
              if (event.target !== event.currentTarget) return;
              setOpen(false);
              menuButtonRef.current?.focus();
            }}
          >
            <div
              className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-ns-line bg-ns-raised p-4 shadow-ns-lg"
              id="admin-mobile-navigation"
              ref={mobilePanelRef}
            >
              <Navigation
                identity={identity}
                onNavigate={() => setOpen(false)}
              />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Link
                  className={cn(
                    "flex h-10 items-center justify-center gap-2 rounded-full border border-ns-line-strong text-sm font-semibold no-underline",
                    focusRing,
                  )}
                  href="/learn"
                  onClick={() => setOpen(false)}
                >
                  Learner view
                </Link>
                <form action="/auth/signout" method="post">
                  <button
                    className={cn(
                      "h-10 w-full rounded-full border border-ns-line-strong bg-ns-raised text-sm font-semibold",
                      focusRing,
                    )}
                    type="submit"
                  >
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : null}

        <main
          id="main-content"
          tabIndex={-1}
          className="ns-admin-content mx-auto w-full max-w-[1320px] px-4 py-6 outline-none sm:px-6 lg:px-10 lg:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
