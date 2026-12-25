// AI解説(affiliate)とラーニング(learning)の記事で共通に使う部品。
// 例文のコピー、目次、「先に結論」の枠。色は各サイトのCSS変数に合わせる。

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 記事の中の枠。AIへの頼み方や表計算の式は、そのままコピーして使えるようにする。
// ```        … 例文(コピーできる)
// ```code    … プログラムや式(コピーできる)
// ```answer  … AIから返ってきた答えの例(コピーは付けない)
// ```note    … 書いたメモや記入例(コピーは付けない)
// 種類のあとに言葉を書くと、枠の見出しがその言葉に変わる(例: ```note 会議の文字起こし)
export function renderFence(lang, text, label = "") {
  const code = `<pre><code>${esc(text.replace(/\s+$/, ""))}</code></pre>`;
  if (lang === "answer") return `<div class="sample sample-answer"><p class="sample-head">${esc(label || "AIの答えの例")}</p>${code}</div>`;
  if (lang === "note") return `<div class="sample"><p class="sample-head">${esc(label || "記入例")}</p>${code}</div>`;
  const head = label || (lang === "code" ? "コード" : "例文");
  return `<div class="sample${lang === "code" ? " sample-code" : ""}"><p class="sample-head">${esc(head)}<button type="button" class="copy-btn" data-copy>コピー</button></p>${code}</div>`;
}

// 目次。最初の見出しの直前に入れる。見出しが少ない記事には付けない。
export function insertToc(html) {
  const heads = [...html.matchAll(/<h2 id="(sec-\d+)">([\s\S]*?)<\/h2>/g)]
    .map((m) => ({ id: m[1], text: m[2].replace(/<[^>]+>/g, ""), at: m.index }))
    .filter((h) => !h.text.includes("参考リンク"));
  if (heads.length < 4) return html;
  const toc = `<details class="toc" open>
<summary>この記事の内容</summary>
<ol>${heads.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join("")}</ol>
</details>
`;
  return html.slice(0, heads[0].at) + toc + html.slice(heads[0].at);
}

// 記事の答えを先に見せる枠。frontmatter の point: に「|」区切りで書く。
export function renderPoint(raw, inline) {
  const items = String(raw || "").trim().replace(/^["']|["']$/g, "").split("|").map((t) => t.trim()).filter(Boolean);
  if (!items.length) return "";
  return `<section class="point" aria-label="先に結論">
<p class="point-head">先に結論</p>
<ul>${items.map((t) => `<li>${inline(esc(t))}</li>`).join("")}</ul>
</section>`;
}

// 2026-12-05 → 2026年12月5日
export function formatDateJa(dateStr) {
  const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日` : dateStr;
}

// 「2026年12月5日 更新  2026年8月3日 公開」。直していない記事は公開日だけ。
export function renderDates(article) {
  const time = (d, word) => `<time datetime="${esc(d)}">${esc(formatDateJa(d))} ${word}</time>`;
  return article.updated ? `${time(article.updated, "更新")}<span>${esc(formatDateJa(article.date))} 公開</span>` : time(article.date, "公開");
}

// 例文の「コピー」ボタン。押した場所の枠の中身だけを写す。
export const COPY_SCRIPT = `<script>
document.addEventListener("click", async (event) => {
  const btn = event.target.closest && event.target.closest("[data-copy]");
  if (!btn) return;
  const code = btn.closest(".sample").querySelector("code");
  let ok = true;
  try {
    await navigator.clipboard.writeText(code.textContent);
  } catch (err) {
    const range = document.createRange();
    range.selectNodeContents(code);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    ok = document.execCommand && document.execCommand("copy");
  }
  btn.textContent = ok ? "コピーしました" : "選択しました";
  setTimeout(() => { btn.textContent = "コピー"; }, 1800);
});
</script>
`;

// --ink: 文字として読めるアクセント色 / --tint: 薄い下地。サイトごとに渡す。
export const partsCss = ({ ink, tint }) => `
.sample {
  margin: 1.4rem 0;
  border: 1px solid var(--border);
  border-radius: var(--r);
  overflow: hidden;
}
.sample-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 2.75rem;
  margin: 0;
  padding: 0 0.4rem 0 1rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--muted);
  background: var(--surface-2);
}
.sample pre {
  margin: 0;
  padding: 1rem;
  border-radius: 0;
  font-size: 0.94rem;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.sample pre code { padding: 0; font-family: inherit; font-size: inherit; }
.sample-code pre code { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 0.9rem; }
.sample-answer { border-left: 4px solid ${ink}; }
.sample-answer .sample-head { color: ${ink}; background: ${tint}; }
.sample-answer pre { background: var(--surface); }
.copy-btn {
  appearance: none;
  min-width: 6.4rem;
  min-height: 2.2rem;
  padding: 0 0.7rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  color: ${ink};
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  cursor: pointer;
}
.copy-btn:hover { border-color: ${ink}; }

.crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 0 0.5rem; margin: 0; font-size: 0.82rem; color: var(--muted); }
.crumbs a { padding: 0.4rem 0; color: var(--muted); text-decoration: none; }
.crumbs a:hover, .crumbs a:focus-visible { color: ${ink}; text-decoration: underline; }

.point {
  margin: 0 0 2rem;
  padding: 1.1rem 1.25rem 1rem;
  background: ${tint};
  border-radius: var(--r);
}
.point-head { margin: 0 0 0.5rem; font-size: 0.92rem; font-weight: 700; color: ${ink}; }
.point ul { margin: 0; padding-left: 1.2rem; }
.point li { margin: 0 0 0.4rem; line-height: 1.8; }
.point li:last-child { margin-bottom: 0; }

.toc { margin: 2rem 0 0; padding: 0.35rem 1.25rem; border: 1px solid var(--border); border-radius: var(--r); }
.toc summary { padding: 0.6rem 0; font-size: 0.95rem; font-weight: 700; cursor: pointer; }
.toc ol { margin: 0 0 0.6rem; padding-left: 1.5rem; }
.toc li { margin: 0; }
.toc a { display: block; padding: 0.4rem 0; line-height: 1.6; font-size: 0.95rem; color: var(--fg); text-decoration: none; }
.toc a:hover, .toc a:focus-visible { color: ${ink}; text-decoration: underline; }
article h2 { scroll-margin-top: 5.5rem; }

/* 横にはみ出す表は、続きがある側にだけ影を出す */
.table-wrap {
  background:
    linear-gradient(90deg, var(--bg) 40%, transparent) 0 0 / 32px 100% no-repeat local,
    linear-gradient(270deg, var(--bg) 40%, transparent) 100% 0 / 32px 100% no-repeat local,
    linear-gradient(90deg, rgba(90, 100, 120, 0.32), transparent) 0 0 / 12px 100% no-repeat scroll,
    linear-gradient(270deg, rgba(90, 100, 120, 0.32), transparent) 100% 0 / 12px 100% no-repeat scroll;
}
@media (max-width: 560px) {
  .table-wrap table { font-size: 0.86rem; }
  .table-wrap th, .table-wrap td { padding: 0.55rem 0.65rem; }
  .table-wrap th { white-space: normal; }
  .table-wrap td { min-width: 6.4em; }
}

.official-link { margin: 1.4rem 0; }
.official-link a { font-weight: 700; }
.official-link a::after { content: "\\2197"; margin-left: 0.25em; font-size: 0.85em; }

.related {
  margin: 3.5rem auto 0;
  max-width: var(--measure);
  border-top: 1px solid var(--border);
  padding-top: 1.5rem;
}
.related h2 { margin: 0 0 1rem; padding: 0; border: 0; font-size: 1.1rem; color: var(--fg); }
.related h2::before { content: none; }
.related ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.7rem; }
.related li { margin: 0; }
.related-pic { flex: 0 0 7.2rem; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 3px; }
.related-pic > * { display: block; width: 100%; height: 100%; object-fit: cover; }
.related a {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.7rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  text-decoration: none;
  color: inherit;
}
.related a:hover { border-color: ${ink}; }
.related .related-title { font-weight: 700; line-height: 1.55; }
`;
