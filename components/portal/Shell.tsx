"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BadgeCheck, Bot, ChevronsLeft, ChevronsRight, FileText, FolderKanban, LayoutDashboard, ListChecks, LogOut, Menu, MessageCircleQuestion,
  Paperclip, PenLine, Send, Settings, Sparkles, X, ClipboardList, Archive, type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/portal/api";
import { waitingOnClient, type Role } from "@/lib/portal/types";
import { usePortal } from "./PortalProvider";

interface Item { href: string; label: string; icon: LucideIcon; badge?: number }

function useNav(role: Role): Item[] {
  const { projects } = usePortal();
  if (role === "client") {
    const pendingApprovals = projects.reduce((n, p) => n + waitingOnClient(p).total, 0);
    const openQs = projects.reduce((n, p) => n + p.questions.filter((q) => q.status === "sent").length, 0);
    return [
      { href: "/client/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/client/projects", label: "My Projects", icon: FolderKanban },
      { href: "/client/new", label: "Submit a Request", icon: Send },
      { href: "/client/briefs", label: "Project Briefs", icon: FileText },
      { href: "/client/clarifications", label: "Clarifications", icon: MessageCircleQuestion, badge: openQs },
      { href: "/client/approvals", label: "Approvals", icon: BadgeCheck, badge: pendingApprovals },
      { href: "/client/files", label: "Files", icon: Paperclip },
      { href: "/client/settings", label: "Settings", icon: Settings },
    ];
  }
  const answered = projects.reduce((n, p) => n + p.questions.filter((q) => q.status === "answered").length, 0);
  return [
    { href: "/freelancer/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/freelancer/new", label: "Create New Brief", icon: PenLine },
    { href: "/freelancer/projects", label: "My Projects", icon: FolderKanban },
    { href: "/freelancer/requirements", label: "Requirements", icon: ClipboardList },
    { href: "/freelancer/deliverables", label: "Deliverables", icon: ListChecks },
    { href: "/freelancer/questions", label: "Client Questions", icon: MessageCircleQuestion, badge: answered },
    { href: "/freelancer/assistant", label: "AI Assistant", icon: Bot },
    { href: "/freelancer/briefs", label: "Saved Briefs", icon: Archive },
    { href: "/freelancer/settings", label: "Settings", icon: Settings },
  ];
}

function Brand({ dark, collapsed }: { dark: boolean; collapsed?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="BriefReady home">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--color-accent)] shadow-[0_0_0_1.5px_#1c1b19]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
          <path d="M6.5 8h11M6.5 11.5h7.5" stroke="#1c1b19" strokeWidth="2" strokeLinecap="round" />
          <circle cx="7.6" cy="16.2" r="1.4" fill="#2f7d63" />
          <circle cx="12" cy="16.2" r="1.4" fill="#b97a00" />
          <circle cx="16.4" cy="16.2" r="1.4" fill="#c2453d" />
        </svg>
      </span>
      {!collapsed && <span className={`font-display text-lg font-semibold tracking-tight ${dark ? "text-white" : "text-fg"}`}>BriefReady</span>}
    </Link>
  );
}

function NavList({ items, dark, collapsed, onNavigate }: { items: Item[]; dark: boolean; collapsed?: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Portal" className="mt-6 flex flex-col gap-1">
      {items.map((it) => {
        const active = path === it.href || (it.href !== "/client/dashboard" && it.href !== "/freelancer/dashboard" && path.startsWith(it.href));
        const Icon = it.icon;
        return (
          <Link
            key={it.href}
            href={it.href}
            onClick={onNavigate}
            title={collapsed ? it.label : undefined}
            aria-current={active ? "page" : undefined}
            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors ${
              active
                ? dark ? "bg-[var(--color-accent)] text-[#1c1b19]" : "bg-[var(--color-accent)] text-[#1c1b19] shadow-[0_0_0_1.5px_#1c1b19]"
                : dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-muted hover:bg-fg/5 hover:text-fg"
            } ${collapsed ? "justify-center" : ""}`}
          >
            <Icon size={18} className="shrink-0" />
            {!collapsed && <span className="truncate">{it.label}</span>}
            {!!it.badge && (
              <span className={`${collapsed ? "absolute right-1 top-1" : "ml-auto"} grid min-w-5 place-items-center rounded-full bg-miss px-1.5 text-[11px] font-bold leading-5 text-white`}>{it.badge}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function Shell({ role, children }: { role: Role; children: ReactNode }) {
  const { user, storage } = usePortal();
  const router = useRouter();
  const reduce = useReducedMotion();
  const dark = false; // both portals use light sidebars
  const items = useNav(role);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const path = usePathname();

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("br.sidebar") === "1"); } catch { /* ignore */ }
  }, []);
  useEffect(() => setDrawer(false), [path]);

  const toggle = () => setCollapsed((c) => { try { localStorage.setItem("br.sidebar", c ? "0" : "1"); } catch { /* ignore */ } return !c; });
  const logout = async () => {
    await api("/api/auth/logout", {}).catch(() => {});
    router.replace("/login");
    router.refresh();
  };

  const sidebarClass = role === "freelancer" ? "bg-[#fbf6e8] border-r border-line" : "bg-white border-r border-line";
  const account = (
    <div className={`mt-auto border-t pt-4 ${dark ? "border-white/10" : "border-line"}`}>
      <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-accent-2)] font-display text-sm font-bold text-[#1c1b19]">{user.name.slice(0, 1)}</span>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className={`truncate text-sm font-semibold ${dark ? "text-white" : ""}`}>{user.name}</p>
            <p className={`truncate text-xs ${dark ? "text-white/55" : "text-muted"}`}>{role === "client" ? user.company || "Client" : user.headline || "Freelancer"}</p>
          </div>
        )}
        <button onClick={logout} aria-label="Sign out" title="Sign out" className={`rounded-lg p-2 ${dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-muted hover:bg-fg/5 hover:text-fg"}`}>
          <LogOut size={17} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="portal min-h-dvh font-sans">
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 84 : 272 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 32 }}
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden p-4 lg:flex ${sidebarClass}`}
      >
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
          <Brand dark={dark} collapsed={collapsed} />
        </div>
        {!collapsed && (
          <p className={`mt-4 inline-flex w-fit rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] ${dark ? "bg-white/10 text-white/70" : "bg-fg/6 text-muted"}`}>
            {role === "client" ? "Client portal" : "Freelancer workspace"}
          </p>
        )}
        <NavList items={items} dark={dark} collapsed={collapsed} />
        <button
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${collapsed ? "justify-center" : ""} ${dark ? "text-white/55 hover:bg-white/10" : "text-muted hover:bg-fg/5"}`}
        >
          {collapsed ? <ChevronsRight size={16} /> : <><ChevronsLeft size={16} /> Collapse</>}
        </button>
        {account}
      </motion.aside>

      <div className="transition-[padding] duration-300 lg:pl-[var(--sw)]" style={{ ["--sw" as string]: collapsed ? "84px" : "272px" }}>
        {user.demo && (
          <div className="sticky top-0 z-20 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-[#1c1b19] bg-[var(--color-accent)] px-4 py-2 text-center text-[13px] font-medium text-[#1c1b19]" role="status">
            <span className="inline-flex items-center gap-1.5 font-bold"><Sparkles size={14} /> Demo account</span>
            <span>Sample data in a private demo space. Your changes stay here and nothing touches real accounts.</span>
            <button onClick={logout} className="font-semibold underline underline-offset-2">Exit demo</button>
          </div>
        )}
        {!user.demo && storage === "temporary" && (
          <div className="border-b border-warn/40 bg-warn/10 px-4 py-2 text-center text-[13px] text-[#6b4a00]" role="status">
            This server is using temporary storage, so saved data can be lost when it restarts. Set up Redis (see the README) to keep it.
          </div>
        )}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-[#f7f2e8]/90 px-4 backdrop-blur lg:hidden" style={{ top: 0 }}>
          <Brand dark={false} />
          <button onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer} className="rounded-lg border border-line bg-white p-2"><Menu size={20} /></button>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">{children}</main>
      </div>

      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-[80] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-[#1c1b19]/50" onClick={() => setDrawer(false)} aria-hidden />
            <motion.div
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className={`absolute inset-y-0 left-0 flex w-[84%] max-w-[320px] flex-col p-4 ${sidebarClass}`}
              role="dialog" aria-modal="true" aria-label="Menu"
            >
              <div className="flex items-center justify-between">
                <Brand dark={dark} />
                <button onClick={() => setDrawer(false)} aria-label="Close menu" className={`rounded-lg p-2 ${dark ? "text-white/70" : "text-muted"}`}><X size={20} /></button>
              </div>
              <NavList items={items} dark={dark} onNavigate={() => setDrawer(false)} />
              {account}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
