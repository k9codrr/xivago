import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Renders the small markdown subset the policy texts in lib/legal-content use:
 * "## " / "### " headings, paragraphs, "- " and "1. " lists, "| a | b |"
 * tables (first row = header), **bold** and [links](/path). Server component,
 * no dependencies, so the legal pages stay fast and readable signed out.
 */

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) {
      out.push(<b key={`${key}-b${i++}`}>{m[1]}</b>);
    } else {
      const href = m[3] ?? "";
      const external = /^(https?:|mailto:|tel:)/.test(href);
      out.push(
        external ? (
          <a key={`${key}-a${i++}`} href={href} className="underline underline-offset-2" target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
            {m[2]}
          </a>
        ) : (
          <Link key={`${key}-a${i++}`} href={href} className="underline underline-offset-2">
            {m[2]}
          </Link>
        ),
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/\*\*/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export function LegalMarkdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const line = (lines[i] ?? "").trimEnd();
    if (!line.trim()) {
      i++;
      continue;
    }
    const key = `blk${k++}`;

    if (line.startsWith("## ")) {
      const t = line.slice(3);
      blocks.push(
        <h2 key={key} id={slugify(t)} className="scroll-mt-20 pt-2">
          {inline(t, key)}
        </h2>,
      );
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      const t = line.slice(4);
      blocks.push(
        <h3 key={key} className="mb-1 mt-1 text-[14.5px] font-semibold text-white light:text-neutral-900">
          {inline(t, key)}
        </h3>,
      );
      i++;
      continue;
    }
    if (/^\s*- /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*- /.test((lines[i] ?? ""))) items.push((lines[i++] ?? "").replace(/^\s*- /, ""));
      blocks.push(
        <ul key={key}>
          {items.map((t, j) => (
            <li key={j}>{inline(t, `${key}-${j}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\s*\d+\. /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\. /.test((lines[i] ?? ""))) items.push((lines[i++] ?? "").replace(/^\s*\d+\. /, ""));
      blocks.push(
        <ol key={key} className="ml-5 list-decimal space-y-1">
          {items.map((t, j) => (
            <li key={j} className="!ml-0 !list-decimal">
              {inline(t, `${key}-${j}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }
    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith("|")) {
        const cells = (lines[i] ?? "")
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head = [], ...body] = rows;
      blocks.push(
        <div key={key} className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} className="border-b border-white/15 px-2 py-2 font-semibold text-white light:border-black/15 light:text-neutral-900">
                    {inline(c, `${key}-h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri} className="align-top">
                  {r.map((c, j) => (
                    <td key={j} className="border-b border-white/[0.07] px-2 py-2 light:border-black/[0.07]">
                      {inline(c, `${key}-${ri}-${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (line.startsWith("> ")) {
      const parts: string[] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith("> ")) parts.push((lines[i++] ?? "").slice(2));
      blocks.push(
        <div key={key} className="rounded-2xl bg-white/[0.05] px-4 py-3 ring-1 ring-white/[0.06] light:bg-black/[0.03] light:ring-black/[0.06]">
          {parts.map((p, j) => (
            <p key={j} className={j ? "mt-1.5" : undefined}>
              {inline(p, `${key}-${j}`)}
            </p>
          ))}
        </div>,
      );
      continue;
    }

    // Paragraph: consecutive plain lines.
    const para: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(## |### |\s*- |\s*\d+\. |\||> )/.test((lines[i] ?? ""))
    ) {
      para.push((lines[i++] ?? "").trim());
    }
    blocks.push(<p key={key}>{inline(para.join(" "), key)}</p>);
  }

  return <>{blocks}</>;
}
