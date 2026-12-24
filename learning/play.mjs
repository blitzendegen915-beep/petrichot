// 触って動かす教材。本文からは ```widget 名前 ``` で呼び出す。
//
// 方針:
// - 動くのは触ったときだけ。勝手に動き続けるものは置かない。
// - 「視差効果を減らす」を選んでいる人には動きを出さない(中身は同じように使える)。
// - 入力や記録は端末の外に出さない。

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
const REDUCED = `matchMedia("(prefers-reduced-motion: reduce)").matches`;

// ---------------------------------------------------------------------------
// 次の言葉を選んでみる(生成AIの仕組み)
// ---------------------------------------------------------------------------
const NEXT_WORD = [
  {
    label: "日本の首都は",
    steps: [[["東京", 92], ["京都", 5], ["大阪", 3]], [["です。", 74], ["である。", 16], ["だ。", 10]]],
    note: "調べて答えたのではなく、続きとして選ばれやすい言葉を並べただけです。よく見かける文章なので、この場合はだいたい当たります。",
  },
  {
    label: "昔々、あるところに",
    steps: [[["おじいさん", 71], ["女の子", 17], ["王様", 12]], [["が", 88], ["も", 12]], [["住んでいました。", 69], ["暮らしていました。", 21], ["いました。", 10]]],
    note: "物語の続きも、同じやり方で作られます。どれを選んでも文章としては自然です。正解が1つではない仕事に向いているのは、このためです。",
  },
  {
    label: "この町の図書館が開いたのは",
    steps: [[["1978年", 36], ["1985年", 33], ["1992年", 31]], [["です。", 62], ["の春です。", 24], ["のことです。", 14]]],
    note: "どれも「ありそう」なだけで、だれも確かめていません。それでも文章はなめらかです。もっともらしい間違いは、こうして生まれます。",
  },
];

export function renderNextWord() {
  return `
<div class="play nw">
  <p class="play-title">やってみよう：次の言葉を選ぶ</p>
  <p class="play-lead">AIになったつもりで、続きの言葉を1つずつ選んでください。</p>
  <div class="play-tabs">${NEXT_WORD.map((s, i) => `<button type="button" class="play-tab" data-i="${i}" aria-pressed="${i === 0}">${esc(s.label)}…</button>`).join("")}</div>
  <p class="nw-line" aria-live="polite"></p>
  <div class="nw-opts"></div>
  <p class="nw-note" hidden></p>
  <p class="play-foot">％は説明用に決めた数字です。実際のAIは、もっと多くの候補から選んでいます。</p>
</div>
<script>
(function () {
  var root = document.currentScript.previousElementSibling, D = ${json(NEXT_WORD)};
  var line = root.querySelector(".nw-line"), opts = root.querySelector(".nw-opts"), note = root.querySelector(".nw-note");
  var still = ${REDUCED}, cur = 0, step = 0;
  function word(text, from) {
    var s = document.createElement("span");
    s.className = "nw-word"; s.textContent = text; line.appendChild(s);
    if (!from || still || !s.animate) return;
    var a = from.getBoundingClientRect(), b = s.getBoundingClientRect();
    s.animate([{ transform: "translate(" + (a.left - b.left) + "px," + (a.top - b.top) + "px) scale(1.12)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(0.22,1,0.36,1)" });
  }
  function show() {
    var s = D[cur];
    opts.textContent = "";
    note.hidden = step < s.steps.length;
    if (!note.hidden) {
      note.textContent = s.note;
      var again = document.createElement("button");
      again.type = "button"; again.className = "play-again"; again.textContent = "もう一度選ぶ";
      again.addEventListener("click", function () { start(cur); });
      opts.appendChild(again);
      return;
    }
    s.steps[step].forEach(function (o, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "nw-opt"; b.style.setProperty("--w", o[1] / 100); b.style.setProperty("--i", i);
      b.innerHTML = '<span class="nw-label"></span><span class="nw-pct"></span>';
      b.firstChild.textContent = o[0]; b.lastChild.textContent = o[1] + "%";
      b.addEventListener("click", function () { word(o[0], b.firstChild); step++; show(); });
      opts.appendChild(b);
    });
  }
  function start(i) {
    cur = i; step = 0; line.textContent = "";
    root.querySelectorAll(".play-tab").forEach(function (t, k) { t.setAttribute("aria-pressed", String(k === i)); });
    word(D[i].label); line.lastChild.classList.add("is-given"); show();
  }
  root.querySelectorAll(".play-tab").forEach(function (t, k) { t.addEventListener("click", function () { start(k); }); });
  start(0);
})();
</script>`;
}

// ---------------------------------------------------------------------------
// 入れてよい情報の仕分け
// ---------------------------------------------------------------------------
const SORT = {
  work: [
    ["取引先の担当者の名前とメールアドレス", 0, "個人情報です。「取引先の担当者」と言い換えれば、相談はできます。"],
    ["会社のホームページに載っている営業時間", 1, "すでに公開されている情報です。"],
    ["まだ発表していない新商品の資料", 0, "社外に出していない内容です。会社のルールで認められた環境でなければ入れません。"],
    ["「チームの1人が期日を守らないとき、どう話せばいい？」", 1, "だれのことか分からない形なので、相談できます。"],
    ["社内システムのパスワード", 0, "どんな場面でも入れません。"],
    ["自分で書いた案内文の下書き（名前や金額は入っていない）", 1, "自分の文章の直しは、AIが得意な使い方です。"],
  ],
  school: [
    ["友達から聞いた悩みを、名前つきでそのまま", 0, "友達の情報は、自分だけの判断で送れません。"],
    ["教科書に出てくる言葉の意味を聞く質問", 1, "公開されている内容についての質問です。答えは教科書でも確かめましょう。"],
    ["友達が写っている写真", 0, "写っている人の許可が必要です。"],
    ["自分で書いた作文の下書き", 1, "自分の文章です。名前や学校名は消しておくと安心です。課題なら、AIを使ってよいか先生に確認します。"],
    ["ゲームやSNSのパスワード", 0, "だれにも、どのAIにも教えません。"],
    ["「クラスで意見が分かれたとき、どうまとめればいい？」", 1, "だれのことか分からない形なので、相談できます。"],
  ],
};

export function renderSort(kind) {
  const list = SORT[kind];
  return `
<div class="play st">
  <p class="play-title">やってみよう：これは入れていい？</p>
  <p class="play-lead">カードを左右に動かすか、下のボタンで選んでください。全${list.length}枚です。</p>
  <div class="st-stage"><div class="st-card" aria-live="polite"><span class="st-count"></span><span class="st-text"></span></div></div>
  <div class="st-btns"><button type="button" class="st-btn st-no">← 入れない</button><button type="button" class="st-btn st-ok">入れてよい →</button></div>
  <p class="st-reason" aria-live="polite" hidden></p>
</div>
<script>
(function () {
  var root = document.currentScript.previousElementSibling, D = ${json(list)};
  var card = root.querySelector(".st-card"), count = root.querySelector(".st-count"), text = root.querySelector(".st-text");
  var reason = root.querySelector(".st-reason"), no = root.querySelector(".st-no"), ok = root.querySelector(".st-ok");
  var still = ${REDUCED}, i = 0, hit = 0, lock = false, x0 = null, dx = 0;
  function draw() {
    lock = false; dx = 0; card.style.transform = ""; card.className = "st-card";
    if (i >= D.length) {
      count.textContent = "結果"; text.textContent = D.length + "枚中 " + hit + "枚 正解";
      no.hidden = true; ok.textContent = "もう一度やる"; card.classList.add("is-end"); return;
    }
    count.textContent = (i + 1) + " / " + D.length; text.textContent = D[i][0];
    if (!still && card.animate) card.animate([{ opacity: 0, transform: "translateY(16px) scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(0.22,1,0.36,1)" });
  }
  function answer(v) {
    if (lock) return;
    if (i >= D.length) { i = 0; hit = 0; no.hidden = false; ok.textContent = "入れてよい →"; reason.hidden = true; draw(); return; }
    lock = true;
    var right = D[i][1] === v; if (right) hit++;
    reason.hidden = false; reason.className = "st-reason " + (right ? "is-right" : "is-wrong");
    reason.textContent = (right ? "正解。" : "ここは「" + (D[i][1] ? "入れてよい" : "入れない") + "」です。") + D[i][2];
    i++;
    if (still || !card.animate) { draw(); return; }
    var way = v ? 1 : -1;
    card.animate([{ transform: "translateX(" + dx + "px) rotate(" + dx / 22 + "deg)", opacity: 1 }, { transform: "translateX(" + way * 340 + "px) rotate(" + way * 14 + "deg)", opacity: 0 }], { duration: 300, easing: "ease-in" }).finished.then(draw, draw);
  }
  no.addEventListener("click", function () { answer(0); });
  ok.addEventListener("click", function () { answer(1); });
  card.addEventListener("pointerdown", function (e) { if (lock || i >= D.length) return; x0 = e.clientX; card.setPointerCapture(e.pointerId); });
  card.addEventListener("pointermove", function (e) {
    if (x0 === null) return;
    dx = e.clientX - x0; card.style.transform = "translateX(" + dx + "px) rotate(" + dx / 22 + "deg)";
    card.classList.toggle("to-ok", dx > 50); card.classList.toggle("to-no", dx < -50);
  });
  function up() {
    if (x0 === null) return; x0 = null;
    if (Math.abs(dx) > 80) answer(dx > 0 ? 1 : 0);
    else { card.style.transform = ""; card.classList.remove("to-ok", "to-no"); }
  }
  card.addEventListener("pointerup", up); card.addEventListener("pointercancel", up);
  draw();
})();
</script>`;
}

// ---------------------------------------------------------------------------
// 頼み方を足すと、答えが変わる(トップ)
// ---------------------------------------------------------------------------
export function renderPromptGrow(lessonHref) {
  const parts = [
    ["purpose", "何のために", "金曜までに、来られるか返事をもらうため。"],
    ["reader", "だれに", "同じ部署の人。ふだんから話す間柄。"],
    ["cond", "入れること", "場所は駅前の店、会費は4,000円。"],
    ["form", "形", "件名をつけて、1文ごとに改行。"],
  ];
  return `
<section class="grow" aria-labelledby="grow-title">
  <h2 id="grow-title">頼み方を足すと、答えはこう変わる</h2>
  <p class="grow-lead">4つのボタンを押してみてください。AIが急に賢くなるわけではなく、伝える中身が増えるだけです。</p>
  <div class="grow-btns">${parts.map(([k, l]) => `<button type="button" class="grow-btn" data-k="${k}" aria-pressed="false"><span aria-hidden="true">＋</span>${esc(l)}</button>`).join("")}</div>
  <div class="grow-grid">
    <div class="grow-box"><p class="grow-head">AIへの頼み方</p><p class="grow-base">歓迎会のお知らせを書いて。</p>${parts.map(([k, , t]) => `<p class="grow-add" data-k="${k}" hidden>${esc(t)}</p>`).join("")}</div>
    <div class="grow-box grow-ans"><p class="grow-head">返ってくる答えの例</p><div class="grow-out" aria-live="polite"></div></div>
  </div>
  <p class="grow-foot"><span>答えは説明用に作った例です。</span><a class="learning-button learning-button-primary" href="${esc(lessonHref)}">この頼み方を練習する →</a></p>
</section>
<script>
(function () {
  var root = document.currentScript.previousElementSibling, out = root.querySelector(".grow-out"), on = {}, prev = [];
  var still = ${REDUCED};
  function lines() {
    var a = [];
    if (on.form) a.push(on.purpose ? "件名：歓迎会のお知らせ（金曜までに返信をお願いします）" : "件名：歓迎会のお知らせ");
    a.push(on.reader ? "おつかれさまです。歓迎会をやります。" : "このたび、歓迎会を開催する運びとなりました。");
    a.push(on.cond ? "場所は駅前の店、会費は4,000円です。" : "詳細につきましては、追ってご連絡いたします。");
    a.push(on.purpose ? (on.reader ? "来られるかどうか、金曜までに返信をください。" : "ご出欠を、金曜までにご返信ください。") : (on.reader ? "ぜひ来てください。" : "皆様のご参加を心よりお待ちしております。"));
    return a;
  }
  function draw() {
    var now = lines(), k = 0;
    out.textContent = ""; out.classList.toggle("is-form", !!on.form);
    now.forEach(function (t) {
      var s = document.createElement("span"); s.textContent = t; out.appendChild(s);
      if (prev.length && prev.indexOf(t) < 0) {
        s.className = "is-new";
        if (!still && s.animate) s.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 160 + 90 * k++, easing: "cubic-bezier(0.22,1,0.36,1)", fill: "backwards" });
      }
    });
    prev = now;
  }
  root.querySelectorAll(".grow-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.dataset.k, p = root.querySelector('.grow-add[data-k="' + k + '"]');
      on[k] = !on[k]; b.setAttribute("aria-pressed", String(on[k])); b.firstChild.textContent = on[k] ? "✓" : "＋"; p.hidden = !on[k];
      if (on[k] && !still && p.animate) p.animate([{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(0.22,1,0.36,1)" });
      draw();
    });
  });
  draw();
})();
</script>`;
}

// ---------------------------------------------------------------------------
// AI用語カード
// ---------------------------------------------------------------------------
export const CARD_GROUPS = [
  ["基本の言葉", [
    ["生成AI", "文章、画像、音声などを新しく作るAI。ChatGPTやGemini、Claudeなどがあります。"],
    ["大規模言語モデル（LLM）", "大量の文章から、言葉のつながり方を学んだAI。対話型AIの中心にある仕組みです。"],
    ["学習", "大量のデータから、言葉や絵の傾向を読み取る作業。使う前に済ませてあります。会話した内容を、その場で覚えて賢くなるわけではありません。"],
    ["トークン", "AIが文章を細かく区切って扱うときの単位。1文字が1トークンとは限りません。長さの上限や料金の計算に使われます。"],
    ["コンテキスト", "AIが答えるときに、一度に見ている範囲。会話が長くなると、前の話が入りきらないことがあります。"],
    ["マルチモーダル", "文章だけでなく、画像や音声もまとめて扱えること。写真を見せて質問できるのは、このおかげです。"],
    ["パラメータ", "AIの中にある、学習で調整された数値。数が多ければ必ず賢い、というわけではありません。"],
    ["推論モデル", "答える前に、考える手順を長めに踏むAI。計算や込み入った問題に向きますが、返事に時間がかかることがあります。"],
  ]],
  ["使うときの言葉", [
    ["プロンプト", "AIに送る指示や質問の文章のこと。"],
    ["ロール指定", "「編集者として直して」のように、立場を伝える頼み方。言葉づかいや見る点をそろえたいときに使います。"],
    ["Few-shot（例を見せる）", "ほしい形の例をいくつか見せてから頼むやり方。言葉で説明しにくい形式をそろえるときに便利です。"],
    ["カスタム指示", "毎回伝えたいことを、先に登録しておく機能。呼び方はサービスによって違います。"],
    ["ディープリサーチ", "多くのWebページを調べて、出典つきの報告にまとめる機能。出典は自分でも開いて確かめます。"],
    ["AIエージェント", "目的を伝えると、手順を考え、道具を使いながら作業を進めるAI。どこまで任せるかは、先に決めておきます。"],
    ["壁打ち", "AIを相手に考えを話して、抜けや別の見方を出してもらうこと。"],
    ["温度（temperature）", "答えのばらつき具合を決める設定。高くすると、意外な言葉も選ばれやすくなります。"],
  ]],
  ["気をつける言葉", [
    ["ハルシネーション", "AIが、もっともらしい間違いを本当のことのように答えること。数字、名前、出典は必ず確かめます。"],
    ["ナレッジカットオフ", "AIが学んだ情報の期限。それより新しい話は、検索を使わないと答えられないことがあります。"],
    ["バイアス", "学んだデータのかたよりが、答えにも出ること。"],
    ["オプトアウト", "入力した内容を、AIの学習に使わせないようにする設定や手続き。"],
    ["プロンプトインジェクション", "Webページや文書に指示を紛れ込ませて、AIに予定外の動きをさせる攻撃。"],
    ["ディープフェイク", "AIで作った、本物そっくりの偽の映像や音声。"],
    ["商用利用", "AIで作ったものを、仕事や販売に使うこと。できるかどうかは、サービスの利用規約で決まります。"],
    ["シャドーAI", "会社に知らせないまま、社員が仕事でAIを使うこと。情報が外に出るおそれがあります。"],
  ]],
  ["作る人の言葉", [
    ["API", "サービスどうしを、プログラムでつなぐための窓口。"],
    ["RAG", "手元の資料を探してから、その内容をもとにAIに答えさせる仕組み。社内の質問対応などに使われます。"],
    ["ファインチューニング", "出来上がったAIに追加で学ばせて、特定の用途に合わせること。"],
    ["MCP", "AIと外部の道具やデータをつなぐための、共通の決まり。Model Context Protocolの略です。"],
    ["ノーコード", "プログラムを書かずに、画面の操作でアプリなどを作ること。"],
    ["バイブコーディング", "作りたいものを言葉で伝え、AIにプログラムを書かせながら作る進め方。"],
    ["ローカルLLM", "自分のパソコンの中で動かすAI。"],
    ["オープンウェイト", "AIの中身のデータが公開されていて、自分の環境で動かせること。使える条件はAIごとに違います。"],
  ]],
];
export const CARD_COUNT = CARD_GROUPS.reduce((n, [, l]) => n + l.length, 0);

export function renderCardsBody(courseHref) {
  const flat = CARD_GROUPS.flatMap(([g, l], gi) => l.map(([t, d]) => ({ g: gi, t, d })));
  return `
<main id="main" class="cards-page">
  <section class="hero hero-sub">
    <h1>AI用語カード</h1>
    <p class="hero-lead">ニュースや会議で出てくるAIの言葉を、${CARD_COUNT}枚のカードにしました。意味を思い浮かべてから、カードを押して答え合わせをしてください。</p>
  </section>
  <div class="cd">
    <div class="play-tabs"><button type="button" class="play-tab" data-g="-1" aria-pressed="true">全部</button>${CARD_GROUPS.map(([g], i) => `<button type="button" class="play-tab" data-g="${i}" aria-pressed="false">${esc(g)}</button>`).join("")}</div>
    <div class="cd-bar" aria-hidden="true"><span></span></div>
    <p class="cd-count" aria-live="polite"></p>
    <button type="button" class="cd-card" aria-live="polite"><span class="cd-in"><span class="cd-face cd-front"><span class="cd-term"></span><small>押すと答え</small></span><span class="cd-face cd-back"><strong></strong><span class="cd-desc"></span></span></span></button>
    <div class="st-btns"><button type="button" class="st-btn cd-later">まだあやしい</button><button type="button" class="st-btn cd-know">覚えた</button></div>
    <p class="play-foot">「覚えた」の記録は、このブラウザの中だけに残ります。<button type="button" class="play-again cd-reset">最初からやり直す</button></p>
  </div>
  <section class="cd-all" aria-labelledby="cd-all-title">
    <h2 id="cd-all-title">${CARD_COUNT}語を一覧で見る</h2>
    ${CARD_GROUPS.map(([g, l]) => `<h3>${esc(g)}</h3><dl>${l.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join("")}</dl>`).join("")}
    <p>言葉が分かったら、次は使ってみる番です。<a href="${esc(courseHref)}">生成AI 実践コース</a>では、確認問題つきで練習できます。</p>
  </section>
</main>
<script>
(function () {
  var D = ${json(flat)}, KEY = "pl-cards-known", root = document.querySelector(".cd"), known = {}, group = -1, queue = [];
  try { known = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var card = root.querySelector(".cd-card"), term = root.querySelector(".cd-term"), head = root.querySelector(".cd-back strong"), desc = root.querySelector(".cd-desc");
  var bar = root.querySelector(".cd-bar span"), count = root.querySelector(".cd-count"), btns = root.querySelector(".st-btns"), still = ${REDUCED};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(known)); } catch (e) {} }
  function pool() { return D.filter(function (c) { return group < 0 || c.g === group; }); }
  function status() {
    var p = pool(), n = p.filter(function (c) { return known[c.t]; }).length;
    bar.style.transform = "scaleX(" + n / p.length + ")"; count.textContent = p.length + "枚中 " + n + "枚 覚えた";
  }
  function draw() {
    card.classList.remove("is-open"); status();
    var c = queue[0];
    btns.style.visibility = "hidden"; card.disabled = !c;
    term.textContent = c ? c.t : "全部覚えました"; term.nextSibling.textContent = c ? "押すと答え" : "おつかれさまでした";
    if (c) { head.textContent = c.t; desc.textContent = c.d; }
  }
  function build() { queue = pool().filter(function (c) { return !known[c.t]; }); draw(); }
  function next(ok) {
    var c = queue.shift(); if (!c) return;
    if (ok) { known[c.t] = 1; save(); } else queue.push(c);
    var way = ok ? 1 : -1;
    if (still || !card.animate) return draw();
    card.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(" + way * 260 + "px) rotate(" + way * 9 + "deg)", opacity: 0 }], { duration: 240, easing: "ease-in" }).finished.then(function () {
      card.classList.add("is-jump"); draw(); void card.offsetWidth; card.classList.remove("is-jump");
      card.animate([{ transform: "translateY(18px) scale(0.96)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, easing: "cubic-bezier(0.22,1,0.36,1)" });
    });
  }
  card.addEventListener("click", function () { if (card.disabled) return; card.classList.toggle("is-open"); btns.style.visibility = "visible"; });
  root.querySelector(".cd-later").addEventListener("click", function () { next(false); });
  root.querySelector(".cd-know").addEventListener("click", function () { next(true); });
  root.querySelector(".cd-reset").addEventListener("click", function () { known = {}; save(); build(); });
  root.querySelectorAll(".play-tab").forEach(function (t) {
    t.addEventListener("click", function () {
      group = Number(t.dataset.g);
      root.querySelectorAll(".play-tab").forEach(function (x) { x.setAttribute("aria-pressed", String(x === t)); });
      build();
    });
  });
  build();
})();
</script>`;
}

export const PLAY_CSS = `
.play, .grow, .cd { border: 1px solid var(--border); border-radius: 14px; background: var(--surface); padding: clamp(1.1rem, 4vw, 1.8rem); }
.play { margin: 2rem 0; overflow: hidden; }
.play-title { margin: 0; font-weight: 800; font-size: 1.05rem; }
.play-lead { margin: 0.2rem 0 1rem; color: var(--muted); font-size: 0.9rem; }
.play-tabs { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.play-tab { font: inherit; font-size: 0.84rem; min-height: 40px; padding: 0.4rem 0.85rem; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--fg); cursor: pointer; }
.play-tab[aria-pressed="true"] { background: var(--edu); border-color: var(--edu); color: var(--edu-fg); font-weight: 700; }
.play-foot { margin: 1rem 0 0; color: var(--muted); font-size: 0.8rem; }
.play-again { font: inherit; font-size: 0.84rem; min-height: 40px; padding: 0.3rem 0.2rem; border: 0; background: none; color: var(--edu); text-decoration: underline; cursor: pointer; }
.nw-line { min-height: 3.6rem; margin: 1.2rem 0; padding: 0.9rem 1rem; border-radius: 10px; background: var(--surface-2); font-size: 1.12rem; font-weight: 700; line-height: 1.8; }
.nw-word { display: inline-block; color: var(--edu); }
.nw-word.is-given { color: var(--fg); }
.nw-opts { display: grid; gap: 0.5rem; }
.nw-opt { position: relative; display: flex; justify-content: space-between; gap: 1rem; overflow: hidden; isolation: isolate; font: inherit; text-align: left; min-height: 46px; padding: 0.55rem 0.95rem; border: 1px solid var(--border); border-radius: 9px; background: var(--bg); color: var(--fg); cursor: pointer; }
.nw-opt::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--edu-soft); transform: scaleX(var(--w)); transform-origin: 0 50%; }
.nw-opt:hover { border-color: var(--edu); }
.nw-label { font-weight: 700; }
.nw-pct { color: var(--muted); font-variant-numeric: tabular-nums; }
.nw-note, .st-reason { margin: 0 0 0.8rem; padding: 0.75rem 1rem; border-left: 4px solid var(--edu); background: var(--edu-soft); font-size: 0.92rem; }
.st-stage { display: grid; place-items: center; padding: 0.4rem 0 1rem; }
.st-card { display: grid; align-content: center; gap: 0.5rem; width: min(100%, 24rem); min-height: 9.5rem; padding: 1.2rem; border: 2px solid var(--border); border-radius: 14px; background: var(--bg); box-shadow: var(--shadow); text-align: center; font-weight: 700; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.st-card.is-end { cursor: default; border-color: var(--edu); }
.st-card.to-ok { border-color: var(--edu); }
.st-card.to-no { border-color: var(--accent); }
.st-count { color: var(--muted); font-size: 0.8rem; }
.st-btns { display: flex; justify-content: center; gap: 0.7rem; }
.st-btn { flex: 1; max-width: 12rem; min-height: 48px; font: inherit; font-weight: 700; font-size: 0.92rem; border: 2px solid var(--edu); border-radius: 999px; background: var(--surface); color: var(--edu); cursor: pointer; }
.st-ok, .cd-know { background: var(--edu); color: var(--edu-fg); }
.st-reason { margin: 1rem 0 0; }
.st-reason.is-wrong { border-color: var(--accent); background: var(--accent-soft); }
.grow { margin-top: clamp(2rem, 5vw, 3.2rem); }
.grow h2 { margin: 0; font-size: clamp(1.25rem, 3.2vw, 1.7rem); border: 0; padding: 0; }
.grow-lead { margin: 0.4rem 0 1.1rem; color: var(--muted); }
.grow-btns { display: flex; flex-wrap: wrap; gap: 0.55rem; }
.grow-btn { display: inline-flex; gap: 0.4rem; align-items: center; min-height: 46px; padding: 0.45rem 1.05rem; font: inherit; font-weight: 700; border: 2px solid var(--edu); border-radius: 999px; background: var(--surface); color: var(--edu); cursor: pointer; }
.grow-btn[aria-pressed="true"] { background: var(--edu); color: var(--edu-fg); }
.grow-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1.1rem; }
.grow-box { min-height: 12.5rem; padding: 1rem 1.15rem; border-radius: 12px; background: var(--surface-2); }
.grow-ans { background: var(--edu-soft); }
.grow-box p { margin: 0 0 0.45rem; }
.grow-head { color: var(--muted); font-size: 0.8rem; font-weight: 700; }
.grow-base { font-weight: 700; }
.grow-add { padding-left: 0.7rem; border-left: 3px solid var(--edu); }
.grow-out.is-form span { display: block; margin-bottom: 0.45rem; }
.grow-out .is-new { font-weight: 700; }
.grow-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.8rem; margin: 1.1rem 0 0; color: var(--muted); font-size: 0.82rem; }
.cards-page { max-width: 760px; }
.cd-bar { height: 8px; margin-top: 1.1rem; overflow: hidden; border-radius: 99px; background: var(--surface-2); }
.cd-bar span { display: block; height: 100%; background: var(--edu); transform: scaleX(0); transform-origin: 0 50%; }
.cd-count { margin: 0.4rem 0 1rem; color: var(--muted); font-size: 0.84rem; }
.cd-card { display: block; width: 100%; height: 15rem; padding: 0; border: 0; background: none; color: var(--fg); font: inherit; perspective: 1200px; cursor: pointer; }
.cd-in { position: relative; display: block; width: 100%; height: 100%; transform-style: preserve-3d; }
.cd-face { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 0.6rem; padding: 1.2rem; border: 2px solid var(--edu); border-radius: 16px; background: var(--surface); backface-visibility: hidden; -webkit-backface-visibility: hidden; text-align: center; }
.cd-back { background: var(--edu-soft); transform: rotateY(180deg); }
.cd-card.is-open .cd-in { transform: rotateY(180deg); }
.cd-term { font-size: clamp(1.3rem, 5vw, 1.9rem); font-weight: 900; line-height: 1.4; }
.cd-face small { color: var(--muted); }
.cd-desc { line-height: 1.8; }
.cd .st-btns { margin-top: 1rem; }
.cd-all { margin-top: 3rem; }
.cd-all dl { margin: 0 0 1.5rem; }
.cd-all dl > div { padding: 0.7rem 0; border-bottom: 1px solid var(--border); }
.cd-all dt { font-weight: 800; }
.cd-all dd { margin: 0.15rem 0 0; color: var(--muted); }
.cards-promo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-top: 1rem; padding: 1.1rem 1.4rem; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); }
.cards-promo p { margin: 0; }
.cards-promo strong { display: block; font-size: 1.05rem; }
@media (max-width: 640px) {
  .grow-grid { grid-template-columns: 1fr; }
  .grow-box { min-height: 0; }
  .grow-ans { min-height: 11rem; }
}
@media (prefers-reduced-motion: no-preference) {
  .nw-opt { transition: border-color 0.2s ease, scale 0.25s ease; }
  .nw-opt::before { animation: pl-grow 0.7s calc(var(--i) * 0.08s) cubic-bezier(0.22, 1, 0.36, 1) backwards; }
  @keyframes pl-grow { from { transform: scaleX(0); } }
  .nw-note, .st-reason, .qz-explain:not([hidden]) { animation: pl-in 0.45s cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes pl-in { from { opacity: 0; transform: translateY(8px); } }
  .st-card { transition: border-color 0.2s ease; }
  .play-tab, .st-btn, .grow-btn { transition: background-color 0.25s ease, color 0.25s ease, scale 0.25s ease; }
  :is(.play-tab, .st-btn, .grow-btn, .nw-opt, .cs-item a, .ls-done-btn):active { scale: 0.97; }
  .cd-in { transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
  .cd-card.is-jump .cd-in { transition: none; }
  .cd-bar span { transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
  /* 確認問題: 正解は軽く弾み、不正解は小さく首を振る */
  .qz-opt.is-correct { animation: pl-right 0.5s cubic-bezier(0.22, 1, 0.36, 1); }
  .qz-opt.is-wrong { animation: pl-wrong 0.38s ease; }
  @keyframes pl-right { 35% { scale: 1.025; } }
  @keyframes pl-wrong { 25% { translate: -6px 0; } 50% { translate: 5px 0; } 75% { translate: -3px 0; } }
  .qz-score:not([hidden]) { animation: pl-in 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
  /* 講座の目次: 進み具合が伸び、終えた回に印がつく */
  .cs-bar-fill { transition: width 1.1s cubic-bezier(0.22, 1, 0.36, 1); }
  .cs-item a { transition: translate 0.35s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, scale 0.25s ease; }
  .cs-item a:hover { translate: 6px 0; }
  .cs-item.is-done .cs-n { animation: pl-pop 0.6s cubic-bezier(0.22, 1, 0.36, 1) backwards; }
  @keyframes pl-pop { from { scale: 0.4; } 60% { scale: 1.12; } }
  .ls-done-btn { transition: background-color 0.35s ease, color 0.35s ease, border-color 0.35s ease, scale 0.25s ease; }
  .ls-done-btn.is-done { animation: pl-right 0.5s cubic-bezier(0.22, 1, 0.36, 1); }
}
`;
