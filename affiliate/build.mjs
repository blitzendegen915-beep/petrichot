#!/usr/bin/env node
// affiliate/build.mjs
// Zero-dependency static site generator for the affiliate blog.
// Usage: node affiliate/build.mjs
// Reads affiliate/content/*.md and writes the full site into dist/.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANALYTICS_ENABLED, ANALYTICS_TAG } from "../analytics.mjs";
import { ADS_ANY_ENABLED, ADS_TXT, adsHeadTag } from "../ads.mjs";
import { MOTION_CSS, MOTION_SCRIPT } from "../motion.mjs";
import { pageOgImage } from "./page-ogp.mjs";
import { COPY_SCRIPT, formatDateJa, insertToc, partsCss, renderDates, renderFence, renderPoint } from "../article-parts.mjs";
import { TOOLS } from "./tools.mjs";
import { ZUKAN, ZUKAN_CATEGORIES, ZUKAN_CHECKED } from "./ai-zukan.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const AFFILIATE_DIR = __dirname;
const CONTENT_DIR = path.join(AFFILIATE_DIR, "content");
const STATIC_DIR = path.join(AFFILIATE_DIR, "static");
const DIST_DIR = path.join(ROOT, "dist");

// ---------------------------------------------------------------------------
// Config / links
// ---------------------------------------------------------------------------

function readJson(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[build] Could not read ${filePath}: ${err.message}`);
    return fallback;
  }
}

const CONFIG = readJson(path.join(AFFILIATE_DIR, "site.config.json"), {
  siteName: "AIツールの透視図",
  baseUrl: "https://blitzendegen915-beep.github.io/petrichot",
  blogPath: "",
  author: "AIツールの透視図編集部",
  description: "AIツールの比較・レビュー・活用術を毎日更新",
});

const LINKS = readJson(path.join(AFFILIATE_DIR, "links.json"), {});

const SITE_ROOT_URL = `${CONFIG.baseUrl}/`;
const BLOG_INDEX_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/`;
const BLOG_OUT_DIR = path.join(DIST_DIR, ...CONFIG.blogPath.split("/").filter(Boolean));

function articleUrl(slug) {
  return `${CONFIG.baseUrl}${CONFIG.blogPath}/${slug}/`;
}

function tagUrl(tag) {
  return `${CONFIG.baseUrl}${CONFIG.blogPath}/tag/${encodeURIComponent(tag)}/`;
}

function categoryUrl(category) {
  return `${CONFIG.baseUrl}${CONFIG.blogPath}/category/${encodeURIComponent(category)}/`;
}

// 一覧系ページ(トップ/カテゴリ/タグ)のページ送り。1ページ目は既存URLのまま
// (`/`, `/category/x/`, `/tag/x/`)を維持し、2ページ目以降だけ `page/N/` を足す。
const PER_PAGE = 20;

function paginate(items, perPage) {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  return Array.from({ length: totalPages }, (_, i) => items.slice(i * perPage, (i + 1) * perPage));
}

function pagedUrl(baseUrl, page) {
  return page <= 1 ? baseUrl : `${baseUrl}page/${page}/`;
}

function pagedOutPath(baseDir, page) {
  return page <= 1
    ? path.join(baseDir, "index.html")
    : path.join(baseDir, "page", String(page), "index.html");
}

// If affiliate/static/ogp.png exists it is copied to dist/static/ogp.png and
// referenced as the default OGP image site-wide; otherwise pages fall back
// to the previous (image-less) meta behavior.
const HAS_OGP_IMAGE = fs.existsSync(path.join(STATIC_DIR, "ogp.png"));
const OGP_IMAGE_URL = HAS_OGP_IMAGE ? `${CONFIG.baseUrl}/static/ogp.png` : null;
const HAS_FAVICON = fs.existsSync(path.join(STATIC_DIR, "favicon.svg"));

// 記事ごとのOGP画像(affiliate/ogp.mjs が作る)。無い記事は共通の ogp.png を使う。
function articleOgImage(slug) {
  return fs.existsSync(path.join(STATIC_DIR, "ogp", `${slug}.jpg`))
    ? `${CONFIG.baseUrl}/static/ogp/${slug}.jpg`
    : OGP_IMAGE_URL;
}

// 万一ページにHTMLが紛れ込んだ場合の被害を、実害の大きい3つに絞って抑える。
//   base-uri   … <base>を差し込んで相対URLの行き先を丸ごと乗っ取る手口を防ぐ
//   object-src … <object>/<embed>による埋め込み実行を止める
//   form-action… 差し込まれたフォームが外部へ送信するのを防ぐ(同一オリジンのみ許可)
// script-src/style-src はあえて縛っていない。ページ内にインラインの
// <script>と<style>があり、'unsafe-inline'を付けざるを得ないため実質的な
// 防御にならず、将来AdSenseを入れるときに配信ドメインを追い続ける保守も増える。
// img-srcも縛らない(A8の計測画像を落とすと成果が計上されなくなる)。
// なお frame-ancestors は meta では効かないので、ここには含めていない。
const CSP_META =
  `<meta http-equiv="Content-Security-Policy" content="base-uri 'none'; object-src 'none'; form-action 'self'">`;

// 記事がこの本数未満のタグページは中身が薄く、記事カード1枚と大差ない。
// noindexにしてsitemapからも外し、クローラーを記事本体に集中させる。
// (リンク自体は残るので読者は今までどおり辿れる)
const TAG_INDEX_MIN = 6;
// 記事の下に並べるタグは、この本数以上の記事があるものだけにする。
const TAG_LINK_MIN = 4;
const PUBLISHER_JSONLD = {
  "@type": "Organization",
  name: CONFIG.siteName,
  url: CONFIG.baseUrl,
  ...(HAS_FAVICON ? { logo: { "@type": "ImageObject", url: `${CONFIG.baseUrl}/static/favicon-512.png` } } : {}),
};

const DISCLOSURE_TEXT =
  "※本記事にはプロモーション(アフィリエイト広告)が含まれています。";

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function rmrf(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeFile(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, "utf8");
}

// ---------------------------------------------------------------------------
// Frontmatter parsing (YAML-lite, hand-rolled)
// ---------------------------------------------------------------------------

function stripQuotes(val) {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseTags(raw) {
  if (raw === undefined || raw === null || raw === "") return [];
  const trimmed = String(raw).trim();
  if (trimmed.startsWith("[")) {
    try {
      const jsonish = trimmed.replace(/'/g, '"');
      const parsed = JSON.parse(jsonish);
      if (Array.isArray(parsed)) return parsed.map((t) => String(t).trim()).filter(Boolean);
    } catch (err) {
      // fall through to comma-list handling below
    }
    return trimmed
      .replace(/^\[/, "")
      .replace(/\]$/, "")
      .split(",")
      .map((s) => stripQuotes(s.trim()))
      .filter(Boolean);
  }
  return trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: raw };
  }
  const [, yamlBlock, body] = match;
  const data = {};
  for (const line of yamlBlock.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    data[key] = val;
  }
  data.tags = parseTags(data.tags);
  return { data, body };
}

// ---------------------------------------------------------------------------
// Affiliate CTA rendering
// ---------------------------------------------------------------------------

// 1本の記事に同じ広告が2回出るときは、2回目からボタンだけにする。記事ごとに空にする。
let offersShown = new Set();

// 広告ボタン。aタグには links.json のURLをそのまま使い、追跡パラメータには触れない。
function renderAdButton(link, text) {
  return `<a class="aff-btn" href="${escapeHtml(link.url)}" rel="sponsored nofollow noopener" target="_blank">${escapeHtml(text)}</a>`;
}

const PR_BADGE = '<span class="disclosure-badge">PR</span>';

// 押す前に「何が、いくらで、何に気をつけるか」まで分かるカードで出す。
function renderOffer(id, link) {
  const o = link.offer;
  const btn = renderAdButton(link, o.cta);
  if (offersShown.has(id)) {
    return `<div class="offer offer-mini"><p class="offer-kind">${PR_BADGE}<b>${escapeHtml(o.name)}</b></p>${btn}</div>`;
  }
  offersShown.add(id);
  return `<aside class="offer" aria-label="${escapeHtml(o.name)}の広告">
<p class="offer-kind">${PR_BADGE}${escapeHtml(o.kind)}</p>
<p class="offer-name">${escapeHtml(o.name)}</p>
<p class="offer-lead">${escapeHtml(o.lead)}</p>
<ul class="offer-points">${o.points.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
${btn}
<p class="offer-note">${escapeHtml(o.note)}<span>内容は${escapeHtml(formatDateJa(o.checked))}に公式サイトで確認しました。</span></p>
</aside>`;
}

// 診断の結果に出すボタン。カードは大きすぎるので、ボタンだけにする。
function renderCtaButton(id) {
  const link = LINKS[id];
  if (!link || link.paused) return "";
  if (link.url) return `<div class="aff-cta">${renderAdButton(link, link.offer?.cta || link.label)}<small>広告リンクです</small></div>`;
  return link.official
    ? `<div class="aff-cta"><a class="aff-btn" href="${escapeHtml(link.official)}" rel="nofollow noopener" target="_blank">${escapeHtml(link.name || id)}の公式サイトを開く</a></div>`
    : "";
}

function renderCta(id, standalone) {
  const link = LINKS[id];
  if (!link) {
    console.warn(`[build] Unknown affiliate id in {{aff:${id}}} — skipping.`);
    return "";
  }
  // 提供元が新規申し込みを止めている間は、押しても申し込めない広告を出さない。
  // links.json の paused を消せば元の広告に戻る(ASPのURLはそのまま残してある)。
  if (link.paused) {
    const { name, checked } = link.paused;
    const text = `${escapeHtml(name)}は、新規申し込みの受付を停止しています(${escapeHtml(formatDateJa(checked))}確認)。`;
    const alt = `<a href="${SHINDAN_URL}">ほかの候補をAIツール診断で探す</a>`;
    return standalone ? `<p class="aff-paused">${text}再開の案内は公式サイトでご確認ください。${alt}</p>` : `${text}${alt}。`;
  }
  if (link.url && link.url.trim()) {
    if (standalone && link.offer) return renderOffer(id, link);
    const btn = renderAdButton(link, link.offer?.cta || link.label || id);
    return standalone ? `<div class="aff-cta">${btn}</div>` : btn;
  }
  if (!link.official) {
    console.warn(`[build] Affiliate id "${id}" has no url or official fallback — skipping.`);
    return "";
  }
  // 報酬の出ない公式リンク。広告ではないので、目立つボタンやPR表示は付けない。
  const plain = `<a href="${escapeHtml(link.official)}" rel="noopener" target="_blank">${escapeHtml(link.name || id)}の公式サイトを開く</a>`;
  return standalone ? `<p class="official-link">${plain}</p>` : plain;
}

const AFF_RE = /\{\{aff:([\w-]+)\}\}/g;
const AFF_STANDALONE_RE = /^\{\{aff:([\w-]+)\}\}$/;

// ---------------------------------------------------------------------------
// Minimal markdown renderer
// ---------------------------------------------------------------------------

// 記事内リンクは絶対URLで書かれているため、ホスト名で自サイトかどうかを判定する。
// 自サイトなら target="_blank" を付けない（同じタブで回遊できるようにする）。
const SITE_HOST = (() => {
  try {
    return new URL(CONFIG.baseUrl).host;
  } catch {
    return "";
  }
})();

function isExternalUrl(url) {
  if (!/^https?:\/\//i.test(url)) return false;
  try {
    return new URL(url).host !== SITE_HOST;
  } catch {
    return true;
  }
}

function renderInline(escapedText) {
  let out = escapedText;
  // inline code
  out = out.replace(/`([^`]+)`/g, (_m, code) => `<code>${code}</code>`);
  // bold
  out = out.replace(/\*\*([^*]+)\*\*/g, (_m, txt) => `<strong>${txt}</strong>`);
  // links（自サイトへのリンクは同じタブで開く）
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, url) => {
    const rel = isExternalUrl(url) ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${url}"${rel}>${text}</a>`;
  });
  // affiliate placeholders embedded mid-paragraph
  out = out.replace(AFF_RE, (_m, id) => renderCta(id, false));
  return out;
}

// ```svg ブロックは図としてそのまま出力する。エスケープを外す唯一の経路なので、
// 使えるタグを図形要素だけに絞り、スクリプト実行につながる書き方はビルドを止める。
const SVG_ALLOWED_TAGS = new Set([
  "svg", "g", "defs", "title", "desc", "path", "rect", "circle", "ellipse",
  "line", "polyline", "polygon", "text", "tspan", "marker", "linearGradient",
  "radialGradient", "stop", "use", "symbol", "clipPath", "mask",
]);

function assertSafeSvg(svg) {
  if (!/^\s*<svg[\s>]/.test(svg)) {
    throw new Error("svgブロックは <svg> で始める必要があります");
  }
  if (/<\s*script/i.test(svg)) {
    throw new Error("svgブロックに <script> は書けません");
  }
  if (/\son[a-zA-Z]+\s*=/.test(svg)) {
    throw new Error("svgブロックにイベントハンドラ属性(onclick等)は書けません");
  }
  if (/javascript\s*:/i.test(svg)) {
    throw new Error("svgブロックに javascript: URL は書けません");
  }
  for (const m of svg.matchAll(/<\s*\/?\s*([a-zA-Z][a-zA-Z0-9:_-]*)/g)) {
    if (!SVG_ALLOWED_TAGS.has(m[1])) {
      throw new Error(`svgブロックで使えないタグです: <${m[1]}>`);
    }
  }
}

// 記事に埋め込む対話型ウィジェット。
// 記事側は ```widget <名前> と書くだけで、HTMLは全てここで組み立てる。
// 入力はすべてブラウザ内で完結し、どこにも送信しない。
const WIDGETS = {
  "prompt-builder": renderPromptBuilder,
};

// 「目的・条件・形式」を埋めるとプロンプトが組み上がるツール。
// 記事で説明した型を、読んだその場で試せるようにするのが狙い。
function renderPromptBuilder() {
  const presets = [
    {
      label: "メールの返信",
      purpose: "取引先へ納期変更のお詫びと新しい日程の連絡をする",
      reader: "取引先の担当者(面識あり)",
      cond: "丁寧すぎない敬語。言い訳を並べない。代替案を必ず添える",
      form: "件名と本文に分ける。本文は250字程度",
    },
    {
      label: "長文の要約",
      purpose: "会議の議事録から、参加していない人が判断できる形に要約する",
      reader: "会議に出ていない上司",
      cond: "決まったことと保留のことを分ける。発言者名は残す",
      form: "箇条書き。先に結論、次に保留事項",
    },
    {
      label: "企画のたたき台",
      purpose: "新サービスの告知に使うSNS投稿の案を出す",
      reader: "既存顧客",
      cond: "誇大な表現を使わない。値引きを前面に出さない",
      form: "3案。それぞれ120字以内",
    },
  ];

  const field = (id, label, ph) => `
      <label class="pb-field">
        <span class="pb-label">${escapeHtml(label)}</span>
        <textarea id="${id}" rows="2" placeholder="${escapeHtml(ph)}"></textarea>
      </label>`;

  return `
<div class="pb" id="pb">
  <div class="pb-head">
    <strong>プロンプト組み立てツール</strong>
    <span class="pb-note">入力はこのページの中だけで処理され、どこにも送信されません</span>
  </div>

  <div class="pb-presets">
    <span class="pb-presets-label">例を入れる：</span>
    ${presets
      .map(
        (p, i) =>
          `<button type="button" class="pb-preset" data-i="${i}">${escapeHtml(p.label)}</button>`,
      )
      .join("\n    ")}
  </div>

  <div class="pb-grid">
    ${field("pb-purpose", "目的 — 何のために使うか", "例: 取引先へ納期変更のお詫びを送る")}
    ${field("pb-reader", "相手 — 誰が読むか", "例: 取引先の担当者(面識あり)")}
    ${field("pb-cond", "条件 — 守ってほしいこと", "例: 丁寧すぎない敬語。代替案を添える")}
    ${field("pb-form", "形式 — どんな形で出すか", "例: 件名と本文に分ける。250字程度")}
  </div>

  <div class="pb-out-head">
    <span>できあがったプロンプト</span>
    <button type="button" class="pb-copy" id="pb-copy">コピー</button>
  </div>
  <pre class="pb-out" id="pb-out"></pre>
</div>
<script>
(function () {
  var presets = ${JSON.stringify(presets).replace(/</g, "\\u003c")};
  var ids = ["purpose", "reader", "cond", "form"];
  var el = {};
  ids.forEach(function (k) { el[k] = document.getElementById("pb-" + k); });
  var out = document.getElementById("pb-out");
  var copy = document.getElementById("pb-copy");

  function line(prefix, v) { return v.trim() ? prefix + v.trim() + "\\n" : ""; }

  function build() {
    var s = "";
    s += line("【目的】", el.purpose.value);
    s += line("【読む人】", el.reader.value);
    s += line("【条件】", el.cond.value);
    s += line("【出力の形式】", el.form.value);
    if (!s) {
      out.textContent = "上の4つを埋めると、ここにプロンプトが組み上がります。すべて埋める必要はありません。";
      out.classList.add("is-empty");
      return;
    }
    out.classList.remove("is-empty");
    out.textContent =
      "以下の条件で作成してください。\\n\\n" + s +
      "\\n分からない点があれば、書き始める前に質問してください。";
  }

  ids.forEach(function (k) { el[k].addEventListener("input", build); });

  document.querySelectorAll(".pb-preset").forEach(function (b) {
    b.addEventListener("click", function () {
      var p = presets[Number(b.dataset.i)];
      el.purpose.value = p.purpose;
      el.reader.value = p.reader;
      el.cond.value = p.cond;
      el.form.value = p.form;
      build();
    });
  });

  copy.addEventListener("click", function () {
    if (out.classList.contains("is-empty")) return;
    navigator.clipboard.writeText(out.textContent).then(function () {
      copy.textContent = "コピーしました";
      setTimeout(function () { copy.textContent = "コピー"; }, 1600);
    }).catch(function () {
      copy.textContent = "コピーできませんでした";
      setTimeout(function () { copy.textContent = "コピー"; }, 1600);
    });
  });

  build();
})();
</script>`;
}

function renderFigure(svg, caption) {
  assertSafeSvg(svg);
  const cap = caption
    ? `<figcaption>${renderInline(escapeHtml(caption))}</figcaption>`
    : "";
  return `<figure class="diagram">${svg}${cap}</figure>`;
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const htmlParts = [];
  let i = 0;
  let h2Count = 0;
  offersShown = new Set();

  function flushParagraph(buf) {
    if (!buf.length) return;
    const joined = buf.join("<br>");
    htmlParts.push(`<p>${renderInline(joined)}</p>`);
  }

  let paragraphBuf = [];

  function flush() {
    flushParagraph(paragraphBuf);
    paragraphBuf = [];
  }

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // fenced code block（```svg は図として出力）
    if (trimmed.startsWith("```")) {
      flush();
      const info = trimmed.slice(3).trim();
      const lang = info.split(/\s+/)[0].toLowerCase();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      const rawBlock = codeLines.join("\n");
      if (lang === "svg") {
        htmlParts.push(renderFigure(rawBlock, info.slice(3).trim()));
        continue;
      }
      // 記事に埋め込む対話型ウィジェット。名前で引くだけにして、
      // 記事側から任意のHTMLを差し込めないようにしておく。
      if (lang === "widget") {
        const name = info.split(/\s+/)[1] || "";
        const widget = WIDGETS[name];
        if (!widget) throw new Error(`未知のwidgetです: ${name || "(名前なし)"}`);
        htmlParts.push(widget());
        continue;
      }
      htmlParts.push(renderFence(lang, rawBlock, info.slice(lang.length).trim()));
      continue;
    }

    // standalone affiliate placeholder
    if (AFF_STANDALONE_RE.test(trimmed)) {
      flush();
      const id = trimmed.match(AFF_STANDALONE_RE)[1];
      htmlParts.push(renderCta(id, true));
      i++;
      continue;
    }

    // GFM table: header row + separator row
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim()) &&
      lines[i + 1].includes("-")
    ) {
      flush();
      const splitRow = (row) => {
        let cells = row.trim().split("|").map((c) => c.trim());
        if (cells.length && cells[0] === "") cells = cells.slice(1);
        if (cells.length && cells[cells.length - 1] === "") cells = cells.slice(0, -1);
        return cells;
      };
      const headers = splitRow(lines[i]);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      const th = headers.map((h) => `<th>${renderInline(escapeHtml(h))}</th>`).join("");
      const trs = rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(escapeHtml(c))}</td>`).join("")}</tr>`)
        .join("");
      htmlParts.push(
        `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></div>`
      );
      continue;
    }

    // horizontal rule
    if (/^-{3,}$/.test(trimmed)) {
      flush();
      htmlParts.push("<hr>");
      i++;
      continue;
    }

    // headings
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flush();
      const level = Math.max(headingMatch[1].length, 2); // body h1 demoted: page h1 is the frontmatter title
      const id = level === 2 ? ` id="sec-${++h2Count}"` : "";
      htmlParts.push(`<h${level}${id}>${renderInline(escapeHtml(headingMatch[2]))}</h${level}>`);
      i++;
      continue;
    }

    // blockquote
    if (trimmed.startsWith("> ")) {
      flush();
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const inner = quoteLines.map((l) => renderInline(escapeHtml(l))).join("<br>");
      htmlParts.push(`<blockquote><p>${inner}</p></blockquote>`);
      continue;
    }

    // unordered list
    if (/^-\s+/.test(trimmed)) {
      flush();
      const items = [];
      while (i < lines.length && /^-\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^-\s+/, ""));
        i++;
      }
      const li = items.map((it) => `<li>${renderInline(escapeHtml(it))}</li>`).join("");
      htmlParts.push(`<ul>${li}</ul>`);
      continue;
    }

    // ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      flush();
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      const li = items.map((it) => `<li>${renderInline(escapeHtml(it))}</li>`).join("");
      htmlParts.push(`<ol>${li}</ol>`);
      continue;
    }

    // blank line -> paragraph separator
    if (trimmed === "") {
      flush();
      i++;
      continue;
    }

    // plain paragraph line
    paragraphBuf.push(escapeHtml(line));
    i++;
  }

  flush();
  return htmlParts.join("\n");
}

// ---------------------------------------------------------------------------
// Sources / references section styling
// ---------------------------------------------------------------------------
// Detects an "## 参考リンク" heading in the rendered article HTML and wraps
// that section (heading + everything after it) in <section class="sources">
// so it can be styled distinctly (smaller type, top border, external-link
// affordance). A small post-processing step on already-rendered HTML rather
// than a markdown-parser change, since the section is just a normal h2 + list.

function wrapSourcesSection(html) {
  const headingRe = /<h2[^>]*>[\s\S]*?<\/h2>/g;
  let match;
  let sourcesStart = -1;
  while ((match = headingRe.exec(html))) {
    if (match[0].includes("参考リンク")) {
      sourcesStart = match.index;
      break;
    }
  }
  if (sourcesStart === -1) return html;
  const before = html.slice(0, sourcesStart);
  const after = html.slice(sourcesStart);
  return `${before}<section class="sources">\n${after}\n</section>`;
}

// ---------------------------------------------------------------------------
// Per-article generated eyecatch (inline SVG, deterministic, zero assets)
// ---------------------------------------------------------------------------
// Every article gets a decorative abstract SVG derived from its slug (seeds
// the geometry so each article looks different) and category (drives the
// color scheme, reusing the same hue families as categoryChipClass so it
// stays on-brand). Colors are emitted as CSS custom properties so the same
// markup adapts correctly to light/dark automatically. No runtime JS.

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return function rand() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const EYECATCH_PALETTE = {
  "chip-edu": { main: "var(--eye-edu)", soft: "var(--eye-edu-soft)" },
  "chip-a": { main: "var(--eye-a)", soft: "var(--eye-a-soft)" },
  "chip-b": { main: "var(--eye-b)", soft: "var(--eye-b-soft)" },
  "chip-c": { main: "var(--eye-c)", soft: "var(--eye-c-soft)" },
  "chip-d": { main: "var(--eye-d)", soft: "var(--eye-d-soft)" },
  "chip-e": { main: "var(--eye-e)", soft: "var(--eye-e-soft)" },
};

function eyecatchPalette(category) {
  const cls = categoryChipClass(category);
  return EYECATCH_PALETTE[cls] || { main: "var(--accent)", soft: "var(--accent-soft)" };
}

// 記事専用の絵がある場合は、自動生成の図形の代わりに使う。
// affiliate/static/eyecatch/<slug>-1360.webp と <slug>-720.webp の2枚で1組。
// 飾りの絵なので alt は空にし、読み上げの邪魔をしない。
function eyecatchHtml(article, place) {
  const file = (w) => `eyecatch/${article.slug}-${w}.webp`;
  if (![1360, 720].every((w) => fs.existsSync(path.join(STATIC_DIR, file(w))))) return article.eyecatchSvg;
  const hero = place === "hero";
  return `<img class="eyecatch-img" src="/static/${file(hero ? 1360 : 720)}" srcset="/static/${file(720)} 720w, /static/${file(1360)} 1360w" sizes="${hero ? "(max-width: 720px) 100vw, 680px" : "auto, (max-width: 700px) calc(100vw - 40px), 460px"}" width="1360" height="765" alt="" ${hero ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function generateEyecatch(slug, category) {
  const rand = mulberry32(hashStr(slug));
  const { main, soft } = eyecatchPalette(category);
  const W = 600;
  const H = 200;
  const shapes = [`<rect width="${W}" height="${H}" fill="${soft}"/>`];
  const variant = Math.floor(rand() * 4);

  if (variant === 0) {
    // Layered translucent circles.
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const cx = (rand() * W).toFixed(1);
      const cy = (rand() * H).toFixed(1);
      const r = (30 + rand() * 90).toFixed(1);
      const op = (0.12 + rand() * 0.22).toFixed(2);
      shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${main}" fill-opacity="${op}"/>`);
    }
  } else if (variant === 1) {
    // Diagonal stripes plus a faint ring accent.
    const n = 5 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) {
      const x = (-100 + (i * (W + 200)) / n + rand() * 30).toFixed(1);
      const op = (0.08 + rand() * 0.18).toFixed(2);
      const sw = (6 + rand() * 18).toFixed(1);
      shapes.push(
        `<line x1="${x}" y1="-20" x2="${(Number(x) + 160).toFixed(1)}" y2="${H + 20}" stroke="${main}" stroke-width="${sw}" stroke-opacity="${op}"/>`
      );
    }
    const r = (70 + rand() * 60).toFixed(1);
    const cx = (rand() * W).toFixed(1);
    const cy = (rand() * H).toFixed(1);
    shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${main}" stroke-width="3" stroke-opacity="0.35"/>`);
  } else if (variant === 2) {
    // Scattered dot grid plus a large soft ring.
    const cols = 8;
    const rows = 4;
    const gap = W / cols;
    for (let cxi = 0; cxi < cols; cxi++) {
      for (let ryi = 0; ryi < rows; ryi++) {
        if (rand() > 0.55) continue;
        const cx = (gap * cxi + gap / 2 + (rand() - 0.5) * 10).toFixed(1);
        const cy = ((H / rows) * ryi + H / rows / 2 + (rand() - 0.5) * 10).toFixed(1);
        const r = (3 + rand() * 5).toFixed(1);
        shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${main}" fill-opacity="0.4"/>`);
      }
    }
    const r = (60 + rand() * 50).toFixed(1);
    shapes.push(
      `<circle cx="${(W * 0.78).toFixed(1)}" cy="${(H * 0.5).toFixed(1)}" r="${r}" fill="none" stroke="${main}" stroke-width="10" stroke-opacity="0.18"/>`
    );
  } else {
    // Concentric arcs.
    const cx = (rand() * W).toFixed(1);
    const cy = (H / 2 + (rand() - 0.5) * 40).toFixed(1);
    const n = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const r = (20 + i * (18 + rand() * 10)).toFixed(1);
      const op = Math.max(0.08, 0.35 - i * 0.05).toFixed(2);
      shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${main}" stroke-width="2.5" stroke-opacity="${op}"/>`);
    }
  }

  // Occasional large decorative "AI" glyph tucked in a corner.
  if (rand() > 0.4) {
    const rightAligned = rand() > 0.5;
    const gx = rightAligned ? W - 34 : 34;
    const anchor = rightAligned ? "end" : "start";
    shapes.push(
      `<text x="${gx}" y="${H - 26}" text-anchor="${anchor}" font-family="sans-serif" font-weight="700" font-size="86" fill="${main}" fill-opacity="0.10">AI</text>`
    );
  }

  return `<svg class="eyecatch-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${shapes.join(
    ""
  )}</svg>`;
}

// ---------------------------------------------------------------------------
// Content loading
// ---------------------------------------------------------------------------

function loadArticles() {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.warn(`[build] Content directory not found (${CONTENT_DIR}); building with 0 articles.`);
    return [];
  }
  const files = fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.toLowerCase().endsWith(".md"))
    .sort();

  if (files.length === 0) {
    console.warn(`[build] No markdown files found in ${CONTENT_DIR}; building with 0 articles.`);
  }

  const articles = [];
  const seenSlugs = new Set();

  for (const file of files) {
    const fullPath = path.join(CONTENT_DIR, file);
    let raw;
    try {
      raw = fs.readFileSync(fullPath, "utf8");
    } catch (err) {
      console.warn(`[build] Skipping ${file}: could not read file (${err.message})`);
      continue;
    }
    const { data, body: rawBody } = parseFrontmatter(raw);
    const body = rawBody.replace(/^\s*# [^\n]*\r?\n/, "");

    if (!data.title || !data.slug) {
      console.warn(`[build] Skipping ${file}: missing required frontmatter (title/slug).`);
      continue;
    }
    if (seenSlugs.has(data.slug)) {
      console.warn(`[build] Skipping ${file}: duplicate slug "${data.slug}" (already used).`);
      continue;
    }
    seenSlugs.add(data.slug);

    const category = data.category || "AIツール";
    articles.push({
      title: data.title,
      description: data.description || "",
      slug: data.slug,
      date: data.date || "1970-01-01",
      // 記事を書き直したときだけ frontmatter に updated: を足す。
      // sitemap の lastmod と JSON-LD の dateModified に使う。
      updated: /^\d{4}-\d{2}-\d{2}$/.test(data.updated || "") ? data.updated : "",
      category,
      tags: data.tags || [],
      pointHtml: renderPoint(data.point, renderInline),
      bodyHtml: insertToc(wrapSourcesSection(renderMarkdown(body))),
      // ASPのリンク(links.json の url)が入った広告を含むか。関連記事の並びに使う。
      monetized: [...body.matchAll(AFF_RE)].some((m) => Boolean(LINKS[m[1]]?.url) && !LINKS[m[1]].paused),
      eyecatchSvg: generateEyecatch(data.slug, category),
      sourceFile: file,
    });
  }

  articles.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return articles;
}

// ---------------------------------------------------------------------------
// HTML page shell (shared CSS, OGP, JSON-LD)
// ---------------------------------------------------------------------------

const PARTS_CSS = partsCss({ ink: "var(--accent)", tint: "var(--accent-soft)" });

const SITE_CSS = `
:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --surface: #ffffff;
  --surface-2: #f0f1f3;
  --fg: #111318;
  --muted: #5f646e;
  --accent: #1a5ce5;
  --accent-fg: #ffffff;
  --accent-soft: #e9f0ff;
  --deep: #10287d;
  --deep-2: #1b3fbf;
  --edu: #1a5ce5;
  --edu-fg: #ffffff;
  --edu-soft: #e9f0ff;
  --border: #e1e3e8;
  --code-bg: #f4f5f7;
  --banner-bg: #f6f7f9;
  --banner-fg: #4a4f58;
  --banner-border: #e1e3e8;
  --header-bg: rgba(255, 255, 255, 0.9);
  --shadow: 0 12px 34px -18px rgba(17, 19, 24, 0.35);
  --r: 4px;
  --measure: 68ch;
  --wide: 960px;
  --eye-edu: var(--edu);
  --eye-edu-soft: var(--edu-soft);
  --eye-a: #1a5ce5;
  --eye-a-soft: #e9f0ff;
  --eye-b: #10287d;
  --eye-b-soft: #e3eaff;
  --eye-c: #3f77ff;
  --eye-c-soft: #eef3ff;
  --eye-d: #0d3fa8;
  --eye-d-soft: #e6edff;
  --eye-e: #5b8fff;
  --eye-e-soft: #f1f5ff;
  --font-display: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "BIZ UDPGothic", Meiryo, sans-serif;
  --font-body: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "BIZ UDPGothic", Meiryo, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0b0c0f;
    --surface: #13151a;
    --surface-2: #1a1d24;
    --fg: #f1f2f5;
    --muted: #99a0ac;
    --accent: #5b8fff;
    --accent-fg: #08132e;
    --accent-soft: #16244a;
    --deep: #0d1c4d;
    --deep-2: #16307f;
    --edu: #5b8fff;
    --edu-fg: #08132e;
    --edu-soft: #16244a;
    --border: #262a33;
    --code-bg: #171a20;
    --banner-bg: #14171d;
    --banner-fg: #99a0ac;
    --banner-border: #262a33;
    --header-bg: rgba(11, 12, 15, 0.88);
    --shadow: 0 12px 34px -14px rgba(0, 0, 0, 0.7);
    --eye-a: #5b8fff;
    --eye-a-soft: #16244a;
    --eye-b: #7aa5ff;
    --eye-b-soft: #101c3a;
    --eye-c: #4d86ff;
    --eye-c-soft: #14224a;
    --eye-d: #8fb4ff;
    --eye-d-soft: #0f1a35;
    --eye-e: #6d9bff;
    --eye-e-soft: #131f42;
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
html { -webkit-text-size-adjust: 100%; }
body {
  background: var(--bg);
  color: var(--fg);
  font-family: var(--font-body);
  line-height: 1.9;
  font-size: 16px;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}
::selection { background: var(--accent); color: #fff; }
a { color: var(--accent); }
a:focus-visible, button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: 2px;
}
img { max-width: 100%; height: auto; display: block; }
.skip-link {
  position: fixed;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 100;
  transform: translateY(-160%);
  padding: 0.65rem 0.85rem;
  border-radius: var(--r);
  background: var(--fg);
  color: var(--bg);
  font-weight: 700;
  text-decoration: none;
}
.skip-link:focus { transform: translateY(0); }

.site-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--header-bg);
  backdrop-filter: saturate(160%) blur(14px);
  -webkit-backdrop-filter: saturate(160%) blur(14px);
  border-bottom: 1px solid var(--border);
  padding: 0.9rem 1.25rem;
}
.site-header .inner {
  max-width: var(--wide);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  text-decoration: none;
  color: var(--fg);
  min-width: 0;
}
.brand-mark {
  flex-shrink: 0;
  width: 1.55rem;
  height: 1.55rem;
  border-radius: var(--r);
  box-shadow: var(--shadow);
  object-fit: contain;
}
.brand-text {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.18rem;
  letter-spacing: 0.01em;
  white-space: nowrap;
}
.site-header nav a {
  display: inline-block;
  text-decoration: none;
  color: var(--muted);
  margin-left: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.42rem 0.95rem;
  border-radius: var(--r);
  border: 1px solid transparent;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}
.site-header nav a:hover,
.site-header nav a:focus-visible {
  color: var(--accent);
  border-color: var(--border);
  background: var(--surface);
}

.cat-nav {
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}
.cat-nav .inner {
  max-width: var(--wide);
  margin: 0 auto;
  padding: 0.55rem 1.25rem;
  display: flex;
  gap: 0.4rem;
  overflow-x: auto;
  scrollbar-width: none;
}
.cat-nav .inner::-webkit-scrollbar { display: none; }
.nav-cat {
  display: inline-flex;
  align-items: baseline;
  gap: 0.4em;
  flex-shrink: 0;
  padding: 0.4rem 0.85rem;
  border-radius: var(--r);
  font-size: 0.83rem;
  font-weight: 600;
  color: var(--muted);
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.nav-cat:hover { background: var(--surface-2); color: var(--fg); }
.nav-cat.is-active { background: var(--fg); color: var(--bg); }
.nav-cat-n {
  font-family: var(--font-display);
  font-size: 0.7rem;
  opacity: 0.6;
}

.disclosure-bar {
  background: var(--banner-bg);
  color: var(--banner-fg);
  border-bottom: 1px solid var(--banner-border);
}
.disclosure-bar .inner {
  max-width: var(--wide);
  margin: 0 auto;
  padding: 0.45rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.76rem;
  line-height: 1.6;
}

/* 濃紺の全幅ヒーロー。参照サイトと同じく色面に白文字を置く */
.hero-band {
  background-image: linear-gradient(135deg, var(--deep) 0%, var(--deep-2) 100%);
  color: #fff;
  margin-bottom: 3rem;
}
.hero-band .hero {
  border: none;
  margin: 0 auto;
  max-width: var(--wide);
  padding: 3.4rem 1.25rem 3.6rem;
}
.hero-band .hero-lead { color: rgba(255, 255, 255, 0.82); }
.hero-band .hero-en { color: rgba(255, 255, 255, 0.62); }
.hero-band .hero-count { color: rgba(255, 255, 255, 0.7); }
.tools-band .hero-btn, .hero-band .hero-btn { border-color: rgba(255, 255, 255, 0.5); color: #fff; }
.hero-band .hero-btn:hover, .hero-band .hero-btn:focus-visible {
  background: #fff;
  color: var(--deep);
}

.hero {
  padding: 2.6rem 0 1.8rem;
  border-bottom: 1px solid var(--border);
  margin-bottom: 2.4rem;
}
.hero h1 { margin: 0 0 0.5rem; letter-spacing: -0.01em; }
.hero-en {
  margin: 0 0 1.1rem;
  font-family: var(--font-display);
  font-size: 0.86rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--accent);
}
.hero-lead {
  margin: 0;
  color: var(--muted);
  font-size: 1rem;
  line-height: 1.9;
  max-width: 62ch;
}
.hero-count {
  margin: 0.9rem 0 0;
  font-family: var(--font-display);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.04em;
}
.hero-sub { padding-top: 2rem; }
.hero-actions { margin: 1.3rem 0 0; display: flex; flex-wrap: wrap; gap: 0.7rem; }
.hero-btn {
  display: inline-block;
  padding: 0.75rem 1.5rem;
  border: 1px solid var(--accent);
  border-radius: var(--r);
  color: var(--accent);
  font-size: 0.92rem;
  font-weight: 700;
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.hero-btn:hover, .hero-btn:focus-visible {
  background: var(--accent);
  color: var(--accent-fg);
}
.network-link.is-current {
  color: var(--fg);
  border-color: var(--border);
  background: var(--surface);
}
.network-link-shopping:hover,
.network-link-shopping:focus-visible { color: #c94f32 !important; }
.network-link-learning:hover,
.network-link-learning:focus-visible { color: var(--edu) !important; }

.purpose { max-width: var(--wide); margin: 0 auto; padding: 0 1.25rem 3.2rem; scroll-margin-top: 5rem; }
.purpose > h2 { margin: 0 0 1.2rem; padding: 0; border: 0; font-size: clamp(1.35rem, 1.15rem + 0.8vw, 1.75rem); }
.purpose-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 12.6rem), 1fr)); }
.purpose-card {
  display: grid; align-content: start; margin: 0; overflow: hidden;
  background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
}
.purpose-pic { aspect-ratio: 16 / 9; overflow: hidden; }
.purpose-pic > * { display: block; width: 100%; height: 100%; object-fit: cover; }
.purpose-card h3 { margin: 0; padding: 0.9rem 1rem 0.3rem; font-size: 1.05rem; line-height: 1.5; }
.purpose-card ul { list-style: none; margin: 0; padding: 0 1rem 0.7rem; grid-column: 1 / -1; }
.purpose-card li { margin: 0; border-top: 1px solid var(--border); }
.purpose-card li:first-child { border-top: 0; }
.purpose-card a { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.6rem 0; font-size: 0.92rem; line-height: 1.55; text-decoration: none; }
.purpose-card a::after { content: "›"; color: var(--muted); }
.purpose-card a:hover, .purpose-card a:focus-visible { text-decoration: underline; }
@media (max-width: 560px) {
  .purpose-card { grid-template-columns: 7.4rem minmax(0, 1fr); }
  .purpose-pic { aspect-ratio: auto; height: 4.2rem; }
  .purpose-card h3 { display: flex; align-items: center; padding: 0 0.9rem; font-size: 1.02rem; }
  .purpose-card ul { padding: 0 0.9rem 0.3rem; border-top: 1px solid var(--border); }
}

.picks { margin: 0 0 2.6rem; }
.picks h2 { margin: 0 0 0.9rem; font-size: 1.2rem; }
.picks ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.7rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); }
.picks li { margin: 0; }
.picks a {
  display: flex; align-items: center; gap: 0.85rem; height: 100%; padding: 0.7rem;
  color: var(--fg); font-weight: 700; font-size: 0.95rem; line-height: 1.55; text-decoration: none;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r);
}
.picks a:hover, .picks a:focus-visible { border-color: var(--accent); }

.journey-band {
  padding: 0 1.25rem 3.4rem;
  background: var(--bg);
}
.journey-inner {
  max-width: var(--wide);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(15rem, 0.75fr) minmax(0, 1.65fr);
  gap: 2rem;
  align-items: end;
}
.journey-head h2 {
  margin: 0.2rem 0 0.7rem;
  padding: 0;
  border: 0;
  font-size: clamp(1.25rem, 1.1rem + 0.6vw, 1.6rem);
}
.journey-head > p:last-child {
  margin: 0;
  color: var(--muted);
  max-width: 36ch;
}
.journey-kicker,
.path-cta-kicker {
  margin: 0;
  color: var(--accent);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.journey-steps {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border: 1px solid var(--border);
  background: var(--surface);
}
.journey-steps li { margin: 0; min-width: 0; }
.journey-steps li + li { border-left: 1px solid var(--border); }
.journey-steps a {
  min-height: 11.5rem;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  color: var(--fg);
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.journey-steps a:hover,
.journey-steps a:focus-visible { background: var(--surface-2); }
.journey-steps .is-current a {
  background: var(--deep);
  color: #fff;
}
.journey-no {
  font-family: var(--font-display);
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--muted);
}
.is-current .journey-no { color: rgba(255,255,255,0.58); }
.journey-label {
  margin-top: auto;
  font-size: 0.75rem;
  color: var(--muted);
}
.is-current .journey-label { color: rgba(255,255,255,0.68); }
.journey-steps strong {
  margin-top: 0.15rem;
  font-family: var(--font-display);
  line-height: 1.45;
}
.journey-steps small {
  margin-top: 0.35rem;
  color: var(--muted);
  line-height: 1.55;
}
.is-current small { color: rgba(255,255,255,0.68); }

.path-cta {
  margin: 3rem 0 0;
  padding: 1.35rem;
  border: 1px solid var(--border);
  border-left: 5px solid var(--edu);
  background: var(--surface);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 1rem 1.25rem;
  align-items: center;
}
.path-cta-kicker {
  writing-mode: vertical-rl;
  color: var(--edu);
}
.path-cta h2 {
  margin: 0 0 0.25rem;
  padding: 0;
  border: 0;
  font-size: 1.15rem;
}
.path-cta p { margin: 0; color: var(--muted); font-size: 0.92rem; }
.path-cta > a {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--edu);
  color: var(--edu);
  text-decoration: none;
  font-weight: 700;
  white-space: nowrap;
}
.path-cta > a:hover,
.path-cta > a:focus-visible { background: var(--edu); color: #fff; }
.footer-network span { color: var(--fg); font-weight: 700; }

@media (max-width: 820px) {
  .journey-inner { grid-template-columns: 1fr; align-items: start; }
  .journey-head > p:last-child { max-width: 60ch; }
  .path-cta { grid-template-columns: minmax(0, 1fr); }
  .path-cta-kicker { writing-mode: initial; }
  .path-cta > a { justify-self: start; }
}
@media (max-width: 620px) {
  .journey-steps { grid-template-columns: 1fr; }
  .journey-steps li + li { border-left: 0; border-top: 1px solid var(--border); }
  .journey-steps a { min-height: 8.5rem; }
}
/* 日本語見出し + 小さい青の英字ラベル + 細い罫線(参照サイトの型) */
.section-head {
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--fg);
  margin: 0 0 0.3rem;
  padding: 0;
  border: none;
}
.section-head::before { content: none; }
.section-en {
  font-family: var(--font-display);
  font-size: 0.84rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--accent);
  margin: 0 0 1rem;
  padding-bottom: 1.1rem;
  border-bottom: 1px solid var(--border);
}
.disclosure-badge {
  flex-shrink: 0;
  font-family: var(--font-display);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 0.18rem 0.5rem;
  border-radius: 999px;
  background: var(--banner-fg);
  color: var(--banner-bg);
  margin-top: 0.1rem;
}

main {
  max-width: var(--measure);
  margin: 0 auto;
  padding: 2rem 1.25rem 4rem;
}
main.wide { max-width: var(--wide); }

h1 {
  font-family: var(--font-display);
  font-size: clamp(1.55rem, 1.2rem + 1.4vw, 2.15rem);
  line-height: 1.45;
  font-weight: 700;
  letter-spacing: 0.005em;
  margin: 0.6rem 0 1.1rem;
}
article { counter-reset: h2count; }
h2 {
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.5;
  margin: 2.75rem 0 1.15rem;
  padding-left: 0.85rem;
  border-left: 4px solid var(--accent);
}
h3 {
  font-family: var(--font-display);
  font-size: 1.12rem;
  font-weight: 700;
  margin-top: 1.8rem;
}
p { margin: 0 0 1.15rem; }
ul, ol { margin: 0 0 1.2rem; padding-left: 1.5rem; }
li { margin-bottom: 0.5rem; }
ul > li::marker { color: var(--accent); }
ol > li::marker { color: var(--accent); font-family: var(--font-display); font-weight: 700; }
blockquote {
  position: relative;
  margin: 1.6rem 0;
  padding: 0.9rem 1.2rem 0.9rem 1.4rem;
  border-left: 4px solid var(--edu);
  color: var(--muted);
  background: var(--surface);
  border-radius: 0 var(--r) var(--r) 0;
  font-style: normal;
}
blockquote p { margin: 0; }
code {
  background: var(--code-bg);
  padding: 0.15em 0.4em;
  border-radius: var(--r);
  font-size: 0.9em;
}
.table-wrap {
  overflow-x: auto;
  margin: 1.4rem 0;
  border: 1px solid var(--border);
  border-radius: var(--r);
}
.table-wrap table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
  line-height: 1.7;
}
.table-wrap th, .table-wrap td {
  padding: 0.6rem 0.9rem;
  text-align: left;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
.table-wrap td { white-space: normal; min-width: 8em; }
.table-wrap thead th {
  background: var(--card-bg);
  font-weight: 700;
  border-bottom: 2px solid var(--accent);
}
.table-wrap tbody tr:last-child td { border-bottom: none; }

.site-header nav { display: flex; align-items: center; gap: 0.2rem; flex-shrink: 0; }
.site-header nav a { margin-left: 0; }
.nav-cta {
  background: var(--accent);
  color: var(--accent-fg) !important;
  border-color: var(--accent) !important;
  white-space: nowrap;
}
/* 狭い画面でも3サービス間を移動できるよう、共有リンクを2段目に残す。 */
@media (max-width: 540px) {
  .site-header { padding: 0.7rem 1rem; }
  .site-header .inner { flex-wrap: wrap; gap: 0.5rem; }
  .site-header .top-nav {
    order: 2;
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.25rem;
  }
  .top-nav .nav-link,
  .top-nav .nav-cta { display: none; }
  .top-nav .network-link {
    display: block;
    padding: 0.38rem 0.3rem;
    font-size: 0.76rem;
    text-align: center;
    white-space: nowrap;
  }
  .brand-text { font-size: 1rem; }
}
.nav-cta:hover, .nav-cta:focus-visible {
  filter: brightness(1.06);
  background: var(--accent);
  color: var(--accent-fg) !important;
}

/* Petrichor共通ヘッダー: セクションをまたいでも同じメニュー操作にする。 */
.site-header .inner { position: relative; min-height: 4.5rem; }
.menu-toggle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 2.75rem;
  padding: 0.45rem 0.7rem 0.45rem 0.85rem;
  color: var(--fg);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  font: inherit;
  font-family: var(--font-display);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}
.menu-toggle:hover, .menu-toggle:focus-visible,
.menu-toggle[aria-expanded="true"] {
  color: var(--accent);
  border-color: var(--accent);
  background: var(--accent-soft);
}
.menu-toggle-icon { display: grid; gap: 4px; width: 1.1rem; }
.menu-toggle-icon span {
  display: block;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
  transition: transform 0.18s ease, opacity 0.18s ease;
}
.menu-toggle[aria-expanded="true"] .menu-toggle-icon span:nth-child(1) { transform: translateY(6px) rotate(45deg); }
.menu-toggle[aria-expanded="true"] .menu-toggle-icon span:nth-child(2) { opacity: 0; }
.menu-toggle[aria-expanded="true"] .menu-toggle-icon span:nth-child(3) { transform: translateY(-6px) rotate(-45deg); }
.site-menu {
  position: absolute;
  top: calc(100% - 0.1rem);
  right: 0;
  z-index: 30;
  display: block !important;
  width: min(22rem, calc(100vw - 2rem));
  padding: 0.65rem;
  border: 1px solid var(--border);
  border-radius: calc(var(--r) + 2px);
  background: var(--surface);
  box-shadow: var(--shadow);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(-0.35rem);
  transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
}
.site-menu.is-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0);
}
.site-menu-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.35rem 0.55rem 0.6rem;
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.site-menu-nav {
  display: grid !important;
  gap: 0.25rem !important;
}
.site-menu-link {
  display: flex !important;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 0 !important;
  padding: 0.7rem 0.75rem !important;
  color: var(--fg) !important;
  border: 1px solid transparent !important;
  border-radius: var(--r) !important;
  background: transparent !important;
  text-decoration: none;
  font-size: 0.88rem !important;
  font-weight: 700 !important;
}
.site-menu-link small { color: var(--muted); font-size: 0.72rem; font-weight: 500; }
.site-menu-link:hover, .site-menu-link:focus-visible,
.site-menu-link.is-current {
  color: var(--accent) !important;
  border-color: var(--border) !important;
  background: var(--accent-soft) !important;
}
.site-menu-link.is-current small { color: inherit; opacity: 0.8; }
.site-menu-divider { height: 1px; margin: 0.55rem 0; background: var(--border); }
@media (max-width: 540px) {
  .site-header .inner { min-height: 4rem; }
  .site-menu { right: 0; width: min(22rem, calc(100vw - 1.25rem)); }
  .menu-toggle-label { display: none; }
  .menu-toggle { width: 2.75rem; justify-content: center; padding-inline: 0.7rem; }
}

.sd, .sd-result { scroll-margin-top: 7rem; }
.sd { max-width: var(--measure); margin: 0 auto; }
.sd-bar {
  height: 4px;
  background: var(--surface-2);
  border-radius: 999px;
  overflow: hidden;
}
.sd-bar-fill {
  height: 100%;
  width: 0;
  background: var(--accent);
  transition: width 0.25s ease;
}
.sd-progress {
  margin: 0.6rem 0 1.6rem;
  font-family: var(--font-display);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--muted);
}
.sd-step { border: none; margin: 0; padding: 0; }
.sd-q {
  display: block;
  padding: 0;
  font-size: 1.22rem;
  font-weight: 700;
  line-height: 1.6;
  margin-bottom: 1.2rem;
}
.sd-num {
  display: inline-block;
  margin-right: 0.6rem;
  font-family: var(--font-display);
  font-size: 0.8rem;
  color: var(--accent);
}
.sd-opts { display: grid; gap: 0.6rem; }
.sd-opt {
  appearance: none;
  text-align: left;
  font: inherit;
  font-weight: 600;
  color: var(--fg);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  padding: 1rem 1.15rem;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, background-color 0.15s ease;
}
.sd-opt:hover, .sd-opt:focus-visible {
  border-color: var(--accent);
  background: var(--accent-soft);
  transform: translateY(-1px);
}
.sd-nav { margin-top: 1.6rem; }
.sd-back, .sd-again {
  appearance: none;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--muted);
  background: none;
  border: none;
  padding: 0.4rem 0;
  cursor: pointer;
}
.sd-back:hover, .sd-again:hover { color: var(--accent); }

.sd-result { max-width: var(--measure); margin: 0 auto; }
.sd-result-head {
  font-size: 1.3rem;
  padding-left: 0.85rem;
  border-left: 4px solid var(--accent);
  margin: 0 0 1.4rem;
}
.sd-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  padding: 1.3rem 1.4rem;
  margin-bottom: 1.1rem;
}
.sd-card.is-top { border-color: var(--accent); box-shadow: var(--shadow); }
.sd-card h3 { margin: 0.2rem 0 0.6rem; font-size: 1.25rem; }
.sd-card p { margin: 0 0 0.7rem; }
.sd-rank {
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--muted);
  margin: 0 !important;
}
.sd-card.is-top .sd-rank { color: var(--accent); }
/* 候補が3つ並ぶので、強いボタンは1件目だけにする */
.sd-card:not(.is-top) .aff-cta { margin: 1rem 0 0; text-align: left; }
.sd-card:not(.is-top) .aff-btn {
  background: none;
  color: var(--accent) !important;
  border: 1px solid var(--border);
  box-shadow: none;
  font-size: 0.9rem;
  padding: 0.6rem 1.2rem;
}
.sd-card:not(.is-top) .aff-btn:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
  box-shadow: none;
}
.sd-more { font-size: 0.9rem; }
.sd-note {
  font-size: 0.82rem;
  line-height: 1.8;
  color: var(--muted);
  margin: 1.6rem 0;
}
.sd-again { margin-top: 0.4rem; }

.zk-nav { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0 0 2.5rem; }
.zk-nav a {
  display: inline-flex; align-items: center; gap: 0.5rem;
  padding: 0.55rem 0.9rem; font-size: 0.88rem; font-weight: 600; line-height: 1.5;
  color: var(--fg); text-decoration: none;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.zk-nav a:hover, .zk-nav a:focus-visible { border-color: var(--accent); background: var(--accent-soft); }
.zk-nav span { font-family: var(--font-display); font-size: 0.78rem; color: var(--muted); }
.zk-group { margin: 0 0 3rem; scroll-margin-top: 5.5rem; }
.zk-group h2 { margin-bottom: 0.4rem; }
.zk-lead { margin: 0 0 1.2rem; color: var(--muted); font-size: 0.95rem; }
.zk-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.9rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); }
.zk-item {
  display: flex; flex-direction: column; margin: 0; padding: 1.1rem 1.2rem;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r);
  scroll-margin-top: 5.5rem; transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.zk-item:hover { border-color: var(--accent); }
.zk-item:target { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.zk-item h3 { margin: 0 0 0.45rem; font-size: 1.05rem; line-height: 1.5; }
.zk-maker { margin-left: 0.5rem; font-size: 0.78rem; font-weight: 500; color: var(--muted); }
.zk-item p { margin: 0; font-size: 0.92rem; line-height: 1.8; }
.zk-links { display: flex; flex-wrap: wrap; gap: 0.2rem 1.1rem; margin-top: auto !important; padding-top: 0.6rem; }
.zk-links a { padding: 0.25rem 0; font-weight: 600; }

figure.diagram {
  margin: 1.8rem 0;
  padding: 1.1rem 1rem 0.9rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  overflow-x: auto;
}
figure.diagram svg {
  display: block;
  width: 100%;
  max-width: 640px;
  height: auto;
  margin: 0 auto;
}
figure.diagram figcaption {
  margin-top: 0.85rem;
  font-size: 0.86rem;
  line-height: 1.6;
  color: var(--muted);
  text-align: center;
}
figure.diagram .dg-label { font-weight: 700; }
figure.diagram text { font-family: inherit; }

pre {
  background: var(--code-bg);
  padding: 1rem;
  border-radius: var(--r);
  overflow-x: auto;
}
pre code { background: none; padding: 0; }
.article-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin: 2.5rem 0 0; }
.article-tags > span { width: 100%; font-size: 0.85rem; font-weight: 700; color: var(--muted); }
hr { border: none; border-top: 1px solid var(--border); margin: 2.5rem 0; }

.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  padding: 0.3rem 0.8rem;
  border-radius: 999px;
  line-height: 1.4;
  white-space: nowrap;
  text-decoration: none;
  color: inherit;
}
a.chip { cursor: pointer; transition: filter 0.15s ease, transform 0.15s ease; }
a.chip:hover { filter: brightness(0.94); transform: translateY(-1px); }
@media (prefers-color-scheme: dark) {
  a.chip:hover { filter: brightness(1.2); }
}
.chip-tag { border: 1px solid var(--border); color: var(--muted); }
.chip-cat {
  font-weight: 700;
  border: 1px solid var(--accent);
  color: var(--accent);
}
.chip-edu, .chip-a, .chip-b, .chip-c, .chip-d, .chip-e {
  border: 1px solid var(--accent);
  color: var(--accent);
}


.article-meta {
  color: var(--muted);
  font-size: 0.85rem;
  margin: 0 0 1.4rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.article-meta time { font-weight: 600; }

.eyecatch-hero {
  width: 100%;
  height: clamp(120px, 26vw, 220px);
  max-height: 220px;
  overflow: hidden;
  border-radius: var(--r);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
  margin: 0 0 2.2rem;
}

.sources {
  margin-top: 3rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border);
  font-size: 0.85rem;
  color: var(--muted);
}
.sources h2 {
  font-size: 1.05rem;
  margin: 0 0 1rem;
}
.sources ul { padding-left: 1.3rem; }
.sources li { margin-bottom: 0.5rem; }
.sources a {
  color: var(--muted);
  text-decoration: underline;
  text-decoration-color: var(--border);
  text-underline-offset: 0.15em;
}
.sources a:hover, .sources a:focus-visible { color: var(--accent); }
.sources a[target="_blank"]::after {
  content: "\\2197";
  display: inline-block;
  margin-left: 0.3em;
  font-size: 0.85em;
  opacity: 0.65;
}

.aff-paused {
  margin: 1.5rem 0;
  padding: 0.9rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--r);
  background: var(--surface-2);
  font-size: 0.92rem;
}
.aff-cta {
  margin: 2rem 0;
  text-align: center;
}
.aff-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  background: var(--accent);
  color: var(--accent-fg) !important;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.02rem;
  letter-spacing: 0.01em;
  text-decoration: none;
  padding: 1rem 2.25rem;
  border-radius: var(--r);
  box-shadow: var(--shadow);
  transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
}
.aff-btn::after { content: "\\2192"; transition: transform 0.18s ease; }
.aff-btn:hover, .aff-btn:focus-visible {
  transform: translateY(-3px);
  filter: brightness(1.05);
  box-shadow: 0 18px 34px -14px var(--accent);
}
.aff-btn:hover::after { transform: translateX(3px); }
.aff-btn:active { transform: translateY(-1px); }
.aff-cta small { display: block; margin-top: 0.4rem; font-size: 0.76rem; color: var(--muted); }

.offer {
  margin: 2rem 0;
  padding: 1.4rem 1.4rem 1.2rem;
  background: var(--surface);
  border: 2px solid var(--accent);
  border-radius: 8px;
}
.offer p { margin: 0; }
.offer .offer-kind { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; color: var(--muted); }
.offer .offer-kind .disclosure-badge { margin: 0; }
.offer .offer-name { margin-top: 0.35rem; font-size: 1.35rem; font-weight: 700; line-height: 1.5; }
.offer .offer-lead { margin-top: 0.5rem; line-height: 1.85; }
.offer-points { list-style: none; margin: 1rem 0 1.2rem; padding: 0; }
.offer-points li { position: relative; margin: 0 0 0.55rem; padding-left: 1.7rem; line-height: 1.75; }
.offer-points li::before {
  content: ""; position: absolute; left: 0.25rem; top: 0.42em; width: 0.42rem; height: 0.78rem;
  border: solid var(--accent); border-width: 0 2.5px 2.5px 0; transform: rotate(42deg);
}
.offer .aff-btn { text-wrap: balance; display: flex; justify-content: center; width: 100%; padding: 0.95rem 1rem; text-align: center; line-height: 1.5; }
.offer .offer-note { margin-top: 0.9rem; font-size: 0.8rem; line-height: 1.75; color: var(--muted); }
.offer .offer-note span { display: block; }
.offer-mini { padding: 1rem 1.2rem 1.1rem; border-width: 1px; }
.offer-mini .offer-kind { margin-bottom: 0.7rem; }
.offer-mini .offer-kind b { font-size: 1.02rem; color: var(--fg); }

.article-grid {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
}
@media (min-width: 700px) {
  .article-grid { grid-template-columns: 1fr 1fr; }
}
.article-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  overflow: hidden;
}
.article-card:hover {
  box-shadow: var(--shadow);
  border-color: var(--accent);
}
/* カード右下に青い丸の矢印(参照サイトのニュース一覧と同じ役割) */
.card-body { position: relative; }
.card-arrow {
  position: absolute;
  right: 1.15rem;
  bottom: 1.15rem;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 0.78rem;
  line-height: 1;
  opacity: 0;
  transform: translateX(-4px);
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.article-card:hover .card-arrow,
.card-link:focus-visible .card-arrow { opacity: 1; transform: none; }
/* 指で触る画面では、説明文に重なるので出さない */
@media (hover: none) {
  .card-arrow { display: none; }
}
.article-card .card-link {
  display: flex;
  flex-direction: column;
  text-decoration: none;
  color: var(--fg);
  height: 100%;
}
.card-eyecatch {
  width: 100%;
  height: 150px;
  overflow: hidden;
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.card-eyecatch .eyecatch-svg,
.eyecatch-hero .eyecatch-svg {
  display: block;
  width: 100%;
  height: 100%;
}
.eyecatch-img { display: block; width: 100%; height: 100%; object-fit: cover; }
.eyecatch-hero:has(.eyecatch-img) { height: auto; max-height: none; aspect-ratio: 16 / 9; }
.article-card:hover .card-eyecatch .eyecatch-svg { transform: scale(1.03); }
.card-eyecatch .eyecatch-svg { transition: transform 0.3s ease; }
.card-body {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.95rem 1.15rem 1.15rem;
  flex: 1;
}
.article-card .card-top {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}
.article-card .card-date {
  font-family: var(--font-display);
  font-size: 0.78rem;
  color: var(--muted);
  font-weight: 600;
}
.article-card h2 {
  font-size: 1.15rem;
  border: none;
  padding: 0;
  margin: 0.2rem 0 0;
  line-height: 1.55;
}
.article-card h2::before { content: none; }
.article-card .desc {
  color: var(--muted);
  font-size: 0.87rem;
  line-height: 1.72;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.empty-state {
  grid-column: 1 / -1;
  color: var(--muted);
  padding: 2rem 0;
}

/* 記事検索ボックス(一覧の直上)。JS無効時は何も起きず、通常の一覧がそのまま見える */
.search-box {
  margin: 0 0 1.5rem;
}
.search-label {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--muted);
  margin: 0 0 0.45rem;
}
.search-input {
  display: block;
  width: 100%;
  max-width: 26rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--r);
  background: var(--surface);
  color: var(--fg);
  font-family: var(--font-body);
  font-size: 0.95rem;
  -webkit-appearance: none;
  appearance: none;
}
.search-input::placeholder { color: var(--muted); }
.search-input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-color: var(--accent);
}
.search-status {
  margin: 0.65rem 0 0;
  font-family: var(--font-display);
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--muted);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin: 2.75rem 0 0;
}
.pager-btn {
  display: inline-flex;
  align-items: center;
  padding: 0.6rem 1.15rem;
  border: 1px solid var(--accent);
  border-radius: var(--r);
  color: var(--accent);
  font-family: var(--font-display);
  font-size: 0.85rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.pager-btn:hover, .pager-btn:focus-visible {
  background: var(--accent);
  color: var(--accent-fg);
}
.pager-btn.is-disabled {
  border-color: var(--border);
  color: var(--muted);
  opacity: 0.5;
}
.pager-nums {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.pager-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.2rem;
  height: 2.2rem;
  padding: 0 0.4rem;
  border: 1px solid transparent;
  border-radius: var(--r);
  font-family: var(--font-display);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--fg);
  text-decoration: none;
  transition: border-color 0.15s ease, color 0.15s ease;
}
a.pager-num:hover, a.pager-num:focus-visible {
  border-color: var(--accent);
  color: var(--accent);
}
.pager-num.is-current {
  background: var(--accent);
  color: var(--accent-fg);
  font-weight: 700;
}

.site-footer {
  border-top: 1px solid var(--border);
  margin-top: 4rem;
  padding: 2rem 1.25rem;
  color: var(--muted);
  font-size: 0.78rem;
}
.site-footer .inner { max-width: var(--wide); margin: 0 auto; }
.site-footer p { margin: 0.35rem 0; }
.site-footer .footer-disclosure {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--fg);
}
.site-footer a { color: var(--muted); }
.site-footer a:hover { color: var(--accent); }

.pb {
  border: 2px solid var(--border);
  border-radius: var(--r);
  background: var(--surface);
  padding: 1.25rem;
  margin: 2rem 0;
}
.pb-head { display: flex; flex-direction: column; gap: 0.2rem; margin-bottom: 1rem; }
.pb-head strong { font-family: var(--font-display); font-size: 1.02rem; }
.pb-note { font-size: 0.76rem; color: var(--muted); }
.pb-presets {
  display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem;
  margin-bottom: 1rem;
}
.pb-presets-label { font-size: 0.8rem; color: var(--muted); }
.pb-preset {
  font: inherit; font-size: 0.8rem;
  padding: 0.3rem 0.75rem;
  border: 1px solid var(--accent);
  border-radius: 999px;
  background: transparent;
  color: var(--accent);
  cursor: pointer;
}
.pb-preset:hover { background: var(--accent-soft); }
.pb-grid { display: grid; gap: 0.85rem; }
@media (min-width: 640px) { .pb-grid { grid-template-columns: 1fr 1fr; } }
.pb-field { display: flex; flex-direction: column; gap: 0.3rem; }
.pb-label { font-size: 0.82rem; font-weight: 700; }
.pb-field textarea {
  font: inherit; font-size: 0.9rem;
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: var(--r);
  background: var(--bg);
  color: var(--fg);
  resize: vertical;
}
.pb-field textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
.pb-out-head {
  display: flex; align-items: center; justify-content: space-between;
  margin: 1.15rem 0 0.4rem;
  font-size: 0.82rem; font-weight: 700;
}
.pb-copy {
  font: inherit; font-size: 0.78rem; font-weight: 700;
  padding: 0.3rem 0.9rem;
  border: none; border-radius: var(--r);
  background: var(--accent); color: var(--accent-fg);
  cursor: pointer;
}
.pb-out {
  white-space: pre-wrap; word-break: break-word;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--r);
  padding: 0.85rem;
  font-size: 0.88rem;
  line-height: 1.75;
  margin: 0;
}
.pb-out.is-empty { color: var(--muted); }

.policy-page { max-width: 720px; margin: 0 auto; padding: 2rem 0 4rem; }
.policy-page h1 { margin-bottom: 1.5rem; }
.policy-page h2 { margin-top: 2.2rem; font-size: 1.15rem; }
.policy-page p { color: var(--muted); line-height: 1.9; }
/* 診断結果の理由・注意書き */
.sd-why, .sd-advice {
  border: 1px solid var(--border); border-radius: var(--r);
  padding: 1.1rem 1.25rem; margin-bottom: 1.5rem; background: var(--code-bg);
}
.sd-why-head { font-weight: 700; margin: 0 0 0.7rem; font-size: 0.95rem; }
.sd-why-line { margin: 0.35rem 0; font-size: 0.9rem; line-height: 1.85; color: var(--muted); }
.sd-why-pick { color: var(--fg); font-weight: 600; }
.sd-advice { background: var(--accent-soft); border-color: rgba(26, 92, 229, 0.25); }
.sd-advice-item { margin: 0.9rem 0; font-size: 0.9rem; line-height: 1.9; }
.sd-advice-item:first-of-type { margin-top: 0; }
.sd-opt.is-picked { border-color: var(--accent); background: var(--accent-soft); }


/* --- トップの実用ツール帯 -------------------------------------------------
   濃紺に電光色を差し、斜めに切った面を重ねる。記事本文は白地のままにして、
   ここだけ質感を変えることで「読むところ」と「使うところ」を見分けさせる。 */
.tools-band {
  --tb-ink: #eaf1ff;
  --tb-line: rgba(120, 170, 255, 0.28);
  position: relative;
  background:
    radial-gradient(120% 100% at 15% 0%, #14307e 0%, rgba(20, 48, 126, 0) 60%),
    radial-gradient(90% 90% at 95% 100%, #1d47b8 0%, rgba(29, 71, 184, 0) 55%),
    linear-gradient(160deg, #050f36 0%, #081a4d 55%, #06123c 100%);
  color: var(--tb-ink);
  padding: 3.2rem 0 4.6rem;
  margin: 0 0 3rem;
  overflow: hidden;
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 2.5rem), 0 100%);
}
/* 斜めの走査線。主張しすぎない程度に */
.tools-band::before {
  content: "";
  position: absolute; inset: 0;
  background-image: repeating-linear-gradient(115deg, rgba(125, 175, 255, 0.07) 0 1px, transparent 1px 26px);
  pointer-events: none;
}
.tools-band-inner { position: relative; max-width: var(--wide); margin: 0 auto; padding: 0 1.25rem; }

.tools-band-head { display: flex; align-items: baseline; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.4rem; }
.tools-band h2 { font-size: clamp(1.6rem, 4.5vw, 2.3rem); letter-spacing: -0.02em; margin: 0; color: #fff; }
.tools-band-en {
  font-family: var(--font-display);
  font-weight: 600; letter-spacing: 0.24em; text-transform: uppercase;
  font-size: 0.72rem; color: #7fb0ff;
}
.tools-band-lead { color: rgba(234, 241, 255, 0.82); line-height: 1.9; max-width: 46rem; margin: 0 0 1.4rem; }

.tools-deck { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; }
.tools-deck > li { display: flex; }
@media (min-width: 640px) { .tools-deck { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 1000px) { .tools-deck { grid-template-columns: repeat(3, 1fr); } }

.tool-card-link {
  position: relative; display: flex; flex-direction: column; width: 100%;
  padding: 1.5rem 1.35rem 1.65rem;
  color: inherit; text-decoration: none;
  background: linear-gradient(150deg, rgba(24, 56, 140, 0.62), rgba(9, 22, 64, 0.72));
  border: 1px solid var(--tb-line);
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 1.1rem), calc(100% - 1.1rem) 100%, 0 100%);
  transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease, background 0.22s ease;
}
/* 左端の光る縦棒。ホバーで伸びる */
.tool-card-link::before {
  content: "";
  position: absolute; left: 0; top: 0; bottom: 40%;
  width: 3px; background: linear-gradient(180deg, #6fd3ff, #2f6bff);
  transition: bottom 0.28s ease;
}
.tool-card-link:hover, .tool-card-link:focus-visible {
  transform: translateY(-4px);
  border-color: rgba(140, 195, 255, 0.72);
  background: linear-gradient(150deg, rgba(35, 78, 178, 0.75), rgba(12, 29, 82, 0.8));
  box-shadow: 0 18px 40px -20px rgba(60, 130, 255, 0.85);
  outline: none;
}
.tool-card-link:hover::before, .tool-card-link:focus-visible::before { bottom: 0; }
.tool-card-link:focus-visible { outline: 2px solid #8cc3ff; outline-offset: 3px; }

.tool-card-no {
  font-family: var(--font-display);
  font-size: 0.78rem; font-weight: 700; letter-spacing: 0.18em;
  color: #6fa8ff; font-variant-numeric: tabular-nums; display: block; margin-bottom: 0.7rem;
}
.tool-card-link h3 { font-size: 1.08rem; line-height: 1.5; margin: 0 0 0.55rem; color: #fff; }
.tool-card-link p { font-size: 0.87rem; line-height: 1.85; color: rgba(234, 241, 255, 0.7); margin: 0; }
.tool-card-go {
  display: inline-block; margin-top: auto; padding-top: 1rem;
  font-size: 0.8rem; letter-spacing: 0.06em; color: #8cc3ff;
}
.tools-band-note { margin: 2.25rem 0 0; font-size: 0.82rem; color: rgba(234, 241, 255, 0.55); }
.tools-band-actions { margin: 1.6rem 0 0; }
.tools-band-list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.6rem; }
.tools-band-list li { margin: 0; }
.tools-band-list a {
  display: block; padding: 0.6rem 1rem; color: #fff; font-size: 0.95rem; font-weight: 600; line-height: 1.5; text-decoration: none;
  background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(160, 195, 255, 0.38); border-radius: var(--r);
  transition: background-color 0.2s ease, border-color 0.2s ease;
}
.tools-band-list a:hover, .tools-band-list a:focus-visible { background: rgba(255, 255, 255, 0.18); border-color: #fff; }

@media (prefers-reduced-motion: reduce) {
  .tool-card-link, .tool-card-link::before { transition: none; }
  .tool-card-link:hover, .tool-card-link:focus-visible { transform: none; }
}
`;

const CATEGORY_CHIP_PALETTE = ["chip-a", "chip-b", "chip-c", "chip-d", "chip-e"];

function categoryChipClass(category) {
  if (category === "AIをはじめて学ぶ") return "chip-edu";
  let hash = 0;
  for (let i = 0; i < String(category).length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
  }
  return CATEGORY_CHIP_PALETTE[hash % CATEGORY_CHIP_PALETTE.length];
}

// ヘッダーのカテゴリナビは全ページ共通。記事を書き出す前に確定させる。
let NAV_CATEGORIES = [];
function setNavCategories(list) {
  NAV_CATEGORIES = list.slice().sort((a, b) => b.count - a.count);
}

function renderCategoryNav(currentCategory) {
  if (!NAV_CATEGORIES.length) return "";
  const items = NAV_CATEGORIES.map(({ name, count }) => {
    const active = name === currentCategory ? " is-active" : "";
    const current = name === currentCategory ? ' aria-current="page"' : "";
    return `<a class="nav-cat${active}" href="${categoryUrl(name)}"${current}>${escapeHtml(name)}<span class="nav-cat-n">${count}</span></a>`;
  }).join("");
  return `<nav class="cat-nav" aria-label="カテゴリ"><div class="inner">${items}</div></nav>`;
}

const DISCLOSURE_SITE_TEXT = "当サイトはアフィリエイト広告を利用しています。";

// jsonLd は単体でも配列でも受け取る。</script> による早期終了を避けるため
// スラッシュをエスケープしてから埋め込む。
function renderJsonLd(jsonLd) {
  const list = (Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter(Boolean);
  return list
    .map(
      (o) =>
        `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`,
    )
    .join("\n");
}

function pageShell({
  title,
  description,
  canonical,
  ogType = "article",
  bodyHtml,
  jsonLd,
  showDisclosure = true,
  disclosureScope = "article",
  currentCategory = null,
  noindex = false,
  ogImage = pageOgImage(canonical) || OGP_IMAGE_URL,
}) {
  const fullTitle = `${title} | ${CONFIG.siteName}`;
  const disclosureText = disclosureScope === "site" ? DISCLOSURE_SITE_TEXT : DISCLOSURE_TEXT;
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${CSP_META}
${adsHeadTag("ai")}<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
${noindex ? `<meta name="robots" content="noindex,follow">\n` : ""}<meta name="google-site-verification" content="dYzGQSnnAOvz22dxCHsSp4tyrnp8HakA7AbveSFE2-M" />
${HAS_FAVICON ? `<link rel="icon" href="${CONFIG.baseUrl}/static/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${CONFIG.baseUrl}/static/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${CONFIG.baseUrl}/static/apple-touch-icon.png">
` : ""}<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:type" content="${ogType}">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="${escapeHtml(CONFIG.siteName)}">
${ogImage ? `<meta property="og:image" content="${ogImage}">\n` : ""}<meta name="twitter:card" content="${ogImage ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
${ogImage ? `<meta name="twitter:image" content="${ogImage}">\n` : ""}${renderJsonLd(jsonLd)}
<style>${SITE_CSS}${PARTS_CSS}${MOTION_CSS}</style>
</head>
<body>
<a class="skip-link" href="#main">本文へ移動</a>
<header class="site-header">
  <div class="inner">
    <a class="brand" href="${AI_GUIDE_PATH}">
      <img class="brand-mark" src="/static/favicon.svg" alt="" width="25" height="25">
      <span class="brand-text">${escapeHtml(CONFIG.siteName)}</span>
    </a>
    <button class="menu-toggle" type="button" data-menu-toggle aria-label="メニュー" aria-expanded="false" aria-controls="site-menu">
      <span class="menu-toggle-label">メニュー</span>
      <span class="menu-toggle-icon" aria-hidden="true"><span></span><span></span><span></span></span>
    </button>
    <nav class="site-menu" id="site-menu" aria-label="サイトメニュー">
      <div class="site-menu-header"><span>サイトメニュー</span><span>Petrichor</span></div>
      <div class="site-menu-nav">
        <a class="site-menu-link" href="${SHOPPING_PATH}"><span>Shopping</span><small>買い物ガイド</small></a>
        <a class="site-menu-link is-current" href="${AI_GUIDE_PATH}" aria-current="page"><span>AI解説</span><small>AIの使い方</small></a>
        <a class="site-menu-link" href="${LEARNING_PATH}"><span>Learning</span><small>無料講座</small></a>
      </div>
      <div class="site-menu-divider"></div>
      <div class="site-menu-nav">
        <a class="site-menu-link" href="${TOOLS_URL}"><span>無料ツール</span><small>計算・文章づくり</small></a>
        <a class="site-menu-link" href="${SHINDAN_URL}"><span>AIツール診断</span><small>どれを使うか迷ったら</small></a>
        <a class="site-menu-link" href="${ZUKAN_URL}"><span>AIツール図鑑</span><small>やりたいことから探す</small></a>
      </div>
    </nav>
  </div>
</header>
${renderCategoryNav(currentCategory)}
${showDisclosure ? `<div class="disclosure-bar"><div class="inner"><span class="disclosure-badge">PR</span><span>${disclosureText}</span></div></div>` : ""}
${bodyHtml}
<footer class="site-footer">
  <div class="inner">
    ${showDisclosure ? `<p class="footer-disclosure"><span class="disclosure-badge">PR</span><span>${disclosureText}</span></p>` : ""}
    <p>本サイトの情報は正確性に努めていますが、内容を保証するものではありません。掲載の商品・サービスの詳細は必ず公式サイトでご確認ください。</p>
    <p class="footer-network"><a href="${SHOPPING_PATH}">Shopping</a> ・ <a href="${AI_GUIDE_PATH}">AI解説</a> ・ <a href="${LEARNING_PATH}">Learning</a></p>
    <p><a href="${ABOUT_URL}">運営者情報</a> ・ <a href="${CONTACT_URL}">お問い合わせ</a> ・ <a href="${PRIVACY_URL}">プライバシーポリシー</a> ・ <a href="${X_URL}" target="_blank" rel="noopener">X（${X_HANDLE}）</a></p>
    <p>&copy; ${new Date().getFullYear()} ${escapeHtml(CONFIG.siteName)}</p>
  </div>
</footer>
<script>
(() => {
  const toggle = document.querySelector("[data-menu-toggle]");
  const menu = document.getElementById("site-menu");
  if (!toggle || !menu) return;
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
  };
  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      toggle.focus();
    }
  });
})();
</script>
${bodyHtml.includes("data-copy") ? COPY_SCRIPT : ""}${MOTION_SCRIPT}${ANALYTICS_TAG}</body>
</html>
`;
}

// 同じカテゴリ(重み3)と共通タグ(1つにつき1)でスコアを付け、関連度の高い記事を返す。
// 記事同士の内部リンクを増やすことでクローラーの巡回を助け、読者の回遊も促す。
function findRelatedArticles(article, allArticles, limit = 3) {
  const others = allArticles.filter((a) => a.slug !== article.slug);
  const matched = others
    .map((a) => {
      let score = a.category === article.category ? 3 : 0;
      score += a.tags.filter((t) => article.tags.includes(t)).length;
      // 関連があるもの(score > 0)の中でだけ、ASPの広告を含む記事を少し上に寄せる。
      // 無関係な記事を収益のために差し込むことはしない。
      if (score > 0 && a.monetized) score += 1;
      return { article: a, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (a.article.date < b.article.date ? 1 : -1))
    .map((x) => x.article);

  // カテゴリもタグも重ならない記事を孤立させないため、足りない分は新着で埋める
  if (matched.length < limit) {
    const picked = new Set(matched.map((a) => a.slug));
    for (const a of others) {
      if (matched.length >= limit) break;
      if (!picked.has(a.slug)) {
        matched.push(a);
        picked.add(a.slug);
      }
    }
  }
  return matched.slice(0, limit);
}

function renderRelatedHtml(article, allArticles) {
  const related = findRelatedArticles(article, allArticles);
  if (!related.length) return "";
  const items = related
    .map(
      (a) => `<li>
        <a href="${articleUrl(a.slug)}">
          <span class="related-pic">${eyecatchHtml(a, "card")}</span>
          <span class="related-title">${escapeHtml(a.title)}</span>
        </a>
      </li>`
    )
    .join("\n");
  return `
  <nav class="related" aria-label="関連記事">
    <h2 class="section-head">あわせて読みたい</h2>
    <ul>
      ${items}
    </ul>
  </nav>`;
}

function renderLearningBridge() {
  return `
  <aside class="path-cta" aria-label="次の学び">
    <div>
      <h2>AIの使い方を、問題を解きながら練習できます</h2>
      <p>無料の「生成AI 実践コース」は、1回7分くらいで全10回。登録なしで始められます。</p>
    </div>
    <a href="${LEARNING_COURSE_PATH}">生成AI 実践コースへ <span aria-hidden="true">→</span></a>
  </aside>`;
}

// ツール・業務系の記事の読者は、使う道具を探していることが多い。
// 診断ページへ案内し、用途に合う候補と理由を見てもらう。
function renderShindanBridge() {
  return `
  <aside class="path-cta" aria-label="ツール選び">
    <div>
      <h2>どのAIツールを使うか迷ったら</h2>
      <p>やりたいことを選んで質問に答えると、合いそうなAIと、選んだ理由が出ます。登録はいりません。</p>
    </div>
    <a href="${SHINDAN_URL}">AIツール診断へ <span aria-hidden="true">→</span></a>
  </aside>`;
}

function renderArticlePage(article, allArticles = []) {
  const url = articleUrl(article.slug);
  const ogImage = articleOgImage(article.slug);
  // 記事が少ないタグは、開いても数本しか並ばない。押せるのは記事がまとまっているタグだけにする。
  const linkedTags = article.tags.filter((t) => allArticles.filter((a) => a.tags.includes(t)).length >= TAG_LINK_MIN);
  const tagsHtml = linkedTags.length
    ? `<p class="article-tags"><span>同じ話題の記事</span>${linkedTags
        .map((t) => `<a class="chip chip-tag" href="${tagUrl(t)}">${escapeHtml(t)}</a>`)
        .join("")}</p>`
    : "";
  const body = `
<main id="main">
  <article>
    <nav class="crumbs" aria-label="現在の場所"><a href="${AI_GUIDE_PATH}">AI解説</a><span aria-hidden="true">›</span><a href="${categoryUrl(article.category)}">${escapeHtml(article.category)}</a></nav>
    <h1>${escapeHtml(article.title)}</h1>
    <p class="article-meta">${renderDates(article)}</p>
    <div class="eyecatch-hero">${eyecatchHtml(article, "hero")}</div>
    ${article.pointHtml}
    ${article.bodyHtml}
    ${tagsHtml}
  </article>
${article.category === "AIをはじめて学ぶ" ? renderLearningBridge() : renderShindanBridge()}
${renderRelatedHtml(article, allArticles)}
</main>`;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.date,
    dateModified: article.updated || article.date,
    author: { "@type": "Organization", name: CONFIG.author },
    publisher: PUBLISHER_JSONLD,
    mainEntityOfPage: url,
    ...(ogImage ? { image: ogImage } : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: CONFIG.siteName, item: `${CONFIG.baseUrl}/` },
      { "@type": "ListItem", position: 2, name: article.category, item: categoryUrl(article.category) },
      { "@type": "ListItem", position: 3, name: article.title, item: url },
    ],
  };

  return pageShell({
    title: article.title,
    description: article.description,
    canonical: url,
    ogType: "article",
    bodyHtml: body,
    jsonLd: [articleJsonLd, breadcrumbJsonLd],
    // 報酬の出るリンクが実際に入っている記事だけに、PRの表示を出す。
    showDisclosure: article.bodyHtml.includes('rel="sponsored'),
    ogImage,
  });
}

function renderArticleGrid(articles, emptyText) {
  return articles.length
    ? articles
        .map(
          (a) => `<li class="article-card">
        <a class="card-link" href="${articleUrl(a.slug)}">
          <div class="card-eyecatch">${eyecatchHtml(a, "card")}</div>
          <div class="card-body">
            <div class="card-top">
              <span class="chip chip-cat ${categoryChipClass(a.category)}">${escapeHtml(a.category)}</span>
              <time class="card-date" datetime="${escapeHtml(a.updated || a.date)}">${escapeHtml(formatDateJa(a.updated || a.date))}${a.updated ? "更新" : ""}</time>
            </div>
            <h2>${escapeHtml(a.title)}</h2>
            <p class="desc">${escapeHtml(a.description)}</p>
            <span class="card-arrow" aria-hidden="true">→</span>
          </div>
        </a>
      </li>`
        )
        .join("\n")
    : `<li class="empty-state">${escapeHtml(emptyText || "まだ記事がありません。近日公開予定です。")}</li>`;
}

// 前へ/次へ + ページ番号。1ページに収まる一覧(totalPages<=1)では何も出さない。
function renderPager(baseUrl, page, totalPages) {
  if (totalPages <= 1) return "";
  const prevHtml =
    page > 1
      ? `<a class="pager-btn pager-prev" href="${pagedUrl(baseUrl, page - 1)}" rel="prev">← 前へ</a>`
      : `<span class="pager-btn pager-prev is-disabled" aria-disabled="true">← 前へ</span>`;
  const nextHtml =
    page < totalPages
      ? `<a class="pager-btn pager-next" href="${pagedUrl(baseUrl, page + 1)}" rel="next">次へ →</a>`
      : `<span class="pager-btn pager-next is-disabled" aria-disabled="true">次へ →</span>`;
  const numbers = Array.from({ length: totalPages }, (_, i) => i + 1)
    .map((p) =>
      p === page
        ? `<span class="pager-num is-current" aria-current="page">${p}</span>`
        : `<a class="pager-num" href="${pagedUrl(baseUrl, p)}">${p}</a>`
    )
    .join("");
  return `
  <nav class="pager" aria-label="ページ送り">
    ${prevHtml}
    <div class="pager-nums">${numbers}</div>
    ${nextHtml}
  </nav>`;
}

// 記事一覧の直上に置く検索ボックス。JS無効時は入力欄が出るだけで、
// サーバー生成の一覧(article-grid-static)とページャはそのまま見える。
// 検索対象は /search-index.json (全記事の軽量インデックス、ビルド時に生成)。
function renderSearchBoxHtml() {
  return `
  <div class="search-box">
    <label class="search-label" for="article-search-input">記事を検索</label>
    <input type="search" id="article-search-input" class="search-input" autocomplete="off" placeholder="キーワードで検索(タイトル・タグ・カテゴリ)">
    <p id="article-search-status" class="search-status" role="status" aria-live="polite" hidden></p>
  </div>`;
}

// カテゴリ名からチップの配色クラスを決める(サーバー側 categoryChipClass と同じハッシュ)。
// 検索結果カードをJSだけで組み立てるため、同じロジックをクライアント側にも複製している。
const ARTICLE_SEARCH_SCRIPT = `
<script>
(function () {
  var input = document.getElementById("article-search-input");
  if (!input) return;
  var staticGrid = document.getElementById("article-grid-static");
  var searchGrid = document.getElementById("article-grid-search");
  var statusEl = document.getElementById("article-search-status");
  var pagerWrap = document.getElementById("pager-wrap");
  var indexPromise = null;

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function chipClass(category) {
    if (category === "AIをはじめて学ぶ") return "chip-edu";
    var hash = 0;
    for (var i = 0; i < category.length; i++) {
      hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
    }
    var palette = ["chip-a", "chip-b", "chip-c", "chip-d", "chip-e"];
    return palette[hash % palette.length];
  }

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch("/search-index.json")
        .then(function (res) { return res.json(); })
        .catch(function () { return []; });
    }
    return indexPromise;
  }

  function renderCard(a) {
    return '<li class="article-card"><a class="card-link" href="' + a.url + '">' +
      '<div class="card-body"><div class="card-top">' +
      '<span class="chip chip-cat ' + chipClass(a.category) + '">' + escHtml(a.category) + "</span>" +
      '<time class="card-date">' + escHtml(a.date) + "</time></div>" +
      "<h2>" + escHtml(a.title) + "</h2>" +
      '<p class="desc">' + escHtml(a.description) + "</p>" +
      '<span class="card-arrow" aria-hidden="true">→</span>' +
      "</div></a></li>";
  }

  function showStatic() {
    staticGrid.hidden = false;
    searchGrid.hidden = true;
    searchGrid.innerHTML = "";
    if (pagerWrap) pagerWrap.hidden = false;
    statusEl.hidden = true;
  }

  function runSearch(rawQuery) {
    var query = rawQuery.trim();
    if (!query) {
      showStatic();
      return;
    }
    var q = query.toLowerCase();
    // 検索インデックスの取得が終わるまでは既存の一覧を消さない。
    // 先に隠すと、回線が遅いときに中身が空の状態が見えてしまうため。
    loadIndex().then(function (data) {
      // 取得を待つ間に入力が変わっていたら、この結果は捨てる
      if (input.value.trim().toLowerCase() !== q) return;
      var results = data.filter(function (a) {
        return (
          (a.title && a.title.toLowerCase().indexOf(q) !== -1) ||
          (a.description && a.description.toLowerCase().indexOf(q) !== -1) ||
          (a.category && a.category.toLowerCase().indexOf(q) !== -1) ||
          (a.tags && a.tags.join(" ").toLowerCase().indexOf(q) !== -1)
        );
      });
      staticGrid.hidden = true;
      if (pagerWrap) pagerWrap.hidden = true;
      searchGrid.hidden = false;
      searchGrid.innerHTML = results.length
        ? results.map(renderCard).join("")
        : '<li class="empty-state">「' + escHtml(query) + '」に一致する記事は見つかりませんでした。別のキーワードをお試しください。</li>';
      statusEl.hidden = false;
      statusEl.textContent = results.length ? results.length + "件見つかりました" : "見つかりませんでした";
    });
  }

  var debounceTimer = null;
  input.addEventListener("input", function () {
    clearTimeout(debounceTimer);
    var value = input.value;
    debounceTimer = setTimeout(function () { runSearch(value); }, 120);
  });
})();
</script>`;

function renderPetrichorJourney() {
  return `
<section class="journey-band" aria-labelledby="journey-title">
  <div class="journey-inner">
    <div class="journey-head">
      <h2 id="journey-title">AIの記事のほかに、こんなページもあります</h2>
    </div>
    <ol class="journey-steps">
      <li>
        <a href="${LEARNING_PATH}">
          <span class="journey-label">無料講座</span>
          <strong>AIの使い方を練習する</strong>
          <small>1回7分くらい。登録なしで、問題を解きながら進めます。</small>
        </a>
      </li>
      <li>
        <a href="${SHOPPING_PATH}">
          <span class="journey-label">買い物ガイド</span>
          <strong>仕事と勉強の道具を選ぶ</strong>
          <small>AIレコーダー、モニター、マイク、充電器などの選び方。</small>
        </a>
      </li>
      <li>
        <a href="${ZUKAN_URL}">
          <span class="journey-label">図鑑</span>
          <strong>やりたいことからAIを探す</strong>
          <small>動画、画像、資料、音楽など、${ZUKAN.length}のツールを紹介。</small>
        </a>
      </li>
    </ol>
  </div>
</section>`;
}

// やりたいことから記事を選ぶ入口。1件目が代表の記事で、その記事の絵を使う。
// 書き方: [やりたいこと, [[記事のslug, 短い見出し], …]]
const PURPOSES = [
  ["会議の記録を楽にしたい", [["ai-mojiokoshi-tool-hikaku", "文字起こしツールを比べる"], ["ai-voice-recorder-hikaku", "録音機で選ぶならどれか"], ["ai-gijiroku-action-item", "議事録から宿題を抜き出す"]]],
  ["資料を早く仕上げたい", [["shiryou-sakusei-tool-erabikata", "資料作成ツールの選び方"], ["irusiru-ai-slide-tsukurikata", "メモからスライドを作る"], ["eigyou-shiryou-ai-jitan", "提案書を短い時間で作る"]]],
  ["画像やチラシを作りたい", [["ai-gazou-seisei-matome-guide", "画像を作れるAIの選び方"], ["ai-chirashi-meishi-shitagaki", "チラシと名刺の作り方"], ["ai-gazou-moji-ireru", "文字入りバナーの作り方"]]],
  ["メールや文章を早く書きたい", [["ai-mail-taiou-jitan", "メールの返信を短く済ませる"], ["ai-writing-tools-osusume", "文章づくりに使えるAI"], ["ai-bunshou-teisei", "AIっぽい文章の直し方"]]],
  ["どのAIにするか決めたい", [["chatgpt-vs-claude-hikaku", "ChatGPTとClaudeの選び方"], ["chatgpt-muryou-yuuryou-chigai", "ChatGPTは無料で足りる？"], ["ai-tsuyosa-ranking-2026-10", "いまの強さランキング"]]],
  ["勉強に使いたい", [["benkyou-ni-ai-wo-tsukau-houhou", "勉強での使い方と注意点"], ["gakushuu-report-to-ai-no-tsukaikata", "レポートで使うときのルール"], ["eigo-gakushuu-ai-katsuyou", "英語の練習相手にする"]]],
  ["仕事でAIを使い始めたい", [["ai-gyomu-kouritsuka", "何から始めるか"], ["prompt-no-kakikata-kihon", "うまく頼む書き方"], ["ai-tool-keiyaku-seiri", "増えすぎた契約を減らす"]]],
  ["安心して使いたい", [["ai-to-privacy-kojinjouhou", "入力してはいけないもの"], ["ai-nyuryoku-gakushuu-riyou", "入力内容は学習に使われる？"], ["ai-to-chosakuken-kihon", "AIの画像や文章の著作権"]]],
];

function renderPurposeSection(allArticles) {
  const bySlug = new Map(allArticles.map((a) => [a.slug, a]));
  const pick = (slug) => {
    const a = bySlug.get(slug);
    if (!a) throw new Error(`トップの「やりたいこと」に、公開していない記事があります: ${slug}`);
    return a;
  };
  return `
<section class="purpose" id="purpose" aria-labelledby="purpose-title">
  <h2 id="purpose-title">やりたいことから選ぶ</h2>
  <ul class="purpose-list">
    ${PURPOSES.map(([name, links]) => `<li class="purpose-card">
      <div class="purpose-pic" aria-hidden="true">${eyecatchHtml(pick(links[0][0]), "card")}</div>
      <h3>${escapeHtml(name)}</h3>
      <ul>${links.map(([slug, text]) => `<li><a href="${articleUrl(pick(slug).slug)}">${escapeHtml(text)}</a></li>`).join("")}</ul>
    </li>`).join("\n    ")}
  </ul>
</section>`;
}

// トップに置くツール帯。記事より先に、使えるものがあることを見せる。
// トップは記事一覧が主役なので、ツールは名前だけ並べて専用ページ(/tools/)へ送る。
// カード全展開は /tools/ 側にあり、トップに置くと重複するため。
function renderToolsBand() {
  const names = [["AIツール診断", SHINDAN_URL], ["AIツール図鑑", ZUKAN_URL], ...TOOLS.map((t) => [t.title, toolUrl(t.slug)])];
  return `
<section class="tools-band">
  <div class="tools-band-inner">
    <div class="tools-band-head">
      <h2>無料で使えるツール</h2>
    </div>
    <p class="tools-band-lead">登録なしで、すぐ使えます。入力した内容は、こちらには送られません。</p>
    <ul class="tools-band-list">
      ${names.map(([n, url]) => `<li><a href="${url}">${escapeHtml(n)}</a></li>`).join("")}
    </ul>
    <p class="tools-band-actions"><a class="hero-btn" href="${TOOLS_URL}">ツール一覧を見る →</a></p>
  </div>
</section>`;
}

function renderBlogIndex(pageArticles, { totalCount, page = 1, totalPages = 1, allArticles = [] } = {}) {
  const canonical = pagedUrl(BLOG_INDEX_URL, page);
  const body = `
<div class="hero-band">
  <section class="hero">
    <h1>${escapeHtml(CONFIG.siteName)}</h1>
    <p class="hero-lead">${escapeHtml(CONFIG.description)}</p>
    <p class="hero-count">${totalCount}本の記事を公開中</p>
    <p class="hero-actions"><a class="hero-btn" href="${SHINDAN_URL}">自分に合うAIを1分で診断 →</a>${page === 1 ? '<a class="hero-btn" href="#purpose">やりたいことから選ぶ ↓</a>' : ""}</p>
  </section>
</div>
${page === 1 ? `${renderPurposeSection(allArticles)}${renderToolsBand()}` : ""}
<main id="main" class="wide">
  <h2 class="section-head">新着記事</h2>
  ${renderSearchBoxHtml()}
  <ul class="article-grid" id="article-grid-static">
    ${renderArticleGrid(pageArticles)}
  </ul>
  <ul class="article-grid" id="article-grid-search" hidden></ul>
  <div id="pager-wrap">${renderPager(BLOG_INDEX_URL, page, totalPages)}</div>
</main>
${page === 1 ? renderPetrichorJourney() : ""}
${ARTICLE_SEARCH_SCRIPT}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: CONFIG.siteName,
    url: BLOG_INDEX_URL,
    description: CONFIG.description,
  };

  return pageShell({
    title: page > 1 ? `記事一覧 ${page}ページ目` : "AIツールの比較・使い方・選び方",
    description: page > 1 ? `${CONFIG.siteName}の記事一覧、${page}ページ目です。${CONFIG.description}` : CONFIG.description,
    canonical,
    ogType: "website",
    bodyHtml: body,
    jsonLd,
    disclosureScope: "site",
  });
}

const CATEGORY_DESC = {
  "AIをはじめて学ぶ": "生成AIの仕組み、指示文の書き方、個人情報や著作権の注意点など、はじめてAIを使う人に向けた基礎の記事をまとめています。",
  "業務効率化": "メール、議事録、資料作り、問い合わせ対応など、仕事の作業をAIで軽くする手順と、任せないほうがよいことをまとめています。",
  "ツール比較": "ChatGPT、Claude、Geminiをはじめ、AIツールの違いと選び方を、用途ごとに比べた記事をまとめています。",
  "デザイン": "画像生成やバナー、図解作りにAIを使う方法と、仕事で使う前に確かめることをまとめています。",
  "AI企業を知る": "OpenAI、Anthropic、Googleなど、AIを作っている会社の成り立ちと特徴をまとめています。",
};

// カテゴリの1ページ目で先に見せる記事。記事一覧の並びは新着順なので、入口になる記事を別に置く。
const CATEGORY_PICKS = {
  "AIをはじめて学ぶ": ["chatgpt-tsukaikata-nyumon", "ai-to-privacy-kojinjouhou", "ai-hallucination-naze"],
  "業務効率化": ["ai-gyomu-kouritsuka", "ai-gijiroku-memo-jutsu", "ai-mail-taiou-jitan"],
  "ツール比較": ["ai-mojiokoshi-tool-hikaku", "shiryou-sakusei-tool-erabikata", "chatgpt-muryou-yuuryou-chigai"],
  "デザイン": ["ai-gazou-seisei-matome-guide", "ai-chirashi-meishi-shitagaki", "ai-gazou-moji-ireru"],
  "AI企業を知る": ["openai-toha-donna-kaisha", "anthropic-toha-donna-kaisha", "google-toha-donna-kaisha"],
};

const CATEGORY_EN = {
  "AIをはじめて学ぶ": "Basics",
  "業務効率化": "Productivity",
  "ツール比較": "Compare",
  "デザイン": "Design",
  "AI企業を知る": "Companies",
};

const SHINDAN_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/shindan/`;
const ZUKAN_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/zukan/`;
const TOOLS_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/tools/`;
const SHOPPING_URL = `${CONFIG.baseUrl}/shopping/`;
const LEARNING_URL = `${CONFIG.baseUrl}/learning/`;
const AI_GUIDE_PATH = "/";
const SHOPPING_PATH = "/shopping/";
const LEARNING_PATH = "/learning/";
const LEARNING_COURSE_PATH = "/learning/course/";
const toolUrl = (slug) => `${TOOLS_URL}${slug}/`;
const PRIVACY_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/privacy/`;
const ABOUT_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/about/`;
const CONTACT_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/contact/`;
const CONTACT_EMAIL = "dar42508@gmail.com";
const X_HANDLE = "@petrichot_ai";
const X_URL = "https://x.com/petrichot_ai";

function renderPrivacyPage() {
  const body = `
<main id="main">
  <article class="policy-page">
    <h1>プライバシーポリシー</h1>
    <p>${escapeHtml(CONFIG.siteName)}（以下「当サイト」）における、個人情報および利用者情報の取り扱いについて説明します。</p>

    <h2>アフィリエイトプログラムについて</h2>
    <p>当サイトは、A8.net等のアフィリエイトサービスプロバイダ(ASP)が提供する成果報酬型広告プログラムに参加しています。当サイトに掲載しているリンクの一部には、ASPを経由した広告リンクが含まれます。これらのリンクを利用者がクリックした場合、ASPおよび提携先企業によってCookie等を用いた計測が行われることがあります。</p>

    <h2>Cookieの利用について</h2>
    <p>Cookieとは、ウェブサイトが利用者のブラウザに送信し、端末に保存される情報です。当サイトでは、上記アフィリエイトプログラムの成果計測のためにCookieが利用される場合があります。${ADS_ANY_ENABLED ? "また、第三者配信の広告サービス(Google AdSense)の配信のために、Google等の第三者配信事業者によってCookieが利用されます。詳しくは「広告の配信について」をご覧ください。" : "また、第三者配信の広告サービスやアクセス解析ツールを利用する場合、これらのサービス提供者によってもCookieが利用されることがあります。"}</p>
    <p>Cookieの利用を望まない場合は、ブラウザの設定で無効化することができます。無効化した場合、当サイトの一部機能が正しく動作しない可能性があります。</p>

${ANALYTICS_ENABLED ? `
    <h2>アクセス解析について</h2>
    <p>当サイトは、アクセス状況を把握するためにCloudflare Web Analytics(Cloudflare社が提供するサービス)を利用しています。このサービスは、Cookieなど利用者の端末に情報を保存する仕組みを使わずに、ページの閲覧数などを集計します。集計のため、利用者の端末からCloudflare社のサーバーへ通信が行われます。取り扱いの詳細は、同社が公開している情報をご確認ください。</p>
` : ""}
${ADS_ANY_ENABLED ? `
    <h2>広告の配信について</h2>
    <p>当サイトは、Google社が提供する広告配信サービス「Google AdSense」を利用しています。Googleなどの第三者配信事業者は、Cookieを使用して、利用者が当サイトや他のウェブサイトに過去にアクセスした際の情報に基づいて広告を配信します。Googleが広告Cookieを使用することにより、Googleやそのパートナーは、当サイトや他のサイトへのアクセス情報に基づいて利用者に広告を表示できます。</p>
    <p>利用者は、<a href="https://adssettings.google.com/" rel="noopener" target="_blank">Googleの広告設定</a>でパーソナライズ広告を無効にできます。Googleによる情報の取り扱いについては、<a href="https://policies.google.com/technologies/ads?hl=ja" rel="noopener" target="_blank">Googleのポリシーと規約(広告)</a>をご確認ください。</p>
` : `    <h2>アクセス解析・広告配信サービスについて</h2>
    <p>当サイトは、将来的にGoogle Analyticsによるアクセス解析や、Google AdSense等の第三者配信広告サービスを導入する場合があります。これらのサービスは、利用者の興味に応じた広告を表示するためにCookieを使用し、当サイトや他サイトへのアクセス情報に基づいて広告を配信することがあります。Cookieを無効にする方法や、これらのサービスにおけるCookieの取り扱いについては、各サービス提供者が公開している情報をご確認ください。</p>
`}
    <h2>免責事項</h2>
    <p>当サイトの記事内容については正確性の確保に努めていますが、内容の正確性・完全性を保証するものではありません。掲載している商品・サービスの料金・仕様等は変更される場合があるため、利用の際は必ず公式サイトで最新の情報をご確認ください。当サイトの情報を利用したことによって生じた損害について、当サイトは一切の責任を負いません。</p>

    <h2>著作権について</h2>
    <p>当サイトに掲載している文章・画像等の著作権は、特に断りのない限り当サイトに帰属します。無断での転載・複製はお控えください。</p>

    <h2>プライバシーポリシーの変更について</h2>
    <p>当サイトは、法令の変更や運営方針の変更等にともない、本ポリシーの内容を予告なく変更することがあります。変更後の内容は、当ページに掲載した時点から効力を持つものとします。</p>

    <h2>お問い合わせ</h2>
    <p>当サイトの内容に関するお問い合わせは、<a href="${CONTACT_URL}">お問い合わせページ</a>をご確認ください。</p>
  </article>
</main>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "プライバシーポリシー",
    url: PRIVACY_URL,
  };

  return pageShell({
    title: "プライバシーポリシー",
    description: `${CONFIG.siteName}のプライバシーポリシーです。Cookieの利用、アフィリエイトプログラム、広告について説明しています。`,
    canonical: PRIVACY_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd,
    showDisclosure: false,
    disclosureScope: "site",
  });
}

function renderAboutPage() {
  const body = `
<main id="main">
  <article class="policy-page">
    <h1>運営者情報</h1>

    <h2>このサイトについて</h2>
    <p>${escapeHtml(CONFIG.siteName)}は、ChatGPTやClaudeなどのAIを「どれを選べばいいか」「どう頼めばうまくいくか」で迷っている人のためのサイトです。はじめて使う人向けの基本から、議事録、資料、画像を作る手順まで載せています。</p>

    <h2>だれが作っているか</h2>
    <p>個人で運営しています。記事の下調べ、下書き、点検にはAIを使っています。公開している内容の責任は、運営者が負います。</p>

    <h2>記事を書くときの決まり</h2>
    <ul>
      <li><strong>できないことも書く。</strong>向かない使い方や、AIに任せないほうがいい作業もいっしょに載せます。</li>
      <li><strong>「だれに合うか」で書く。</strong>一番を決めることより、目的ごとに合うものが分かることを大事にしています。</li>
      <li><strong>値段や条件には、確かめた日を書く。</strong>AIの料金や機能はよく変わります。数字を載せるときは公式サイトで確かめて、日付を付けます。</li>
      <li><strong>使っていないものを、使ったように書かない。</strong>公式サイトの説明をもとに書いた部分は、感想のように見せません。</li>
    </ul>

    <h2>公開前に確かめていること</h2>
    <p>見落としを減らすため、記事を公開する前に自作のプログラムで次の点を調べています。引っかかった記事は公開しません。</p>
    <ul>
      <li>参考リンクが、実際にある公式サイトのページか</li>
      <li>サイト内のリンクが切れていないか</li>
      <li>「必ず」「確実に」のような、効果を約束する言葉を使っていないか</li>
      <li>出どころの分からない数字が残っていないか</li>
    </ul>

    <h2>できていないこと</h2>
    <ul>
      <li>紹介しているツールのすべてを、有料プランまで使い込んでいるわけではありません。</li>
      <li>料金や機能が変わっても、すぐに直せないことがあります。申し込む前に、公式サイトで確かめてください。</li>
      <li>比べているのは、日本語で使える主なツールです。世の中のすべてのAIを調べたものではありません。</li>
    </ul>

    <h2>広告について</h2>
    <p>このサイトは、A8.netなどを通じた広告の収入で運営しています。「PR」と付いたカードから申し込みや購入があると、当サイトに報酬が入ることがあります。</p>
    <p>どの商品を紹介するかは、提携しているかどうかも関係しています。そのうえで、合わない人や気をつけることも書くようにしています。Cookieの扱いなどは<a href="${PRIVACY_URL}">プライバシーポリシー</a>をご覧ください。</p>

    <h2>まちがいを見つけたら</h2>
    <p>お問い合わせページから教えてください。確かめたうえで直し、記事に更新日を載せます。</p>

    <h2>お問い合わせ</h2>
    <p>サイトの内容に関するご意見・ご指摘は<a href="${CONTACT_URL}">お問い合わせページ</a>からお願いします。</p>
  </article>
</main>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "運営者情報",
    url: ABOUT_URL,
  };

  return pageShell({
    title: "運営者情報",
    description: `${CONFIG.siteName}の運営体制と編集方針について説明しています。`,
    canonical: ABOUT_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd,
    showDisclosure: false,
    disclosureScope: "site",
  });
}

function renderContactPage() {
  const body = `
<main id="main">
  <article class="policy-page">
    <h1>お問い合わせ</h1>
    <p>記事の内容に関するご指摘、掲載しているサービスに関するお問い合わせ、その他ご意見がありましたら、以下のメールアドレスまでご連絡ください。</p>
    <p><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
    <p>内容を確認のうえ、必要に応じて対応いたします。すべてのお問い合わせに返信をお約束するものではない点、あらかじめご了承ください。</p>
  </article>
</main>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "お問い合わせ",
    url: CONTACT_URL,
  };

  return pageShell({
    title: "お問い合わせ",
    description: `${CONFIG.siteName}へのお問い合わせ方法をご案内します。`,
    canonical: CONTACT_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd,
    showDisclosure: false,
    disclosureScope: "site",
  });
}

function render404Page() {
  const body = `
<main id="main">
  <article class="policy-page" style="text-align:center; padding-top: 3rem;">
    <h1>ページが見つかりませんでした</h1>
    <p>お探しのページは移動したか、削除された可能性があります。URLが正しいかご確認いただくか、以下からお探しください。</p>
    <p style="margin-top:2rem;">
      <a class="aff-btn" href="${SITE_ROOT_URL}">トップページへ戻る</a>
    </p>
    <p style="margin-top:1rem;"><a href="${BLOG_INDEX_URL}">記事一覧</a> ・ <a href="${SHINDAN_URL}">ツール診断</a></p>
  </article>
</main>`;

  return pageShell({
    title: "ページが見つかりません",
    description: "お探しのページは見つかりませんでした。",
    canonical: `${CONFIG.baseUrl}/404.html`,
    ogType: "website",
    bodyHtml: body,
    jsonLd: { "@context": "https://schema.org", "@type": "WebPage", name: "ページが見つかりません" },
    showDisclosure: false,
    disclosureScope: "site",
  });
}

// 診断ページ。結果に出す広告ボタンはビルド時に組み立てておき、
// ブラウザ側では組み立て済みのHTMLを差し込むだけにする。
//
// 質問は分岐する。最初に選んだ用途によって、次に出す質問が変わる。
// 以前は全員に同じ5問を出していたが、それだと最初の1問でほぼ結果が決まり、
// 残りの質問が体裁だけのものになっていた。
function renderShindanPage() {
  const data = readJson(path.join(AFFILIATE_DIR, "shindan.json"), null);
  if (!data) return null;

  // 受付停止中のツールは、選んでも申し込めないので候補から外す。
  const isPaused = (id) => Boolean(LINKS[data.tools[id]?.aff]?.paused);
  for (const q of data.questions) {
    for (const o of q.options) {
      if (o.scores) o.scores = Object.fromEntries(Object.entries(o.scores).filter(([id]) => !isPaused(id)));
    }
  }

  const tools = {};
  for (const [id, t] of Object.entries(data.tools)) {
    if (isPaused(id)) continue;
    // 図鑑だけに載せている道具。解説記事がないので、図鑑の該当箇所と公式サイトへ送る。
    if (t.zukan) {
      const z = ZUKAN.find((x) => x.id === t.zukan);
      if (!z) throw new Error(`shindan.json の ${id} が ai-zukan.mjs にありません`);
      tools[id] = {
        name: z.name,
        blurb: z.desc,
        url: `${ZUKAN_URL}#${z.id}`,
        more: "AIツール図鑑で見る",
        cta: `<div class="aff-cta"><a class="aff-btn" href="${escapeHtml(z.url)}" rel="nofollow noopener" target="_blank">${escapeHtml(z.name)}の公式サイトを開く</a></div>`,
      };
      continue;
    }
    tools[id] = {
      name: t.name,
      blurb: t.blurb,
      url: articleUrl(t.slug),
      cta: t.aff ? renderCtaButton(t.aff) : "",
    };
  }

  const links = {};
  for (const t of TOOLS) links[t.slug] = { url: toolUrl(t.slug), title: t.title };

  const payload = JSON.stringify({ questions: data.questions, tools, links }).replace(/</g, "\\u003c");

  const body = `
<main id="main">
  <section class="hero hero-sub">
    <h1>${escapeHtml(data.title)}</h1>
    <p class="hero-lead">${escapeHtml(data.lead)}</p>
  </section>

  <div class="sd" id="sd">
    <div class="sd-bar"><div class="sd-bar-fill" id="sd-bar"></div></div>
    <p class="sd-progress" id="sd-progress"></p>
    <fieldset class="sd-step" id="sd-step">
      <legend class="sd-q"><span class="sd-num" id="sd-num"></span><span id="sd-qtext"></span></legend>
      <div class="sd-opts" id="sd-opts"></div>
    </fieldset>
    <div class="sd-nav">
      <button type="button" class="sd-back" id="sd-back" hidden>← 前の質問へ</button>
    </div>
  </div>

  <div class="sd-result" id="sd-result" hidden>
    <h2 class="section-head">診断結果</h2>
    <div id="sd-why"></div>
    <div id="sd-out"></div>
    <div id="sd-advice"></div>
    <p class="sd-note">この結果は、選んだ回答に近い用途のツールを並べたものです。実際の使い勝手、料金、機能は変更されることがあるため、契約前に必ず公式サイトで確認してください。ここでは使い心地までは判断できません。</p>
    <p class="sd-more"><a href="${ZUKAN_URL}">ほかの道具もAIツール図鑑で探す</a></p>
    <button type="button" class="sd-again" id="sd-again">もう一度診断する</button>
  </div>

  <noscript><p class="sd-note">この診断はJavaScriptを有効にすると利用できます。<a href="${BLOG_INDEX_URL}">記事一覧</a>からお探しください。</p></noscript>
</main>

<script>
(function () {
  var D = ${payload};
  var answers = {};   // questionId -> option
  var path = [];      // 実際に出した質問の並び。戻るときに使う
  var cur = 0;

  var elStep = document.getElementById("sd-step");
  var elNum = document.getElementById("sd-num");
  var elQ = document.getElementById("sd-qtext");
  var elOpts = document.getElementById("sd-opts");
  var elBar = document.getElementById("sd-bar");
  var elProg = document.getElementById("sd-progress");
  var elBack = document.getElementById("sd-back");
  var root = document.getElementById("sd");
  var result = document.getElementById("sd-result");

  // showIf は「この質問の回答が、この値のいずれかであること」。
  // 条件のない質問は全員に出す。
  function visible(q) {
    if (!q.showIf) return true;
    for (var key in q.showIf) {
      var a = answers[key];
      if (!a || q.showIf[key].indexOf(a.value) < 0) return false;
    }
    return true;
  }

  // いま時点の回答で、これから出る質問を並べる。
  // 用途を選び直すと分岐先が変わるので、毎回組み直す。
  function plan() {
    var list = [];
    for (var i = 0; i < D.questions.length; i++) {
      if (visible(D.questions[i])) list.push(D.questions[i]);
    }
    return list;
  }

  function show(i) {
    var list = plan();
    if (i >= list.length) { finish(); return; }
    cur = i;
    var q = list[i];
    path = list;

    elNum.textContent = "Q" + (i + 1);
    elQ.textContent = q.q;
    elOpts.innerHTML = "";

    q.options.forEach(function (o, j) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sd-opt";
      b.textContent = o.label;
      if (answers[q.id] === o) b.classList.add("is-picked");
      b.addEventListener("click", function () {
        answers[q.id] = o;
        // 用途を選び直したときは、その先の回答を捨てる。
        // 別の分岐の答えが残っていると、出していない質問の点が入る。
        var after = plan().slice(i + 1).map(function (x) { return x.id; });
        for (var k in answers) {
          if (k !== q.id && after.indexOf(k) < 0 && !isBefore(k, i)) delete answers[k];
        }
        show(i + 1);
      });
      elOpts.appendChild(b);
    });

    elBack.hidden = i === 0;
    elProg.textContent = (i + 1) + " / " + list.length;
    elBar.style.width = ((i / list.length) * 100) + "%";
  }

  function isBefore(id, i) {
    for (var k = 0; k <= i; k++) if (path[k] && path[k].id === id) return true;
    return false;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function finish() {
    var score = {};
    var reasons = [];
    var advice = [];

    plan().forEach(function (q) {
      var a = answers[q.id];
      if (!a) return;
      if (a.scores) {
        for (var id in a.scores) score[id] = (score[id] || 0) + a.scores[id];
      }
      if (a.why) reasons.push({ q: q.q, pick: a.label, why: a.why });
      if (a.advice) advice.push({ text: a.advice, link: a.link });
    });

    var ranked = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; });
    var out = document.getElementById("sd-out");
    var why = document.getElementById("sd-why");
    var adv = document.getElementById("sd-advice");
    out.innerHTML = ""; why.innerHTML = ""; adv.innerHTML = "";

    // なぜこの結果になったかを先に出す。順位だけ出しても判断材料にならない。
    if (reasons.length) {
      var box = el("div", "sd-why");
      box.appendChild(el("p", "sd-why-head", "この結果になった理由"));
      reasons.forEach(function (r) {
        var line = el("p", "sd-why-line");
        line.appendChild(el("span", "sd-why-pick", "「" + r.pick + "」"));
        line.appendChild(document.createTextNode(" — " + r.why));
        box.appendChild(line);
      });
      why.appendChild(box);
    }

    if (!ranked.length) {
      out.appendChild(el("p", "sd-note", "選んだ条件に当てはまるツールが、当サイトの掲載分にはありませんでした。記事一覧からお探しください。"));
    }

    var top = ranked.slice(0, 3);
    var maxScore = score[top[0]] || 0;
    top.forEach(function (id, r) {
      var t = D.tools[id];
      if (!t) return;
      var card = el("div", "sd-card" + (r === 0 ? " is-top" : ""));
      card.appendChild(el("p", "sd-rank", r === 0 ? "もっとも近い" : "こちらも候補"));
      card.appendChild(el("h3", null, t.name));
      card.appendChild(el("p", null, t.blurb));
      var more = el("p", "sd-more");
      var a = document.createElement("a");
      a.href = t.url;
      a.textContent = t.more || t.name + "の解説を読む";
      more.appendChild(a);
      card.appendChild(more);
      if (t.cta) {
        var holder = document.createElement("div");
        holder.innerHTML = t.cta;   // ビルド時に組み立てた広告ボタン
        card.appendChild(holder);
      }
      out.appendChild(card);
    });

    // 2位以下と点差がないときは、優劣がついていないことを言う。
    if (top.length >= 2 && score[top[1]] === maxScore) {
      out.appendChild(el("p", "sd-note", "上位が同点です。この条件では優劣がついていないので、無料で試せるほうから触ってみてください。"));
    }

    if (advice.length) {
      var box2 = el("div", "sd-advice");
      box2.appendChild(el("p", "sd-why-head", "選ぶ前に確かめること"));
      advice.forEach(function (a2) {
        var d = el("div", "sd-advice-item");
        d.appendChild(el("p", null, a2.text));
        var link = a2.link && D.links[a2.link];
        if (link) {
          var p = el("p", "sd-more");
          var la = document.createElement("a");
          la.href = link.url;
          la.textContent = link.title + "で確かめる";
          p.appendChild(la);
          d.appendChild(p);
        }
        box2.appendChild(d);
      });
      adv.appendChild(box2);
    }

    root.hidden = true;
    result.hidden = false;
    result.scrollIntoView({ block: "start" });
  }

  elBack.addEventListener("click", function () { if (cur > 0) show(cur - 1); });
  document.getElementById("sd-again").addEventListener("click", function () {
    answers = {}; result.hidden = true; root.hidden = false; show(0);
    root.scrollIntoView({ block: "start" });
  });

  show(0);
})();
</script>`;

  return pageShell({
    title: "AIツール診断｜やりたいことから、自分に合うAIを探す",
    description:
      "文章、議事録、資料、画像、動画、音楽、アプリ作り。やりたいことを選んで質問に答えると、合うAIツールと、選んだ理由が分かります。",
    canonical: SHINDAN_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: data.title,
      url: SHINDAN_URL,
    },
    disclosureScope: "site",
  });
}

// AIツール図鑑。用途ごとの一覧で、データは ai-zukan.mjs にある。
function renderZukanPage() {
  const official = (t) => {
    const link = t.aff && LINKS[t.aff];
    if (link?.paused) return "";
    if (link?.url) return `<a href="${escapeHtml(link.url)}" rel="sponsored nofollow noopener" target="_blank">公式サイト（広告）</a>`;
    return t.url ? `<a href="${escapeHtml(t.url)}" rel="nofollow noopener" target="_blank">公式サイト</a>` : "";
  };
  const groups = ZUKAN_CATEGORIES.map((c) => ({ ...c, list: ZUKAN.filter((t) => t.cat === c.id) }));
  const body = `
<main id="main" class="wide">
  <section class="hero hero-sub">
    <h1>AIツール図鑑</h1>
    <p class="hero-lead">動画を作りたい、資料を早く仕上げたい、曲を作ってみたい。やりたいことから、使えるAIを探せます。どれも公式サイトで中身を確かめてから載せています。</p>
    <p class="hero-count">${ZUKAN.length}件 ・ ${escapeHtml(formatDateJa(ZUKAN_CHECKED))}確認</p>
    <p class="hero-actions"><a class="hero-btn" href="${SHINDAN_URL}">迷ったら1分で診断 →</a></p>
  </section>
  <nav class="zk-nav" aria-label="用途から探す">
    ${groups.map((g) => `<a href="#cat-${g.id}">${escapeHtml(g.name)}<span>${g.list.length}</span></a>`).join("\n    ")}
  </nav>
  ${groups.map((g) => `
  <section class="zk-group" id="cat-${g.id}">
    <h2>${escapeHtml(g.name)}</h2>
    <p class="zk-lead">${escapeHtml(g.lead)}</p>
    <ul class="zk-list">
      ${g.list.map((t) => `<li class="zk-item" id="${t.id}">
        <h3>${escapeHtml(t.name)}${t.maker ? `<span class="zk-maker">${escapeHtml(t.maker)}</span>` : ""}</h3>
        <p>${escapeHtml(t.desc)}</p>
        <p class="zk-links">${[t.slug ? `<a href="${articleUrl(t.slug)}">解説を読む</a>` : "", official(t)].filter(Boolean).join("")}</p>
      </li>`).join("\n      ")}
    </ul>
  </section>`).join("")}
  <section class="zk-group">
    <h2>使い始める前に確かめること</h2>
    <ul>
      <li>料金、無料で使える範囲、日本語への対応は変わります。登録の前に公式サイトで確認してください。</li>
      <li>作った画像、動画、音声を仕事で使うなら、商用利用の条件を利用規約で確認してください。プランによって違う場合があります。</li>
      <li>会社の資料や個人情報は、データの扱いを確かめるまで入れないでください。見る場所は<a href="${articleUrl("ai-riyoukiyaku-yomikata")}">利用規約の読み方の記事</a>にまとめています。</li>
    </ul>
  </section>
</main>`;
  return pageShell({
    title: "AIツール図鑑｜やりたいことから探せる一覧",
    description: `動画、画像、資料、アプリ作り、自動化、論文、音楽。やりたいことから${ZUKAN.length}件のAIツールを探せます。何ができるかの短い説明と、公式サイトへのリンクつき。`,
    canonical: ZUKAN_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "AIツール図鑑",
      url: ZUKAN_URL,
      numberOfItems: ZUKAN.length,
      itemListElement: ZUKAN.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: `${ZUKAN_URL}#${t.id}` })),
    },
    disclosureScope: "site",
  });
}

// 単独ページの実用ツール。中身は affiliate/tools.mjs 側で組み立てる。
function renderToolPage(tool) {
  const others = TOOLS.filter((t) => t.slug !== tool.slug);
  const body = `
<main id="main" class="wide">
  <section class="hero hero-sub">
    <h1>${escapeHtml(tool.title)}</h1>
    <p class="hero-lead">${escapeHtml(tool.lead)}</p>
  </section>
  ${tool.render()}
  <section style="margin-top:3rem;">
    <h2>ほかのツール</h2>
    <ul>
      ${others.map((t) => `<li><a href="${toolUrl(t.slug)}">${escapeHtml(t.title)}</a></li>`).join("\n      ")}
      <li><a href="${SHINDAN_URL}">AIツール診断</a></li>
    </ul>
  </section>
</main>`;

  return pageShell({
    title: tool.title,
    description: tool.description,
    canonical: toolUrl(tool.slug),
    ogType: "website",
    bodyHtml: body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: tool.title,
      url: toolUrl(tool.slug),
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: tool.description,
      offers: { "@type": "Offer", price: "0", priceCurrency: "JPY" },
    },
    disclosureScope: "site",
  });
}

function renderToolsIndex() {
  const body = `
<main id="main" class="wide">
  <section class="hero hero-sub">
    <h1>無料で使えるAIの道具</h1>
    <p class="hero-lead">費用の計算、指示文の添削、社内ルールの下書き。登録なしで、すぐ使えます。入力した内容は、こちらには送られません。</p>
    <p class="hero-count">${TOOLS.length + 2}件</p>
  </section>
  <ul class="article-grid">
    ${TOOLS.map((t) => `
    <li class="article-card">
      <a class="card-link" href="${toolUrl(t.slug)}">
        <div class="card-body">
          <h2>${escapeHtml(t.title)}</h2>
          <p class="desc">${escapeHtml(t.description)}</p>
        </div>
      </a>
    </li>`).join("")}
    <li class="article-card">
      <a class="card-link" href="${SHINDAN_URL}">
        <div class="card-body">
          <h2>AIツール診断</h2>
          <p class="desc">いくつかの質問に答えると、用途に合ったAIツールの候補と、そう判断した理由が出ます。</p>
        </div>
      </a>
    </li>
    <li class="article-card">
      <a class="card-link" href="${ZUKAN_URL}">
        <div class="card-body">
          <h2>AIツール図鑑</h2>
          <p class="desc">動画、画像、資料、自動化など、用途ごとに${ZUKAN.length}件のAIツールを短い説明で並べています。</p>
        </div>
      </a>
    </li>
  </ul>
</main>`;

  return pageShell({
    title: "無料で使えるAIの道具｜費用の計算・指示文の添削・社内ルールの下書き",
    description:
      "AIに毎月いくら払っているか、定額と従量課金のどちらが安いか、指示文に何が足りないか。登録なしで確かめられる無料の道具です。入力した内容は、どこにも送られません。",
    canonical: TOOLS_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "ツール",
      url: TOOLS_URL,
    },
    disclosureScope: "site",
  });
}

function renderTaxonomyPage({
  heading,
  description,
  canonical,
  baseUrl = null,
  articles,
  totalCount,
  currentCategory = null,
  enLabel = null,
  noindex = false,
  page = 1,
  totalPages = 1,
  picks = [],
}) {
  const pagerBase = baseUrl || canonical;
  const body = `
<main id="main" class="wide">
  <section class="hero hero-sub">
    <h1>${escapeHtml(heading)}</h1>
    <p class="hero-lead">${escapeHtml(description)}</p>
    <p class="hero-count">${totalCount ?? articles.length}本</p>
  </section>
  ${picks.length ? `<section class="picks" aria-labelledby="picks-title">
    <h2 id="picks-title">まず読むなら</h2>
    <ol>${picks.map((a) => `<li><a href="${articleUrl(a.slug)}"><span class="related-pic">${eyecatchHtml(a, "card")}</span><span>${escapeHtml(a.title)}</span></a></li>`).join("")}</ol>
  </section>
  <h2 class="section-head">新着順</h2>` : ""}
  <ul class="article-grid">
    ${renderArticleGrid(articles, "該当する記事がまだありません。")}
  </ul>
  ${renderPager(pagerBase, page, totalPages)}
</main>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: heading,
    url: canonical,
  };

  return pageShell({
    title: page > 1 ? `${heading} ${page}ページ目` : heading,
    description,
    canonical,
    ogType: "website",
    bodyHtml: body,
    jsonLd,
    disclosureScope: "site",
    currentCategory,
    noindex,
  });
}

// ---------------------------------------------------------------------------
// RSS / sitemap / robots
// ---------------------------------------------------------------------------

function toRfc822(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return new Date().toUTCString();
  return d.toUTCString();
}

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderFeed(articles) {
  const items = articles
    .map(
      (a) => `  <item>
    <title>${xmlEscape(a.title)}</title>
    <link>${xmlEscape(articleUrl(a.slug))}</link>
    <guid isPermaLink="true">${xmlEscape(articleUrl(a.slug))}</guid>
    <pubDate>${toRfc822(a.date)}</pubDate>
    <description>${xmlEscape(a.description)}</description>
    <category>${xmlEscape(a.category)}</category>
  </item>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${xmlEscape(CONFIG.siteName)}</title>
  <link>${xmlEscape(BLOG_INDEX_URL)}</link>
  <description>${xmlEscape(CONFIG.description)}</description>
  <language>ja</language>
${items}
</channel>
</rss>
`;
}

// 固定ページ(診断・ツール・運営者情報など)の中身を最後に直した日。直したら書き換える。
const PAGES_UPDATED = "2026-12-25";

// 記事一覧の2ページ目以降は入れない。検索から来た人の役に立つのは記事そのものなので、
// クローラーの巡回を記事に回す。ページ送りのリンクはあるので、たどることはできる。
// Shopping と Learning は、それぞれのsitemapに載せている。
function renderSitemap(articles, tags, categories) {
  const newest = (list) => list.map((a) => a.updated || a.date).sort().pop();
  const urls = [
    { loc: SITE_ROOT_URL, lastmod: newest(articles) },
    ...(BLOG_INDEX_URL !== SITE_ROOT_URL ? [{ loc: BLOG_INDEX_URL, lastmod: newest(articles) }] : []),
    { loc: SHINDAN_URL, lastmod: PAGES_UPDATED },
    { loc: TOOLS_URL, lastmod: PAGES_UPDATED },
    { loc: ZUKAN_URL, lastmod: ZUKAN_CHECKED },
    ...TOOLS.map((t) => ({ loc: toolUrl(t.slug), lastmod: PAGES_UPDATED })),
    { loc: PRIVACY_URL, lastmod: PAGES_UPDATED },
    { loc: ABOUT_URL, lastmod: PAGES_UPDATED },
    { loc: CONTACT_URL, lastmod: PAGES_UPDATED },
    ...articles.map((a) => ({ loc: articleUrl(a.slug), lastmod: a.updated || a.date })),
    ...categories.map(([c, list]) => ({ loc: categoryUrl(c), lastmod: newest(list) })),
    ...tags.map(([t, list]) => ({ loc: tagUrl(t), lastmod: newest(list) })),
  ];
  const entries = urls
    .map((u) => {
      const lastmod = u.lastmod ? `\n    <lastmod>${xmlEscape(u.lastmod)}</lastmod>` : "";
      return `  <url>\n    <loc>${xmlEscape(u.loc)}</loc>${lastmod}\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

function copyStaticFiles() {
  if (!fs.existsSync(STATIC_DIR)) return;
  const dest = path.join(DIST_DIR, "static");
  ensureDir(dest);
  fs.cpSync(STATIC_DIR, dest, { recursive: true });
}

function renderRobots() {
  return `User-agent: *
Allow: /

Sitemap: ${CONFIG.baseUrl}/sitemap.xml
Sitemap: ${CONFIG.baseUrl}/shopping/sitemap.xml
Sitemap: ${CONFIG.baseUrl}/learning/sitemap.xml
`;
}

// トップページの検索ボックス用インデックス。57件程度なので全件をそのまま
// クライアントに渡し、部分一致でJSだけで絞り込む(サーバー往復なし)。
function renderSearchIndex(articles) {
  return JSON.stringify(
    articles.map((a) => ({
      title: a.title,
      description: a.description,
      category: a.category,
      tags: a.tags,
      date: formatDateJa(a.updated || a.date) + (a.updated ? "更新" : ""),
      url: articleUrl(a.slug),
    }))
  );
}

// ---------------------------------------------------------------------------
// Main build
// ---------------------------------------------------------------------------

function build() {
  rmrf(DIST_DIR);
  ensureDir(DIST_DIR);

  const articles = loadArticles();

  const tagMap = new Map();
  const categoryMap = new Map();
  for (const a of articles) {
    for (const t of a.tags) {
      if (!tagMap.has(t)) tagMap.set(t, []);
      tagMap.get(t).push(a);
    }
    if (!categoryMap.has(a.category)) categoryMap.set(a.category, []);
    categoryMap.get(a.category).push(a);
  }

  // ヘッダーのカテゴリナビは全ページに出すので、記事の書き出しより先に確定させる
  setNavCategories([...categoryMap].map(([name, list]) => ({ name, count: list.length })));

  for (const article of articles) {
    const outPath = path.join(BLOG_OUT_DIR, article.slug, "index.html");
    writeFile(outPath, renderArticlePage(article, articles));
  }
  for (const [tag, list] of tagMap) {
    const base = tagUrl(tag);
    const outDir = path.join(BLOG_OUT_DIR, "tag", tag);
    const pages = paginate(list, PER_PAGE);
    const isNoindex = list.length < TAG_INDEX_MIN;
    pages.forEach((pageArticles, i) => {
      const page = i + 1;
      writeFile(
        pagedOutPath(outDir, page),
        renderTaxonomyPage({
          heading: `タグ: ${tag}`,
          description: `「${tag}」に関する記事の一覧です。${list.length}本の解説から、知りたいことに近いものを選べます。${page > 1 ? `（${page}ページ目）` : ""}`,
          canonical: pagedUrl(base, page),
          baseUrl: base,
          articles: pageArticles,
          totalCount: list.length,
          noindex: isNoindex,
          page,
          totalPages: pages.length,
        })
      );
    });
  }
  for (const [category, list] of categoryMap) {
    const base = categoryUrl(category);
    const outDir = path.join(BLOG_OUT_DIR, "category", category);
    const pages = paginate(list, PER_PAGE);
    pages.forEach((pageArticles, i) => {
      const page = i + 1;
      writeFile(
        pagedOutPath(outDir, page),
        renderTaxonomyPage({
          heading: category,
          description: `${CATEGORY_DESC[category] || `「${category}」の記事をまとめています。`}${page > 1 ? `（${page}ページ目）` : ""}`,
          canonical: pagedUrl(base, page),
          baseUrl: base,
          articles: pageArticles,
          totalCount: list.length,
          currentCategory: category,
          enLabel: CATEGORY_EN[category] || null,
          picks: page === 1 ? (CATEGORY_PICKS[category] || []).map((slug) => articles.find((a) => a.slug === slug)).filter(Boolean) : [],
          page,
          totalPages: pages.length,
        })
      );
    });
  }

  const indexPages = paginate(articles, PER_PAGE);
  indexPages.forEach((pageArticles, i) => {
    const page = i + 1;
    writeFile(
      pagedOutPath(BLOG_OUT_DIR, page),
      renderBlogIndex(pageArticles, {
        totalCount: articles.length,
        page,
        totalPages: indexPages.length,
        allArticles: articles,
      })
    );
  });

  const shindanHtml = renderShindanPage();
  if (shindanHtml) writeFile(path.join(BLOG_OUT_DIR, "shindan", "index.html"), shindanHtml);
  writeFile(path.join(BLOG_OUT_DIR, "zukan", "index.html"), renderZukanPage());
  writeFile(path.join(BLOG_OUT_DIR, "tools", "index.html"), renderToolsIndex());
  for (const tool of TOOLS) {
    writeFile(path.join(BLOG_OUT_DIR, "tools", tool.slug, "index.html"), renderToolPage(tool));
  }
  writeFile(path.join(BLOG_OUT_DIR, "privacy", "index.html"), renderPrivacyPage());
  writeFile(path.join(BLOG_OUT_DIR, "about", "index.html"), renderAboutPage());
  writeFile(path.join(BLOG_OUT_DIR, "contact", "index.html"), renderContactPage());
  writeFile(path.join(DIST_DIR, "404.html"), render404Page());
  writeFile(path.join(BLOG_OUT_DIR, "feed.xml"), renderFeed(articles));
  writeFile(
    path.join(DIST_DIR, "sitemap.xml"),
    renderSitemap(
      articles,
      [...tagMap.entries()].filter(([, list]) => list.length >= TAG_INDEX_MIN),
      [...categoryMap.entries()]
    )
  );
  writeFile(path.join(DIST_DIR, "robots.txt"), renderRobots());
  if (ADS_TXT) writeFile(path.join(DIST_DIR, "ads.txt"), ADS_TXT);
  writeFile(path.join(DIST_DIR, "search-index.json"), renderSearchIndex(articles));
  copyStaticFiles();

  console.log(
    `[build] Done. ${articles.length} article(s) built, ${tagMap.size} tag page(s), ${categoryMap.size} category page(s). Output: ${DIST_DIR}`
  );
}

build();
