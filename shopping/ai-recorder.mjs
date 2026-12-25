import { readFileSync } from "node:fs";

export const recorderPath = "/shopping/ai-recorder-cost-check/";

export const recorderPageCss = `
.recorder-hero {
  padding-top: clamp(3rem, 7vw, 5.5rem);
}
.recorder-hero .hero-grid {
  grid-template-columns: minmax(0, 1.05fr) minmax(320px, 0.95fr);
}
.recorder-hero-visual {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: #fff;
  box-shadow: var(--shadow);
}
.recorder-hero-visual img {
  width: 100%;
  height: auto;
}
.recorder-hero-visual figcaption {
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 0.76rem;
  line-height: 1.6;
}
.diagnosis-wrap {
  position: relative;
  overflow: hidden;
  padding: clamp(1.2rem, 4vw, 2.5rem);
  border: 1px solid var(--line);
  border-top: 5px solid var(--cobalt);
  border-radius: var(--radius);
  background: #fff;
  box-shadow: var(--shadow);
}
.diagnosis-wrap::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(26, 92, 229, 0.035) 1px, transparent 1px),
    linear-gradient(rgba(26, 92, 229, 0.035) 1px, transparent 1px);
  background-size: 40px 40px;
  mask-image: linear-gradient(to bottom right, transparent 20%, #000 100%);
}
.diagnosis-wrap > * { position: relative; z-index: 1; }
.diagnosis-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1.5rem;
  align-items: start;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--line);
}
.diagnosis-intro h2 { margin: 0; }
.diagnosis-intro p { max-width: 650px; margin: 0.65rem 0 0; color: var(--muted); }
.privacy-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid #b9cef9;
  border-radius: 999px;
  background: var(--cobalt-soft);
  color: var(--cobalt-dark);
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}
.diagnosis-question {
  margin: 0;
  padding: 1.6rem 0;
  border: 0;
  border-bottom: 1px solid var(--line);
}
.diagnosis-question legend {
  width: 100%;
  padding: 0;
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.55;
}
.question-no {
  display: inline-block;
  min-width: 2.5rem;
  color: var(--warm-dark);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
}
.question-help {
  margin: 0.35rem 0 0;
  color: var(--muted);
  font-size: 0.82rem;
}
.answer-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.65rem;
  margin-top: 0.9rem;
}
.answer-grid.answer-grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.answer-option { position: relative; min-width: 0; }
.answer-option input {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  opacity: 0;
}
.answer-option span {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.7rem;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: #fff;
  color: var(--ink);
  text-align: center;
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.45;
  cursor: pointer;
}
.answer-option input:hover + span { border-color: var(--cobalt); background: var(--cobalt-soft); }
.answer-option input:focus-visible + span {
  outline: 3px solid var(--warm-dark);
  outline-offset: 3px;
}
.answer-option input:checked + span {
  border-color: var(--cobalt);
  background: var(--cobalt);
  color: #fff;
  box-shadow: inset 0 0 0 1px var(--cobalt);
}
.diagnosis-submit {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.9rem;
  padding-top: 1.5rem;
}
.diagnosis-submit button { cursor: pointer; }
.form-status {
  margin: 0;
  color: #8f2e1a;
  font-size: 0.82rem;
  font-weight: 700;
}
.diagnosis-result {
  margin-top: 1.6rem;
  padding: clamp(1.3rem, 4vw, 2.2rem);
  border-radius: var(--radius);
  color: #fff;
  background: var(--cobalt-dark);
}
.diagnosis-result .eyebrow { color: #b9cdfd; }
.diagnosis-result h3 {
  margin: 0;
  color: #fff;
  font-size: clamp(1.55rem, 3.4vw, 2.4rem);
}
.diagnosis-result > p { max-width: 720px; color: #dbe5ff; }
.result-reasons {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.7rem;
  margin: 1.25rem 0;
  padding: 0;
  list-style: none;
}
.result-reasons li {
  padding: 0.85rem;
  border: 1px solid rgba(255,255,255,0.19);
  border-radius: 4px;
  background: rgba(255,255,255,0.06);
  color: #edf2ff;
  font-size: 0.82rem;
  line-height: 1.55;
}
.result-panel {
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid rgba(255,255,255,0.2);
}
.result-panel h4 { margin: 0; font-family: var(--font-display); font-size: 1rem; }
.result-panel p { color: #dbe5ff; }
.result-panel a:not(.button) { color: #fff; }
.result-panel .link-status { color: #ced9f4; }
.result-panel .button-secondary { color: var(--cobalt-dark); }
.result-reset {
  min-height: 42px;
  padding: 0.55rem 0.8rem;
  border: 1px solid rgba(255,255,255,0.45);
  border-radius: 4px;
  background: transparent;
  color: #fff;
  font: 700 0.82rem var(--font-display);
  cursor: pointer;
}
.result-reset:hover { background: rgba(255,255,255,0.09); }
.affiliate-nearby-disclosure {
  display: block;
  margin: 0 0 0.6rem;
  color: inherit;
  font-size: 0.72rem;
  line-height: 1.55;
}
.diagnosis-result .rakuten-affiliate-source { background: #fff; }
.diagnosis-result .rakuten-affiliate-source a { color: #8a3208; }
.rakuten-link-block + .rakuten-link-block { margin-top: 0.8rem; }
.cost-calculator {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(280px, 1.1fr);
  gap: 1.5rem;
  margin-top: 1.75rem;
  padding: clamp(1.3rem, 4vw, 2rem);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: #fff;
  box-shadow: var(--shadow);
}
.calculator-fields { display: grid; gap: 0.9rem; }
.calculator-field label {
  display: block;
  margin-bottom: 0.35rem;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 0.82rem;
  font-weight: 700;
}
.calculator-field input,
.calculator-field select {
  width: 100%;
  min-height: 46px;
  padding: 0.55rem 0.7rem;
  border: 1px solid #bcc6d7;
  border-radius: 4px;
  background: #fff;
  color: var(--ink);
  font: inherit;
}
.calculator-field input:focus,
.calculator-field select:focus { border-color: var(--cobalt); outline: 3px solid var(--cobalt-soft); }
.calculator-note { margin: 0; color: var(--muted); font-size: 0.76rem; line-height: 1.55; }
.cost-result {
  min-height: 100%;
  padding: 1.4rem;
  border-radius: var(--radius);
  color: #fff;
  background: var(--cobalt-dark);
}
.cost-result-label {
  margin: 0;
  color: #b9cdfd;
  font-family: var(--font-display);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.cost-result-total {
  margin: 0.25rem 0 0;
  font-family: var(--font-display);
  font-size: clamp(2rem, 5vw, 3.6rem);
  font-weight: 700;
  line-height: 1.15;
}
.cost-result-monthly { margin: 0.35rem 0; color: #dbe5ff; }
.cost-formula {
  margin-top: 1.2rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(255,255,255,0.2);
  color: #dbe5ff;
  font-size: 0.8rem;
}
.cost-budget { color: #fff; font-weight: 700; }
.source-note {
  margin: 1rem 0;
  padding: 1rem;
  border-left: 4px solid var(--warm);
  background: var(--warm-soft);
  color: #6f3515;
  font-size: 0.86rem;
}
.source-list {
  margin: 1rem 0 0;
  padding-left: 1.2rem;
  color: var(--muted);
  font-size: 0.84rem;
}
.source-list li + li { margin-top: 0.45rem; }
.source-list a { overflow-wrap: anywhere; }
[hidden] { display: none !important; }

@media (max-width: 900px) {
  .recorder-hero .hero-grid,
  .cost-calculator { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .diagnosis-intro { grid-template-columns: 1fr; }
  .privacy-chip { justify-self: start; white-space: normal; }
  .answer-grid,
  .answer-grid.answer-grid-4,
  .result-reasons { grid-template-columns: 1fr; }
  .answer-option span { min-height: 54px; justify-content: flex-start; text-align: left; }
}
`;

export const recorderPageScript = String.raw`
(() => {
  const form = document.querySelector("#recorder-diagnosis");
  const result = document.querySelector("#diagnosis-result");
  const resultHeading = document.querySelector("#diagnosis-result-heading");
  const resultSummary = document.querySelector("#diagnosis-result-summary");
  const reasonNodes = [...document.querySelectorAll("[data-result-reason]")];
  const resultPanels = [...document.querySelectorAll("[data-result-panel]")];
  const formStatus = document.querySelector("#diagnosis-form-status");
  const resetButton = document.querySelector("#diagnosis-reset");
  const diagnosisVersion = "2026-12-25-v3";
  let currentResultId = "not_run";
  let startTracked = false;

  const track = (eventName, parameters = {}) => {
    const payload = Object.assign(
      { event: eventName, diagnosis_version: diagnosisVersion },
      parameters
    );
    try {
      if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push(payload);
      } else if (Object.isExtensible(window)) {
        window.dataLayer = [payload];
      }
    } catch {
      // 計測基盤が使えない環境でも、診断本体は止めない。
    }
    window.dispatchEvent(new CustomEvent("petrichor:analytics", { detail: payload }));
  };

  const selected = (name) => {
    const checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  };

  const resultCopy = {
    policy_first: {
      heading: "先に、録音してよいかを会社や学校に聞きましょう",
      summary: "買ったあとで「仕事では使えない」と分かるのが、いちばんもったいない失敗です。ルールさえ確認できれば、機種選びはすぐ終わります。",
      reasons: ["録音してよい会議か確認する", "音声の保存先に決まりがないか聞く", "相手にも録音することを伝える"]
    },
    smartphone_first: {
      heading: "まずはスマホで1回、録ってみましょう",
      summary: "次の会議をスマホで録って、文字にしてみてください。毎回アプリを開くのが面倒、通話が録れない、電池が心配。そう感じたら、専用機に替える意味があります。",
      reasons: ["お金をかけずに試せる", "3分の録音で流れが分かる", "不便な点が分かると機種を選びやすい"]
    },
    smartphone_continue: {
      heading: "今のスマホ録音で足りています",
      summary: "困っていないなら、そのままで大丈夫です。通話も録りたい、録音の開始をもっと早くしたいと感じたら、専用機の出番です。",
      reasons: ["今の方法で困っていない", "本体代がかからない", "不便が出たらまた診断できる"]
    },
    cost_first: {
      heading: "本体より、毎月の料金を先に見ましょう",
      summary: "録る時間が長いので、無料で使える分を超えそうです。本体代だけで決めると、あとから料金が増えます。下の計算で、3年間の合計を見てから選んでください。",
      reasons: ["月5時間を超えて使う", "無料の範囲に収まりにくい", "3年間の合計で比べると選びやすい"]
    },
    plaud_note: {
      heading: "PLAUD Noteが合いそうです",
      summary: "会議も電話も1台で録れて、音声をAIの学習に使わないと公式に案内しています。仕事の会話を残したい人に合う組み合わせです。",
      reasons: ["対面と通話の両方を録れる", "音声をAIの学習に使わないと案内", "月300分までは追加料金なしで始められる"]
    },
    plaud_notepin: {
      heading: "PLAUD NotePin Sが合いそうです",
      summary: "身につけて使えるので、両手が空きます。現場の打ち合わせや立ち話のように、机がない場面でも録り逃しを減らせます。",
      reasons: ["手ぶらで録れる", "対面の会話向け（通話は録れない）", "月300分までは追加料金なしで始められる"]
    },
    notta_memo: {
      heading: "Notta Memoが合いそうです",
      summary: "月600分までの文字起こしと要約が、本体に付いてきます。1時間の会議を月10回録っても、毎月の料金は増えません。",
      reasons: ["月600分までは追加料金なし", "対面と通話の両方を録れる", "本体は23,500円（2026年12月25日確認）"]
    },
    card_compare: {
      heading: "PLAUD NoteかNotta Memoが合いそうです",
      summary: "どちらも会議と電話の両方を録れるカード型です。音声の扱いを重視するならPLAUD Note、毎月の料金を増やしたくないならNotta Memoから見てください。",
      reasons: ["対面と通話の両方を録れる", "無料で文字にできるのは、PLAUDが月300分、Nottaが月600分", "どちらも厚さ約3mmで、財布にも入る"]
    }
  };

  form.addEventListener("change", () => {
    if (!startTracked) {
      track("recorder_diagnosis_start");
      startTracked = true;
    }
    formStatus.textContent = "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const answers = {
      minutes: selected("minutes"),
      mode: selected("mode"),
      smartphone: selected("smartphone"),
      subscription: selected("subscription"),
      dataPolicy: selected("data_policy")
    };
    if (Object.values(answers).some((value) => !value)) {
      formStatus.textContent = "5つすべて選ぶと判定できます。";
      formStatus.focus();
      return;
    }

    if (answers.dataPolicy === "unconfirmed") {
      currentResultId = "policy_first";
    } else if (answers.smartphone === "enough") {
      currentResultId = "smartphone_continue";
    } else if (answers.smartphone === "not_tried" && ["under120", "under300"].includes(answers.minutes)) {
      currentResultId = "smartphone_first";
    } else if (answers.minutes === "under600" && answers.subscription === "no" && answers.mode !== "wearable" && answers.dataPolicy === "standard") {
      currentResultId = "notta_memo"; // 月600分までは追加料金がかからない
    } else if (["under600", "under1200", "over1200"].includes(answers.minutes) && answers.subscription === "no") {
      currentResultId = "cost_first";
    } else if (answers.dataPolicy === "no_training") {
      currentResultId = answers.mode === "wearable" ? "plaud_notepin" : "plaud_note";
    } else if (answers.mode === "wearable") {
      currentResultId = "plaud_notepin";
    } else {
      currentResultId = "card_compare";
    }

    const copy = resultCopy[currentResultId];
    resultHeading.textContent = copy.heading;
    resultSummary.textContent = copy.summary;
    reasonNodes.forEach((node, index) => { node.textContent = copy.reasons[index] || ""; });
    resultPanels.forEach((panel) => {
      panel.hidden = panel.dataset.resultPanel !== currentResultId;
    });
    result.hidden = false;
    formStatus.textContent = "";
    track("recorder_diagnosis_complete", { question_count: 5 });
    track("recorder_diagnosis_result", { result_id: currentResultId });
    resultHeading.focus({ preventScroll: true });
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  resetButton.addEventListener("click", () => {
    form.reset();
    result.hidden = true;
    formStatus.textContent = "";
    currentResultId = "not_run";
    startTracked = false;
    form.querySelector("input").focus();
  });

  document.addEventListener("click", (event) => {
    const anchor = event.target.closest("a");
    const wrapper = anchor && anchor.closest("[data-rakuten-wrapper]");
    if (!wrapper) return;
    const isAffiliate = wrapper.dataset.isAffiliate === "true";
    track(isAffiliate ? "affiliate_outbound_click" : "rakuten_search_click", {
      result_id: currentResultId,
      link_id: wrapper.dataset.linkId || "unknown",
      cta_position: wrapper.dataset.ctaPosition || "article_inline",
      affiliate_network: "rakuten",
      destination_type: wrapper.dataset.destinationType || "search"
    });
  });

  const preset = document.querySelector("#cost-preset");
  const deviceInput = document.querySelector("#device-price");
  const annualInput = document.querySelector("#annual-price");
  const extraInput = document.querySelector("#extra-cost");
  const budgetInput = document.querySelector("#cost-budget");
  const totalOutput = document.querySelector("#cost-total");
  const monthlyOutput = document.querySelector("#cost-monthly");
  const formulaOutput = document.querySelector("#cost-formula");
  const budgetOutput = document.querySelector("#cost-budget-result");
  const costError = document.querySelector("#cost-error");
  const yen = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY", maximumFractionDigits: 0 });
  const presets = {
    plaud_note_starter: [22000, 0, 0],
    plaud_note_pro: [22000, 16800, 0],
    plaud_note_unlimited: [22000, 40000, 0],
    plaud_notepin_starter: [28600, 0, 0],
    notta_memo_starter: [23500, 0, 0],
    notta_memo_premium: [23500, 14220, 0]
  };

  const calculateCost = () => {
    const values = [deviceInput, annualInput, extraInput].map((input) => Number(input.value));
    const budget = Number(budgetInput.value || 0);
    if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 10000000) || !Number.isFinite(budget) || budget < 0 || budget > 10000000) {
      costError.textContent = "0円以上、1,000万円以下の数字を入力してください。";
      return;
    }
    costError.textContent = "";
    const total = values[0] + values[1] * 3 + values[2];
    totalOutput.textContent = yen.format(total);
    monthlyOutput.textContent = "36か月で割ると、月あたり約 " + yen.format(Math.round(total / 36));
    formulaOutput.textContent = yen.format(values[0]) + " + " + yen.format(values[1]) + " × 3年 + " + yen.format(values[2]) + " = " + yen.format(total);
    if (budget > 0) {
      const difference = budget - total;
      budgetOutput.textContent = difference >= 0
        ? "予算内：" + yen.format(difference) + "の余裕"
        : "予算超過：" + yen.format(Math.abs(difference));
    } else {
      budgetOutput.textContent = "予算を入れると差額も表示します。";
    }
  };

  preset.addEventListener("change", () => {
    const values = presets[preset.value];
    if (values) {
      deviceInput.value = values[0];
      annualInput.value = values[1];
      extraInput.value = values[2];
    }
    calculateCost();
  });
  [deviceInput, annualInput, extraInput].forEach((input) => {
    input.addEventListener("input", () => {
      preset.value = "custom";
      calculateCost();
    });
  });
  budgetInput.addEventListener("input", calculateCost);
  calculateCost();
})();
`;

// 記事へのリンクの文言は、実在する記事のタイトルから取る。
function articleTitle(slug) {
  const m = readFileSync(new URL(`../affiliate/content/${slug}.md`, import.meta.url), "utf8").match(/^title:\s*(.+)$/m);
  if (!m) throw new Error(`記事が見つかりません: ${slug}`);
  return m[1].trim();
}

export function createAiRecorderPage({
  siteUrl,
  shoppingPath,
  aiGuidePath,
  learningPath,
  disclosureHtml,
  ctas
}) {
  const canonical = `${siteUrl}${recorderPath}`;
  const body = `
  <main id="main">
    <div class="container">
      <nav class="crumbs" aria-label="パンくず">
        <ol>
          <li><a href="${aiGuidePath}">Petrichor</a></li>
          <li><a href="${shoppingPath}">Shopping</a></li>
          <li aria-current="page">AIレコーダー必要度診断</li>
        </ol>
      </nav>
      ${disclosureHtml}
    </div>

    <header class="hero recorder-hero">
      <div class="container hero-grid">
        <div>
          <p class="eyebrow">AIレコーダーの選び方</p>
          <h1>会議のあと、<br>まだ議事録を<br>書いて<wbr>いますか。</h1>
          <p class="hero-lead">録音して、文字にして、要約まで。AIレコーダーに任せると、会議中はメモより会話に集中できます。聞き返しながら打ち直す時間も減らせます。あなたに合う1台と、3年間でかかるお金が1分で分かります。</p>
          <div class="hero-actions">
            <a class="button button-primary" href="#picks">3機種の違いを見る <span aria-hidden="true">↓</span></a>
            <a class="button button-secondary" href="#diagnosis">1分で診断する <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <figure class="recorder-hero-visual">
          <picture>
            <source type="image/avif" srcset="/static/shopping/ai-recorder-decision-640.avif 640w, /static/shopping/ai-recorder-decision-960.avif 960w, /static/shopping/ai-recorder-decision-1536.avif 1536w" sizes="(max-width: 900px) calc(100vw - 2rem), 520px">
            <source type="image/webp" srcset="/static/shopping/ai-recorder-decision-640.webp 640w, /static/shopping/ai-recorder-decision-960.webp 960w, /static/shopping/ai-recorder-decision-1536.webp 1536w" sizes="(max-width: 900px) calc(100vw - 2rem), 520px">
            <img class="editorial-image" src="/static/shopping/ai-recorder-decision-960.webp" alt="録音、文字起こし、情報管理、費用確認から購入判断へ進む流れのイメージ図" width="960" height="614" loading="eager" decoding="async">
          </picture>
          <figcaption>録音から文字起こし、要約までの流れ（イメージ図）</figcaption>
        </figure>
      </div>
    </header>

    <section class="section" id="picks" aria-labelledby="picks-title">
      <div class="container">
        <h2 id="picks-title">使い方で選ぶ、3つの機種</h2>
        <div class="type-grid" style="margin-top:1.5rem">
          <article class="type-card featured-type">
            <span class="tag">会議も電話も録りたいなら</span>
            <h3>PLAUD Note</h3>
            <p>カード型で、対面の会話とスマホの通話の両方に対応します。電話で決まった内容を、あとから文字で見返せます。音声をAIの学習に使わないと公式に案内しているので、仕事の会話を録る人にも選びやすい機種です。</p>
            <p>公式ストアの価格は22,000円でした（通常27,500円。2026年12月25日確認）。</p>
            <p><strong>気をつけること：</strong>月300分を超えて文字にするなら、有料プランの料金もかかります。</p>
            ${ctas.plaudNote}
          </article>
          <article class="type-card">
            <span class="tag">手ぶらで録りたいなら</span>
            <h3>PLAUD NotePin S</h3>
            <p>重さ約17gで、首や手首、えりもとに付けて使います。現場の打ち合わせや立ち話など、机にスマホを置けない場面でも録れます。両手が空くので、作業しながらの記録にも向きます。</p>
            <p><strong>気をつけること：</strong>スマホの通話は録音できません。前のモデルのNotePinは、公式ストアでは売り切れでした（2026年12月25日確認）。</p>
            ${ctas.plaudNotePin}
          </article>
          <article class="type-card">
            <span class="tag">毎月の料金を増やしたくないなら</span>
            <h3>Notta Memo</h3>
            <p>対面と通話の両方を録れて、月600分までの文字起こしと要約が追加料金なしで付いてきます。1時間の会議なら月10回分です。本体は23,500円（2026年12月25日確認）。毎月の料金を増やしたくない人に向いています。</p>
            <p><strong>気をつけること：</strong>プランによっては、音声が認識の学習に使われることがあります。2026年12月には外部からの攻撃でサービスが止まりました。仕事の録音なら、下の「録音データの扱い」を読んでから選んでください。</p>
            ${ctas.nottaMemo}
          </article>
        </div>
      </div>
    </section>

    <section class="section section-soft" id="diagnosis" aria-labelledby="diagnosis-title">
      <div class="container">
        <div class="diagnosis-wrap">
          <div class="diagnosis-intro">
            <div>
              <p class="eyebrow">1分診断</p>
              <h2 id="diagnosis-title">5つの質問で<wbr>合う1台が<wbr>分かります</h2>
              <p>スマホで足りる人には、そうお伝えします。</p>
            </div>
            <span class="privacy-chip">入力内容は送信・保存しません</span>
          </div>

          <form id="recorder-diagnosis" novalidate>
            <fieldset class="diagnosis-question">
              <legend><span class="question-no">01</span>月に何分くらい文字起こししますか？</legend>
              <p class="question-help">1時間の会議が週1回なら、月に約240分です。</p>
              <div class="answer-grid answer-grid-4">
                <label class="answer-option"><input type="radio" name="minutes" value="under120"><span>120分以下</span></label>
                <label class="answer-option"><input type="radio" name="minutes" value="under300"><span>121〜300分</span></label>
                <label class="answer-option"><input type="radio" name="minutes" value="under600"><span>301〜600分</span></label>
                <label class="answer-option"><input type="radio" name="minutes" value="under1200"><span>601〜1,200分</span></label>
                <label class="answer-option"><input type="radio" name="minutes" value="over1200"><span>1,200分超</span></label>
              </div>
            </fieldset>

            <fieldset class="diagnosis-question">
              <legend><span class="question-no">02</span>いちばん必要な録音方法は？</legend>
              <div class="answer-grid">
                <label class="answer-option"><input type="radio" name="mode" value="meeting"><span>机に置く対面録音</span></label>
                <label class="answer-option"><input type="radio" name="mode" value="call"><span>スマホ通話も録音</span></label>
                <label class="answer-option"><input type="radio" name="mode" value="wearable"><span>身につけて対面録音</span></label>
              </div>
            </fieldset>

            <fieldset class="diagnosis-question">
              <legend><span class="question-no">03</span>スマホ録音は、もう試しましたか？</legend>
              <div class="answer-grid">
                <label class="answer-option"><input type="radio" name="smartphone" value="not_tried"><span>まだ試していない</span></label>
                <label class="answer-option"><input type="radio" name="smartphone" value="insufficient"><span>試したが不便がある</span></label>
                <label class="answer-option"><input type="radio" name="smartphone" value="enough"><span>スマホで足りている</span></label>
              </div>
            </fieldset>

            <fieldset class="diagnosis-question">
              <legend><span class="question-no">04</span>毎月・毎年の料金がかかってもいいですか？</legend>
              <div class="answer-grid">
                <label class="answer-option"><input type="radio" name="subscription" value="yes"><span>必要なら払える</span></label>
                <label class="answer-option"><input type="radio" name="subscription" value="no"><span>本体代だけにしたい</span></label>
                <label class="answer-option"><input type="radio" name="subscription" value="unknown"><span>合計を見て決める</span></label>
              </div>
            </fieldset>

            <fieldset class="diagnosis-question">
              <legend><span class="question-no">05</span>録った音声の扱いで、気になることは？</legend>
              <div class="answer-grid">
                <label class="answer-option"><input type="radio" name="data_policy" value="standard"><span>特にない</span></label>
                <label class="answer-option"><input type="radio" name="data_policy" value="no_training"><span>AIの学習に使われたくない</span></label>
                <label class="answer-option"><input type="radio" name="data_policy" value="unconfirmed"><span>会社・学校のルールが分からない</span></label>
              </div>
            </fieldset>

            <div class="diagnosis-submit">
              <button class="button button-primary" type="submit">判定結果を見る</button>
              <a class="text-link" href="#comparison">先に比較表を見る →</a>
              <p class="form-status" id="diagnosis-form-status" tabindex="-1" aria-live="polite"></p>
            </div>
          </form>

          <section class="diagnosis-result" id="diagnosis-result" aria-live="polite" aria-labelledby="diagnosis-result-heading" hidden>
            <p class="eyebrow">判定結果</p>
            <h3 id="diagnosis-result-heading" tabindex="-1"></h3>
            <p id="diagnosis-result-summary"></p>
            <ul class="result-reasons" aria-label="判定理由">
              <li data-result-reason></li>
              <li data-result-reason></li>
              <li data-result-reason></li>
            </ul>

            <div class="result-panel" data-result-panel="policy_first" hidden>
              <h4>次にすること</h4>
              <p>機種ごとの音声の扱いは、下にまとめています。確認のときに見せる資料としても使えます。</p>
              <a href="#data-policy">録音データの扱いを見る →</a>
            </div>
            <div class="result-panel" data-result-panel="smartphone_first" hidden>
              <h4>無料で試せる方法</h4>
              <p>iPhone 12以降のボイスメモや、対応するPixelのレコーダーは、録音を文字にできます。Nottaの無料プランは月120分、1回3分までです。</p>
              <a href="#smartphone-options">スマホとの違いを見る →</a>
            </div>
            <div class="result-panel" data-result-panel="smartphone_continue" hidden>
              <h4>買わなくて大丈夫です</h4>
              <p>専用機が必要になるのは、通話を録りたいときや、録音の時間が長くなってきたときです。</p>
            </div>
            <div class="result-panel" data-result-panel="cost_first" hidden>
              <h4>3年間の合計を計算する</h4>
              <p>本体代と毎年の料金を足した金額が分かります。</p>
              <a href="#cost">計算する →</a>
            </div>
            <div class="result-panel" data-result-panel="plaud_note" hidden>
              <h4>PLAUD Noteを見てみる</h4>
              <p>価格はセールで変わります。今の値段は商品ページで見られます。</p>
              ${ctas.plaudNote}
            </div>
            <div class="result-panel" data-result-panel="plaud_notepin" hidden>
              <h4>PLAUD NotePin Sを見てみる</h4>
              <p>価格はセールで変わります。今の値段は商品ページで見られます。</p>
              ${ctas.plaudNotePin}
            </div>
            <div class="result-panel" data-result-panel="notta_memo" hidden>
              <h4>Notta Memoを見てみる</h4>
              <p>価格はセールで変わります。今の値段は商品ページで見られます。</p>
              ${ctas.nottaMemo}
            </div>
            <div class="result-panel" data-result-panel="card_compare" hidden>
              <h4>2つの機種を見比べる</h4>
              <p>今の値段、届く日、販売しているお店を見比べてください。</p>
              ${ctas.aiRecorder}
              ${ctas.plaudNote}
              ${ctas.nottaMemo}
            </div>
            <button class="result-reset" id="diagnosis-reset" type="button">条件を変えて再判定</button>
          </section>
        </div>
      </div>
    </section>

    <section class="section" id="cost" aria-labelledby="cost-title">
      <div class="container">
        <p class="eyebrow">かかるお金</p>
        <h2 id="cost-title">3年間でいくらかかる？</h2>
        <p class="section-intro">本体が安くても、毎年の料金で逆転することがあります。機種を選ぶと、3年間の合計が出ます。金額は2026年12月25日の公式表示なので、今の値段に直して使ってください。</p>

        <div class="cost-calculator">
          <div class="calculator-fields">
            <div class="calculator-field">
              <label for="cost-preset">機種とプラン</label>
              <select id="cost-preset">
                <option value="plaud_note_starter">PLAUD Note＋Starter（月300分）</option>
                <option value="plaud_note_pro">PLAUD Note＋Pro年額（月1,200分）</option>
                <option value="plaud_note_unlimited">PLAUD Note＋Unlimited年額（無制限）</option>
                <option value="plaud_notepin_starter">PLAUD NotePin S＋Starter（月300分）</option>
                <option value="notta_memo_starter">Notta Memo＋付属プラン（月600分）</option>
                <option value="notta_memo_premium">Notta Memo＋Premium年額（月1,800分）</option>
                <option value="custom">自分で入力</option>
              </select>
            </div>
            <div class="calculator-field">
              <label for="device-price">本体価格（税込・円）</label>
              <input id="device-price" type="number" min="0" max="10000000" step="1" value="22000" inputmode="numeric">
            </div>
            <div class="calculator-field">
              <label for="annual-price">年額プラン（税込・円）</label>
              <input id="annual-price" type="number" min="0" max="10000000" step="1" value="0" inputmode="numeric">
            </div>
            <div class="calculator-field">
              <label for="extra-cost">3年間の追加費用（アクセサリー等・円）</label>
              <input id="extra-cost" type="number" min="0" max="10000000" step="1" value="0" inputmode="numeric">
            </div>
            <div class="calculator-field">
              <label for="cost-budget">3年間の予算（任意・円）</label>
              <input id="cost-budget" type="number" min="0" max="10000000" step="1" placeholder="例：50000" inputmode="numeric">
            </div>
            <p class="calculator-note">計算式：本体価格＋年額プラン×3年＋追加費用。通信費、端末の買い替え、価格改定は含みません。</p>
            <p class="form-status" id="cost-error" aria-live="polite"></p>
          </div>
          <div class="cost-result" aria-live="polite">
            <p class="cost-result-label">3年間の総額</p>
            <p class="cost-result-total" id="cost-total">¥22,000</p>
            <p class="cost-result-monthly" id="cost-monthly"></p>
            <p class="cost-formula" id="cost-formula"></p>
            <p class="cost-budget" id="cost-budget-result"></p>
          </div>
        </div>
      </div>
    </section>

    <article class="article-body" id="comparison">
      <div class="reading">
        <h2>スマホと3機種の比較表</h2>
        <div class="comparison-wrap" role="region" aria-label="AIレコーダーとスマホ録音の公式条件比較" tabindex="0">
          <table class="comparison">
            <thead>
              <tr>
                <th scope="col">候補</th>
                <th scope="col">価格と、無料で文字にできる量</th>
                <th scope="col">録れるもの</th>
                <th scope="col">気をつけること</th>
              </tr>
            </thead>
            <tbody>
              <tr id="smartphone-options">
                <td>スマホだけ</td>
                <td>本体代なし。Notta無料プランは月120分、1回3分まで</td>
                <td>機種とアプリによる</td>
                <td>毎回アプリを開く手間がある</td>
              </tr>
              <tr>
                <td>PLAUD Note</td>
                <td>22,000円（通常27,500円）・月300分まで。増やすなら年16,800円で月1,200分</td>
                <td>対面＋スマホ通話</td>
                <td>月300分を超えると有料プランが必要</td>
              </tr>
              <tr>
                <td>PLAUD NotePin S</td>
                <td>28,600円・月300分まで</td>
                <td>身につける対面録音</td>
                <td>通話は録れない</td>
              </tr>
              <tr>
                <td>Notta Memo</td>
                <td>23,500円・月600分まで。増やすなら年14,220円で月1,800分</td>
                <td>対面＋スマホ通話</td>
                <td>本体の登録を外すと、無料分も使えなくなる</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2 id="data-policy">録音データの扱い</h2>
        <div class="source-note"><strong>録音するときは、先に相手へ伝えます。</strong><br>会社や学校の話を録るなら、録音のルールと、音声を保存してよい場所も聞いておきましょう。</div>
        <p>PLAUDは、音声と文字起こしをAIの学習に使わないと公式サポートで案内しています。Nottaは、音声と文字起こしの一部が認識の学習に使われる場合があり、使われないようにできるのはEnterpriseとBusiness Plusのプランだと案内しています（どちらも2026年8月8日確認）。社外に出せない会話を録るなら、この違いは大きなポイントです。</p>
        <p>Nottaは、外部からの攻撃を受けて2026年12月20日から22日までサービスを止めていました。今は使えるようになっています。録音や文字起こしの流出は確認されていないと12月23日に発表していますが、調査は続いています。どのサービスを使う場合も、大事な会議の録音は、自分のパソコンなどにも残しておくと安心です。</p>

        <h2>確認した公式情報</h2>
        <p>価格とプランは2026年12月25日、音声の扱いは8月8日に確認しました。どちらも変わることがあります。商品を実際に使ったレビューではないので、音質や文字起こしの正確さの順位は付けていません。</p>
        <ul class="source-list">
          <li><a href="https://jp.plaud.ai/products/plaud-note-ai-voice-recorder" target="_blank" rel="noopener">PLAUD Note 公式商品ページ</a></li>
          <li><a href="https://jp.plaud.ai/products/plaud-notepin-s" target="_blank" rel="noopener">PLAUD NotePin S 公式商品ページ</a></li>
          <li><a href="https://jp.plaud.ai/pages/plaud-device-comparison" target="_blank" rel="noopener">PLAUD 機種の比較表</a></li>
          <li><a href="https://jp.plaud.ai/pages/plaud-ai-plan-pricing" target="_blank" rel="noopener">PLAUD AI メンバーシップ料金</a></li>
          <li><a href="https://support.plaud.ai/hc/ja/articles/57744162858009-AI-%E5%87%A6%E7%90%86%E3%81%A7%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E4%BD%BF%E3%82%8F%E3%82%8C%E6%96%B9" target="_blank" rel="noopener">PLAUD AI処理時のデータ利用</a></li>
          <li><a href="https://www.notta.ai/hardware/memo" target="_blank" rel="noopener">Notta Memo 公式商品ページ</a></li>
          <li><a href="https://support.notta.ai/hc/ja/articles/60396438617883" target="_blank" rel="noopener">Notta サービス停止と復旧のお知らせ</a></li>
          <li><a href="https://www.notta.ai/pricing" target="_blank" rel="noopener">Notta 公式料金ページ</a></li>
          <li><a href="https://support.notta.ai/hc/ja/articles/38283709733787-%E3%82%B9%E3%82%BF%E3%83%BC%E3%82%BF%E3%83%BC%E3%83%97%E3%83%A9%E3%83%B3%E3%81%A8%E3%81%AF" target="_blank" rel="noopener">Notta Starterの適用条件</a></li>
          <li><a href="https://support.notta.ai/hc/ja/articles/25948519611291-AI%E5%AD%A6%E7%BF%92%E3%81%AB%E3%81%A4%E3%81%84%E3%81%A6" target="_blank" rel="noopener">Notta 音声認識のAI学習条件</a></li>
          <li><a href="https://support.apple.com/ja-jp/guide/iphone/iph00953a982/ios" target="_blank" rel="noopener">Apple iPhone ボイスメモの文字起こし</a></li>
          <li><a href="https://support.google.com/pixelphone/answer/16267698?hl=ja" target="_blank" rel="noopener">Google Pixel レコーダーの文字起こし</a></li>
        </ul>

        <h2>録ったあとを、もっと楽にする</h2>
        <ul>
          <li><a href="/ai-gijiroku-memo-jutsu/">${articleTitle("ai-gijiroku-memo-jutsu")}</a></li>
          <li><a href="/ai-mojiokoshi-seido-kaizen/">${articleTitle("ai-mojiokoshi-seido-kaizen")}</a></li>
          <li><a href="/kaigi-rokuon-mae-kakunin/">${articleTitle("kaigi-rokuon-mae-kakunin")}</a></li>
        </ul>
      </div>
    </article>
  </main>
  `;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "AIレコーダー必要度・3年総額診断",
      description: "5つの質問に答えると、合うAIレコーダーと3年間の合計金額が分かる無料診断。",
      url: canonical,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      browserRequirements: "JavaScript"
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Petrichor", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Shopping", item: `${siteUrl}${shoppingPath}` },
        { "@type": "ListItem", position: 3, name: "AIレコーダー必要度診断", item: canonical }
      ]
    }
  ];

  return {
    canonical,
    title: "AIレコーダーは必要？3年総額と用途で診断｜Petrichor Shopping",
    description: "会議も電話も録れるPLAUD Note、手ぶらのNotePin S、月600分まで追加料金なしのNotta Memo。5つの質問で合う1台が分かり、毎年の料金を含めた3年間の合計も計算できます。",
    body,
    jsonLd
  };
}
