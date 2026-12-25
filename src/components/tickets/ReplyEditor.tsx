"use client";

import { useEffect, useRef, useState } from "react";
import { PendingButton } from "@/components/studio/PendingButton";
import { REPLY_MAX } from "@/lib/tickets/shared";

const TAGS = new Set(["P", "BR", "STRONG", "EM", "U", "H2", "H3", "H4", "UL", "OL", "LI", "BLOCKQUOTE", "A"]);
const RENAME: Record<string, string> = { B: "STRONG", I: "EM", DIV: "P", H1: "H2" };
const DROP = new Set(["SCRIPT", "STYLE", "TITLE", "TEMPLATE", "IFRAME", "OBJECT", "SVG", "MATH", "NOSCRIPT"]);
const ALIGN: Record<string, string> = { center: "al-centro", right: "al-direita", justify: "al-justificado" };
const CLASSES = Object.values(ALIGN);

// Limpa o HTML no navegador (colado ou digitado na aba HTML) antes de mostrar no editor.
// O servidor limpa de novo: é lá que a regra vale (src/lib/tickets/html.ts).
function clean(html: string) {
  const out = document.implementation.createHTMLDocument("");
  const copy = (from: Node, to: Node) => {
    for (const n of Array.from(from.childNodes)) {
      if (n.nodeType === Node.TEXT_NODE) to.appendChild(out.createTextNode(n.textContent ?? ""));
      if (!(n instanceof Element) && n.nodeType !== Node.ELEMENT_NODE) continue;
      const el = n as HTMLElement;
      const tag = RENAME[el.tagName.toUpperCase()] ?? el.tagName.toUpperCase();
      if (DROP.has(tag)) continue;
      if (!TAGS.has(tag)) { copy(el, to); continue; }
      const c = out.createElement(tag);
      const href = tag === "A" ? el.getAttribute("href")?.trim() : null;
      if (href && /^(https?:|mailto:|tel:)/i.test(href)) c.setAttribute("href", href);
      const align = CLASSES.find((k) => el.classList?.contains(k)) ?? ALIGN[el.style?.textAlign || el.getAttribute("align") || ""];
      if (align && !["A", "BR", "STRONG", "EM", "U"].includes(tag)) c.className = align;
      copy(el, c);
      to.appendChild(c);
    }
  };
  copy(new DOMParser().parseFromString(html, "text/html").body, out.body);
  return out.body.innerHTML;
}

const textLength = (html: string) => new DOMParser().parseFromString(clean(html), "text/html").body.textContent!.trim().length;

const BUTTONS: { label: string; title: string; cmd: string; arg?: string; className?: string }[] = [
  { label: "N", title: "Negrito", cmd: "bold", className: "font-bold" },
  { label: "I", title: "Itálico", cmd: "italic", className: "italic" },
  { label: "S", title: "Sublinhado", cmd: "underline", className: "underline" },
  { label: "• Lista", title: "Lista", cmd: "insertUnorderedList" },
  { label: "1. Lista", title: "Lista numerada", cmd: "insertOrderedList" },
  { label: "“ ”", title: "Citação", cmd: "formatBlock", arg: "blockquote" },
  { label: "Esquerda", title: "Alinhar à esquerda", cmd: "justifyLeft" },
  { label: "Centro", title: "Centralizar", cmd: "justifyCenter" },
  { label: "Direita", title: "Alinhar à direita", cmd: "justifyRight" },
];

// Editor da resposta com abas Visual e HTML.
export function ReplyEditor({ action, ticketId }: { action: (form: FormData) => Promise<void>; ticketId: string }) {
  const [tab, setTab] = useState<"visual" | "html">("visual");
  const [html, setHtml] = useState("");
  const [length, setLength] = useState(0);
  const [link, setLink] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const selection = useRef<Range | null>(null);

  useEffect(() => {
    if (tab !== "visual" || !area.current) return;
    document.execCommand("defaultParagraphSeparator", false, "p");
    area.current.innerHTML = clean(html);
    setLength(area.current.innerText.trim().length);
    // Só ao abrir a aba: escrever de novo a cada tecla tiraria o cursor do lugar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const sync = () => {
    if (!area.current) return;
    setHtml(clean(area.current.innerHTML));
    setLength(area.current.innerText.trim().length);
  };
  const run = (cmd: string, arg?: string) => {
    area.current?.focus();
    document.execCommand(cmd, false, arg);
    sync();
  };
  const openLink = () => {
    const s = window.getSelection();
    selection.current = s?.rangeCount && area.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    setLink("https://");
  };
  const applyLink = () => {
    const url = (link ?? "").trim();
    setLink(null);
    if (!/^(https?:\/\/|mailto:|tel:)[^\s]{3,}$/i.test(url)) return;
    area.current?.focus();
    const s = window.getSelection();
    if (selection.current && s) { s.removeAllRanges(); s.addRange(selection.current); }
    if (s?.isCollapsed) {
      const a = document.createElement("a");
      a.href = url;
      a.textContent = url;
      document.execCommand("insertHTML", false, a.outerHTML);
    } else document.execCommand("createLink", false, url);
    sync();
  };

  const btn = "rounded-md px-2.5 py-1.5 text-sm hover:bg-black/10";
  const keep = (e: React.MouseEvent) => e.preventDefault(); // não perde o texto selecionado
  const tabClass = (on: boolean) => `rounded-t-lg px-4 py-1.5 text-sm ${on ? "bg-black/5 font-semibold" : "text-black/55 hover:text-black"}`;
  return (
    <form action={action}>
      <input type="hidden" name="ticketId" value={ticketId} />
      <input type="hidden" name="html" value={html} />
      <div className="flex items-end justify-between">
        <h2 className="pb-2 font-semibold">Responder</h2>
        <div role="tablist" aria-label="Modo do editor" className="flex">
          <button type="button" role="tab" aria-selected={tab === "visual"} onClick={() => setTab("visual")} className={tabClass(tab === "visual")}>Visual</button>
          <button type="button" role="tab" aria-selected={tab === "html"} onClick={() => setTab("html")} className={tabClass(tab === "html")}>HTML</button>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl rounded-tr-none border border-black/15">
        {tab === "visual" ? (
          <>
            <div role="toolbar" aria-label="Formatação" className="flex flex-wrap gap-0.5 border-b border-black/10 bg-black/5 p-1.5">
              <select aria-label="Tipo de texto" value="" onChange={(e) => run("formatBlock", e.target.value)} className="rounded-md bg-white px-2 text-sm">
                <option value="" disabled>Estilo</option>
                <option value="p">Parágrafo</option><option value="h2">Título grande</option><option value="h3">Título médio</option><option value="h4">Título pequeno</option>
              </select>
              {BUTTONS.map((b) => <button key={b.title} type="button" title={b.title} aria-label={b.title} onMouseDown={keep} onClick={() => run(b.cmd, b.arg)} className={`${btn} ${b.className ?? ""}`}>{b.label}</button>)}
              <button type="button" onMouseDown={keep} onClick={openLink} className={btn}>Link</button>
              <button type="button" onMouseDown={keep} onClick={() => run("undo")} className={btn}>Desfazer</button>
              <button type="button" onMouseDown={keep} onClick={() => run("redo")} className={btn}>Refazer</button>
              <button type="button" onMouseDown={keep} onClick={() => { run("removeFormat"); run("unlink"); run("formatBlock", "p"); }} className={btn}>Limpar</button>
            </div>
            {link !== null && (
              <div className="flex gap-2 border-b border-black/10 p-2">
                <input autoFocus aria-label="Endereço do link" value={link} onChange={(e) => setLink(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyLink(); } if (e.key === "Escape") setLink(null); }}
                  className="min-w-0 flex-1 rounded-md border border-black/15 px-2 py-1 text-sm" />
                <button type="button" onClick={applyLink} className="rounded-md bg-brand px-3 text-sm font-semibold text-white">Aplicar</button>
                <button type="button" onClick={() => setLink(null)} className={btn}>Cancelar</button>
              </div>
            )}
            <div ref={area} contentEditable suppressContentEditableWarning role="textbox" aria-multiline aria-label="Resposta" onInput={sync}
              onPaste={(e) => {
                const rich = e.clipboardData.getData("text/html");
                if (!rich) return; // texto simples: o navegador cola sozinho
                e.preventDefault();
                document.execCommand("insertHTML", false, clean(rich));
                sync();
              }}
              className="ticket-html min-h-44 bg-white p-4 text-[15px] outline-none" />
          </>
        ) : (
          <textarea aria-label="Resposta em HTML" value={html} onChange={(e) => { setHtml(e.target.value); setLength(textLength(e.target.value)); }} spellCheck={false} className="block min-h-56 w-full bg-white p-4 font-mono text-sm outline-none" />
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={`text-xs ${length > REPLY_MAX ? "font-semibold text-red-700" : "text-black/50"}`}>
          {length.toLocaleString("pt-BR")} de {REPLY_MAX.toLocaleString("pt-BR")} letras{tab === "html" && ". Tags fora da lista são retiradas ao enviar."}
        </span>
        <PendingButton pendingText="Enviando…" disabled={length === 0 || length > REPLY_MAX} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">Enviar resposta</PendingButton>
      </div>
    </form>
  );
}
