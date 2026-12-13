"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/portal/api";
import type { ProjectDoc, ProjectsPayload, PublicUser } from "@/lib/portal/types";
import { ToastProvider, useToast } from "@/components/studio/Toast";
import type { Action } from "@/lib/server/projects";

interface Ctx {
  user: PublicUser;
  projects: ProjectDoc[];
  inbox: ProjectsPayload["inbox"];
  refreshing: boolean;
  storage: "durable" | "temporary";
  reload: () => Promise<void>;
  /** Run a project action on the server and merge the result. Throws on failure after showing a toast. */
  act: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, action: Action, quiet?: boolean) => Promise<ProjectDoc & T>;
  create: (input: Record<string, unknown>) => Promise<ProjectDoc>;
  merge: (p: ProjectDoc) => void;
  project: (id: string) => ProjectDoc | undefined;
  /** Fetch one project straight from the server when it is not in the list yet. Resolves to what it found. */
  ensure: (id: string) => Promise<ProjectDoc | undefined>;
}

const PortalCtx = createContext<Ctx | null>(null);
export const usePortal = () => {
  const c = useContext(PortalCtx);
  if (!c) throw new Error("usePortal outside provider");
  return c;
};

export function PortalProvider({ user, initial, storage, children }: { user: PublicUser; initial: ProjectsPayload; storage: "durable" | "temporary"; children: ReactNode }) {
  return (
    <ToastProvider>
      <Inner user={user} initial={initial} storage={storage}>
        {children}
      </Inner>
    </ToastProvider>
  );
}

function Inner({ user, initial, storage, children }: { user: PublicUser; initial: ProjectsPayload; storage: "durable" | "temporary"; children: ReactNode }) {
  const notify = useToast();
  const [data, setData] = useState(initial);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(0);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await api<ProjectsPayload>("/api/projects");
      last.current = JSON.stringify(next);
      setData(next);
    } catch {
      /* keep what we have */
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Live updates: poll while the tab is open, and refresh the moment it regains focus.
  // The state only changes when the server's answer is different, so nothing flickers.
  const last = useRef(JSON.stringify(initial));
  const poll = useCallback(async () => {
    if (document.visibilityState !== "visible" || busy.current) return;
    try {
      const next = await api<ProjectsPayload>("/api/projects");
      const key = JSON.stringify(next);
      if (key !== last.current && !busy.current) {
        last.current = key;
        setData(next);
      }
    } catch {
      /* try again on the next tick */
    }
  }, []);
  useEffect(() => {
    const id = setInterval(() => void poll(), 4000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
    };
  }, [poll]);

  const merge = useCallback((p: ProjectDoc) => {
    setData((d) => ({ ...d, projects: d.projects.some((x) => x.id === p.id) ? d.projects.map((x) => (x.id === p.id ? p : x)) : [p, ...d.projects], inbox: d.inbox.filter((i) => i.id !== p.id) }));
  }, []);

  const act: Ctx["act"] = useCallback(
    async (id, action, quiet) => {
      busy.current++;
      try {
        const res = await api<{ project: ProjectDoc } & Record<string, unknown>>(`/api/projects/${id}/act`, action);
        merge(res.project);
        return { ...res.project, ...res } as never;
      } catch (e) {
        if (!quiet) notify((e as Error).message, "warn");
        throw e;
      } finally {
        busy.current--;
      }
    },
    [merge, notify]
  );

  const ensure: Ctx["ensure"] = useCallback(
    async (id) => {
      try {
        const res = await api<{ project: ProjectDoc }>(`/api/projects/${encodeURIComponent(id)}`);
        merge(res.project);
        return res.project;
      } catch {
        return undefined;
      }
    },
    [merge]
  );

  const create: Ctx["create"] = useCallback(
    async (input) => {
      const res = await api<{ project: ProjectDoc }>("/api/projects", input);
      merge(res.project);
      return res.project;
    },
    [merge]
  );

  const value = useMemo<Ctx>(
    () => ({ user, projects: data.projects, inbox: data.inbox, refreshing, storage, reload, act, create, merge, ensure, project: (id) => data.projects.find((p) => p.id === id) }),
    [user, data, refreshing, storage, reload, act, create, merge, ensure]
  );
  return <PortalCtx.Provider value={value}>{children}</PortalCtx.Provider>;
}
