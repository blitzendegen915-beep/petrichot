#!/usr/bin/env node
// learning/build.mjs
// Zero-dependency static site generator for Petrichor Learning.
// Usage: node learning/build.mjs
// Reads learning/content/*.md and writes only the Learning site into
// dist/learning/. Other sections already present in dist/ are preserved.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANALYTICS_ENABLED, ANALYTICS_TAG } from "../analytics.mjs";
import { ADS_ANY_ENABLED, adsHeadTag } from "../ads.mjs";
import { MOTION_CSS, MOTION_SCRIPT } from "../motion.mjs";
import { pageOgImage } from "../affiliate/page-ogp.mjs";
import { COPY_SCRIPT, formatDateJa, insertToc, partsCss, renderDates, renderFence, renderPoint } from "../article-parts.mjs";
import { CARD_COUNT, PLAY_CSS, renderCardsBody, renderNextWord, renderPromptGrow, renderSort } from "./play.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const LEARNING_DIR = __dirname;
const CONTENT_DIR = path.join(LEARNING_DIR, "content");
const STATIC_DIR = path.join(LEARNING_DIR, "static");
const DIST_DIR = path.join(ROOT, "dist");
const LEARNING_OUT_DIR = path.join(DIST_DIR, "learning");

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

const CONFIG = readJson(path.join(LEARNING_DIR, "site.config.json"), {
  siteName: "ペトリコール・ラーニング",
  baseUrl: "https://petrichot.com/learning",
  blogPath: "",
  author: "ペトリコール・ラーニング編集部",
  description: "AI時代のスキル学習ガイド",
});

const LINKS = readJson(path.join(LEARNING_DIR, "links.json"), {});

const SITE_ROOT_URL = `${CONFIG.baseUrl}/`;
const BLOG_INDEX_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/`;
const BLOG_OUT_DIR = LEARNING_OUT_DIR;
const AI_GUIDE_URL = "https://petrichot.com/";
const SHOPPING_URL = "https://petrichot.com/shopping/";
const AI_GUIDE_PATH = "/";
const SHOPPING_PATH = "/shopping/";
const LEARNING_PATH = "/learning/";

function articleUrl(slug) {
  return `${CONFIG.baseUrl}${CONFIG.blogPath}/${slug}/`;
}

function articlePath(slug) {
  return `${LEARNING_PATH}${slug}/`;
}

// If learning/static/ogp.png exists it is copied to
// dist/learning/static/ogp.png and
// referenced as the default OGP image site-wide; otherwise pages fall back
// to the previous (image-less) meta behavior.
const HAS_OGP_IMAGE = fs.existsSync(path.join(STATIC_DIR, "ogp.png"));
const OGP_IMAGE_URL = HAS_OGP_IMAGE ? `${CONFIG.baseUrl}/static/ogp.png` : null;
const HAS_FAVICON = fs.existsSync(path.join(STATIC_DIR, "favicon.svg"));

// 万一ページにHTMLが紛れ込んだ場合の被害を、実害の大きい3つに絞って抑える。
//   base-uri   … <base>を差し込んで相対URLの行き先を丸ごと乗っ取る手口を防ぐ
//   object-src … <object>/<embed>による埋め込み実行を止める
//   form-action… 差し込まれたフォームが外部へ送信するのを防ぐ(同一オリジンのみ許可)
// script-src/style-src はあえて縛っていない。ページ内にインラインの
// <script>と<style>があり、'unsafe-inline'を付けざるを得ないため実質的な
// 防御にならず、将来AdSenseを入れるときに配信ドメインを追い続ける保守も増える。
// なお frame-ancestors は meta では効かないので、ここには含めていない。
const CSP_META =
  `<meta http-equiv="Content-Security-Policy" content="base-uri 'none'; object-src 'none'; form-action 'self'">`;

const PRIVACY_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/privacy/`;
const ABOUT_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/about/`;
const CONTACT_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/contact/`;
const CONTACT_EMAIL = "dar42508@gmail.com";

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

function renderCta(id, standalone) {
  const link = LINKS[id];
  if (!link) {
    console.warn(`[build] Unknown affiliate id in {{aff:${id}}} — skipping.`);
    return "";
  }
  if (link.url && link.url.trim()) {
    const btn = `<a class="aff-btn" href="${escapeHtml(link.url)}" rel="sponsored nofollow noopener" target="_blank">${escapeHtml(link.label || id)}</a>`;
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

function renderInline(escapedText) {
  let out = escapedText;
  // inline code
  out = out.replace(/`([^`]+)`/g, (_m, code) => `<code>${code}</code>`);
  // bold
  out = out.replace(/\*\*([^*]+)\*\*/g, (_m, txt) => `<strong>${txt}</strong>`);
  // links
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, url) => {
    const external = /^https?:\/\//i.test(url);
    const rel = external ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${url}"${rel}>${text}</a>`;
  });
  // affiliate placeholders embedded mid-paragraph
  out = out.replace(AFF_RE, (_m, id) => renderCta(id, false));
  return out;
}

const WIDGETS = {
  "prompt-builder": renderPromptBuilder,
  "next-word": renderNextWord,
  "sort-work": () => renderSort("work"),
  "sort-school": () => renderSort("school"),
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

// ```svg フェンスだけは escapeHtml を通さず素通しするため、
// 書けるものを図形タグに限定して守る。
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

function renderFigure(svg, caption) {
  assertSafeSvg(svg);
  const cap = caption ? `<figcaption>${renderInline(escapeHtml(caption))}</figcaption>` : "";
  return `<figure class="diagram">${svg}${cap}</figure>`;
}

// 確認問題。記事側は次の形で書く。
//   Q: 設問
//   - 誤りの選択肢
//   * 正しい選択肢 | 正解時に出す解説
// 採点はブラウザ内で完結する。答えをHTMLに直接埋めるため、
// ソースを読めば正解は分かるが、学習用途なので割り切る。
function parseQuiz(raw) {
  const questions = [];
  let cur = null;
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    const q = t.match(/^Q\s*[:：]\s*(.+)$/);
    if (q) {
      cur = { q: q[1].trim(), options: [] };
      questions.push(cur);
      continue;
    }
    const o = t.match(/^([-*])\s+(.+)$/);
    if (o && cur) {
      const [text, explain = ""] = o[2].split("|").map((s) => s.trim());
      cur.options.push({ text, correct: o[1] === "*", explain });
    }
  }
  for (const item of questions) {
    if (item.options.length < 2) throw new Error(`確認問題の選択肢が足りません: ${item.q}`);
    if (!item.options.some((o) => o.correct)) throw new Error(`正解が指定されていません: ${item.q}`);
  }
  if (!questions.length) throw new Error("確認問題が空です");
  return questions;
}

function renderQuiz(raw) {
  const questions = parseQuiz(raw);
  const body = questions
    .map(
      (item, qi) => `
    <li class="qz-q">
      <p class="qz-text"><span class="qz-num">Q${qi + 1}</span>${renderInline(escapeHtml(item.q))}</p>
      <div class="qz-opts">
        ${item.options
          .map(
            (o, oi) =>
              `<button type="button" class="qz-opt" data-q="${qi}" data-o="${oi}" data-correct="${o.correct ? "1" : "0"}">${escapeHtml(o.text)}</button>`,
          )
          .join("\n        ")}
      </div>
      <p class="qz-explain" data-q="${qi}" hidden></p>
    </li>`,
    )
    .join("");

  // 解説は「正解です。」を除いた本体だけを持たせ、
  // 正誤に応じた前置きはブラウザ側で付ける(誤答時に「正解です」と出さないため)。
  const explains = questions.map((item) =>
    (item.options.find((o) => o.correct).explain || "").replace(/^正解です。\s*/, ""),
  );

  return `
<div class="qz" data-total="${questions.length}">
  <ol class="qz-list">${body}</ol>
  <p class="qz-score" hidden></p>
  <p class="qz-actions"><button type="button" class="qz-retry">もう一度解く</button></p>
</div>
<script>
(function () {
  var root = document.currentScript.previousElementSibling;
  var explains = ${JSON.stringify(explains).replace(/</g, "\\u003c")};
  var total = Number(root.dataset.total);
  var answered = {};

  root.querySelectorAll(".qz-opt").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var qi = btn.dataset.q;
      if (answered[qi]) return;
      answered[qi] = true;

      var correct = btn.dataset.correct === "1";
      root.querySelectorAll('.qz-opt[data-q="' + qi + '"]').forEach(function (b) {
        b.disabled = true;
        if (b.dataset.correct === "1") b.classList.add("is-correct");
      });
      if (!correct) btn.classList.add("is-wrong");

      var ex = root.querySelector('.qz-explain[data-q="' + qi + '"]');
      ex.textContent =
        (correct ? "正解です。" : "惜しい。正解は色の付いた選択肢です。") + explains[qi];
      ex.hidden = false;

      if (Object.keys(answered).length === total) {
        var wrong = root.querySelectorAll(".qz-opt.is-wrong").length;
        var hit = total - wrong;
        var score = root.querySelector(".qz-score");
        score.textContent = hit + " / " + total + " 問正解";
        score.hidden = false;
        // 全問正解のときだけ、この回を完了にできるようにする。
        document.dispatchEvent(
          new CustomEvent("quiz:done", { detail: { perfect: wrong === 0, hit: hit, total: total } })
        );
      }
    });
  });

  var retry = root.querySelector(".qz-retry");
  if (retry) {
    retry.addEventListener("click", function () {
      answered = {};
      root.querySelectorAll(".qz-opt").forEach(function (b) {
        b.disabled = false;
        b.classList.remove("is-correct", "is-wrong");
      });
      root.querySelectorAll(".qz-explain").forEach(function (e) { e.hidden = true; });
      root.querySelector(".qz-score").hidden = true;
      document.dispatchEvent(new CustomEvent("quiz:reset"));
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
})();
</script>`;
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const htmlParts = [];
  let i = 0;
  let h2Count = 0;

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

    // fenced code block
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
      if (lang === "quiz") {
        htmlParts.push(renderQuiz(rawBlock));
        continue;
      }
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

// 記事専用の絵があれば使う。画像は affiliate/static/eyecatch/ にまとめて置く(3サイト同一ドメイン)。
const EYECATCH_DIR = path.join(LEARNING_DIR, "..", "affiliate", "static", "eyecatch");
function eyecatchHtml(article, place) {
  const has = [1360, 720].every((w) => fs.existsSync(path.join(EYECATCH_DIR, `${article.slug}-${w}.webp`)));
  if (!has) return article.eyecatchSvg;
  const url = (w) => `/static/eyecatch/${article.slug}-${w}.webp`;
  const hero = place === "hero";
  return `<img class="eyecatch-img" src="${url(hero ? 1360 : 720)}" srcset="${url(720)} 720w, ${url(1360)} 1360w" sizes="${hero ? "(max-width: 720px) 100vw, 680px" : "auto, (max-width: 700px) calc(100vw - 40px), 460px"}" width="1360" height="765" alt="" ${hero ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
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
      updated: /^\d{4}-\d{2}-\d{2}$/.test(data.updated || "") ? data.updated : "",
      category,
      tags: data.tags || [],
      pointHtml: renderPoint(data.point, renderInline),
      bodyHtml: insertToc(wrapSourcesSection(renderMarkdown(body))),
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

const PARTS_CSS = partsCss({ ink: "var(--edu)", tint: "var(--edu-soft)" });

const SITE_CSS = `
:root {
  color-scheme: light dark;
  --bg: #f7f3ea;
  --surface: #ffffff;
  --surface-2: #efe8d8;
  --fg: #18140f;
  --muted: #6b6357;
  --accent: #ff4d23;
  --accent-text: #c2360f;
  --accent-fg: #17130d;
  --accent-soft: #ffe1d2;
  --edu: #0a7259;
  --edu-fg: #ffffff;
  --edu-soft: #d7f2e9;
  --border: #e6dfcf;
  --code-bg: #efe7d6;
  --banner-bg: #fff1cf;
  --banner-fg: #6b4a00;
  --banner-border: #ecd79a;
  --header-bg: rgba(247, 243, 234, 0.86);
  --shadow: 0 10px 30px -12px rgba(24, 20, 15, 0.28);
  --measure: 68ch;
  --wide: 960px;
  --eye-edu: var(--edu);
  --eye-edu-soft: var(--edu-soft);
  --eye-a: #0b5e8c;
  --eye-a-soft: #dff0ff;
  --eye-b: #7a5400;
  --eye-b-soft: #fff0cf;
  --eye-c: #a3213f;
  --eye-c-soft: #ffe1e6;
  --eye-d: #4c6a1f;
  --eye-d-soft: #e6efd2;
  --eye-e: #7a4420;
  --eye-e-soft: #f0ded0;
  --font-display: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "BIZ UDPGothic", Meiryo, sans-serif;
  --font-body: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "BIZ UDPGothic", Meiryo, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0c0d0b;
    --surface: #17191a;
    --surface-2: #1f2221;
    --fg: #f2ede2;
    --muted: #a29a8b;
    --accent: #ff7a4a;
    --accent-text: #ff8a5e;
    --accent-fg: #0c0d0b;
    --accent-soft: #3a2015;
    --edu: #2fe3ac;
    --edu-fg: #06231a;
    --edu-soft: #123328;
    --border: #2a2c2a;
    --code-bg: #1c1e1d;
    --banner-bg: #2c2308;
    --banner-fg: #f2d886;
    --banner-border: #4c3d10;
    --header-bg: rgba(12, 13, 11, 0.82);
    --shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.6);
    --eye-a: #7ecbff;
    --eye-a-soft: #10314a;
    --eye-b: #ffd873;
    --eye-b-soft: #3a2c05;
    --eye-c: #ff9db3;
    --eye-c-soft: #3a1420;
    --eye-d: #b7d67f;
    --eye-d-soft: #26310f;
    --eye-e: #e3b98a;
    --eye-e-soft: #3a2818;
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
::selection { background: var(--accent); color: var(--accent-fg); }
a { color: var(--accent-text); }
a:focus-visible, button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: 3px;
}
img { max-width: 100%; height: auto; display: block; }
.skip-link {
  position: fixed;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 100;
  transform: translateY(-160%);
  padding: 0.65rem 0.85rem;
  border-radius: 4px;
  background: var(--fg);
  color: var(--bg);
  font-weight: 700;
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
}
.ecosystem-row {
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--surface) 88%, transparent);
}
.ecosystem-row .ecosystem-inner {
  max-width: var(--wide);
  min-height: 2.15rem;
  margin: 0 auto;
  padding: 0.25rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.ecosystem-label {
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
}
.ecosystem-nav {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}
.ecosystem-nav a {
  color: var(--muted);
  padding: 0.25rem 0.7rem;
  border-radius: 999px;
  text-decoration: none;
  font-size: 0.74rem;
  font-weight: 700;
  line-height: 1.4;
}
.ecosystem-nav a:hover,
.ecosystem-nav a:focus-visible {
  color: var(--accent-text);
  background: var(--surface);
}
.ecosystem-nav a[aria-current="page"] {
  color: var(--accent-text);
  background: var(--accent-soft);
}
.site-header .inner {
  max-width: var(--wide);
  margin: 0 auto;
  padding: 0.9rem 1.25rem;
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
  border-radius: 7px;
}
.brand-text {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.18rem;
  letter-spacing: 0.01em;
  white-space: nowrap;
}
.site-header .section-nav a {
  display: inline-block;
  text-decoration: none;
  color: var(--muted);
  margin-left: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.42rem 0.95rem;
  border-radius: 999px;
  border: 1px solid transparent;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}
.site-header .section-nav a:hover,
.site-header .section-nav a:focus-visible {
  color: var(--accent-text);
  border-color: var(--border);
  background: var(--surface);
}

@media (max-width: 640px) {
  .ecosystem-row .ecosystem-inner {
    justify-content: center;
    padding-inline: 0.75rem;
  }
  .ecosystem-label { display: none; }
  .ecosystem-nav {
    width: 100%;
    justify-content: center;
  }
  .ecosystem-nav a {
    flex: 1 1 0;
    text-align: center;
    padding-inline: 0.4rem;
  }
  .site-header .inner {
    padding: 0.72rem 1rem 0.8rem;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: 0.55rem;
  }
  .brand { width: 100%; }
  .brand-text { font-size: 1rem; }
  .site-header .section-nav {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: 0.4rem;
  }
  .site-header .section-nav a {
    margin-left: 0;
    padding: 0.45rem 0.55rem;
    font-size: 0.76rem;
    text-align: center;
    border-color: var(--border);
    background: color-mix(in srgb, var(--surface) 84%, transparent);
  }
}

.disclosure-banner {
  max-width: var(--wide);
  margin: 1rem auto 0;
  padding: 0.65rem 1rem;
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  background: var(--banner-bg);
  color: var(--banner-fg);
  border: 1px solid var(--banner-border);
  border-radius: 10px;
  font-size: 0.82rem;
  line-height: 1.7;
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
.learning-home { padding-top: 2.25rem; }
@media (min-width: 761px) { .learning-hero > div { grid-row: span 2; } }
#learning-title { word-break: keep-all; overflow-wrap: anywhere; }
.learning-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(260px, 0.8fr);
  gap: clamp(1.5rem, 4vw, 3.25rem);
  align-items: center;
  padding: clamp(1.6rem, 4vw, 3rem);
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
  box-shadow: var(--shadow);
}
.learning-kicker {
  margin: 0 0 0.55rem;
  color: var(--edu);
  font-family: var(--font-display);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.learning-hero h1 {
  max-width: 14em;
  margin: 0;
  font-size: clamp(1.75rem, 3.4vw, 2.5rem);
  line-height: 1.35;
}
.learning-hero-lead {
  max-width: 42rem;
  margin: 1rem 0 0;
  color: var(--muted);
  font-size: 1rem;
}
.learning-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 1.35rem;
}
.learning-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 0.65rem 1rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--fg);
  background: var(--surface);
  font-family: var(--font-display);
  font-size: 0.88rem;
  font-weight: 700;
  text-decoration: none;
}
.learning-button-primary {
  border-color: var(--edu);
  color: var(--edu-fg);
  background: var(--edu);
}
.learning-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin: 1.35rem 0 0;
  padding: 0;
  list-style: none;
}
.learning-facts li {
  margin: 0;
  padding: 0.3rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--muted);
  background: var(--bg);
  font-size: 0.75rem;
  font-weight: 700;
}
.learning-course-card {
  padding: 1.35rem;
  border: 1px solid color-mix(in srgb, var(--edu) 35%, var(--border));
  border-left: 5px solid var(--edu);
  border-radius: 10px;
  background: var(--edu-soft);
}
.learning-course-card span {
  display: block;
  color: var(--edu);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.learning-course-card strong {
  display: block;
  margin-top: 0.5rem;
  font-family: var(--font-display);
  font-size: 1.2rem;
}
.learning-course-card p { margin: 0.65rem 0; color: var(--muted); font-size: 0.87rem; }
.learning-course-card a { color: var(--edu); font-weight: 700; }
.learning-articles { margin-top: clamp(3.5rem, 7vw, 5.5rem); scroll-margin-top: 8rem; }
.learning-articles-head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
}
.learning-articles-head h2 {
  margin: 0;
  padding-left: 0;
  border-left: 0;
  font-size: clamp(1.55rem, 3vw, 2.1rem);
}
.learning-articles-head p { margin: 0; color: var(--muted); font-size: 0.85rem; }
.course-bridge {
  margin: 3rem 0 0;
  padding: 1.35rem;
  border: 1px solid var(--border);
  border-left: 5px solid var(--edu);
  border-radius: 10px;
  background: var(--surface);
}
.course-bridge .learning-kicker { margin-bottom: 0.4rem; }
.course-bridge h2 {
  margin: 0;
  padding: 0;
  border: 0;
  font-size: 1.35rem;
}
.course-bridge h2::before { content: none; }
.course-bridge p { margin: 0.6rem 0 1rem; color: var(--muted); }

/* Petrichor共通ヘッダー: セクションをまたいでも同じメニュー操作にする。 */
.site-header .inner { position: relative; min-height: 4.5rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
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
  border-radius: 4px;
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
  color: var(--accent-text);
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
  border-radius: 6px;
  background: var(--surface);
  box-shadow: var(--shadow);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(-0.35rem);
  transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
}
.site-menu.is-open { opacity: 1; visibility: visible; pointer-events: auto; transform: translateY(0); }
.site-menu-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.35rem 0.55rem 0.6rem;
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.site-menu-nav { display: grid !important; gap: 0.25rem !important; }
.site-menu-link {
  display: flex !important;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 0 !important;
  padding: 0.7rem 0.75rem !important;
  color: var(--fg) !important;
  border: 1px solid transparent !important;
  border-radius: 4px !important;
  background: transparent !important;
  text-decoration: none;
  font-size: 0.88rem !important;
  font-weight: 700 !important;
}
.site-menu-link small { color: var(--muted); font-size: 0.72rem; font-weight: 500; }
.site-menu-link:hover, .site-menu-link:focus-visible,
.site-menu-link.is-current { color: var(--accent-text) !important; border-color: var(--border) !important; background: var(--accent-soft) !important; }
.site-menu-link.is-current small { color: inherit; opacity: 0.8; }
.site-menu-divider { height: 1px; margin: 0.55rem 0; background: var(--border); }
@media (max-width: 640px) {
  .site-header .inner { min-height: 4rem; }
  .site-menu { right: 0; width: min(22rem, calc(100vw - 1.25rem)); }
  .menu-toggle-label { display: none; }
  .menu-toggle { width: 2.75rem; justify-content: center; padding-inline: 0.7rem; }
}
@media (max-width: 700px) {
  .learning-hero { grid-template-columns: 1fr; }
  .learning-actions .learning-button { width: 100%; }
  .learning-articles-head { align-items: flex-start; flex-direction: column; }
}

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
article h2::before {
  counter-increment: h2count;
  content: counter(h2count, decimal-leading-zero) " / ";
  color: var(--accent-text);
  opacity: 0.6;
  font-size: 0.75em;
  letter-spacing: 0.03em;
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
ul > li::marker { color: var(--accent-text); }
ol > li::marker { color: var(--accent-text); font-family: var(--font-display); font-weight: 700; }
blockquote {
  position: relative;
  margin: 1.6rem 0;
  padding: 0.9rem 1.2rem 0.9rem 1.4rem;
  border-left: 4px solid var(--edu);
  color: var(--muted);
  background: var(--surface);
  border-radius: 0 10px 10px 0;
  font-style: italic;
}
blockquote p { margin: 0; }
code {
  background: var(--code-bg);
  padding: 0.15em 0.4em;
  border-radius: 4px;
  font-size: 0.9em;
}
.table-wrap {
  overflow-x: auto;
  margin: 1.4rem 0;
  border: 1px solid var(--border);
  border-radius: 10px;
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

pre {
  background: var(--code-bg);
  padding: 1rem;
  border-radius: 10px;
  overflow-x: auto;
}
pre code { background: none; padding: 0; }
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
}
.chip-tag { background: var(--surface-2); color: var(--muted); }
.chip-cat { font-weight: 700; }
.chip-edu { background: var(--edu-soft); color: var(--edu); }
.chip-a { background: #dff0ff; color: #0b5e8c; }
.chip-b { background: #fff0cf; color: #7a5400; }
.chip-c { background: #ffe1e6; color: #a3213f; }
.chip-d { background: #e6efd2; color: #4c6a1f; }
.chip-e { background: #f0ded0; color: #7a4420; }
@media (prefers-color-scheme: dark) {
  .chip-a { background: #10314a; color: #7ecbff; }
  .chip-b { background: #3a2c05; color: #ffd873; }
  .chip-c { background: #3a1420; color: #ff9db3; }
  .chip-d { background: #26310f; color: #b7d67f; }
  .chip-e { background: #3a2818; color: #e3b98a; }
}

.article-meta {
  color: var(--muted);
  font-size: 0.85rem;
  margin-bottom: 2rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.article-meta time { font-family: var(--font-display); font-weight: 600; }

.eyecatch-hero {
  width: 100%;
  height: clamp(120px, 26vw, 220px);
  max-height: 220px;
  overflow: hidden;
  border-radius: 14px;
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
.sources a:hover, .sources a:focus-visible { color: var(--accent-text); }
.sources a[target="_blank"]::after {
  content: "\\2197";
  display: inline-block;
  margin-left: 0.3em;
  font-size: 0.85em;
  opacity: 0.65;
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
  border-radius: 999px;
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
  border-radius: 14px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  overflow: hidden;
}
.article-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow);
  border-color: var(--accent);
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
  gap: 0.55rem;
  padding: 1.1rem 1.4rem 1.5rem;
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
  font-size: 0.9rem;
  line-height: 1.75;
  margin: 0;
}
.empty-state {
  grid-column: 1 / -1;
  color: var(--muted);
  padding: 2rem 0;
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
.site-footer a { color: var(--muted); }
.site-footer a:hover { color: var(--accent-text); }
.footer-ecosystem {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 1rem;
  margin-bottom: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border);
}
.footer-ecosystem strong {
  color: var(--fg);
  font-family: var(--font-display);
}
.footer-ecosystem a[aria-current="page"] {
  color: var(--accent-text);
  font-weight: 700;
  text-decoration: none;
}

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
  color: var(--accent-text);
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

/* --- コース --- */
.cs-progress {
  max-width: 760px; margin: 0 auto 2.5rem;
  padding: 1rem 1.15rem;
  border: 1px solid var(--border); border-radius: 10px;
  background: var(--surface);
}
.cs-rank { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 0.8rem; flex-wrap: wrap; }
.cs-rank-badge {
  font-family: var(--font-display); font-weight: 700; font-size: 0.9rem;
  padding: 0.28rem 0.95rem; border-radius: 999px;
  background: var(--accent); color: var(--accent-fg);
}
.cs-rank-note { font-size: 0.82rem; color: var(--muted); }
.cs-next-rank { margin: 0.3rem 0 0; font-size: 0.78rem; color: var(--accent-text); font-weight: 700; }
.cs-bar { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
.cs-bar-fill { height: 100%; background: var(--accent); transition: width 0.3s ease; }
.cs-progress-text { margin: 0.6rem 0 0; font-size: 0.85rem; font-weight: 700; }
.cs-start {
  display: inline-flex;
  margin-top: 0.8rem;
  padding: 0.5rem 0.8rem;
  border-radius: 6px;
  background: var(--edu);
  color: var(--edu-fg);
  font-size: 0.8rem;
  font-weight: 700;
  text-decoration: none;
}
.cs-reset {
  margin-top: 0.4rem; font: inherit; font-size: 0.76rem;
  background: none; border: none; padding: 0;
  color: var(--muted); text-decoration: underline; cursor: pointer;
}
.cs-chapter { max-width: 760px; margin: 0 auto 3rem; }
.cs-summary { color: var(--muted); margin-bottom: 1.2rem; }
.cs-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
.cs-item a {
  display: flex; align-items: center; gap: 0.9rem;
  padding: 0.9rem 1.1rem;
  border: 1px solid var(--border); border-radius: 10px;
  background: var(--surface);
  text-decoration: none; color: inherit;
}
.cs-item a:hover { border-color: var(--accent); }
.cs-n {
  flex-shrink: 0; width: 1.9rem; height: 1.9rem;
  display: grid; place-items: center; border-radius: 50%;
  background: var(--surface-2); color: var(--muted);
  font-family: var(--font-display); font-size: 0.85rem; font-weight: 700;
}
.cs-body { flex: 1; display: flex; flex-direction: column; gap: 0.15rem; }
.cs-title { font-weight: 700; }
.cs-meta { font-size: 0.76rem; color: var(--muted); }
.cs-check { flex-shrink: 0; width: 1.2rem; color: var(--accent-text); font-weight: 700; }
.cs-item.is-done .cs-n { background: var(--accent); color: var(--accent-fg); }
.cs-item.is-done .cs-check::after { content: "✓"; }
.cs-note {
  max-width: 760px; margin: 0 auto; padding-bottom: 3rem;
  font-size: 0.8rem; color: var(--muted);
}

/* --- 各回 --- */
.lesson { max-width: 720px; margin: 0 auto; padding-top: 1.5rem; }
.ls-crumb { font-size: 0.82rem; margin-bottom: 0.5rem; }
.ls-meta { font-size: 0.8rem; color: var(--muted); margin-bottom: 2rem; }
.ls-done { margin: 3rem 0 1rem; text-align: center; }
.ls-done-btn {
  font: inherit; font-weight: 700;
  padding: 0.8rem 2rem;
  border: 2px solid var(--accent); border-radius: 999px;
  background: transparent; color: var(--accent-text); cursor: pointer;
}
.ls-done-btn.is-done { background: var(--accent); color: var(--accent-fg); }
.ls-done-btn:disabled { border-color: var(--border); color: var(--muted); cursor: not-allowed; }
.ls-done-note { font-size: 0.75rem; color: var(--muted); margin-top: 0.5rem; }
.ls-nav {
  max-width: 720px; margin: 0 auto 4rem;
  display: flex; justify-content: space-between; gap: 1rem;
  font-size: 0.85rem;
}
.ls-nav a { max-width: 48%; }

/* --- 確認問題 --- */
.qz {
  border: 2px solid var(--border); border-radius: 10px;
  background: var(--surface); padding: 1.25rem; margin: 2rem 0;
}
.qz-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.8rem; }
.qz-text { font-weight: 700; margin: 0 0 0.7rem; }
.qz-num {
  display: inline-block; margin-right: 0.5rem;
  font-family: var(--font-display); color: var(--accent-text);
}
.qz-opts { display: grid; gap: 0.45rem; }
.qz-opt {
  font: inherit; text-align: left;
  padding: 0.6rem 0.9rem;
  border: 1px solid var(--border); border-radius: 8px;
  background: var(--bg); color: var(--fg); cursor: pointer;
}
.qz-opt:hover:not(:disabled) { border-color: var(--accent); }
.qz-opt:disabled { cursor: default; }
.qz-opt.is-correct { border-color: var(--accent); background: var(--accent-soft); font-weight: 700; }
.qz-opt.is-wrong { opacity: 0.55; text-decoration: line-through; }
.qz-explain {
  margin: 0.6rem 0 0; padding: 0.6rem 0.85rem;
  border-left: 3px solid var(--accent);
  background: var(--surface-2);
  font-size: 0.88rem; line-height: 1.8;
}
.qz-score {
  margin: 1.5rem 0 0; padding-top: 1rem;
  border-top: 1px solid var(--border);
  text-align: center; font-family: var(--font-display); font-weight: 700;
}
.qz-actions { margin: 0.7rem 0 0; text-align: center; }
.qz-retry {
  font: inherit; font-size: 0.8rem;
  background: none; border: none; padding: 0;
  color: var(--muted); text-decoration: underline; cursor: pointer;
}
.qz-retry:hover { color: var(--accent-text); }

figure.diagram { margin: 2rem 0; }
figure.diagram svg { width: 100%; height: auto; display: block; }
figure.diagram figcaption {
  margin-top: 0.6rem; font-size: 0.8rem; color: var(--muted); text-align: center;
}

.policy-page { max-width: 720px; margin: 0 auto; padding: 2rem 0 4rem; }
.policy-page h1 { margin-bottom: 1.5rem; }
.policy-page h2 { margin-top: 2.2rem; font-size: 1.15rem; }
.policy-page p, .policy-page li { color: var(--muted); line-height: 1.9; }

.site-footer .footer-disclosure {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--fg);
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

// ---------------------------------------------------------------------------
// コース(eラーニング)
// ---------------------------------------------------------------------------

const COURSE_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/course/`;
const COURSE_PATH = "/learning/course/";
const CARDS_PATH = "/learning/cards/";
const CARDS_URL = `${CONFIG.baseUrl}${CONFIG.blogPath}/cards/`;
const lessonUrl = (slug) => `${COURSE_URL}${slug}/`;
const lessonPath = (slug) => `${COURSE_PATH}${slug}/`;

// 複数講座に対応させるための定義一覧。1本目(既存)は dirName: "course" のまま
// 固定し、URL・進捗保存キーが従来と1バイトも変わらないようにする。
// 2本目以降は json または教材ディレクトリが無ければ loadCourse() が null を
// 返し、build() 側で黙ってスキップする。
const COURSE_DEFS = [
  { jsonFile: "course.json", dirName: "course", storageKey: "pl-course-done" },
  { jsonFile: "course-chukosei.json", dirName: "course-chukosei", storageKey: "pl-course-done-chukosei" },
];

function courseUrls(def) {
  const courseUrl = `${CONFIG.baseUrl}${CONFIG.blogPath}/${def.dirName}/`;
  const coursePath = `/learning/${def.dirName}/`;
  return {
    courseUrl,
    coursePath,
    lessonUrl: (slug) => `${courseUrl}${slug}/`,
    lessonPath: (slug) => `${coursePath}${slug}/`,
  };
}

function loadCourse(def) {
  const meta = readJson(path.join(LEARNING_DIR, def.jsonFile), null);
  if (!meta) return null;
  const dir = path.join(LEARNING_DIR, def.dirName);
  if (!fs.existsSync(dir)) return null;

  const lessons = new Map();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const { data, body } = parseFrontmatter(raw);
    if (!data || !data.slug) throw new Error(`コース教材のfrontmatterが不正です: ${file}`);
    lessons.set(data.slug, {
      slug: data.slug,
      title: data.title,
      description: data.description || "",
      minutes: Number(data.minutes) || 5,
      bodyHtml: renderMarkdown(body),
    });
  }

  // json の並び順を正とし、全体を1本の連番に展開する。
  const ordered = [];
  for (const ch of meta.chapters) {
    for (const slug of ch.lessons) {
      const lesson = lessons.get(slug);
      if (!lesson) throw new Error(`${def.jsonFile} が存在しない教材を参照しています: ${slug}`);
      ordered.push({ ...lesson, chapter: ch });
    }
  }
  return { def, meta, ordered, storageKey: def.storageKey, ...courseUrls(def) };
}

// 完了数に応じた称号。全回数に対する割合で決めるので、
// 講座が増えても閾値を直す必要がない。
const COURSE_RANKS = [
  { at: 0.0, name: "受講生", note: "まずは第1回から" },
  { at: 0.25, name: "使い手", note: "基本が分かってきました" },
  { at: 0.5, name: "使いこなし", note: "何をAIに任せるか、自分で決められるころです" },
  { at: 0.75, name: "案内役", note: "まわりの人に教えられるころです" },
  { at: 1.0, name: "修了", note: "全部終わりました" },
];

// 進捗はlocalStorageに保存する。アカウント不要で、静的サイトのまま完結する。
// 保存キーは講座ごとに独立させる(courseStorageKey)ので、1本目の進捗が
// 2本目に混ざることはない。1本目のキーは従来どおり "pl-course-done" 固定。
function courseProgressJs(storageKey) {
  return `
(function () {
  var KEY = ${JSON.stringify(storageKey)};
  window.plCourse = {
    read: function () {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    },
    write: function (v) {
      try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {}
    },
  };
})();
`;
}

function renderCourseIndex(course) {
  const { meta, ordered } = course;
  const chapters = meta.chapters
    .map((ch) => {
      const items = ch.lessons
        .map((slug, i) => {
          const l = ordered.find((x) => x.slug === slug);
          const n = ordered.indexOf(l) + 1;
          return `
        <li class="cs-item" data-slug="${escapeHtml(slug)}">
          <a href="${course.lessonPath(slug)}">
            <span class="cs-n">${n}</span>
            <span class="cs-body">
              <span class="cs-title">${escapeHtml(l.title)}</span>
              <span class="cs-meta">約${l.minutes}分</span>
            </span>
            <span class="cs-check" aria-hidden="true"></span>
          </a>
        </li>`;
        })
        .join("");
      return `
    <section class="cs-chapter">
      <h2>${escapeHtml(ch.title)}</h2>
      <p class="cs-summary">${escapeHtml(ch.summary)}</p>
      <ol class="cs-list">${items}</ol>
    </section>`;
    })
    .join("");

  const body = `
<main id="main">
  <section class="hero hero-sub">
    <h1>${escapeHtml(meta.title)}</h1>
    <p class="hero-lead">${escapeHtml(meta.lead)}</p>
  </section>

  <div class="cs-progress" id="cs-progress">
    <div class="cs-rank">
      <span class="cs-rank-badge" id="cs-rank-name"></span>
      <span class="cs-rank-note" id="cs-rank-note"></span>
    </div>
    <div class="cs-bar"><div class="cs-bar-fill" id="cs-bar-fill"></div></div>
    <p class="cs-progress-text" id="cs-progress-text"></p>
    <p class="cs-next-rank" id="cs-next-rank"></p>
    <a class="cs-start" id="cs-start" href="${course.lessonPath(ordered[0].slug)}">最初のレッスンを始める →</a>
    <button type="button" class="cs-reset" id="cs-reset">進捗を消す</button>
  </div>

  ${chapters}

  <p class="cs-note">${escapeHtml(meta.note)}</p>
</main>`;

  const extraJs = `
${courseProgressJs(course.storageKey)}
(function () {
  var done = window.plCourse.read();
  var items = document.querySelectorAll(".cs-item");
  var total = items.length, n = 0;
  items.forEach(function (li) {
    if (done[li.dataset.slug]) { li.classList.add("is-done"); n++; }
  });
  var ranks = ${JSON.stringify(COURSE_RANKS).replace(/</g, "\\u003c")};
  var ratio = total ? n / total : 0;
  var cur = ranks[0], next = null;
  for (var r = 0; r < ranks.length; r++) {
    if (ratio >= ranks[r].at) cur = ranks[r];
    else { next = ranks[r]; break; }
  }

  document.getElementById("cs-bar-fill").style.width = Math.round(ratio * 100) + "%";
  document.getElementById("cs-progress-text").textContent = total + "回中 " + n + "回を完了";
  document.getElementById("cs-rank-name").textContent = cur.name;
  document.getElementById("cs-rank-note").textContent = cur.note;
  document.getElementById("cs-next-rank").textContent = next
    ? "あと" + (Math.ceil(next.at * total) - n) + "回で「" + next.name + "」"
    : "全回を完了しました";

  var start = document.getElementById("cs-start");
  var firstTodo = Array.prototype.find.call(items, function (li) { return !done[li.dataset.slug]; });
  if (firstTodo && n > 0) {
    start.href = ${JSON.stringify(course.coursePath)} + firstTodo.dataset.slug + "/";
    start.textContent = "続きから学ぶ →";
  } else if (!firstTodo && items.length) {
    start.href = ${JSON.stringify(course.coursePath)} + items[0].dataset.slug + "/";
    start.textContent = "最初から見直す →";
  }

  var reset = document.getElementById("cs-reset");
  reset.hidden = n === 0;
  reset.addEventListener("click", function () {
    window.plCourse.write({});
    location.reload();
  });
})();`;

  return pageShell({
    title: meta.title,
    description: meta.lead.slice(0, 120),
    canonical: course.courseUrl,
    ogType: "website",
    bodyHtml: body + `\n<script>${extraJs}</script>`,
    jsonLd: { "@context": "https://schema.org", "@type": "Course", name: meta.title, description: meta.lead, provider: { "@type": "Organization", name: CONFIG.siteName } },
    showDisclosure: false,
  });
}

function renderLessonPage(lesson, index, ordered, course) {
  const prev = index > 0 ? ordered[index - 1] : null;
  const next = index < ordered.length - 1 ? ordered[index + 1] : null;

  const nav = `
  <nav class="ls-nav">
    ${prev ? `<a class="ls-prev" href="${course.lessonPath(prev.slug)}">← ${escapeHtml(prev.title)}</a>` : `<a class="ls-prev" href="${course.coursePath}">← コース目次</a>`}
    ${next ? `<a class="ls-next" href="${course.lessonPath(next.slug)}">${escapeHtml(next.title)} →</a>` : `<a class="ls-next" href="${course.coursePath}">コース目次へ戻る →</a>`}
  </nav>`;

  const body = `
<main id="main">
  <article class="lesson">
    <p class="ls-crumb"><a href="${course.coursePath}">${escapeHtml(lesson.chapter.title)}</a></p>
    <h1>${escapeHtml(lesson.title)}</h1>
    <p class="ls-meta">第${index + 1}回 / 全${ordered.length}回　約${lesson.minutes}分</p>
    ${lesson.bodyHtml}

    <div class="ls-done">
      <button type="button" class="ls-done-btn" id="ls-done" disabled>この回を完了にする</button>
      <p class="ls-done-note" id="ls-done-note">確認問題に全問正解すると、完了にできます</p>
    </div>
  </article>
  ${nav}
</main>`;

  const extraJs = `
${courseProgressJs(course.storageKey)}
(function () {
  var SLUG = ${JSON.stringify(lesson.slug)};
  var btn = document.getElementById("ls-done");
  var note = document.getElementById("ls-done-note");

  function paint() {
    var done = window.plCourse.read();
    if (done[SLUG]) {
      btn.disabled = false;
      btn.textContent = "完了ずみ（クリックで取り消す）";
      btn.classList.add("is-done");
      note.textContent = "進捗はこのブラウザにのみ保存されます";
    } else {
      btn.textContent = "この回を完了にする";
      btn.classList.remove("is-done");
      if (btn.disabled) note.textContent = "確認問題に全問正解すると、完了にできます";
    }
  }

  // 全問正解したときだけ、完了ボタンを押せるようにする。
  document.addEventListener("quiz:done", function (e) {
    if (e.detail.perfect) {
      btn.disabled = false;
      note.textContent = "全問正解です。完了にできます";
    } else {
      btn.disabled = true;
      note.textContent =
        e.detail.hit + " / " + e.detail.total + " 問正解。全問正解すると完了にできます";
    }
  });

  document.addEventListener("quiz:reset", function () {
    var done = window.plCourse.read();
    if (!done[SLUG]) {
      btn.disabled = true;
      note.textContent = "確認問題に全問正解すると、完了にできます";
    }
  });

  btn.addEventListener("click", function () {
    if (btn.disabled) return;
    var done = window.plCourse.read();
    if (done[SLUG]) { delete done[SLUG]; } else { done[SLUG] = true; }
    window.plCourse.write(done);
    paint();
  });

  paint();
})();`;

  return pageShell({
    title: `${lesson.title}｜${course.meta.title}`,
    description: lesson.description || `${lesson.chapter.title}の第${index + 1}回。${lesson.title}`,
    canonical: course.lessonUrl(lesson.slug),
    ogType: "article",
    bodyHtml: body + `\n<script>${extraJs}</script>`,
    jsonLd: { "@context": "https://schema.org", "@type": "LearningResource", name: lesson.title, url: course.lessonUrl(lesson.slug), isPartOf: { "@type": "Course", name: course.meta.title, url: course.courseUrl } },
    showDisclosure: lesson.bodyHtml.includes("aff-btn"),
  });
}

function renderPolicyPages() {
  const shell = (title, description, canonical, inner, type) =>
    pageShell({
      title,
      description,
      canonical,
      ogType: "website",
      bodyHtml: `\n<main id="main">\n  <article class="policy-page">\n${inner}\n  </article>\n</main>`,
      jsonLd: { "@context": "https://schema.org", "@type": type, name: title, url: canonical },
      showDisclosure: false,
    });

  const privacy = shell(
    "プライバシーポリシー",
    `${CONFIG.siteName}のプライバシーポリシーです。Cookieの利用、アフィリエイトプログラム、外部サービスの利用について説明しています。`,
    PRIVACY_URL,
    `    <h1>プライバシーポリシー</h1>
    <p>${escapeHtml(CONFIG.siteName)}（以下「当サイト」）における、個人情報および利用者情報の取り扱いについて説明します。</p>

    <h2>アフィリエイトプログラムについて</h2>
    <p>当サイトは、アフィリエイトサービスプロバイダ(ASP)が提供する成果報酬型広告プログラムに参加しています。当サイトに掲載しているリンクの一部には、ASPを経由した広告リンクが含まれます。これらのリンクを利用者がクリックした場合、ASPおよび提携先企業によってCookie等を用いた計測が行われることがあります。</p>

    <h2>Cookieの利用について</h2>
    <p>Cookieとは、ウェブサイトが利用者のブラウザに送信し、端末に保存される情報です。当サイトでは、上記アフィリエイトプログラムの成果計測のためにCookieが利用される場合があります。また、将来的にアクセス解析ツールや第三者配信の広告サービスを導入する場合、これらのサービス提供者によってもCookieが利用されることがあります。</p>
    <p>Cookieの利用を望まない場合は、ブラウザの設定で無効化することができます。無効化した場合、当サイトの一部機能が正しく動作しない可能性があります。</p>
${ADS_ANY_ENABLED ? `
    <h2>広告の配信について</h2>
    <p>当サイトは、Google社が提供する広告配信サービス「Google AdSense」を利用しています。Googleなどの第三者配信事業者は、Cookieを使用して、利用者が当サイトや他のウェブサイトに過去にアクセスした際の情報に基づいて広告を配信します。Googleが広告Cookieを使用することにより、Googleやそのパートナーは、当サイトや他のサイトへのアクセス情報に基づいて利用者に広告を表示できます。</p>
    <p>利用者は、<a href="https://adssettings.google.com/" rel="noopener" target="_blank">Googleの広告設定</a>でパーソナライズ広告を無効にできます。Googleによる情報の取り扱いについては、<a href="https://policies.google.com/technologies/ads?hl=ja" rel="noopener" target="_blank">Googleのポリシーと規約(広告)</a>をご確認ください。</p>
` : ""}${ANALYTICS_ENABLED ? `
    <h2>アクセス解析について</h2>
    <p>当サイトは、アクセス状況を把握するためにCloudflare Web Analytics(Cloudflare社が提供するサービス)を利用しています。このサービスは、Cookieなど利用者の端末に情報を保存する仕組みを使わずに、ページの閲覧数などを集計します。集計のため、利用者の端末からCloudflare社のサーバーへ通信が行われます。取り扱いの詳細は、同社が公開している情報をご確認ください。</p>
` : ""}
    <h2>免責事項</h2>
    <p>当サイトの記事内容については正確性の確保に努めていますが、内容の正確性・完全性を保証するものではありません。掲載しているサービスの料金・カリキュラム等は変更される場合があるため、利用の際は必ず公式サイトで最新の情報をご確認ください。学習方法や進路の選択は最終的にご自身の判断で行っていただくものとし、当サイトの情報を利用したことによって生じた損害について、当サイトは一切の責任を負いません。</p>

    <h2>著作権について</h2>
    <p>当サイトに掲載している文章・画像等の著作権は、特に断りのない限り当サイトに帰属します。無断での転載・複製はお控えください。</p>

    <h2>プライバシーポリシーの変更について</h2>
    <p>当サイトは、法令の変更や運営方針の変更等にともない、本ポリシーの内容を予告なく変更することがあります。変更後の内容は、当ページに掲載した時点から効力を持つものとします。</p>

    <h2>お問い合わせ</h2>
    <p>当サイトの内容に関するお問い合わせは、<a href="${CONTACT_URL}">お問い合わせページ</a>をご確認ください。</p>`,
    "WebPage",
  );

  const about = shell(
    "運営者情報",
    `${CONFIG.siteName}の運営体制と編集方針について説明しています。`,
    ABOUT_URL,
    `    <h1>運営者情報</h1>

    <h2>このサイトについて</h2>
    <p>${escapeHtml(CONFIG.siteName)}は、生成AIの使い方を無料で練習できる講座と、プログラミングをこれから始める人向けの記事を載せているサイトです。独学とスクールの選び方や、続けるための工夫も扱っています。</p>

    <h2>だれが作っているか</h2>
    <p>個人で運営しています。記事や講座の下調べ、下書き、点検にはAIを使っています。公開している内容の責任は、運営者が負います。</p>

    <h2>記事を書くときの決まり</h2>
    <p>学び方や進路は、読む人の時間とお金に関わります。公開する前に、次のことを確かめています。</p>
    <ul>
      <li>出どころの分からない統計や調査結果を書いていないか</li>
      <li>「必ず転職できる」のような、結果を約束する言い方をしていないか</li>
      <li>料金のように変わるものを、いつの情報か分からないまま書いていないか</li>
    </ul>
    <p>それでも、料金やカリキュラムは各社の都合で変わります。申し込む前に、公式サイトで確かめてください。</p>

    <h2>広告について</h2>
    <p>ペトリコールのサイトは、広告の収入で運営しています。広告を載せるときは「PR」と表示します。Cookieの扱いなどは<a href="${PRIVACY_URL}">プライバシーポリシー</a>をご覧ください。</p>

    <h2>まちがいを見つけたら</h2>
    <p>お問い合わせページから教えてください。確かめたうえで直し、記事に更新日を載せます。</p>

    <h2>お問い合わせ</h2>
    <p>サイトの内容に関するご意見・ご指摘は<a href="${CONTACT_URL}">お問い合わせページ</a>からお願いします。</p>`,
    "AboutPage",
  );

  const contact = shell(
    "お問い合わせ",
    `${CONFIG.siteName}へのお問い合わせ方法をご案内します。`,
    CONTACT_URL,
    `    <h1>お問い合わせ</h1>
    <p>記事の内容に関するご指摘、掲載しているサービスに関するお問い合わせ、その他ご意見がありましたら、以下のメールアドレスまでご連絡ください。</p>
    <p><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
    <p>内容を確認のうえ、必要に応じて対応いたします。すべてのお問い合わせに返信をお約束するものではない点、あらかじめご了承ください。</p>`,
    "ContactPage",
  );

  return { privacy, about, contact };
}

function render404Page() {
  return pageShell({
    title: "ページが見つかりません",
    description: "お探しのページは見つかりませんでした。",
    canonical: `${CONFIG.baseUrl}/404.html`,
    ogType: "website",
    bodyHtml: `
<main id="main">
  <article class="policy-page" style="text-align:center; padding-top:3rem;">
    <h1>ページが見つかりませんでした</h1>
    <p>お探しのページは移動したか、削除された可能性があります。URLをご確認いただくか、以下からお探しください。</p>
    <p style="margin-top:2rem;"><a class="aff-btn" href="${LEARNING_PATH}">トップページへ戻る</a></p>
  </article>
</main>`,
    jsonLd: { "@context": "https://schema.org", "@type": "WebPage", name: "ページが見つかりません" },
    showDisclosure: false,
  });
}

function pageShell({ title, description, canonical, ogType = "article", bodyHtml, jsonLd, showDisclosure = true }) {
  const fullTitle = `${title} | ${CONFIG.siteName}`;
  const ogImage = pageOgImage(canonical) || OGP_IMAGE_URL;
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${CSP_META}
${adsHeadTag("learning")}<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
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
${ogImage ? `<meta name="twitter:image" content="${ogImage}">\n` : ""}<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>${SITE_CSS}${PARTS_CSS}${PLAY_CSS}${MOTION_CSS}</style>
</head>
<body>
<a class="skip-link" href="#main">本文へ移動</a>
<header class="site-header">
  <div class="inner">
    <a class="brand" href="${LEARNING_PATH}">
      <img class="brand-mark" src="/learning/static/favicon.svg" alt="" width="25" height="25">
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
        <a class="site-menu-link" href="${AI_GUIDE_PATH}"><span>AI解説</span><small>AIの使い方</small></a>
        <a class="site-menu-link is-current" href="${LEARNING_PATH}" aria-current="page"><span>Learning</span><small>無料講座</small></a>
      </div>
      <div class="site-menu-divider"></div>
      <div class="site-menu-nav">
        <a class="site-menu-link" href="${LEARNING_PATH}#articles"><span>記事一覧</span><small>独学・スクール・資格</small></a>
        <a class="site-menu-link" href="${COURSE_PATH}"><span>無料講座</span><small>1回7分くらい</small></a>
        <a class="site-menu-link" href="${CARDS_PATH}"><span>AI用語カード</span><small>${CARD_COUNT}語</small></a>
      </div>
    </nav>
  </div>
</header>
${showDisclosure ? `<div class="disclosure-banner"><span class="disclosure-badge">PR</span><span>${DISCLOSURE_TEXT}</span></div>` : ""}
${bodyHtml}
<footer class="site-footer">
  <div class="inner">
    <nav class="footer-ecosystem" aria-label="ペトリコール内のサービス">
      <strong>Petrichor</strong>
      <a href="${SHOPPING_PATH}">Shopping</a>
      <a href="${AI_GUIDE_PATH}">AI解説</a>
      <a href="${LEARNING_PATH}" aria-current="page">Learning</a>
    </nav>
    ${showDisclosure ? `<p class="footer-disclosure"><span class="disclosure-badge">PR</span><span>${DISCLOSURE_TEXT}</span></p>` : ""}
    <p>本サイトの情報は正確性に努めていますが、内容を保証するものではありません。掲載の商品・サービスの詳細は必ず公式サイトでご確認ください。</p>
    <p><a href="${ABOUT_URL}">運営者情報</a> ・ <a href="${CONTACT_URL}">お問い合わせ</a> ・ <a href="${PRIVACY_URL}">プライバシーポリシー</a></p>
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

function renderCourseBridge() {
  return `
    <aside class="course-bridge" aria-labelledby="course-bridge-title">
      <h2 id="course-bridge-title">AIの使い方は、無料講座で練習できます</h2>
      <p>1回7分くらいの講座が全10回。登録はいりません。読んで、問題を解いて、その場で試せます。</p>
      <a class="learning-button learning-button-primary" href="${COURSE_PATH}">生成AI 実践コースを始める</a>
    </aside>`;
}

// 同じカテゴリを優先し、共通するタグが多い順に3本。
function renderRelated(article, allArticles) {
  const list = allArticles
    .filter((a) => a.slug !== article.slug)
    .map((a) => ({ a, score: (a.category === article.category ? 2 : 0) + a.tags.filter((t) => article.tags.includes(t)).length }))
    .sort((x, y) => y.score - x.score || (x.a.date < y.a.date ? 1 : -1))
    .slice(0, 3);
  if (!list.length) return "";
  return `
  <nav class="related" aria-label="関連記事">
    <h2>あわせて読みたい</h2>
    <ul>
      ${list.map(({ a }) => `<li><a href="${articlePath(a.slug)}"><span class="related-pic">${eyecatchHtml(a, "card")}</span><span class="related-title">${escapeHtml(a.title)}</span></a></li>`).join("\n      ")}
    </ul>
  </nav>`;
}

function renderArticlePage(article, allArticles) {
  const url = articleUrl(article.slug);
  const body = `
<main id="main">
  <article>
    <nav class="crumbs" aria-label="現在の場所"><a href="${LEARNING_PATH}">ラーニング</a><span aria-hidden="true">›</span><a href="${LEARNING_PATH}#articles">${escapeHtml(article.category)}</a></nav>
    <h1>${escapeHtml(article.title)}</h1>
    <p class="article-meta">${renderDates(article)}</p>
    <div class="eyecatch-hero">${eyecatchHtml(article, "hero")}</div>
    ${article.pointHtml}
    ${article.bodyHtml}
    ${renderCourseBridge()}
  </article>
${renderRelated(article, allArticles)}
</main>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.date,
    dateModified: article.updated || article.date,
    author: { "@type": "Organization", name: CONFIG.author },
    publisher: { "@type": "Organization", name: CONFIG.siteName },
    mainEntityOfPage: url,
  };

  return pageShell({
    title: article.title,
    description: article.description,
    canonical: url,
    ogType: "article",
    bodyHtml: body,
    jsonLd,
    showDisclosure: article.bodyHtml.includes('rel="sponsored'),
  });
}

function renderCardsPage() {
  return pageShell({
    title: "AI用語カード",
    description: `ハルシネーション、トークン、RAG、AIエージェントなど、よく聞くAIの言葉${CARD_COUNT}語をカードで覚えられます。登録なし・無料。一覧でも読めます。`,
    canonical: CARDS_URL,
    ogType: "website",
    bodyHtml: renderCardsBody(COURSE_PATH),
    jsonLd: { "@context": "https://schema.org", "@type": "LearningResource", name: "AI用語カード", url: CARDS_URL, learningResourceType: "flashcards", isAccessibleForFree: true },
    showDisclosure: false,
  });
}

function renderBlogIndex(articles, courses) {
  // 講座が2本以上あるときだけ、両方へ辿れるカード一覧に切り替える。
  // 1本しかない(または0本の)ときは既存の見た目を1バイトも変えない。
  const heroSecondary =
    courses.length > 1
      ? `
      <div class="learning-actions">
        <a class="learning-button learning-button-primary" href="${COURSE_PATH}">第1回から始める</a>
        <a class="learning-button" href="#articles">記事を読む（${articles.length}本）</a>
      </div>
    </div>
    ${courses
      .map(
        (c, i) => `<aside class="learning-course-card" aria-label="講座${i + 1}: ${escapeHtml(c.meta.title)}">
      <span>全${c.ordered.length}回・合計${c.ordered.reduce((n, l) => n + l.minutes, 0)}分くらい</span>
      <strong>${escapeHtml(c.meta.title)}</strong>
      <p>${escapeHtml(c.meta.card)}</p>
      <a href="${c.coursePath}">講座の中身を見る →</a>
    </aside>`
      )
      .join("\n    ")}`
      : `
      <div class="learning-actions">
        <a class="learning-button learning-button-primary" href="${COURSE_PATH}">第1回から始める</a>
        <a class="learning-button" href="#articles">記事を読む（${articles.length}本）</a>
      </div>
      <ul class="learning-facts" aria-label="講座の特徴">
        <li>全10回</li>
        <li>約74分</li>
        <li>無料・登録不要</li>
        <li>進捗は端末内に保存</li>
      </ul>
    </div>
    <aside class="learning-course-card" aria-label="おすすめの開始地点">
      <span>COURSE 01</span>
      <strong>生成AI 実践コース</strong>
      <p>指示の書き方から答えの確かめ方まで、10回で練習します。</p>
      <a href="${lessonPath("seiseiai-wa-nani-wo-shiteiruka")}">第1回から始める →</a>
    </aside>`;

  const items = articles.length
    ? articles
        .map(
      (a) => `<li class="article-card">
        <a class="card-link" href="${articlePath(a.slug)}">
          <div class="card-eyecatch">${eyecatchHtml(a, "card")}</div>
          <div class="card-body">
            <div class="card-top">
              <span class="chip chip-cat ${categoryChipClass(a.category)}">${escapeHtml(a.category)}</span>
              <time class="card-date" datetime="${escapeHtml(a.updated || a.date)}">${escapeHtml(formatDateJa(a.updated || a.date))}${a.updated ? "更新" : ""}</time>
            </div>
            <h2>${escapeHtml(a.title)}</h2>
            <p class="desc">${escapeHtml(a.description)}</p>
          </div>
        </a>
      </li>`
        )
        .join("\n")
    : `<li class="empty-state">まだ記事がありません。近日公開予定です。</li>`;

  const body = `
<main id="main" class="wide learning-home">
  <section class="learning-hero" aria-labelledby="learning-title">
    <div>
      <h1 id="learning-title">生成AIの<wbr>使い方を、<br>無料で<wbr>練習できます。</h1>
      <p class="learning-hero-lead">読んで、問題を解いて、その場で試す。1回7分くらいの講座です。登録もお金もいりません。</p>${heroSecondary}
  </section>

  ${renderPromptGrow(lessonPath("shiji-no-kihon-kata"))}

  <aside class="cards-promo">
    <p><strong>AI用語カード</strong>ハルシネーション、トークン、エージェント。よく聞く言葉を${CARD_COUNT}枚のカードで覚えられます。</p>
    <a class="learning-button" href="${CARDS_PATH}">カードをめくる →</a>
  </aside>

  <section class="learning-articles" id="articles" aria-labelledby="articles-title">
    <div class="learning-articles-head">
      <div>
        <h2 id="articles-title">独学・スクール・資格の記事</h2>
      </div>
      <p>プログラミングの始め方や、スクールの選び方はこちら。</p>
    </div>
    <ul class="article-grid">
      ${items}
    </ul>
  </section>
</main>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: CONFIG.siteName,
    url: BLOG_INDEX_URL,
    description: CONFIG.description,
  };

  return pageShell({
    title: "生成AIの無料講座と、プログラミングの始め方",
    description: CONFIG.description,
    canonical: BLOG_INDEX_URL,
    ogType: "website",
    bodyHtml: body,
    jsonLd,
    showDisclosure: false,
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

// 講座・用語カード・運営者情報の中身を最後に直した日。直したら書き換える。
const PAGES_UPDATED = "2026-12-25";

function courseUrlsForSitemap(courses) {
  const urls = [];
  for (const course of courses) {
    urls.push({ loc: course.courseUrl, lastmod: PAGES_UPDATED });
    for (const l of course.ordered) urls.push({ loc: course.lessonUrl(l.slug), lastmod: PAGES_UPDATED });
  }
  return urls;
}

function renderSitemap(articles, courses) {
  const urls = [
    { loc: BLOG_INDEX_URL, lastmod: PAGES_UPDATED },
    ...courseUrlsForSitemap(courses),
    { loc: CARDS_URL, lastmod: PAGES_UPDATED },
    ...articles.map((a) => ({ loc: articleUrl(a.slug), lastmod: a.updated || a.date })),
    { loc: ABOUT_URL, lastmod: PAGES_UPDATED },
    { loc: CONTACT_URL, lastmod: PAGES_UPDATED },
    { loc: PRIVACY_URL, lastmod: PAGES_UPDATED },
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
  const dest = path.join(LEARNING_OUT_DIR, "static");
  ensureDir(dest);
  fs.cpSync(STATIC_DIR, dest, { recursive: true });
}

function renderRobots() {
  return `User-agent: *
Allow: /

Sitemap: ${CONFIG.baseUrl}/sitemap.xml
`;
}

// ---------------------------------------------------------------------------
// Main build
// ---------------------------------------------------------------------------

function build() {
  // This generator owns only dist/learning. The umbrella site and Shopping
  // section share dist/, so never remove or recreate the parent directory.
  rmrf(LEARNING_OUT_DIR);
  ensureDir(LEARNING_OUT_DIR);

  const articles = loadArticles();

  for (const article of articles) {
    const outPath = path.join(BLOG_OUT_DIR, article.slug, "index.html");
    writeFile(outPath, renderArticlePage(article, articles));
  }

  // 2本目以降は json またはディレクトリが無ければ loadCourse() が null を返す
  // ので、そのまま黙ってスキップする(.filter(Boolean))。
  const courses = COURSE_DEFS.map((def) => loadCourse(def)).filter(Boolean);

  writeFile(path.join(BLOG_OUT_DIR, "index.html"), renderBlogIndex(articles, courses));

  writeFile(path.join(BLOG_OUT_DIR, "cards", "index.html"), renderCardsPage());

  for (const course of courses) {
    writeFile(path.join(BLOG_OUT_DIR, course.def.dirName, "index.html"), renderCourseIndex(course));
    course.ordered.forEach((lesson, i) => {
      writeFile(
        path.join(BLOG_OUT_DIR, course.def.dirName, lesson.slug, "index.html"),
        renderLessonPage(lesson, i, course.ordered, course),
      );
    });
    console.log(`[build] course (${course.def.dirName}): ${course.ordered.length} lesson(s)`);
  }

  const policy = renderPolicyPages();
  writeFile(path.join(BLOG_OUT_DIR, "privacy", "index.html"), policy.privacy);
  writeFile(path.join(BLOG_OUT_DIR, "about", "index.html"), policy.about);
  writeFile(path.join(BLOG_OUT_DIR, "contact", "index.html"), policy.contact);
  writeFile(path.join(LEARNING_OUT_DIR, "404.html"), render404Page());

  writeFile(path.join(BLOG_OUT_DIR, "feed.xml"), renderFeed(articles));
  writeFile(path.join(LEARNING_OUT_DIR, "sitemap.xml"), renderSitemap(articles, courses));
  writeFile(path.join(LEARNING_OUT_DIR, "robots.txt"), renderRobots());
  copyStaticFiles();

  console.log(`[build] Done. ${articles.length} article(s) built. Output: ${LEARNING_OUT_DIR}`);
}

build();
