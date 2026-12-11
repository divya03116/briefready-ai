import type { ReactNode } from "react";
import type { PMNode } from "@/lib/core/export";

/** Renders a stored brief without ever touching HTML: each node type maps to a known element. */
function marks(node: PMNode, child: ReactNode): ReactNode {
  let out = child;
  for (const m of node.marks ?? []) {
    if (m.type === "bold") out = <strong>{out}</strong>;
    else if (m.type === "italic") out = <em>{out}</em>;
    else if (m.type === "strike") out = <s>{out}</s>;
    else if (m.type === "code") out = <code className="rounded bg-fg/8 px-1 font-mono text-[0.9em]">{out}</code>;
    else if (m.type === "highlight") out = <mark>{out}</mark>;
  }
  return out;
}

function render(node: PMNode, key: number): ReactNode {
  const kids = (node.content ?? []).map((c, i) => render(c, i));
  switch (node.type) {
    case "text":
      return <span key={key}>{marks(node, node.text ?? "")}</span>;
    case "paragraph":
      return <p key={key}>{kids}</p>;
    case "heading": {
      const l = Number(node.attrs?.level ?? 2);
      return l === 1 ? <h1 key={key}>{kids}</h1> : l === 2 ? <h2 key={key}>{kids}</h2> : <h3 key={key}>{kids}</h3>;
    }
    case "bulletList":
      return <ul key={key}>{kids}</ul>;
    case "orderedList":
      return <ol key={key}>{kids}</ol>;
    case "listItem":
      return <li key={key}>{kids}</li>;
    case "taskList":
      return <ul key={key} className="tasks">{kids}</ul>;
    case "taskItem":
      return (
        <li key={key} className="flex items-start gap-2">
          <input type="checkbox" checked={!!node.attrs?.checked} readOnly disabled className="mt-1.5 h-4 w-4 accent-[#1c1b19]" aria-label="Deliverable" />
          <div>{kids}</div>
        </li>
      );
    case "blockquote":
      return <blockquote key={key}>{kids}</blockquote>;
    case "hardBreak":
      return <br key={key} />;
    default:
      return null;
  }
}

export function BriefViewer({ doc }: { doc: PMNode }) {
  return <article className="brief-view">{(doc.content ?? []).map((n, i) => render(n, i))}</article>;
}
