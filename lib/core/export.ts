import type { Question } from "./types";

/** Minimal Tiptap/ProseMirror JSON node. */
export interface PMNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string }[];
  content?: PMNode[];
}

type Mode = "md" | "text";

function inline(nodes: PMNode[] | undefined, mode: Mode): string {
  return (nodes ?? [])
    .map((n) => {
      if (n.type === "hardBreak") return mode === "md" ? "  \n" : "\n";
      let t = n.text ?? "";
      if (mode === "md" && t.trim()) {
        const marks = new Set((n.marks ?? []).map((m) => m.type));
        if (marks.has("code")) t = `\`${t}\``;
        if (marks.has("bold")) t = `**${t}**`;
        if (marks.has("italic")) t = `*${t}*`;
        if (marks.has("strike")) t = `~~${t}~~`;
      }
      return t;
    })
    .join("");
}

function block(node: PMNode, mode: Mode, depth = 0): string {
  const pad = "  ".repeat(depth);
  const kids = node.content ?? [];
  switch (node.type) {
    case "doc":
      return kids.map((k) => block(k, mode, depth)).filter(Boolean).join("\n\n");
    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      const text = inline(kids, mode);
      return mode === "md" ? `${"#".repeat(level)} ${text}` : text.toUpperCase();
    }
    case "paragraph":
      return inline(kids, mode);
    case "blockquote":
      return kids
        .map((k) => block(k, mode, depth))
        .join("\n")
        .split("\n")
        .map((l) => (mode === "md" ? `> ${l}` : `  “${l}”`.replace(/“”/, "")))
        .join("\n");
    case "bulletList":
    case "orderedList":
    case "taskList":
      return kids
        .map((li, i) => {
          const marker =
            node.type === "orderedList"
              ? `${i + 1}.`
              : node.type === "taskList"
                ? `- [${li.attrs?.checked ? "x" : " "}]`
                : "-";
          const [first, ...rest] = li.content ?? [];
          const head = first ? block(first, mode, depth + 1) : "";
          const tail = rest.map((r) => block(r, mode, depth + 1)).join("\n");
          return `${pad}${marker} ${head}${tail ? "\n" + tail : ""}`;
        })
        .join("\n");
    case "horizontalRule":
      return "---";
    case "codeBlock":
      return mode === "md" ? "```\n" + inline(kids, "text") + "\n```" : inline(kids, "text");
    default:
      return inline(kids, mode);
  }
}

export const docToMarkdown = (doc: PMNode) => block(doc, "md").trim() + "\n";
export const docToText = (doc: PMNode) => block(doc, "text").trim() + "\n";

export function questionsToText(qs: Question[]): string {
  return qs.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
}

export function questionsToMarkdown(qs: Question[]): string {
  return `## Questions for the client\n\n${questionsToText(qs)}\n`;
}

export function questionsToChat(qs: Question[], title: string): string {
  return (
    `Hello, thank you for sharing the details of the ${title.toLowerCase()}. ` +
    `Before I prepare a quotation, could you please clarify the following points?\n\n` +
    `${questionsToText(qs)}\n\nOnce I have your answers, I will share a detailed scope and timeline. Thank you.`
  );
}
