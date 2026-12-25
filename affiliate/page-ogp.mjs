// 記事以外(と、ラーニング・Shopping)のページごとのOGP画像の置き場所を決める。3サイト共通。
// 画像は node affiliate/ogp.mjs --pages が作り、affiliate/static/ogp/page/ に入る。
// 無いページは null を返すので、呼び出し側は今までの共通画像を使う。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PAGE_OGP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "static", "ogp", "page");

export function pageOgKey(url) {
  const p = new URL(url, "https://petrichot.com").pathname.replace(/^\/|\/$/g, "");
  return p ? p.replaceAll("/", "--") : "top";
}

export function pageOgImage(url) {
  const file = `${pageOgKey(url)}.jpg`;
  return fs.existsSync(path.join(PAGE_OGP_DIR, file)) ? `https://petrichot.com/static/ogp/page/${file}` : null;
}
