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
      setData(await api<ProjectsPayload>("/api/projects"));
    } catch {
      /* keep what we have */
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Pick up the other side's changes when the tab regains focus.
  useEffect(() => {
    const on = () => document.visibilityState === "visible" && !busy.current && void reload();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [reload]);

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

  const create: Ctx["create"] = useCallback(
    async (input) => {
      const res = await api<{ project: ProjectDoc }>("/api/projects", input);
      merge(res.project);
      return res.project;
    },
    [merge]
  );

  const value = useMemo<Ctx>(
    () => ({ user, projects: data.projects, inbox: data.inbox, refreshing, storage, reload, act, create, merge, project: (id) => data.projects.find((p) => p.id === id) }),
    [user, data, refreshing, storage, reload, act, create, merge]
  );
  return <PortalCtx.Provider value={value}>{children}</PortalCtx.Provider>;
}
