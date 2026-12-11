"use client";
import { AnimatePresence, motion } from "framer-motion";
import { FolderOpen, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { deleteSession, loadSessions, sessionTitle, type Session } from "@/lib/studio/session";

interface Props {
  currentId: string;
  onOpen: (s: Session) => void;
}

export function DraftsMenu({ currentId, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Session[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setList(loadSessions());
  }, [open]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button className="btn-ghost !py-1.5 text-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <FolderOpen size={15} /> <span className="hidden sm:inline">Saved drafts</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="glass absolute right-0 z-50 mt-2 w-[min(88vw,340px)] rounded-xl p-2 shadow-lg"
          >
            <div className="px-2 py-1 text-[11px] text-muted">Stored in this browser only</div>
            {list.length === 0 && <p className="px-2 py-3 text-sm text-muted">No saved drafts.</p>}
            <ul className="max-h-80 overflow-auto">
              {list.map((s) => (
                <li key={s.id} className={`flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-fg/5 ${s.id === currentId ? "bg-electric/10" : ""}`}>
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      onOpen(s);
                      setOpen(false);
                    }}
                  >
                    <div className="truncate text-sm text-fg">{sessionTitle(s)}</div>
                    <div className="text-[11px] text-muted">
                      {new Date(s.updatedAt).toLocaleString()} · {s.step === "paste" ? "Request" : s.step === "review" ? "Review" : "Brief"}
                    </div>
                  </button>
                  <button
                    aria-label="Delete draft"
                    className="rounded p-1 text-muted hover:text-miss"
                    onClick={() => {
                      deleteSession(s.id);
                      setList(loadSessions());
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
