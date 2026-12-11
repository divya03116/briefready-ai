"use client";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Heading2, Highlighter, Italic, List, ListChecks, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";
import { useRef } from "react";
import type { PMNode } from "@/lib/core/export";

interface Props {
  initial: PMNode | string;
  onChange: (doc: PMNode) => void;
}

function Btn({ on, active, label, children, disabled }: { on: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      className={`rounded-md p-1.5 transition disabled:opacity-30 ${active ? "bg-electric/15 text-electric" : "text-muted hover:bg-fg/5 hover:text-fg"}`}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const c = () => editor.chain().focus();
  return (
    <div className="no-print flex flex-wrap items-center gap-0.5 border-b border-line bg-ink-2 px-2 py-1.5">
      <Btn label="Bold" on={() => c().toggleBold().run()} active={editor.isActive("bold")}><Bold size={16} /></Btn>
      <Btn label="Italic" on={() => c().toggleItalic().run()} active={editor.isActive("italic")}><Italic size={16} /></Btn>
      <Btn label="Highlight as to be confirmed" on={() => c().toggleHighlight().run()} active={editor.isActive("highlight")}><Highlighter size={16} /></Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Heading" on={() => c().toggleHeading({ level: 2 }).run()} active={editor.isActive("heading", { level: 2 })}><Heading2 size={16} /></Btn>
      <Btn label="Bullet list" on={() => c().toggleBulletList().run()} active={editor.isActive("bulletList")}><List size={16} /></Btn>
      <Btn label="Numbered list" on={() => c().toggleOrderedList().run()} active={editor.isActive("orderedList")}><ListOrdered size={16} /></Btn>
      <Btn label="Checklist" on={() => c().toggleTaskList().run()} active={editor.isActive("taskList")}><ListChecks size={16} /></Btn>
      <Btn label="Quote" on={() => c().toggleBlockquote().run()} active={editor.isActive("blockquote")}><Quote size={16} /></Btn>
      <span className="mx-1 h-5 w-px bg-line" />
      <Btn label="Undo" on={() => c().undo().run()} disabled={!editor.can().undo()}><Undo2 size={16} /></Btn>
      <Btn label="Redo" on={() => c().redo().run()} disabled={!editor.can().redo()}><Redo2 size={16} /></Btn>
      <span className="ml-auto hidden text-[11px] text-muted sm:inline">Select any text in the brief to edit it</span>
    </div>
  );
}

export function BriefEditor({ initial, onChange }: Props) {
  const cb = useRef(onChange);
  cb.current = onChange;
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight,
      Placeholder.configure({ placeholder: "Start writing the brief…" }),
    ],
    content: initial,
    editorProps: { attributes: { class: "px-5 py-5 sm:px-7", "aria-label": "Editable project brief" } },
    onCreate: ({ editor }) => cb.current(editor.getJSON() as PMNode),
    onUpdate: ({ editor }) => cb.current(editor.getJSON() as PMNode),
  });

  if (!editor) return <div className="h-[480px] animate-pulse rounded-b-2xl bg-fg/[0.02]" />;
  return (
    <div className="brief-editor">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
