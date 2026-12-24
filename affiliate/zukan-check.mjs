// AIツール図鑑の公式サイトを見て回り、変化があったものだけ表示する。
//   node affiliate/zukan-check.mjs           前回の記録と比べる
//   node affiliate/zukan-check.mjs --update  いまの状態を記録し直す
// 名前の変更・引っ越し・終了に気づくための道具。ビルドや公開では使わない。
// 広告リンク(aff)しかないものは、自分で開くと計測に影響するため見に行かない。
import fs from "node:fs";
import { ZUKAN } from "./ai-zukan.mjs";

const FILE = new URL("./zukan-state.json", import.meta.url);
const before = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
const now = {};
const queue = ZUKAN.filter((t) => t.url);

async function look(t) {
  try {
    const res = await fetch(t.url, { signal: AbortSignal.timeout(20000), headers: { "user-agent": "Mozilla/5.0", "accept-language": "en" } });
    const html = await res.text();
    const title = res.ok ? (html.match(/<title[^>]*>([^<]*)/i)?.[1] || "").trim().slice(0, 100) : "";
    return { status: res.status, host: new URL(res.url).host, title };
  } catch (e) {
    return { status: 0, host: "", title: "" };
  }
}
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let t; (t = queue.shift()); ) now[t.id] = await look(t);
}));

// 自動アクセスを断るサイトがあるため、開けなかっただけでは変化とみなさない。
let changed = 0;
const unseen = [];
for (const t of ZUKAN) {
  const a = before[t.id], b = now[t.id];
  if (!b) continue;
  if (b.status !== 200) {
    if (b.status === 404 || b.status === 410) { changed++; console.log(`${t.name}\n  ページがない(${b.status}) ${t.url}`); }
    else unseen.push(t.name);
    if (a) now[t.id] = a;
    continue;
  }
  const notes = a?.status === 200 ? ["host", "title"].filter((k) => a[k] !== b[k]).map((k) => `${k}: ${a[k]} → ${b[k]}`) : [];
  if (notes.length) { changed++; console.log(`${t.name}\n  ${notes.join("\n  ")}`); }
}
if (unseen.length) console.log(`手で確認するもの: ${unseen.join("、")}`);
console.log(`[zukan] ${Object.keys(now).length}件を確認、変化 ${changed}件`);
if (process.argv.includes("--update")) {
  const sorted = Object.fromEntries(ZUKAN.filter((t) => now[t.id]).map((t) => [t.id, now[t.id]]));
  fs.writeFileSync(FILE, JSON.stringify(sorted, null, 2) + "\n");
}
