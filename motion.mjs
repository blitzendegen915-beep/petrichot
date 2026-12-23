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
    transition: transform 0.4s var(--ez), scale 0.35s var(--ez), box-shadow 0.4s var(--ez), background-size 0.45s var(--ez), background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, filter 0.25s ease;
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
  @media (max-width: 760px) {
    .mo-space { opacity: 0.42; -webkit-mask-image: linear-gradient(200deg, #000, transparent 72%); mask-image: linear-gradient(200deg, #000, transparent 72%); }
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
  let live = null, last = null, queued = false;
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
  document.documentElement.addEventListener("pointerleave", release);

  // --- スクロールで現れる ---
  if ("IntersectionObserver" in window && Element.prototype.animate) {
    const targets = document.querySelectorAll(
      ".article-card, .journey-head, .journey-steps li, .tools-deck > li, article h2, figure.diagram, .table-wrap, .path-cta, .related li, .learning-articles-head, .section-head, .feature, .path-card, .principle, .cross-link");
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const en of entries) {
        if (!en.isIntersecting && en.boundingClientRect.top > 0) continue;
        io.unobserve(en.target);
        en.target.classList.remove("mo-wait");
        if (en.isIntersecting) {
          en.target.animate([{ opacity: 0, translate: "0 22px" }, { opacity: 1, translate: "0 0" }],
            { duration: 750, delay: Math.min(n++, 4) * 70, easing: EASE, fill: "backwards" });
        }
      }
    }, { rootMargin: "0px 0px -6% 0px" });
    const h = innerHeight;
    // 位置の読み取りを先に済ませ、書き込みと混ぜない
    const below = [...targets].filter((el) => !el.closest(".rakuten-link-block") && el.getBoundingClientRect().top > h);
    for (const el of below) { el.classList.add("mo-wait"); io.observe(el); }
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

  // --- トップの立体図: 床の方眼と箱を、指した位置に合わせた視点から描く ---
  const band = document.querySelector(".hero-band");
  if (!band) return;
  const cv = document.createElement("canvas");
  cv.className = "mo-space";
  cv.setAttribute("aria-hidden", "true");
  band.prepend(cv);
  const g = cv.getContext("2d");
  if (!g) { cv.remove(); return; }
  let W = 0, H = 0, raf = 0;
  const cam = { x: -1.5, y: 0.7, k: 0 }, aim = { x: 0, y: 0, k: 1 };
  // [左右, 奥行き, 幅, 奥行きの長さ, 高さ]
  const BOXES = [[-0.5, 6.2, 1.2, 1.2, 2.5], [0.9, 4.7, 1, 1, 1.15], [1.7, 8.2, 1.3, 1.3, 3.3], [3.1, 6.6, 1.2, 1.2, 1.9]];
  const at = (x, y, z) => {
    const f = Math.max(H, 380) * 1.15, d = Math.max(0.4, z);
    return [(W > 760 ? W * 0.74 : W * 0.62) + ((x - cam.x * 1.3) * f) / d, H * 0.4 + ((1.55 - cam.y * 0.5 - y) * f) / d];
  };
  const line = (a, b, o) => {
    g.strokeStyle = "rgba(190,214,255," + o * cam.k + ")";
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  };
  const render = () => {
    g.clearRect(0, 0, W, H);
    g.lineWidth = 1;
    for (let x = -8; x <= 8; x++) line(at(x, 0, 2), at(x, 0, 16), 0.17);
    for (let z = 2; z <= 16; z++) line(at(-8, 0, z), at(8, 0, z), 0.24 - z * 0.012);
    // 狭い画面では箱が文字に重なるので、床だけを描く
    for (const [x, z, w, d, full] of (W > 760 ? [...BOXES] : []).sort((a, b) => b[1] - a[1])) {
      const h = full * cam.k;
      const p = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
      const lo = p.map((q) => at(q[0], 0, q[1])), hi = p.map((q) => at(q[0], h, q[1]));
      g.fillStyle = "rgba(120,165,255," + 0.13 * cam.k + ")";
      g.beginPath(); [lo[0], lo[1], hi[1], hi[0]].forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.fill();
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, near = i === 0 ? 0.85 : 0.38;
        line(lo[i], lo[j], near); line(hi[i], hi[j], near + 0.1); line(lo[i], hi[i], i < 2 ? 0.85 : 0.38);
      }
    }
  };
  const tick = () => {
    let moving = false;
    for (const k of ["x", "y", "k"]) {
      const d = aim[k] - cam[k];
      if (Math.abs(d) > 0.001) { cam[k] += d * 0.055; moving = true; } else cam[k] = aim[k];
    }
    render();
    raf = moving ? requestAnimationFrame(tick) : 0; // 止まったら描画も止める
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const size = () => {
    const r = band.getBoundingClientRect(), s = Math.min(devicePixelRatio || 1, 2);
    if (r.width === W && r.height === H) return;
    W = r.width; H = r.height;
    cv.width = W * s; cv.height = H * s;
    g.setTransform(s, 0, 0, s, 0, 0);
    wake();
  };
  band.addEventListener("pointermove", (e) => {
    const r = band.getBoundingClientRect();
    aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    aim.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    wake();
  }, { passive: true });
  band.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { aim.x = 0; aim.y = 0; wake(); } });
  if (matchMedia("(hover: none)").matches) {
    addEventListener("scroll", () => { if (scrollY < H * 1.5) { aim.y = -Math.min(1, scrollY / H); aim.x = scrollY / H; wake(); } }, { passive: true });
  }
  if ("ResizeObserver" in window) new ResizeObserver(size).observe(band); else addEventListener("resize", size);
  size();
}

export const MOTION_SCRIPT = `<script>(${motionClient.toString()})();</script>\n`;
