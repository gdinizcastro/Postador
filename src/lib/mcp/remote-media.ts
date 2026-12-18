// Baixa a mídia de um endereço público (link enviado pela IA) e guarda como as mídias enviadas pelo painel.
// Proteção contra SSRF: só http(s), e a resolução de DNS recusa endereços internos (inclusive em
// redirecionamentos e no momento da conexão, para não cair em DNS rebinding).
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { Readable } from "node:stream";
import { LimitError } from "../limits";
import { MEDIA_TYPES, saveUpload } from "../media";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 60_000;

export function isPublicAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false; // rede local, loopback, multicast/reservado
    if (a === 169 && b === 254) return false; // link-local (metadados de nuvem)
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicAddress(mapped[1]);
    if (v === "::" || v === "::1") return false;
    if (/^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("ff")) return false; // ULA, link-local, multicast
    return true;
  }
  return false;
}

// lookup usado na conexão: só deixa conectar em endereço público.
const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const list = addresses as dns.LookupAddress[];
    const bad = list.find((a) => !isPublicAddress(a.address));
    if (bad || list.length === 0) return callback(new LimitError("Esse endereço não é público."), "", 0);
    if ((options as dns.LookupOptions).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

function get(url: URL): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.get(url, { lookup: safeLookup, timeout: TIMEOUT_MS, headers: { "user-agent": "Postador/1.0 (+https://postador.site)" } }, resolve);
    req.on("timeout", () => req.destroy(new LimitError("O download demorou demais.")));
    req.on("error", reject);
  });
}

export async function downloadToMedia(opts: { workspaceId: string; url: string; maxBytes: number; mime?: string }) {
  let url: URL;
  try {
    url = new URL(opts.url);
  } catch {
    throw new LimitError("Endereço inválido.");
  }
  for (let i = 0; ; i++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new LimitError("Use um link http ou https.");
    if (url.username || url.password) throw new LimitError("Link com usuário e senha não é aceito.");
    if (net.isIP(url.hostname.replace(/^\[|\]$/g, "")) && !isPublicAddress(url.hostname.replace(/^\[|\]$/g, "")))
      throw new LimitError("Esse endereço não é público.");
    const res = await get(url);
    const status = res.statusCode ?? 0;
    if (status >= 300 && status < 400 && res.headers.location) {
      res.resume();
      if (i >= MAX_REDIRECTS) throw new LimitError("Redirecionamentos demais.");
      url = new URL(res.headers.location, url);
      continue;
    }
    if (status !== 200) {
      res.resume();
      throw new LimitError(`Não foi possível baixar o arquivo (resposta ${status}).`);
    }
    const declared = Number(res.headers["content-length"] || 0);
    if (declared > opts.maxBytes) {
      res.destroy();
      throw new LimitError(`Arquivo maior que o limite do plano (${Math.round(opts.maxBytes / 1024 / 1024)} MB).`);
    }
    const headerMime = String(res.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    const mime = MEDIA_TYPES[headerMime] ? headerMime : (opts.mime ?? guessMime(url.pathname) ?? headerMime);
    if (!MEDIA_TYPES[mime]) {
      res.destroy();
      throw new LimitError("Formato não suportado. Envie JPEG, PNG, MP4, MOV ou WEBM.");
    }
    return saveUpload({ workspaceId: opts.workspaceId, mime, body: res as Readable, maxBytes: opts.maxBytes });
  }
}

function guessMime(pathname: string) {
  const ext = pathname.toLowerCase().match(/\.(\w+)$/)?.[1];
  return ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" } as Record<string, string>)[ext ?? ""];
}
