// 3サイト共通の「動き」。CSSとスクリプトを1か所にまとめ、質感をそろえる。
//
// 設計上の判断:
// - 動くのは「触った」「スクロールした」「開いた」ときだけ。勝手に動き続けるものは置かない
//   (読む邪魔になり、電池も減る)。跳ねる・光る・紙吹雪のような演出は使わない。
// - OSで「視差効果を減らす」を選んでいる人には、いっさい出さない。
// - JSが動かなくても内容はすべて読める。隠すのはJSが準備できてから、画面より下の要素だけ。
// - 広告リンクのHTMLには触れない。A8・楽天のaタグに属性やclassを足すのは規約上避け、
//   反応はCSSだけで付ける。楽天の枠(.rakuten-link-block)と表示領域は出現演出からも外す。

const CARD = ":is(.article-card, .learning-course-card, .path-card, .principle)";
const BUTTON = ":is(.aff-btn, .hero-btn, .learning-button, .button, .pager-btn, .pager-num, .menu-toggle, .sd-opt, .qz-opt, .path-cta > a, .chip-tag, .nav-cat)";

export const MOTION_CSS = `
@media (prefers-reduced-motion: no-preference) {
  :root { --ez: cubic-bezier(0.22, 1, 0.36, 1); }

  /* ページの切り替わり。ヘッダーは残し、中身だけを静かに入れ替える */
  @view-transition { navigation: auto; }
  .site-header { view-transition-name: site-header; }
  ::view-transition-old(root) { animation: mo-out 0.16s ease both; }
  ::view-transition-new(root) { animation: mo-in 0.36s var(--ez) both; }
  @keyframes mo-out { to { opacity: 0; } }
  @keyframes mo-in { from { opacity: 0; translate: 0 10px; } }

  /* カード: 指した場所へわずかに傾き、光がついてくる */
  ${CARD} {
    position: relative;
    transform: perspective(1000px) rotateX(calc(var(--py, 0) * -2.6deg)) rotateY(calc(var(--px, 0) * 3.2deg)) translateY(var(--lift, 0));
    transition: transform 0.5s var(--ez), scale 0.3s var(--ez), box-shadow 0.4s var(--ez), border-color 0.25s ease;
  }
  .is-live:is(${CARD}) { --lift: -4px; transition-duration: 0.18s, 0.3s, 0.4s, 0.25s; }
  ${CARD}::after {
    content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
    border-radius: inherit; opacity: 0; transition: opacity 0.35s ease;
    background: radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--glow, var(--accent, #1a5ce5)) 13%, transparent), transparent 72%);
  }
  .is-live:is(${CARD})::after { opacity: 1; }

  .learning-course-card { --glow: var(--edu); }

  /* 記事の絵: 枠の中で、絵だけが少し奥で動く */
  .eyecatch-img { scale: 1.06; transition: translate 0.7s var(--ez), scale 0.7s var(--ez); translate: calc(var(--px, 0) * -1.6%) calc(var(--py, 0) * -1.6%); }
  .is-live .eyecatch-img { scale: 1.09; }

  /* 記事の絵柄: 図形ごとに動く量を変え、奥行きを出す */
  .eyecatch-svg > * { transition: translate 0.6s var(--ez); }
  .eyecatch-svg > :nth-child(3n+2) { translate: calc(var(--px, 0) * -7px) calc(var(--py, 0) * -4px); }
  .eyecatch-svg > :nth-child(3n+3) { translate: calc(var(--px, 0) * 12px) calc(var(--py, 0) * 7px); }
  .eyecatch-svg > :nth-child(3n+4) { translate: calc(var(--px, 0) * 20px) calc(var(--py, 0) * 11px); }
  @media (hover: none) {
    @supports (animation-timeline: view()) {
      .eyecatch-svg > :nth-child(n+2) { animation: mo-depth linear both; animation-timeline: view(); }
      .eyecatch-svg > :nth-child(3n+2) { --d: 7px; }
      .eyecatch-svg > :nth-child(3n+3) { --d: -14px; }
      .eyecatch-svg > :nth-child(3n+4) { --d: 22px; }
    }
  }
  @keyframes mo-depth { from { translate: var(--d) 0; } to { translate: calc(var(--d) * -1) 0; } }

  /* ボタン: 押した瞬間に沈み、離すと戻る */
  ${BUTTON} {
    translate: var(--tx, 0) var(--ty, 0);
    transition: transform 0.4s var(--ez), translate 0.35s var(--ez), scale 0.35s var(--ez), box-shadow 0.4s var(--ez), background-size 0.45s var(--ez), background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, filter 0.25s ease;
  }
  :is(${BUTTON}, .related a, .tool-card-link, .route-card, .journey-steps a, .site-menu-link, .answer-option):active { scale: 0.975; transition-duration: 0.09s; }
  :is(${CARD}):has(> a:active) { scale: 0.985; }
  .aff-btn::after { transition: transform 0.4s var(--ez); }
  .aff-btn:hover::after { transform: translateX(6px); }

  /* 枠だけのボタン: 色が左から満ちる */
  :is(.hero-btn, .path-cta > a) {
    background-image: linear-gradient(var(--fill, var(--accent)), var(--fill, var(--accent)));
    background-repeat: no-repeat; background-size: 0% 100%;
  }
  .hero-band .hero-btn { --fill: #fff; }
  .path-cta > a { --fill: var(--edu); }
  :is(.hero-btn, .path-cta > a):is(:hover, :focus-visible) { background-color: transparent; background-size: 100% 100%; }

  /* 一覧・導線 */
  .related a, .route-card, .journey-steps a, .tool-card-link, .answer-option, .site-menu-link {
    transition: transform 0.45s var(--ez), translate 0.45s var(--ez), scale 0.35s var(--ez), box-shadow 0.45s var(--ez), background 0.3s ease, border-color 0.25s ease, color 0.25s ease;
  }
  .route-card:is(:hover, :focus-visible) { translate: 0 -4px; }
  .related a:is(:hover, :focus-visible) { transform: translateX(6px); }
  .journey-steps a > * { transition: translate 0.45s var(--ez); }
  .journey-steps a:is(:hover, :focus-visible) > :not(.journey-no) { translate: 0 -5px; }
  .tool-card-go { transition: translate 0.45s var(--ez); }
  .tool-card-link:is(:hover, :focus-visible) .tool-card-go { translate: 6px 0; }
  .site-menu-link:is(:hover, :focus-visible) { transform: translateX(3px); }
  .brand-mark { transition: rotate 0.7s var(--ez), scale 0.7s var(--ez); }
  .brand:is(:hover, :focus-visible) .brand-mark { rotate: 90deg; scale: 1.08; }
  tbody tr { transition: background-color 0.25s ease; }
  tbody tr:hover { background-color: color-mix(in srgb, var(--accent, #1a5ce5) 6%, transparent); }

  /* メニュー: 開くと項目が順に出る */
  .site-menu { transition: opacity 0.2s ease, transform 0.35s var(--ez), visibility 0.2s ease; transform-origin: 100% 0; }
  .site-menu:not(.is-open) { transform: translateY(-0.4rem) scale(0.98); }
  .site-menu.is-open .site-menu-link { animation: mo-item 0.42s var(--ez) backwards; }
  .site-menu.is-open .site-menu-link:nth-child(2) { animation-delay: 0.04s; }
  .site-menu.is-open .site-menu-link:nth-child(3) { animation-delay: 0.08s; }
  .site-menu.is-open .site-menu-link:nth-child(n+4) { animation-delay: 0.12s; }
  @keyframes mo-item { from { opacity: 0; translate: 0 8px; } }

  /* 診断: 質問と結果が切り替わるとき */
  .sd-step, .sd-card { animation: mo-item 0.5s var(--ez) backwards; }
  .sd-card:nth-of-type(n+2) { animation-delay: 0.08s; }

  .result-panel, #article-grid-search .article-card { animation: mo-item 0.5s var(--ez) backwards; }
  #article-grid-search .article-card:nth-child(2) { animation-delay: 0.05s; }
  #article-grid-search .article-card:nth-child(n+3) { animation-delay: 0.1s; }
  .answer-option input:checked + span { animation: mo-pick 0.4s var(--ez); }
  @keyframes mo-pick { 0% { scale: 0.96; } }

  /* 最初の表示: 見出しから順に立ち上がる */
  :is(.hero-band .hero, .learning-hero > div, .hero-grid > div) > * { animation: mo-rise 0.8s var(--ez) backwards; }
  :is(.hero-band .hero, .learning-hero > div, .hero-grid > div) > :nth-child(2) { animation-delay: 0.06s; }
  :is(.hero-band .hero, .learning-hero > div, .hero-grid > div) > :nth-child(3) { animation-delay: 0.12s; }
  :is(.hero-band .hero, .learning-hero > div, .hero-grid > div) > :nth-child(n+4) { animation-delay: 0.18s; }
  .learning-hero > .learning-course-card { animation: mo-rise 0.9s 0.2s var(--ez) backwards; }
  @keyframes mo-rise { from { opacity: 0; translate: 0 26px; } }
  .eyecatch-hero > * { animation: mo-settle 1.3s var(--ez) backwards; }
  @keyframes mo-settle { from { scale: 1.2; } }

  /* 記事カードの絵が、開いた記事の絵へそのまま広がる */
  .eyecatch-hero { view-transition-name: thumb; }
  ::view-transition-group(thumb) { animation-duration: 0.55s; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  ::view-transition-old(thumb), ::view-transition-new(thumb) { height: 100%; object-fit: cover; }

  /* 下へ読むときはヘッダーをしまい、戻るとすぐ出す */
  .site-header { transition: translate 0.45s var(--ez); }
  .site-header.mo-up { translate: 0 -101%; }

  /* トップの色面は、スクロールすると奥へ沈む */
  @supports (animation-timeline: view()) {
    .hero-band > .hero { animation: mo-sink linear both; animation-timeline: view(); animation-range: exit 0% exit 100%; }
    @keyframes mo-sink { to { opacity: 0.25; translate: 0 90px; } }
  }

  /* 本文: 太字に薄いマーカー、リンクは触ると色が流れる */
  article :is(p, li) strong {
    background: linear-gradient(transparent 66%, color-mix(in srgb, var(--accent, #1a5ce5) 17%, transparent) 66%) no-repeat 0 0 / 100% 100%;
  }
  :is(article p, article li, .sources) a:not([class]) {
    background: linear-gradient(color-mix(in srgb, var(--accent, #1a5ce5) 13%, transparent) 0 0) no-repeat 0 0 / 0% 100%;
    transition: background-size 0.45s var(--ez), color 0.25s ease;
  }
  :is(article p, article li, .sources) a:not([class]):is(:hover, :focus-visible) { background-size: 100% 100%; }

  .nav-cat { position: relative; }
  .nav-cat::after {
    content: ""; position: absolute; left: 0.7rem; right: 0.7rem; bottom: 0; height: 2px; background: var(--accent);
    transform: scaleX(0); transform-origin: 100% 50%; transition: transform 0.45s var(--ez);
  }
  .nav-cat:is(:hover, :focus-visible)::after { transform: scaleX(1); transform-origin: 0 50%; }

  /* スクロールで現れる要素(画面より下にあるものだけ、JSが付ける) */
  .mo-wait { opacity: 0; }

  /* 記事の読み進み */
  .mo-progress {
    position: fixed; inset: 0 0 auto; height: 3px; z-index: 40; pointer-events: none;
    background: var(--accent, #1a5ce5); transform: scaleX(var(--p, 0)); transform-origin: 0 50%;
  }

  /* トップの立体図 */
  .hero-band { position: relative; overflow: hidden; }
  .hero-band > .hero { position: relative; z-index: 1; }
  .mo-space {
    position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
    -webkit-mask-image: linear-gradient(90deg, transparent 54%, #000 76%);
    mask-image: linear-gradient(90deg, transparent 54%, #000 76%);
  }
  .learning-hero { position: relative; overflow: hidden; }
  .learning-hero > :not(.mo-space) { position: relative; z-index: 1; }
  .learning-hero > .mo-space { -webkit-mask-image: linear-gradient(135deg, transparent 58%, #000 74%); mask-image: linear-gradient(135deg, transparent 58%, #000 74%); }
  @media (max-width: 760px) {
    .learning-hero > .mo-space { display: none; }
    .hero-band > .mo-space { opacity: 0.42; -webkit-mask-image: linear-gradient(200deg, #000, transparent 72%); mask-image: linear-gradient(200deg, #000, transparent 72%); }
  }

  /* Shoppingの方眼も、同じように奥で動く */
  .hero::before { transition: background-position 0.7s var(--ez); background-position: calc(var(--px, 0) * 10px) calc(var(--py, 0) * 10px); }
}
@media print { .mo-wait { opacity: 1 !important; } .mo-progress, .mo-space { display: none !important; } }
`;

function motionClient() {
  if (!window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  const LIVE = ".article-card, .learning-course-card, .path-card, .principle, .eyecatch-hero, .hero";

  // iOSで :active を効かせるための空の受け口
  document.addEventListener("touchstart", () => {}, { passive: true });

  // --- 触った場所をCSSへ渡す(後から追加されたカードにも効くよう、まとめて受ける) ---
  const PULL = ".hero-btn, .learning-button, .button";
  let live = null, last = null, queued = false, pulled = null;
  // ボタンがわずかに指先へ寄る。広告リンクには触れない
  const pull = (t, e) => {
    let b = t && t.closest(PULL);
    if (b && (b.closest(".rakuten-link-block") || /sponsored/.test(b.rel || ""))) b = null;
    if (pulled && pulled !== b) { pulled.style.removeProperty("--tx"); pulled.style.removeProperty("--ty"); }
    pulled = b;
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--tx", ((e.clientX - r.left - r.width / 2) * 0.09).toFixed(1) + "px");
    b.style.setProperty("--ty", ((e.clientY - r.top - r.height / 2) * 0.16).toFixed(1) + "px");
  };
  const release = () => {
    if (!live) return;
    live.classList.remove("is-live");
    live.style.setProperty("--px", 0);
    live.style.setProperty("--py", 0);
    live = null;
  };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    last = e;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const el = last.target.closest ? last.target.closest(LIVE) : null;
      pull(last.target.closest ? last.target : null, last);
      if (el !== live) { release(); live = el; if (el) el.classList.add("is-live"); }
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = last.clientX - r.left, y = last.clientY - r.top;
      el.style.setProperty("--mx", x + "px");
      el.style.setProperty("--my", y + "px");
      el.style.setProperty("--px", ((x / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", ((y / r.height) * 2 - 1).toFixed(3));
    });
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { release(); pull(null); });

  // --- 一覧の絵と記事の絵をつなぐ(対応ブラウザのみ。未対応なら普通に開く) ---
  const link = (url, vt) => {
    if (!url || !vt) return;
    const path = new URL(url).pathname;
    const a = [...document.querySelectorAll("a.card-link")].find((x) => x.pathname === path);
    const pic = a && a.querySelector(".card-eyecatch");
    if (!pic) return;
    pic.style.viewTransitionName = "thumb";
    const clear = () => { pic.style.viewTransitionName = ""; };
    vt.finished.then(clear, clear);
  };
  addEventListener("pageswap", (e) => link(e.activation && e.activation.entry && e.activation.entry.url, e.viewTransition));
  addEventListener("pagereveal", (e) => {
    const from = window.navigation && navigation.activation && navigation.activation.from;
    link(from && from.url, e.viewTransition);
  });

  // --- ヘッダーの出し入れ ---
  const head = document.querySelector(".site-header");
  if (head && getComputedStyle(head).position === "sticky") {
    let y0 = scrollY;
    addEventListener("scroll", () => {
      const y = scrollY, d = y - y0;
      if (Math.abs(d) < 8) return;
      y0 = y;
      head.classList.toggle("mo-up", d > 0 && y > 320 && !head.querySelector(".is-open") && !head.contains(document.activeElement));
    }, { passive: true });
    head.addEventListener("focusin", () => head.classList.remove("mo-up"));
  }

  // --- 記事数を数え上げる ---
  const count = document.querySelector(".hero-band .hero-count");
  const num = count && count.textContent.match(/^\s*(\d+)/);
  if (num) {
    const text = count.textContent, end = +num[1], t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 1100));
      count.textContent = k < 1 ? text.replace(num[1], Math.round(end * (1 - Math.pow(1 - k, 4)))) : text;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // --- スクロールで現れる ---
  if ("IntersectionObserver" in window && Element.prototype.animate) {
    const targets = document.querySelectorAll(
      "article > ul, article > ol, .article-card, .journey-head, .journey-steps li, .tools-deck > li, article h2, figure.diagram, .table-wrap, .path-cta, .related li, .learning-articles-head, .section-head, .feature, .path-card, .principle, .cross-link, .cs-item, .play, .grow, .cards-promo, .zk-item");
    const go = (el, frames, delay, duration) => el.animate(frames, { duration: duration || 700, delay, easing: EASE, fill: "backwards" });
    const RISE = [{ opacity: 0, translate: "0 22px" }, { opacity: 1, translate: "0 0" }];
    // 要素の種類ごとに、中身の出し方を変える
    const enter = (el, delay) => {
      if (el.matches("article h2")) {
        go(el, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], delay, 900);
      } else if (el.matches("article > ul, article > ol")) {
        [...el.children].forEach((li, i) => go(li, [{ opacity: 0, translate: "-14px 0" }, { opacity: 1, translate: "0 0" }], Math.min(i, 8) * 70));
      } else if (el.matches(".table-wrap")) {
        go(el, [{ opacity: 0 }, { opacity: 1 }], 0, 300);
        el.querySelectorAll("tr").forEach((tr, i) => go(tr, RISE, Math.min(i, 9) * 60));
      } else if (el.matches("figure.diagram")) {
        go(el, RISE, delay);
        const parts = [...el.querySelectorAll("line, path, rect, circle, text, polyline")].filter((n) => !n.closest("defs, marker"));
        const gap = Math.min(60, 1100 / Math.max(1, parts.length));
        parts.forEach((n, i) => {
          const at = 150 + i * gap;
          const stroke = /^(line|path|polyline)$/.test(n.tagName) && getComputedStyle(n).fill === "none" || n.tagName === "line";
          if (stroke && getComputedStyle(n).strokeDasharray === "none" && n.getTotalLength) {
            const L = n.getTotalLength();
            if (L > 0) { go(n, [{ opacity: 0, strokeDasharray: L + " " + L, strokeDashoffset: L }, { opacity: 1, offset: 0.1 }, { opacity: 1, strokeDasharray: L + " " + L, strokeDashoffset: 0 }], at, 800); return; }
          }
          go(n, [{ opacity: 0 }, { opacity: 1 }], at, 500);
        });
      } else {
        go(el, RISE, delay, 750);
        const pic = el.querySelector(".card-eyecatch > *");
        if (pic) go(pic, [{ scale: 1.25 }, {}], delay, 1300);
      }
    };
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const en of entries) {
        if (!en.isIntersecting && en.boundingClientRect.top > 0) continue;
        io.unobserve(en.target);
        en.target.classList.remove("mo-wait");
        if (en.isIntersecting) enter(en.target, Math.min(n++, 4) * 70);
      }
    }, { rootMargin: "0px 0px -6% 0px" });
    const h = innerHeight;
    // 位置の読み取りを先に済ませ、書き込みと混ぜない
    const below = [...targets].filter((el) => !el.closest(".rakuten-link-block") && el.getBoundingClientRect().top > h);
    for (const el of below) { el.classList.add("mo-wait"); io.observe(el); }

    // 太字のマーカーは、読むあたりに来たときに引く
    const pen = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        pen.unobserve(en.target);
        en.target.animate([{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], { duration: 900, delay: 120, easing: EASE, fill: "backwards" });
      }
    }, { rootMargin: "0px 0px -14% 0px" });
    document.querySelectorAll("article p strong, article li strong").forEach((el) => pen.observe(el));
  }

  // --- 記事の読み進み ---
  const body = document.querySelector("main article");
  if (body && body.offsetHeight > innerHeight * 1.5 && document.querySelector(".article-meta")) {
    const bar = document.createElement("div");
    bar.className = "mo-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    let wait = false;
    const draw = () => {
      wait = false;
      const r = body.getBoundingClientRect();
      bar.style.setProperty("--p", Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))).toFixed(4));
    };
    addEventListener("scroll", () => { if (!wait) { wait = true; requestAnimationFrame(draw); } }, { passive: true });
    draw();
  }

  // --- 立体図: 床の方眼と箱を、指した位置に合わせた視点から描く ---
  // 箱は近づくと伸び、床は押したところから波が広がる。動きが収まれば描画も止める。
  const scene = (host, o) => {
    const cv = document.createElement("canvas");
    cv.className = "mo-space";
    cv.setAttribute("aria-hidden", "true");
    const g = cv.getContext("2d");
    if (!g) return;
    host.prepend(cv);
    let W = 0, H = 0, raf = 0, waves = [], px = -1e4, py = 0;
    const cam = { x: -1.5, y: 0.7, k: 0 }, aim = { x: 0, y: 0, k: 1 };
    // [左右, 奥行き, 幅, 奥行きの長さ, 高さ] を奥から順に
    const boxes = o.boxes.map((b) => ({ b, up: 0 })).sort((a, b) => b.b[1] - a.b[1]);
    const focal = () => Math.max(H, 380) * 1.15;
    const cx = () => W * (W > 760 ? o.cx : 0.62);
    const eye = () => 1.55 - cam.y * 0.5;
    const at = (x, y, z) => {
      const d = Math.max(0.4, z), f = focal();
      return [cx() + ((x - cam.x * 1.3) * f) / d, H * o.cy + ((eye() - y) * f) / d];
    };
    const lift = (x, z, now) => {
      let y = 0;
      for (const w of waves) {
        const t = (now - w.t) / 1000, d = Math.hypot(x - w.x, z - w.z) - t * 5.5;
        y += Math.exp(-d * d * 0.9) * 0.42 * Math.max(0, 1 - t / 2.2);
      }
      return y;
    };
    const path = (pts, a) => {
      g.strokeStyle = "rgba(" + o.rgb + "," + a * cam.k + ")";
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
    };
    const render = (now) => {
      g.clearRect(0, 0, W, H);
      g.lineWidth = 1;
      const xs = [], zs = [];
      for (let x = -8; x <= 8; x++) xs.push(x);
      for (let z = 2; z <= 16; z++) zs.push(z);
      const net = zs.map((z) => xs.map((x) => at(x, waves.length ? lift(x, z, now) : 0, z)));
      xs.forEach((_, i) => path(net.map((row) => row[i]), 0.17));
      net.forEach((row, i) => path(row, 0.22 - i * 0.012));
      if (W <= 760) return; // 狭い画面では箱が文字に重なるので、床だけを描く
      for (const it of boxes) {
        const [x, z, w, d, full] = it.b, h = (full + it.up * 0.55) * cam.k;
        const base = waves.length ? lift(x + w / 2, z + d / 2, now) : 0;
        const p = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
        const lo = p.map((q) => at(q[0], base, q[1])), hi = p.map((q) => at(q[0], base + h, q[1]));
        g.fillStyle = "rgba(" + o.fill + "," + (0.13 + it.up * 0.3) * cam.k + ")";
        g.beginPath(); [lo[0], lo[1], hi[1], hi[0]].forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.fill();
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4, near = i === 0 ? 0.85 : 0.38;
          path([lo[i], lo[j]], near); path([hi[i], hi[j]], near + 0.1); path([lo[i], hi[i]], i < 2 ? 0.85 : 0.38);
        }
      }
    };
    const tick = (now) => {
      let moving = false;
      for (const k of ["x", "y", "k"]) {
        const d = aim[k] - cam[k];
        if (Math.abs(d) > 0.001) { cam[k] += d * 0.055; moving = true; } else cam[k] = aim[k];
      }
      // 手前から見て、最初に指している箱だけを伸ばす
      let hit = null;
      for (const it of boxes) {
        const [x, z, w, , full] = it.b, a = at(x, 0, z), b = at(x + w, full, z);
        if (px > a[0] - 6 && px < b[0] + 6 && py > b[1] - 30 && py < a[1] + 10) hit = it;
      }
      for (const it of boxes) {
        const d = (it === hit ? 1 : 0) - it.up;
        if (Math.abs(d) > 0.004) { it.up += d * 0.1; moving = true; } else it.up += d;
      }
      waves = waves.filter((w) => now - w.t < 2200);
      render(now);
      raf = moving || waves.length ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const size = () => {
      const r = host.getBoundingClientRect(), s = Math.min(devicePixelRatio || 1, 2);
      if (r.width === W && r.height === H) return;
      W = r.width; H = r.height;
      cv.width = W * s; cv.height = H * s;
      g.setTransform(s, 0, 0, s, 0, 0);
      wake();
    };
    const point = (e) => {
      const r = cv.getBoundingClientRect();
      px = e.clientX - r.left; py = e.clientY - r.top;
      aim.x = (px / r.width) * 2 - 1; aim.y = (py / r.height) * 2 - 1;
    };
    host.addEventListener("pointermove", (e) => { point(e); wake(); }, { passive: true });
    host.addEventListener("pointerdown", (e) => {
      point(e);
      const z = Math.max(2.5, Math.min(13, (eye() * focal()) / Math.max(1, py - H * o.cy)));
      waves.push({ x: ((px - cx()) * z) / focal() + cam.x * 1.3, z, t: performance.now() });
      waves = waves.slice(-4);
      wake();
    }, { passive: true });
    host.addEventListener("pointerleave", () => { px = -1e4; aim.x = 0; aim.y = 0; wake(); });
    if (matchMedia("(hover: none)").matches) {
      addEventListener("scroll", () => { if (scrollY < H * 1.5) { aim.y = -Math.min(1, scrollY / H); aim.x = scrollY / H; wake(); } }, { passive: true });
    }
    waves.push({ x: 1, z: 3, t: performance.now() + 250 });
    if ("ResizeObserver" in window) new ResizeObserver(size).observe(host); else addEventListener("resize", size);
    size();
  };
  const band = document.querySelector(".hero-band");
  if (band) scene(band, { cx: 0.74, cy: 0.4, rgb: "190,214,255", fill: "120,165,255",
    boxes: [[-0.5, 6.2, 1.2, 1.2, 2.5], [0.9, 4.7, 1, 1, 1.15], [1.7, 8.2, 1.3, 1.3, 3.3], [3.1, 6.6, 1.2, 1.2, 1.9]] });
  // Learningは「一段ずつ上る」階段
  const study = document.querySelector(".learning-hero");
  if (study) scene(study, { cx: 0.76, cy: 0.62, rgb: "13,140,108", fill: "40,180,140",
    boxes: [0, 1, 2, 3, 4].map((i) => [-1.9 + i * 0.85, 6, 0.85, 1.4, 0.35 + i * 0.36]) });
}

export const MOTION_SCRIPT = `<script>(${motionClient.toString()})();</script>\n`;
