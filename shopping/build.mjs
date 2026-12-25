import { cp, readFile, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANALYTICS_TAG } from "../analytics.mjs";
import { adsHeadTag } from "../ads.mjs";
import { MOTION_CSS, MOTION_SCRIPT } from "../motion.mjs";
import { pageOgImage } from "../affiliate/page-ogp.mjs";
import {
  createAiRecorderPage,
  recorderPageCss,
  recorderPageScript,
  recorderPath
} from "./ai-recorder.mjs";

import { activeGuides, createGuidePage, guideCss, guideLinkKeys, guidePath, guideShelf, shelfCss } from "./guides.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const outputRoot = path.join(projectRoot, "dist", "shopping");
const staticSource = path.join(here, "static");
const staticOutput = path.join(projectRoot, "dist", "static", "shopping");
const siteUrl = "https://petrichot.com";
const shoppingPath = "/shopping/";
const articlePath = "/shopping/carry-on-suitcase-1-3-nights/";
const aiGuidePath = "/";
const learningPath = "/learning/";
const privacyPath = "/privacy/";
const linksPath = path.join(here, "links.json");

const links = JSON.parse(await readFile(linksPath, "utf8"));

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function linkFor(key) {
  const config = links[key];
  if (!config || typeof config !== "object") {
    throw new Error(`shopping/links.json に "${key}" の設定がありません。`);
  }

  const affiliateHtml = String(config.affiliateHtml || "").trim();
  const fallbackUrl = String(config.fallbackUrl || "").trim();
  const fallbackLabel = String(config.fallbackLabel || "").trim();

  if (affiliateHtml) {
    if (!/^<a\b[\s\S]*<\/a>$/i.test(affiliateHtml)) {
      throw new Error(`${key}.affiliateHtml は楽天が生成したテキストリンクのHTMLソース全体にしてください。`);
    }
    if (/<(?:script|iframe)\b|javascript:/i.test(affiliateHtml)) {
      throw new Error(`${key}.affiliateHtml に許可していないコードが含まれています。`);
    }
  }
  if (!fallbackUrl.startsWith("https://search.rakuten.co.jp/")) {
    throw new Error(`${key}.fallbackUrl は楽天市場の公式検索URLにしてください。`);
  }
  if (!fallbackLabel.includes("楽天市場") || fallbackLabel.length < 8) {
    throw new Error(`${key}.fallbackLabel は楽天市場と検索対象が分かる文言にしてください。`);
  }

  const isAffiliate = Boolean(affiliateHtml);
  return {
    affiliateHtml,
    fallbackUrl,
    fallbackLabel,
    isAffiliate,
  };
}

function cta(key, ctaPosition = "article_inline", extraClass = "") {
  const target = linkFor(key);
  const wrapperAttributes = `data-rakuten-wrapper data-is-affiliate="${target.isAffiliate}" data-link-id="${escapeHtml(key)}" data-cta-position="${escapeHtml(ctaPosition)}" data-destination-type="search"`;
  if (target.isAffiliate) {
    return `
      <div class="rakuten-link-block ${escapeHtml(extraClass)}" ${wrapperAttributes}>
        <span class="affiliate-nearby-disclosure">広告｜このリンクは楽天市場のアフィリエイトリンクです。</span>
        <span class="rakuten-affiliate-source">${target.affiliateHtml}</span>
      </div>
    `;
  }
  return `
    <div class="rakuten-link-block ${escapeHtml(extraClass)}" ${wrapperAttributes}>
      <a class="button button-warm"
         href="${escapeHtml(target.fallbackUrl)}"
         rel="noopener"
         target="_blank"
         aria-label="${escapeHtml(`${target.fallbackLabel}（新しいタブで開きます）`)}">
         ${escapeHtml(target.fallbackLabel)}
         <span aria-hidden="true">↗</span>
      </a>
      <span class="link-status">現在は広告リンクではなく、楽天市場の通常検索へ移動します。</span>
    </div>
  `;
}

const css = `
:root {
  color-scheme: light;
  --bg: #ffffff;
  --surface: #ffffff;
  --surface-soft: #f5f7fb;
  --ink: #11182a;
  --muted: #5c667a;
  --line: #dfe5ef;
  --cobalt: #1a5ce5;
  --cobalt-dark: #10287d;
  --cobalt-soft: #eaf1ff;
  --warm: #e96b21;
  --warm-dark: #a9400c;
  --warm-soft: #fff1e7;
  --success: #146c53;
  --success-soft: #e9f8f2;
  --shadow: 0 18px 48px -30px rgba(16, 40, 125, 0.42);
  --radius: 6px;
  --wide: 1120px;
  --reading: 760px;
  --font-display: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "BIZ UDPGothic", Meiryo, sans-serif;
  --font-body: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "BIZ UDPGothic", Meiryo, sans-serif;
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 16px;
  line-height: 1.8;
  -webkit-font-smoothing: antialiased;
}
img, svg { display: block; max-width: 100%; }
a { color: var(--cobalt); text-underline-offset: 0.18em; }
a:hover { text-decoration-thickness: 2px; }
a:focus-visible, button:focus-visible {
  outline: 3px solid var(--warm-dark);
  outline-offset: 3px;
}
.skip-link {
  position: fixed;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 100;
  transform: translateY(-160%);
  background: var(--ink);
  color: #fff;
  padding: 0.65rem 0.85rem;
  border-radius: var(--radius);
}
.skip-link:focus { transform: translateY(0); }

.site-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(14px) saturate(150%);
  border-bottom: 1px solid var(--line);
}
.header-inner {
  width: min(calc(100% - 2rem), var(--wide));
  min-height: 72px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.72rem;
  color: var(--ink);
  text-decoration: none;
  min-width: max-content;
}
.brand-mark {
  width: 28px;
  height: 28px;
  border-radius: 7px;
}
.brand-copy {
  display: grid;
  line-height: 1.05;
}
.brand-name {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.05rem;
  letter-spacing: 0.015em;
}
.brand-section {
  color: var(--warm-dark);
  font-family: var(--font-display);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.umbrella-nav {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
}
.umbrella-nav a {
  color: var(--muted);
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 700;
  padding: 0.48rem 0.75rem;
  border: 1px solid transparent;
  border-radius: 4px;
}
.umbrella-nav a:hover,
.umbrella-nav a:focus-visible {
  color: var(--cobalt-dark);
  border-color: var(--line);
  background: var(--surface-soft);
}
.umbrella-nav a[aria-current="page"] {
  color: var(--warm-dark);
  background: var(--warm-soft);
  border-color: #f4c9ac;
}

.container {
  width: min(calc(100% - 2rem), var(--wide));
  margin: 0 auto;
}
.reading { width: min(calc(100% - 2rem), var(--reading)); margin: 0 auto; }
.eyebrow {
  margin: 0 0 0.65rem;
  color: var(--warm-dark);
  font-family: var(--font-display);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.crumbs {
  padding: 1rem 0 0;
  color: var(--muted);
  font-size: 0.8rem;
}
.crumbs ol {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.crumbs li:not(:last-child)::after { content: "/"; margin-left: 0.45rem; color: #a8afbd; }
.crumbs a { color: inherit; }

.disclosure {
  margin: 1rem 0 0;
  padding: 0.9rem 1rem;
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
  border: 1px solid #f1c9ab;
  border-left: 4px solid var(--warm);
  border-radius: var(--radius);
  background: var(--warm-soft);
  color: #6f3515;
  font-size: 0.88rem;
  line-height: 1.65;
}
.disclosure strong { flex: 0 0 auto; font-family: var(--font-display); }

.hero {
  position: relative;
  padding: clamp(4.4rem, 9vw, 7.2rem) 0 clamp(4rem, 7vw, 6rem);
  overflow: hidden;
  border-bottom: 1px solid var(--line);
}
.hero::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(26, 92, 229, 0.065) 1px, transparent 1px),
    linear-gradient(rgba(26, 92, 229, 0.065) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: linear-gradient(to bottom, #000, transparent 86%);
}
.hero-grid {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(290px, 0.65fr);
  gap: clamp(2rem, 6vw, 5rem);
  align-items: center;
}
h1, h2, h3 {
  font-family: var(--font-display);
  line-height: 1.28;
  letter-spacing: -0.025em;
}
h1 {
  max-width: 820px;
  margin: 0;
  font-size: clamp(2.25rem, 5.4vw, 4.75rem);
}
.article-hero h1 { font-size: clamp(2rem, 4.7vw, 4.15rem); }
.hero-lead {
  max-width: 700px;
  margin: 1.35rem 0 0;
  color: var(--muted);
  font-size: clamp(1.03rem, 2vw, 1.22rem);
}
.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.7rem;
  margin-top: 1.8rem;
}
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-height: 48px;
  padding: 0.68rem 1rem;
  border: 1px solid transparent;
  border-radius: 4px;
  font-family: var(--font-display);
  font-size: 0.9rem;
  font-weight: 700;
  text-decoration: none;
  box-shadow: none;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.button:hover { transform: translateY(-2px); box-shadow: var(--shadow); }
.button-primary { color: #fff; background: var(--cobalt); }
.button-secondary { color: var(--cobalt-dark); border-color: var(--line); background: #fff; }
.button-warm { color: #fff; background: var(--warm-dark); }
.link-status {
  display: block;
  max-width: 28rem;
  margin-top: 0.55rem;
  color: var(--muted);
  font-size: 0.75rem;
  line-height: 1.55;
}
.rakuten-link-block { margin-top: 0.8rem; }
.rakuten-link-block:first-child { margin-top: 0; }
.affiliate-nearby-disclosure {
  display: block;
  margin: 0 0 0.55rem;
  color: var(--muted);
  font-size: 0.72rem;
  line-height: 1.55;
}
.rakuten-affiliate-source {
  display: block;
  border-radius: 6px;
  background: var(--warm-dark);
  font-family: var(--font-display);
  font-size: 0.95rem;
  font-weight: 700;
  text-align: center;
  transition: background-color 0.25s ease, box-shadow 0.25s ease;
}
.rakuten-affiliate-source:hover { background: #8a3208; box-shadow: var(--shadow); }
/* 楽天が作ったaタグには手を加えず、見た目だけをCSSで整える */
.rakuten-affiliate-source a { display: block; padding: 0.85rem 1rem; color: #fff; text-decoration: none; }

.route-map {
  position: relative;
  min-height: 330px;
  display: grid;
  align-content: center;
  gap: 0.7rem;
}
.route-card {
  position: relative;
  display: block;
  padding: 1rem;
  border: 1px solid var(--line);
  border-left: 5px solid var(--cobalt);
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.96);
  color: var(--ink);
  text-decoration: none;
  box-shadow: var(--shadow);
}
main h1 { word-break: keep-all; overflow-wrap: anywhere; font-size: clamp(1.85rem, 4.2vw, 3rem); }
.route-card:hover,
.route-card:focus-visible { border-color: var(--cobalt); }
.route-card:first-child { border-left-color: var(--warm); transform: translateX(-1.5rem); }
.route-card:last-child { transform: translateX(1.5rem); }
.route-step {
  display: block;
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.route-card strong { font-family: var(--font-display); font-size: 1rem; }
.route-card p { margin: 0.25rem 0 0; color: var(--muted); font-size: 0.82rem; line-height: 1.55; }

.section { padding: clamp(4rem, 8vw, 6.5rem) 0; }
.section-soft { background: var(--surface-soft); border-block: 1px solid var(--line); }
.section-head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 2rem;
  margin-bottom: 2rem;
}
.section h2 { max-width: 700px; margin: 0; font-size: clamp(1.75rem, 3.5vw, 2.8rem); }
.section-intro { max-width: 620px; margin: 0.8rem 0 0; color: var(--muted); }
.text-link { font-weight: 700; white-space: nowrap; }

.feature {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(270px, 0.9fr);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: #fff;
  overflow: hidden;
  box-shadow: var(--shadow);
}
.editorial-figure {
  margin: 0;
  background: #fff;
}
.editorial-figure picture,
.editorial-figure img {
  display: block;
  width: 100%;
}
.editorial-figure img {
  height: auto;
  object-fit: cover;
}
.editorial-figure figcaption {
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 0.76rem;
  line-height: 1.65;
}
.feature-visual {
  grid-column: 1 / -1;
  border-bottom: 1px solid var(--line);
}
.feature-visual img { aspect-ratio: 16 / 10; }
.article-visual {
  margin: 2rem 0 2.5rem;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}
.article-visual img { aspect-ratio: 3 / 2; }
.feature-copy { padding: clamp(1.5rem, 4vw, 3rem); }
.feature-copy h3 { margin: 0; font-size: clamp(1.45rem, 3vw, 2.25rem); }
.feature-copy p { color: var(--muted); }
.decision-panel {
  min-height: 330px;
  padding: clamp(1.5rem, 4vw, 2.6rem);
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: #fff;
  background: var(--cobalt-dark);
}
.decision-panel > span {
  color: #b9cdfd;
  font-family: var(--font-display);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.decision-panel > strong {
  margin-top: 0.55rem;
  font-family: var(--font-display);
  font-size: 1.25rem;
  line-height: 1.45;
}
.decision-panel ol {
  margin: 1.1rem 0 0;
  padding-left: 1.35rem;
}
.decision-panel li {
  margin-top: 0.35rem;
  color: #dbe5ff;
  font-size: 0.88rem;
}
.meta-row { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1rem 0; }
.tag {
  display: inline-flex;
  padding: 0.25rem 0.55rem;
  border: 1px solid var(--line);
  border-radius: 3px;
  color: var(--muted);
  background: var(--surface-soft);
  font-size: 0.74rem;
  font-weight: 700;
}

.principles, .path-grid, .type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}
.principle, .path-card, .type-card {
  padding: 1.25rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: #fff;
}
.principle-no {
  display: block;
  color: var(--cobalt);
  font-family: var(--font-display);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.principle h3, .path-card h3, .type-card h3 { margin: 0.55rem 0 0; font-size: 1.08rem; }
.principle p, .path-card p, .type-card p { margin: 0.55rem 0 0; color: var(--muted); font-size: 0.9rem; }
.path-card { position: relative; padding-top: 3.7rem; }
.path-label {
  position: absolute;
  top: 1.1rem;
  left: 1.1rem;
  color: var(--warm-dark);
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.article-hero { padding-top: clamp(3rem, 7vw, 5.5rem); }
.article-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem 1.2rem;
  margin-top: 1.15rem;
  color: var(--muted);
  font-size: 0.82rem;
}
.article-body { padding: clamp(3.5rem, 7vw, 5.5rem) 0; }
.article-body h2 { margin: 3.8rem 0 1rem; font-size: clamp(1.55rem, 3vw, 2.2rem); scroll-margin-top: 100px; }
.article-body h3 { margin: 2rem 0 0.6rem; font-size: 1.25rem; }
.article-body p { margin: 1rem 0; }
.article-body ul, .article-body ol { padding-left: 1.35rem; }
.article-body li + li { margin-top: 0.5rem; }
.lead-box, .note-box, .experience-box, .cross-link {
  margin: 1.5rem 0;
  padding: 1.25rem;
  border-radius: var(--radius);
}
.lead-box { border: 1px solid #bed1fa; border-left: 5px solid var(--cobalt); background: var(--cobalt-soft); }
.note-box { border: 1px solid var(--line); background: var(--surface-soft); }
.experience-box {
  border: 2px dashed #e3a57e;
  background: var(--warm-soft);
}
.experience-box strong { display: block; color: var(--warm-dark); font-family: var(--font-display); }
.experience-box p { margin-bottom: 0; }
.experience-placeholder {
  display: block;
  margin-top: 0.75rem;
  padding: 0.85rem;
  border: 1px solid #edc09f;
  background: #fff;
  color: #71360f;
  font-weight: 700;
}
.toc {
  margin: 2rem 0;
  padding: 1.25rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
}
.toc strong { font-family: var(--font-display); }
.toc ol { margin-bottom: 0; columns: 2; column-gap: 2rem; }
.toc li { break-inside: avoid; }

.comparison-wrap { margin: 1.5rem 0; overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); }
.comparison {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
  background: #fff;
}
.comparison th, .comparison td { padding: 0.9rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); }
.comparison th { color: var(--cobalt-dark); background: var(--cobalt-soft); font-family: var(--font-display); font-size: 0.82rem; }
.comparison tr:last-child td { border-bottom: 0; }
.comparison td:first-child { font-weight: 700; }
.type-card.featured-type { border-top: 4px solid var(--warm); }
.type-card .button { width: 100%; margin-top: 1rem; }
.type-card .link-status { margin-inline: auto; }
.checklist {
  counter-reset: check;
  margin: 1.5rem 0;
  padding: 0;
  list-style: none;
}
.checklist li {
  position: relative;
  min-height: 54px;
  padding: 0.85rem 0.85rem 0.85rem 3.6rem;
  border-top: 1px solid var(--line);
}
.checklist li:last-child { border-bottom: 1px solid var(--line); }
.checklist li::before {
  counter-increment: check;
  content: counter(check, decimal-leading-zero);
  position: absolute;
  top: 0.78rem;
  left: 0;
  color: var(--warm-dark);
  font-family: var(--font-display);
  font-weight: 700;
}
.cross-link {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 1rem;
  border: 1px solid var(--line);
  background: #fff;
  box-shadow: var(--shadow);
}
.cross-link h3 { margin: 0; }
.cross-link p { margin: 0.35rem 0 0; color: var(--muted); font-size: 0.9rem; }
.cross-link .button { white-space: nowrap; }
.faq details { border-top: 1px solid var(--line); padding: 1rem 0; }
.faq details:last-child { border-bottom: 1px solid var(--line); }
.faq summary { cursor: pointer; font-family: var(--font-display); font-weight: 700; }
.faq details p { color: var(--muted); }

.site-footer {
  padding: 3rem 0;
  color: #c8d4ef;
  background: #0d1c4d;
}
.footer-grid {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 2rem;
  align-items: start;
}
.site-footer .brand { color: #fff; }
.site-footer p { max-width: 560px; margin: 0.9rem 0 0; color: #aebdde; font-size: 0.85rem; }
.footer-links { display: flex; flex-wrap: wrap; gap: 1rem; }
.footer-links a { color: #fff; font-size: 0.85rem; }
.copyright { margin-top: 2.2rem !important; padding-top: 1.2rem; border-top: 1px solid rgba(255,255,255,0.16); }

@media (max-width: 820px) {
  .hero-grid, .feature { grid-template-columns: 1fr; }
  .route-map { min-height: auto; }
  .route-card:first-child, .route-card:last-child { transform: none; }
  .article-hero .route-map { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; }
  .article-hero .route-card { min-width: 0; padding: 0.75rem; }
  .article-hero .route-card p { display: none; }
  .article-hero .route-card strong { display: block; font-size: 0.78rem; line-height: 1.45; }
  .decision-panel { min-height: 260px; }
  .principles, .path-grid, .type-grid { grid-template-columns: 1fr; }
  .section-head { align-items: flex-start; flex-direction: column; }
  .toc ol { columns: 1; }
  .cross-link { grid-template-columns: 1fr; }
  .cross-link .button { justify-self: start; }
  .footer-grid { grid-template-columns: 1fr; }
}
@media (max-width: 620px) {
  .header-inner { align-items: flex-start; flex-direction: column; padding: 0.7rem 0; }
  .umbrella-nav { width: 100%; justify-content: flex-start; overflow-x: auto; }
}
@media (max-width: 520px) {
  .header-inner, .container, .reading { width: min(calc(100% - 1.25rem), var(--wide)); }
  .brand-section { display: none; }
  .umbrella-nav a { padding-inline: 0.6rem; }
  .hero-actions .button { width: 100%; }
  .disclosure { display: block; padding: 0.7rem 0.8rem; font-size: 0.8rem; line-height: 1.55; }
  .disclosure strong { display: block; margin-bottom: 0.25rem; }
}

/* Petrichor共通ヘッダー: セクションをまたいでも同じメニュー操作にする。 */
.site-header .inner { position: relative; }
.menu-toggle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 2.75rem;
  padding: 0.45rem 0.7rem 0.45rem 0.85rem;
  color: var(--ink);
  background: #fff;
  border: 1px solid var(--line);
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
.menu-toggle[aria-expanded="true"] { color: var(--warm-dark); border-color: var(--warm-dark); background: var(--warm-soft); }
.menu-toggle-icon { display: grid; gap: 4px; width: 1.1rem; }
.menu-toggle-icon span { display: block; height: 2px; border-radius: 2px; background: currentColor; transition: transform 0.18s ease, opacity 0.18s ease; }
.menu-toggle[aria-expanded="true"] .menu-toggle-icon span:nth-child(1) { transform: translateY(6px) rotate(45deg); }
.menu-toggle[aria-expanded="true"] .menu-toggle-icon span:nth-child(2) { opacity: 0; }
.menu-toggle[aria-expanded="true"] .menu-toggle-icon span:nth-child(3) { transform: translateY(-6px) rotate(-45deg); }
.site-menu {
  position: absolute;
  top: calc(100% - 0.1rem);
  right: 0;
  z-index: 30;
  display: block;
  width: min(22rem, calc(100vw - 2rem));
  padding: 0.65rem;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  box-shadow: var(--shadow);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(-0.35rem);
  transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
}
.site-menu.is-open { opacity: 1; visibility: visible; pointer-events: auto; transform: translateY(0); }
.site-menu-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.35rem 0.55rem 0.6rem; color: var(--muted); font-family: var(--font-display); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
.site-menu-nav { display: grid; gap: 0.25rem; }
.site-menu-link { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.7rem 0.75rem; color: var(--ink); border: 1px solid transparent; border-radius: 4px; background: transparent; text-decoration: none; font-size: 0.88rem; font-weight: 700; }
.site-menu-link small { color: var(--muted); font-size: 0.72rem; font-weight: 500; }
.site-menu-link:hover, .site-menu-link:focus-visible, .site-menu-link.is-current { color: var(--warm-dark); border-color: var(--line); background: var(--warm-soft); }
.site-menu-link.is-current small { color: inherit; opacity: 0.8; }
.site-menu-divider { height: 1px; margin: 0.55rem 0; background: var(--line); }
@media (max-width: 620px) {
  .header-inner { align-items: center; flex-direction: row; padding: 0.7rem 0; }
  .site-menu { right: 0; width: min(22rem, calc(100vw - 1.25rem)); }
  .menu-toggle-label { display: none; }
  .menu-toggle { width: 2.75rem; justify-content: center; padding-inline: 0.7rem; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition-duration: 0.01ms !important; }
}
`;

function nav() {
  return `
    <a class="skip-link" href="#main">本文へ移動</a>
    <header class="site-header">
      <div class="header-inner inner">
        <a class="brand" href="${shoppingPath}" aria-label="Petrichor Shopping ホーム">
          <img class="brand-mark" src="/static/favicon.svg" alt="" width="28" height="28">
          <span class="brand-copy">
            <span class="brand-name">Petrichor</span>
            <span class="brand-section">Shopping Guide</span>
          </span>
        </a>
        <button class="menu-toggle" type="button" data-menu-toggle aria-label="メニュー" aria-expanded="false" aria-controls="site-menu">
          <span class="menu-toggle-label">メニュー</span>
          <span class="menu-toggle-icon" aria-hidden="true"><span></span><span></span><span></span></span>
        </button>
        <nav class="site-menu" id="site-menu" aria-label="サイトメニュー">
          <div class="site-menu-header"><span>サイトメニュー</span><span>Petrichor</span></div>
          <div class="site-menu-nav">
            <a class="site-menu-link is-current" href="${shoppingPath}" aria-current="page"><span>Shopping</span><small>買い物ガイド</small></a>
            <a class="site-menu-link" href="${aiGuidePath}"><span>AI解説</span><small>AIの使い方</small></a>
            <a class="site-menu-link" href="${learningPath}"><span>Learning</span><small>無料講座</small></a>
          </div>
          <div class="site-menu-divider"></div>
          <div class="site-menu-nav">
            <a class="site-menu-link" href="${recorderPath}"><span>AIレコーダー診断</span><small>1分で分かる</small></a>
          </div>
        </nav>
      </div>
    </header>
  `;
}

function disclosure({ hasAffiliateLink = false, hasRakutenButtons = false } = {}) {
  const label = hasAffiliateLink ? "広告・PR" : "広告・PR";
  const disclosureText = hasAffiliateLink
    ? "このページには楽天アフィリエイトの広告リンクがあります。リンク先で購入されると、運営者に報酬が入ることがあります。"
    : hasRakutenButtons
      ? "現在の楽天ボタンは広告リンクではなく、楽天市場の通常検索へ移動します。広告リンクを設定した場合は、この位置で明示します。"
      : "各ガイドには楽天アフィリエイトの広告リンクがあります。リンク先で購入されると、運営者に報酬が入ることがあります。";
  return `
    <aside class="disclosure" aria-label="広告・PRについて">
      <strong>${label}</strong>
      <span>${escapeHtml(disclosureText)}</span>
    </aside>
  `;
}

function footer() {
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="brand" href="${shoppingPath}">
              <img class="brand-mark" src="/static/favicon.svg" alt="" width="28" height="28">
              <span class="brand-name">Petrichor Shopping</span>
            </a>
            <p>仕事と勉強の道具を、困りごとから選べる買い物ガイドです。</p>
          </div>
          <nav class="footer-links" aria-label="フッターナビゲーション">
            <a href="${shoppingPath}">Shopping</a>
            <a href="${aiGuidePath}">AI解説</a>
            <a href="${learningPath}">Learning</a>
            <a href="${privacyPath}">プライバシー</a>
          </nav>
        </div>
        <p class="copyright">© ${new Date().getFullYear()} Petrichor. 価格と在庫は、移動先の商品ページでご確認ください。</p>
      </div>
    </footer>
  `;
}

function shell({ title, description, canonical, body, jsonLd, pageCss = "", pageScript = "" }) {
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${adsHeadTag("shopping")}<title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:site_name" content="Petrichor Shopping">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${pageOgImage(canonical) || "https://petrichot.com/static/shopping/shopping-ogp.jpg"}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#10287d">
  <style>${css}${pageCss}${MOTION_CSS}</style>
  <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll("<", "\\u003c")}</script>
</head>
<body>
  ${nav()}
  ${body}
  ${footer()}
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
  ${pageScript ? `<script>${pageScript}</script>` : ""}
  ${MOTION_SCRIPT}${ANALYTICS_TAG}</body>
</html>
`;
}

const hubCanonical = `${siteUrl}/shopping/`;
const articleCanonical = `${siteUrl}/shopping/carry-on-suitcase-1-3-nights/`;
const articleHasAffiliateLink = ["featured", "lightweight", "expandable"]
  .some((key) => linkFor(key).isAffiliate);
const recorderHasAffiliateLink = ["aiRecorder", "plaudNote", "plaudNotePin", "nottaMemo"]
  .some((key) => linkFor(key).isAffiliate);
const recorderPage = createAiRecorderPage({
  siteUrl,
  shoppingPath,
  aiGuidePath,
  learningPath,
  disclosureHtml: disclosure({
    hasAffiliateLink: recorderHasAffiliateLink,
    hasRakutenButtons: true
  }),
  ctas: {
    aiRecorder: cta("aiRecorder", "result_primary"),
    plaudNote: cta("plaudNote", "result_primary"),
    plaudNotePin: cta("plaudNotePin", "result_primary"),
    nottaMemo: cta("nottaMemo", "result_secondary")
  }
});

const hubBody = `
  <main id="main">
    <div class="container">
      ${disclosure()}
    </div>
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <p class="eyebrow">仕事と勉強の道具えらび</p>
          <h1>毎日の<wbr>「地味に不便」、<br>道具で<wbr>片づけませんか。</h1>
          <p class="hero-lead">会議のあとの議事録。何度も切り替えるウィンドウ。カバンの中の充電器3つ。よくある困りごとから、合う道具を選べます。買わなくても直せるときは、その方法も書いています。</p>
          <div class="hero-actions">
            <a class="button button-primary" href="#guides">困りごとから選ぶ <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div class="route-map" aria-label="よく見られる困りごと">
          <a class="route-card" href="${recorderPath}">
            <strong>議事録に時間を取られる</strong>
            <p>AIレコーダーで、録音から要約まで</p>
          </a>
          <a class="route-card" href="/shopping/mobile-monitor-check/">
            <strong>画面が狭くて作業が進まない</strong>
            <p>持ち運べる2枚目のモニター</p>
          </a>
          <a class="route-card" href="/shopping/usb-c-charger-watt-check/">
            <strong>充電器が多くてカバンが重い</strong>
            <p>PCもスマホも充電できる1台</p>
          </a>
        </div>
      </div>
    </section>

    ${guideShelf()}

    <section class="section section-soft">
      <div class="container">
        <div class="section-head">
          <div>
            <p class="eyebrow">会議が多い人へ</p>
            <h2>会議のあと、まだ議事録を書いていますか。</h2>
            <p class="section-intro">AIレコーダーは、録音を文字にして、要約まで作ってくれる道具です。会議中はメモより会話に集中できます。</p>
          </div>
          <a class="text-link" href="${recorderPath}">自分に合う1台を見る →</a>
        </div>
        <article class="feature">
          <figure class="editorial-figure feature-visual">
            <picture>
              <source type="image/avif" srcset="/static/shopping/ai-recorder-decision-640.avif 640w, /static/shopping/ai-recorder-decision-960.avif 960w, /static/shopping/ai-recorder-decision-1536.avif 1536w" sizes="(max-width: 760px) calc(100vw - 2rem), 1200px">
              <source type="image/webp" srcset="/static/shopping/ai-recorder-decision-640.webp 640w, /static/shopping/ai-recorder-decision-960.webp 960w, /static/shopping/ai-recorder-decision-1536.webp 1536w" sizes="(max-width: 760px) calc(100vw - 2rem), 1200px">
              <img class="editorial-image" src="/static/shopping/ai-recorder-decision-1536.webp" alt="録音、文字起こし、情報管理、費用確認から購入判断へ進む流れのイメージ図" width="1536" height="983" loading="lazy" decoding="async">
            </picture>
            <figcaption>録音から文字起こし、要約までの流れ（イメージ図）</figcaption>
          </figure>
          <div class="feature-copy">
            <h3>通話も録りたい？　手ぶらで録りたい？</h3>
            <p>使い方で選ぶ機種が変わります。5つの質問に答えると、合う1台が分かります。毎月の料金まで入れた、3年間の合計も計算できます。</p>
            <div class="hero-actions">
              <a class="button button-primary" href="${recorderPath}">AIレコーダーを1分診断 <span aria-hidden="true">→</span></a>
            </div>
          </div>
          <aside class="decision-panel" aria-label="AIレコーダーが向く人">
            <span>こんな人に</span>
            <strong>1つでも当てはまるなら、試す価値があります。</strong>
            <ol>
              <li>週に何度も会議がある</li>
              <li>メモを取ると話に集中できない</li>
              <li>電話の内容も残しておきたい</li>
              <li>録音を聞き返す時間がない</li>
            </ol>
          </aside>
        </article>
      </div>
    </section>

    <section class="section section-soft">
      <div class="container">
        <h2>このサイトの決めごと</h2>
        <div class="principles" style="margin-top:1.5rem">
          <article class="principle">
            <h3>弱点も書きます</h3>
            <p>良いところだけ並べると、届いてからがっかりします。どのタイプにも、気をつけることを1つ以上書いています。</p>
          </article>
          <article class="principle">
            <h3>使ったふりはしません</h3>
            <p>実際に使っていない商品を、使った感想のように書くことはありません。公式情報と仕様をもとにしています。</p>
          </article>
          <article class="principle">
            <h3>買わずに済むなら、そう書きます</h3>
            <p>設定を変えるだけで直ることもあります。お金をかける前に試せることは、先に書いています。</p>
          </article>
        </div>
        <p style="margin-top:2rem">道具がそろったら、使い方も。<a class="text-link" href="${aiGuidePath}">AIの使い方の記事</a>と、<a class="text-link" href="${learningPath}">登録なしで受けられる無料講座</a>もあります。</p>
      </div>
    </section>
  </main>
`;

const hubJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Petrichor Shopping",
    url: hubCanonical,
    description: "仕事と勉強の道具を、困りごとから選べる買い物ガイド。"
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Petrichor", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Shopping", item: hubCanonical }
    ]
  }
];

const articleBody = `
  <main id="main">
    <div class="container">
      <nav class="crumbs" aria-label="パンくず">
        <ol>
          <li><a href="${aiGuidePath}">Petrichor</a></li>
          <li><a href="${shoppingPath}">Shopping</a></li>
          <li aria-current="page">1〜3泊向けスーツケース</li>
        </ol>
      </nav>
      ${disclosure({ hasAffiliateLink: articleHasAffiliateLink, hasRakutenButtons: true })}
    </div>

    <header class="hero article-hero">
      <div class="container hero-grid">
        <div>
          <p class="eyebrow">1〜3泊の旅行・出張に</p>
          <h1>預けずに乗って、<br>着いたら<wbr>すぐ街へ。</h1>
          <p class="hero-lead">機内に持ち込めるスーツケースなら、到着後に荷物が出てくるのを待たなくて済みます。預けた荷物が届かない心配もありません。1〜3泊に合う大きさのものを、使い方別に3タイプから選べます。</p>
          <div class="hero-actions">
            <a class="button button-primary" href="#types">合うタイプを見る <span aria-hidden="true">↓</span></a>
            <a class="button button-secondary" href="#steps">注文前に見るところ</a>
          </div>
        </div>
        <div class="route-map" aria-label="使い方から選ぶ">
          <a class="route-card" href="#types">
            <strong>移動中もPCを使う</strong>
            <p>前が開くフロントオープン</p>
          </a>
          <a class="route-card" href="#types">
            <strong>階段や乗り換えが多い</strong>
            <p>とにかく軽いタイプ</p>
          </a>
          <a class="route-card" href="#types">
            <strong>帰りにお土産が増える</strong>
            <p>広げられる拡張機能付き</p>
          </a>
        </div>
      </div>
    </header>

    <article class="article-body">
      <div class="container">
        <h2 id="types">使い方で選ぶ、3つのタイプ</h2>
        <div class="type-grid">
          <article class="type-card featured-type">
            <span class="tag">移動中もPCを使うなら</span>
            <h3>フロントオープン＋ストッパー</h3>
            <p>前のポケットを開けるだけで、PCや書類をさっと出せます。新幹線の席や保安検査の前で、床にスーツケースを広げなくて済みます。ストッパー付きなら、電車で転がっていく心配も減ります。</p>
            <p><strong>気をつけること：</strong>仕組みが増えるぶん、重くなりやすいタイプです。</p>
            ${cta("featured")}
          </article>
          <article class="type-card">
            <span class="tag">階段や乗り換えが多いなら</span>
            <h3>軽量スタンダード</h3>
            <p>駅の階段で持ち上げるとき、軽さの差はそのまま体の楽さになります。本体が軽ければ、重さの制限の中で荷物も多めに入れられます。</p>
            <p><strong>気をつけること：</strong>軽さだけで選ばず、持ち手とキャスターの作りも写真で見てください。</p>
            ${cta("lightweight")}
          </article>
          <article class="type-card">
            <span class="tag">帰りに荷物が増えるなら</span>
            <h3>拡張機能付き</h3>
            <p>行きはすっきり、帰りはファスナーを開いて広げる。お土産のために紙袋を増やさなくて済みます。</p>
            <p><strong>気をつけること：</strong>広げた状態では、機内に持ち込める大きさを超えることがあります。帰りは預ける前提で考えると安心です。</p>
            ${cta("expandable")}
          </article>
        </div>
      </div>

      <div class="reading">
        <div class="lead-box">
          <strong>迷ったら：</strong>
          出張でPCを持ち歩く人はフロントオープン、旅行が中心の人は軽量タイプ。どちらも、乗る航空会社の大きさと重さの制限に入るかを見てから注文してください。
        </div>

        <h2 id="why-check">「機内持ち込み対応」でも、持ち込めないことがある</h2>
        <p>持ち込める大きさと重さは、航空会社、路線、機材、運賃種別などで変わります。商品名に「対応」と書いてあっても、すべての便に当てはまるわけではありません。乗る便が決まっていれば、航空会社のサイトで上限を見て、商品ページの外寸と比べます。</p>
        <figure class="editorial-figure article-visual">
          <picture>
            <source type="image/avif" srcset="/static/shopping/carry-on-measurement-guide-640.avif 640w, /static/shopping/carry-on-measurement-guide-960.avif 960w, /static/shopping/carry-on-measurement-guide-1200.avif 1200w" sizes="(max-width: 760px) calc(100vw - 2rem), 760px">
            <source type="image/webp" srcset="/static/shopping/carry-on-measurement-guide-640.webp 640w, /static/shopping/carry-on-measurement-guide-960.webp 960w, /static/shopping/carry-on-measurement-guide-1200.webp 1200w" sizes="(max-width: 760px) calc(100vw - 2rem), 760px">
            <img class="editorial-image" src="/static/shopping/carry-on-measurement-guide-1200.webp" alt="一般的なスーツケースの外寸測定位置と、通常時・拡張時を分けて確認する方法のイメージ図" width="1200" height="800" loading="lazy" decoding="async">
          </picture>
          <figcaption>外寸は、キャスターと持ち手を含めた大きさで見ます。拡張できるものは、広げたときの大きさも確かめてください（イメージ図）。</figcaption>
        </figure>

        <h2 id="axes">商品ページで見るのは、この4つ</h2>
        <h3>1. 外寸</h3>
        <p>キャスターと持ち手を含めた大きさかどうかを見ます。本体だけの寸法が書かれている商品もあります。</p>
        <h3>2. 本体の重さ</h3>
        <p>機内に持ち込む荷物には、重さの上限もあります。本体が軽いほど、中に入れられる量が増えます。</p>
        <h3>3. 開き方</h3>
        <p>前から開くタイプは、移動中の出し入れが楽です。PCが入る大きさかどうか、ポケットの寸法も確かめます。</p>
        <h3>4. ストッパーと拡張</h3>
        <p>電車によく乗るならストッパー、帰りに荷物が増えるなら拡張機能。両方付いたものは重くなりやすいので、使わない機能は外して選びます。</p>

        <h2 id="steps">注文する前に見るところ</h2>
        <ol class="checklist">
          <li>乗る航空会社のサイトで、大きさ、重さ、個数の上限を見る。</li>
          <li>商品ページの外寸が、キャスターと持ち手を含むか確かめる。</li>
          <li>PCを入れるなら、前ポケットの寸法と比べる。</li>
          <li>届く日、返品の条件、保証の期間を見る。</li>
        </ol>

        <h2 id="candidates">楽天市場で候補を探す</h2>
        <p>出張でも旅行でも使うなら、前から開いてストッパーも付いたタイプが使いやすい組み合わせです。</p>
        ${cta("featured")}

        <section class="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">よくある質問</h2>
          <details>
            <summary>「機内持ち込み対応」なら、どの便でも持ち込めますか？</summary>
            <p>いいえ。航空会社、路線、機材、運賃種別などで上限が変わります。乗る便の条件を、航空会社のサイトで確かめてください。</p>
          </details>
          <details>
            <summary>拡張機能を使っても機内持ち込みできますか？</summary>
            <p>広げると外寸が大きくなるので、上限を超えることがあります。機内に持ち込むときは、広げずに使うのが安全です。</p>
          </details>
          <details>
            <summary>このページの商品は実際に使って比較していますか？</summary>
            <p>いいえ。実際に使ったレビューではありません。仕様と、航空会社ごとに条件が違うという前提をもとに、選び方をまとめています。</p>
          </details>
        </section>
      </div>
    </article>
  </main>
`;

const faqEntities = [
  {
    "@type": "Question",
    name: "「機内持ち込み対応」なら、どの便でも持ち込めますか？",
    acceptedAnswer: {
      "@type": "Answer",
      text: "いいえ。航空会社、路線、機材、運賃種別などで上限が変わります。乗る便の条件を、航空会社のサイトで確かめてください。"
    }
  },
  {
    "@type": "Question",
    name: "拡張機能を使っても機内持ち込みできますか？",
    acceptedAnswer: {
      "@type": "Answer",
      text: "広げると外寸が大きくなるので、上限を超えることがあります。機内に持ち込むときは、広げずに使うのが安全です。"
    }
  },
  {
    "@type": "Question",
    name: "このページの商品は実際に使って比較していますか？",
    acceptedAnswer: {
      "@type": "Answer",
      text: "いいえ。実際に使ったレビューではありません。仕様と、航空会社ごとに条件が違うという前提をもとに、選び方をまとめています。"
    }
  }
];

const articleJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: "1〜3泊向け機内持ち込み対応スーツケースの選び方",
    description: "1〜3泊の旅行と出張に合う機内持ち込みスーツケースを、使い方別に3タイプから選べるガイド。",
    mainEntityOfPage: articleCanonical,
    author: { "@type": "Organization", name: "Petrichor" },
    publisher: { "@type": "Organization", name: "Petrichor", url: siteUrl },
    isPartOf: { "@type": "WebSite", name: "Petrichor Shopping", url: hubCanonical }
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Petrichor", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Shopping", item: hubCanonical },
      { "@type": "ListItem", position: 3, name: "1〜3泊向けスーツケース", item: articleCanonical }
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqEntities
  }
];

const hubHtml = shell({
  title: "Petrichor Shopping｜困りごとから選ぶ、仕事と勉強の道具",
  description: "議事録、狭い画面、重い充電器。仕事と勉強の困りごとから、AIレコーダー、モニター、マイク、充電器などの合うタイプを選べる買い物ガイドです。",
  canonical: hubCanonical,
  body: hubBody,
  jsonLd: hubJsonLd,
  pageCss: shelfCss
});

const articleHtml = shell({
  title: "1〜3泊向け機内持ち込み対応スーツケースの選び方｜Petrichor Shopping",
  description: "預けずに乗って、着いたらすぐ動ける。1〜3泊に合う機内持ち込みスーツケースを、フロントオープン、軽量、拡張の3タイプから選べます。持ち込めないケースと、注文前の確認も。",
  canonical: articleCanonical,
  body: articleBody,
  jsonLd: articleJsonLd
});

const recorderHtml = shell({
  title: recorderPage.title,
  description: recorderPage.description,
  canonical: recorderPage.canonical,
  body: recorderPage.body,
  jsonLd: recorderPage.jsonLd,
  pageCss: recorderPageCss,
  pageScript: recorderPageScript
});

const articleOutput = path.join(outputRoot, "carry-on-suitcase-1-3-nights");
const recorderOutput = path.join(outputRoot, "ai-recorder-cost-check");
await rm(staticOutput, { recursive: true, force: true });
await mkdir(path.dirname(staticOutput), { recursive: true });
await cp(staticSource, staticOutput, { recursive: true });
await mkdir(outputRoot, { recursive: true });
await mkdir(articleOutput, { recursive: true });
await mkdir(recorderOutput, { recursive: true });
await writeFile(path.join(outputRoot, "index.html"), hubHtml, "utf8");
await writeFile(path.join(articleOutput, "index.html"), articleHtml, "utf8");
await writeFile(path.join(recorderOutput, "index.html"), recorderHtml, "utf8");

for (const g of activeGuides) {
  const page = createGuidePage(g, {
    siteUrl,
    cta,
    disclosureHtml: disclosure({ hasAffiliateLink: guideLinkKeys(g).some((key) => linkFor(key).isAffiliate), hasRakutenButtons: true })
  });
  const dir = path.join(outputRoot, g.slug);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "index.html"), shell({ ...page, pageCss: guideCss, pageScript: page.script }), "utf8");
}

// robots.txt が /shopping/sitemap.xml を指しているので、必ずここで生成する。
// 記事を追加したらこの配列に足すこと(足し忘れは check.mjs が検出する)。
// lastmod は中身を直した日。ビルドした日にすると、毎回「更新した」と伝えることになる。
const CONTENT_UPDATED = { default: "2026-12-23", recorder: "2026-12-25" };
const sitemapEntries = [
  { loc: hubCanonical, priority: "0.9", lastmod: CONTENT_UPDATED.default },
  { loc: recorderPage.canonical, priority: "0.9", lastmod: CONTENT_UPDATED.recorder },
  { loc: articleCanonical, priority: "0.8", lastmod: CONTENT_UPDATED.default },
  ...activeGuides.map((g) => ({ loc: siteUrl + guidePath(g), priority: "0.8", lastmod: g.updated || CONTENT_UPDATED.default }))
];
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries
  .map(
    (e) => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <priority>${e.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;
await writeFile(path.join(outputRoot, "sitemap.xml"), sitemapXml, "utf8");

console.log("Petrichor Shopping built:");
console.log(`- ${path.join(outputRoot, "index.html")}`);
console.log(`- ${path.join(recorderOutput, "index.html")}`);
console.log(`- ${path.join(articleOutput, "index.html")}`);
console.log(`- ${path.join(outputRoot, "sitemap.xml")} (${sitemapEntries.length} URLs)`);
