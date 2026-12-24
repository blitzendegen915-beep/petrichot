// 「1分で判定 + 選び方」の型で作る購入前ガイド。
//
// - 1本ぶんのデータを GUIDES に足すと、ページ・一覧・sitemap・点検にまとめて反映される。
// - published が false のものは公開されない(オーナーの明示承認が必要。運用ルール11)。
//   手元で見るときだけ SHOPPING_PREVIEW=1 を付けてビルドする。
// - judge はブラウザで動く。外の変数を使わず、引数 v(回答)だけで結果を返すこと。
//   返す値: { title, text, points: [..], cta: links.jsonのキーの配列(空なら買わない判断) }
// - 特定の商品を順位づけしない。数値は出典があるものか、読者が入れた値の計算だけを出す。

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW = process.env.SHOPPING_PREVIEW === "1";
const CHECKED = "2026年12月23日";

const GUIDES = [
  {
    slug: "mobile-battery-flight-check",
    published: true,
    group: "持ち歩く",
    title: "モバイルバッテリーの選び方｜飛行機に持ち込めるかをWhで計算",
    short: "モバイルバッテリー",
    h1: "旅先で、<wbr>スマホの<br>電池切れに<wbr>焦らない。",
    description: "mAhからWhを計算し、飛行機に持ち込めるかの目安を確認できます。2027年1月から100Wh以下に制限する航空会社がある点と、容量・安全表示の見方も整理しました。",
    hook: "地図も切符も支払いもスマホ。旅の日の電池切れを防ぐ1台を選べます。飛行機に持ち込めるかも計算できます。",
    lead: "地図、切符、支払い。出かける日ほど、スマホの電池は早く減ります。カバンに1台あれば、夕方にコンセントを探し回らなくて済みます。飛行機に持ち込める容量かどうかも、ここで計算できます。",
    picks: [
      { key: "mobileBatterySmall", tag: "通勤・1泊の旅行に", name: "10,000mAhクラス", text: "カバンに入れっぱなしにしやすい大きさです。帰りの電車で電池が残り少なくなっても、慌てずに済みます。計算上は約37Whなので、100Wh以下に制限する航空会社でも容量は範囲内です。", weak: "タブレットまで充電するなら、容量が足りないことがあります。" },
      { key: "mobileBattery", tag: "連泊・タブレットも使うなら", name: "20,000mAhクラス", text: "夜に充電しそびれても、翌日を乗り切りやすい容量です。スマホとタブレットをまとめて充電したい人、家族と分け合いたい人に向きます。計算上は約74Whです。", weak: "そのぶん重くなります。毎日の持ち歩きには10,000mAhのほうが楽です。" },
    ],
    toolTitle: "飛行機に持ち込めるか計算する",
    fields: [
      { id: "mah", label: "容量(mAh)", type: "number", value: 10000, min: 1000, max: 100000, step: 100 },
      { id: "volt", label: "電池の電圧(V)", type: "number", value: 3.7, min: 3, max: 30, step: 0.01, hint: "本体の表示を優先。分からなければ3.7のまま" },
      { id: "count", label: "飛行機に持っていく個数", type: "number", value: 1, min: 1, max: 20, step: 1 },
      { id: "fly", label: "飛行機に乗る予定", type: "radio", options: [["yes", "ある"], ["no", "ない"]] },
    ],
    judge(v) {
      const wh = Math.round(((v.mah * v.volt) / 1000) * 10) / 10;
      const base = "計算結果は約" + wh + "Wh(" + v.mah + "mAh × " + v.volt + "V ÷ 1000)";
      if (v.fly === "no") return { title: "約" + wh + "Wh。普段使いなら容量と重さで選ぶ", text: "飛行機に乗らないなら、Whの上限は気にしなくて大丈夫です。毎日カバンに入れておける重さで選びましょう。", points: [base, "大容量ほど重くなりやすい", "PSEマークと事業者名を確認する"], cta: ["mobileBattery"] };
      if (wh > 160) return { title: "約" + wh + "Wh。機内に持ち込めない容量です", text: "国内の基準の160Whを超えています。飛行機で使う予定があるなら、容量の小さいものを選び直してください。", points: [base, "160Whを超えるものは持ち込めない", "預け荷物にも入れられない"], cta: ["mobileBatterySmall"] };
      if (v.count > 2) return { title: "個数が上限を超えています", text: "持ち込みは1人2個までです。持っていくものを2個以内に減らしてください。足りないときは、容量の大きい1台にまとめる方法もあります。", points: [base, "入力した個数は" + v.count + "個", "上限は1人2個まで"], cta: [] };
      if (wh > 100) return { title: "約" + wh + "Wh。航空会社によっては持ち込めません", text: "国内の基準では160Wh以下ですが、2027年1月1日から100Wh以下に制限する航空会社があります。乗る便の公式案内を確認してください。これから買うなら、100Wh以下が選びやすい範囲です。", points: [base, "国内の基準は160Wh以下・2個まで", "100Wh以下に制限する航空会社がある"], cta: ["mobileBatterySmall"] };
      return { title: "約" + wh + "Wh。100Wh以下の範囲です", text: "容量と個数は、国内の基準の範囲に収まります。機内では使えず、預け荷物にも入れられないので、手荷物に入れて持っていきます。", points: [base, "本体にWhの表示があるか確認する", "座席の近くで保管する"], cta: ["mobileBatterySmall"] };
    },
    conclusion: "迷ったら10,000mAh。毎日持ち歩ける重さで、飛行機の容量制限にも引っかかりにくい大きさです。連泊やタブレットも使う人は20,000mAhを選びます。",
    sections: [
      { h: "飛行機のルールで見るのはmAhではなくWh", html: `<p>商品名には「10000mAh」のような容量が大きく書かれています。一方、飛行機のルールで使われるのはWh(ワット時)です。Whは「mAh × 電圧 ÷ 1000」で計算できます。</p><p>国内では2026年4月から、機内に持ち込めるのは160Wh以下のもの2個までになりました。機内での充電や、モバイルバッテリーからほかの機器への給電もできません。</p><aside class="note-box"><strong>2027年1月1日からの変更に注意</strong><p>国土交通省は、この日以降、100Wh以下に制限する航空会社があると案内しています。すべての航空会社が同じ扱いとは限らないため、乗る便の公式案内を確認してください。</p></aside>` },
      { h: "容量ごとの違い", table: [["容量の目安", "Wh(3.7Vで計算)", "向く使い方", "気になる点"], ["5,000mAh", "約18.5Wh", "外出中にスマートフォンを足す", "何度も充電する旅行には足りないことがある"], ["10,000mAh", "約37Wh", "1泊程度の外出、通勤", "持ち歩く重さを確認"], ["20,000mAh", "約74Wh", "連泊、タブレットも使う", "重くなりやすく、普段は持て余すことがある"], ["30,000mAh", "約111Wh", "電源のない場所で長く使う", "100Wh以下に制限する航空会社では持ち込めない"]] },
      { h: "安全表示の見方", html: `<p>購入前に、PSEマークがあるか、その近くに製造・輸入事業者の名前があるかを確認します。販売ページの写真で見えない場合は、店に問い合わせるか、表示を確認できる商品を選びます。</p><p>すでに持っているものは、リコールの対象でないかも調べてください。膨らみ、異臭、異常な熱さに気づいたら、充電も使用もやめます。</p>` },
    ],
    skip: ["外出先でコンセントを使える時間があり、充電が切れて困ったことがない", "持っているものに異常がなく、リコールの対象でもない", "スマートフォンの電池の減りが急に早くなった(先に電池交換を検討)"],
    steps: ["1日で足りなくなる機器と、足りない回数を書き出す。", "mAhからWhを計算し、本体にWhの表示があるかも見る。", "PSEマークと事業者名を確認する。", "乗る航空会社の最新の案内を見る。", "差し込み口の形と出力を、使う機器と照らし合わせる。"],
    faq: [["預け荷物に入れてもよいですか？", "入れられません。機内に持ち込み、手元で保管します。頭上の棚ではなく、座席の近くに置くよう案内されています。"], ["mAhが同じなら、充電できる回数も同じですか？", "同じとは限りません。電圧を変えるときの損失や、機器側の電池の状態で変わります。"]],
    sources: [["国土交通省 機内持込・お預け手荷物における危険物について", "https://www.mlit.go.jp/koku/koku_fr2_000007.html"], ["政府広報オンライン 飛行機へ持ち込めないもの", "https://www.gov-online.go.jp/article/201412/entry-7500.html"], ["国民生活センター モバイルバッテリーの発煙・発火事故を防ぐために", "https://www.kokusen.go.jp/mimamori/mj_mailmag/mj-shinsen559.html"], ["総務省消防庁 購入時の確認", "https://www.fdma.go.jp/relocation/lithium-ion/buying/"]],
    related: ["/shopping/carry-on-suitcase-1-3-nights/", "/shopping/usb-c-charger-watt-check/"],
  },
  {
    slug: "web-meeting-mic-check",
    published: true,
    group: "会議・録音",
    title: "Web会議のマイクは必要？｜1分で分かる選び方",
    short: "Web会議のマイク",
    h1: "会議で<wbr>聞き返されない<br>声にする。",
    description: "声が聞き取りにくいと言われたときに、マイクを買うべきか、設定や置き方で直るかを1分で判定します。イヤホン型・卓上型・スピーカーフォンの違いも整理しました。",
    hook: "「声が遠いです」と言われる人へ。部屋と人数に合うマイクが分かります。",
    lead: "「すみません、もう一度お願いします」。声がこもっていると、話すたびに会議が止まります。使う部屋に合ったマイクに替えると、声の届き方は変えられます。設定だけで直ることもあるので、1分の判定も使ってください。",
    picks: [
      { key: "headset", tag: "家族の声や生活音がある部屋に", name: "ヘッドセット", text: "マイクがいつも口元にあるので、姿勢を変えても声の大きさが変わりにくい形です。家でも外でも、同じ聞こえ方で会議に出られます。", weak: "長くつけると疲れることがあります。重さと耳あての形を見て選んでください。" },
      { key: "usbMic", tag: "静かな自室で、席が決まっているなら", name: "卓上USBマイク", text: "机に置いてUSBでつなぐだけ。耳に何もつけずに話せるので、会議が続く日も楽です。動画の声入れや配信にも使い回せます。", weak: "キーボードの音も拾いやすいので、少し離して置ける机に向きます。" },
      { key: "speakerphone", tag: "会議室から何人かで参加するなら", name: "スピーカーフォン", text: "テーブルの真ん中に1台置けば、みんなの声を拾い、相手の声も全員で聞けます。1台のPCを囲んで大声を出す必要がなくなります。", weak: "相手の声が部屋に流れるので、周りに人がいる場所では使えません。" },
    ],
    toolTitle: "買うべきか、1分で判定する",
    fields: [
      { id: "tried", label: "今の機材で、置き方と設定を見直した？", type: "radio", options: [["no", "まだ"], ["yes", "見直した"]] },
      { id: "people", label: "同じ部屋から参加する人数", type: "radio", options: [["one", "自分だけ"], ["many", "2人以上"]] },
      { id: "noise", label: "まわりの音", type: "radio", options: [["quiet", "静か"], ["noisy", "生活音や話し声がある"]] },
      { id: "desk", label: "主に使う場所", type: "radio", options: [["fixed", "決まった机"], ["move", "あちこち移動する"]] },
    ],
    judge(v) {
      if (v.tried === "no") return { title: "まず、お金をかけずに直せるか試しましょう", text: "口とマイクの距離、会議アプリで選ばれているマイク、部屋の響きを見直します。録音して聞き返しても聞き取りにくければ、マイクを替える番です。上の3タイプから、部屋に合うものを選んでください。", points: ["会議アプリのマイク選択を確認", "30秒録音して聞き返す", "マイクに近づいて比べる"], cta: [] };
      if (v.people === "many") return { title: "スピーカーフォンが候補です", text: "同じ部屋の複数人の声を1台で拾い、相手の声もまとめて流せます。人数と机の広さに合うかを確認してください。", points: ["対応人数と集音範囲を見る", "1人1台で参加すると音が回りやすい", "響く部屋では置き場所も試す"], cta: ["speakerphone"] };
      if (v.noise === "noisy" || v.desk === "move") return { title: "口元にマイクがあるヘッドセットが候補です", text: "口との距離が変わりにくく、移動先でも条件をそろえやすい形です。長くつけていられる重さかも見ます。", points: ["マイクが口元に来る形か", "つなぎ方がPCに合うか", "装着の重さと締めつけ"], cta: ["headset"] };
      return { title: "机に置くUSBマイクが候補です", text: "静かな部屋で席が決まっているなら、耳に何もつけずに話せます。キーボードの音を拾いにくい置き方ができるかも確認します。", points: ["単一指向性かどうか", "消音ボタンの有無", "机に置く場所があるか"], cta: ["usbMic"] };
    },
    conclusion: "生活音がある部屋ならヘッドセット、静かな自室なら卓上マイク、会議室から何人かで出るならスピーカーフォン。先にアプリのマイク設定だけ見直してください。",
    sections: [
      { h: "買う前に試したい3つのこと", html: `<ol><li><strong>選ばれているマイクを見る。</strong>イヤホンをつないでも、アプリ側ではPC内蔵のマイクが選ばれていることがあります。</li><li><strong>口との距離を縮める。</strong>同じマイクでも、離れるほど部屋の響きやまわりの音が目立ちます。</li><li><strong>録音して自分で聞く。</strong>相手の「聞こえにくい」が、音量なのか、雑音なのか、途切れなのかを分けます。途切れるなら、通信環境が原因のこともあります。</li></ol>` },
      { h: "3つの形の違い", table: [["形", "向く場面", "向かない場面", "確認したい点"], ["ヘッドセット", "騒がしい場所、移動が多い", "長時間の装着がつらい", "接続方法、重さ、マイクの位置"], ["卓上USBマイク", "静かな部屋、席が決まっている", "生活音が多い、机が狭い", "指向性、消音ボタン、台座の大きさ"], ["スピーカーフォン", "同じ部屋に2人以上いる", "まわりに音を聞かせられない", "対応人数、集音範囲、電源"]] },
      { h: "AIで文字起こしをする人へ", html: `<p>文字起こしの間違いも、口との距離や話し方で変わります。会議の記録が目的なら、マイクを足す前に、録音の位置と話す順番を見直すほうが早い場合があります。録音するときは、参加者への確認も忘れないでください。</p>` },
    ],
    skip: ["設定か置き方を変えただけで、相手に普通に聞こえるようになった", "会議が月に数回で、スマートフォンのイヤホンで足りている", "声の途切れが問題で、原因が通信にある"],
    steps: ["同じ文を録音し、今の音を残しておく。", "会議アプリのマイク選択と入力の大きさを見る。", "困っている原因を、雑音・音量・途切れに分ける。", "PCの差し込み口と、対応するつなぎ方を確認する。", "届いたら同じ文を録音し、返品できる期間のうちに比べる。"],
    faq: [["雑音を消す機能があれば、うるさい場所でも大丈夫ですか？", "効き方は製品や音の種類で変わります。声まで変わることもあるので、届いたらすぐに録音で確かめてください。"], ["ワイヤレスと有線はどちらがよいですか？", "動きやすさを取るならワイヤレス、充電や接続の手間を減らしたいなら有線です。会社のPCでは、使える接続方法が決められていないかも確認します。"]],
    sources: [],
    related: ["/ai-mojiokoshi-seido-kaizen/", "/kaigi-rokuon-mae-kakunin/", "/shopping/ai-recorder-cost-check/"],
  },
  {
    slug: "ai-study-laptop-check",
    published: true,
    group: "仕事と学びの机",
    title: "AI・学習用ノートPCの選び方｜買い替えが必要か1分で判定",
    short: "AI・学習用ノートPC",
    h1: "PCが固まる時間、<br>もう<wbr>終わりに<wbr>しませんか。",
    description: "ChatGPTなどのAIやプログラミング学習のために、ノートPCを買い替えるべきかを1分で判定します。Copilot+ PCの条件と、メモリ・保存容量の見方も整理しました。",
    hook: "起動が遅い、すぐ固まる。AIと勉強に使いやすいノートPCの選び方です。",
    lead: "起動を待つ。タブを開くと止まる。毎日のことなので、積み重なるとかなりの時間です。AIや勉強に使うPCは、見るところを絞ればそれほど難しくありません。今のPCで足りるかどうかも、1分で分かります。",
    picks: [
      { key: "laptopStandard", tag: "AI・文書・プログラミングの勉強に", name: "メモリ16GBのノートPC", text: "ブラウザをいくつも開いて、AIと資料を並べて使う。そんな毎日の作業なら、まずこのクラスです。動画編集用の高い部品にお金をかけずに済みます。", weak: "メモリは、あとから増やせない機種があります。8GBと迷ったら16GBを選んでください。" },
      { key: "laptopCreator", tag: "動画編集や画像生成もするなら", name: "グラフィック性能の高いノートPC", text: "書き出しやプレビューの待ち時間を減らしたい人向けです。PCの中でAIを動かしてみたい人も、こちらから探します。", weak: "重くなり、値段も上がります。文書とブラウザだけなら、ここまでは要りません。" },
    ],
    toolTitle: "買い替えが必要か、1分で判定する",
    fields: [
      { id: "use", label: "主な使い道", type: "radio", options: [["web", "ブラウザのAI・文書"], ["code", "プログラミング学習"], ["heavy", "動画編集・PC内で動かすAI"]] },
      { id: "now", label: "今のPCの状態", type: "radio", options: [["fine", "困っていない"], ["slow", "遅い・固まる"], ["none", "PCがない"]] },
      { id: "os", label: "今のOSは更新が受けられる？", type: "radio", options: [["yes", "受けられる"], ["no", "受けられない"], ["unknown", "分からない・PCがない"]] },
      { id: "carry", label: "毎日持ち歩く？", type: "radio", options: [["yes", "持ち歩く"], ["no", "ほとんど家・職場"]] },
    ],
    judge(v) {
      const carry = v.carry === "yes" ? "持ち歩くなら、本体と充電器を合わせた重さを見る" : "持ち歩かないなら、画面の大きさを優先できる";
      if (v.now === "fine" && v.os !== "no" && v.use !== "heavy") return { title: "今のPCのままで始められます", text: "ブラウザで使うAIと勉強の始めなら、今のPCで十分です。浮いたお金は教材や周辺機器に回せます。固まる場面が増えてきたら、買い替えどきです。", points: [v.os === "unknown" ? "OSの更新が受けられるかだけ先に確認" : "OSの更新を続ける", "使わないアプリとタブを閉じる", "困った作業が出てから考える"], cta: [] };
      if (v.use === "heavy") return { title: "使うソフトの推奨条件から決めます", text: "動画編集やPC内で動かすAIは、ソフトによって必要な性能が大きく違います。使うソフトの公式の「推奨」条件を先に調べ、それを満たすものだけを比べてください。", points: ["最低条件ではなく推奨条件を見る", "グラフィック性能の指定を確認", carry], cta: ["laptopCreator"] };
      if (v.now === "slow" && v.os !== "no") return { title: "買う前に、遅い原因を1つ確かめる", text: "空き容量、自動で起動するアプリ、開いているタブを見直します。それでも遅ければ、メモリ16GB以上を目安に比べます。", points: ["保存容量の空きを見る", "再起動して同じ作業を試す", carry], cta: ["laptopStandard"] };
      return { title: "メモリ16GB以上のノートPCが候補です", text: "これから数年使う1台なら、メモリ16GB、保存容量256GB以上を出発点にすると比べやすくなります。" + (v.use === "code" ? "学習用も、入り口なら特別な性能は求められません。" : ""), points: ["メモリはあとから増やせない機種がある", "OSの種類とサポート期間を確認", carry], cta: ["laptopStandard"] };
    },
    conclusion: "文書、ブラウザのAI、プログラミングの勉強ならメモリ16GBのノートPCで選べば大丈夫です。高いAI対応モデルは、必要になってからで間に合います。",
    sections: [
      { h: "「AI対応PC」と、AIを使えるPCは別の話", html: `<p>ChatGPTやClaudeなどをブラウザで使う場合、答えを作る計算はサービス側で行われます。そのため「AI対応」と書かれていないPCでも使えます。</p><p>一方、Microsoftの「Copilot+ PC」は、PCの中でAIの処理を動かすための条件を満たした機種です。Microsoftは、毎秒40兆回以上の計算ができるNPU、16GBのメモリ、256GB以上の保存容量を条件に挙げています。この機能を使いたい人には意味がありますが、ブラウザのAIだけなら必須ではありません。</p>` },
      { h: "使い道ごとの見どころ", table: [["使い道", "先に見る点", "優先度を下げられる点"], ["ブラウザのAI・文書", "メモリ、画面の見やすさ、重さ", "高いグラフィック性能、NPU"], ["プログラミング学習", "メモリ、キーボード、OSと教材の相性", "最上位のCPU"], ["動画編集・PC内のAI", "使うソフトの推奨条件、グラフィック性能、冷却", "薄さと軽さ"]] },
      { h: "中古や型落ちを選ぶときの注意", html: `<p>価格だけでなく、OSの更新を受けられるかを確認します。Windows 10は2025年10月に通常のサポートが終わっています。Windows 11に対応しない機種は、安くても候補から外すほうが無難です。電池の減り具合、保証、返品の条件も見ておきます。</p>` },
    ],
    skip: ["今のPCで困っておらず、OSの更新も受けられる", "学習を始める前で、何に使うかがまだ決まっていない", "学校や会社から貸し出される予定がある"],
    steps: ["使うソフトと教材の公式の動作条件を書き出す。", "メモリと保存容量を、あとから増やせるか確認する。", "学校や会社に、指定のOSや条件がないか聞く。", "本体と充電器を合わせた重さを見る。", "保証、返品条件、OSのサポート期間を確認する。"],
    faq: [["プログラミングを学ぶなら、MacとWindowsのどちらですか？", "学ぶ内容によります。教材が使っているOSに合わせると、最初の準備でつまずきにくくなります。iPhone向けのアプリを作るなら、Macが必要です。"], ["タブレットでも足りますか？", "AIとの会話や調べものならできます。プログラミングや表計算を長く使うなら、キーボードと複数の画面を扱いやすいPCのほうが向きます。"]],
    sources: [["Microsoft Copilot+ PCのハードウェア要件", "https://support.microsoft.com/en-us/topic/windows-next-generation-ai-device-hardware-requirements-35782169-6eab-4d63-a5c5-c498c3037364"], ["Microsoft Copilot+ PC", "https://www.microsoft.com/ja-jp/windows/copilot-plus-pcs"]],
    related: ["/programming-gakushuu-to-ai/", "/learning/dokugaku-mazu-nishuukan/", "/shopping/mobile-monitor-check/"],
  },
  {
    slug: "mobile-monitor-check",
    published: true,
    group: "仕事と学びの机",
    title: "モバイルモニターの選び方｜USB-Cで映るか買う前に判定",
    short: "モバイルモニター",
    h1: "資料を見ながら、<br>そのまま<wbr>書ける机に。",
    description: "USB-Cがあっても映像が出ないPCがあります。モバイルモニターを買う前に、つなげるか、据え置きのほうが合うかを1分で判定します。",
    hook: "左に資料、右に文書。ウィンドウの切り替えをなくす2枚目の画面です。",
    lead: "左に資料、右に書きかけの文書。画面が2枚あると、ウィンドウを何度も切り替えなくて済みます。モバイルモニターなら、出張先やカフェでも同じように使えます。つながらないPCもあるので、買う前にここで確かめてください。",
    picks: [
      { key: "mobileMonitor", tag: "外でも2画面で使いたいなら", name: "モバイルモニター", text: "ノートPCと一緒にカバンに入れられます。使うときだけ広げて、終わったら片づく。机が狭い家でも、置き場所に困りません。", weak: "PCのUSB-Cが映像に対応していないと、ケーブル1本では映りません。その場合はHDMIでつなぎます。" },
      { key: "deskMonitor", tag: "家の机で長く使うなら", name: "据え置きモニター", text: "大きな文字で読めて、画面を目の高さに合わせやすいのが強みです。ノートPCをのぞき込む姿勢がつらい人は、こちらのほうが変化を感じやすいはずです。", weak: "置きっぱなしになります。机の奥行きを測ってから選んでください。" },
    ],
    toolTitle: "自分のPCで映るか、判定する",
    fields: [
      { id: "port", label: "PCの映像出力", type: "radio", options: [["usbc", "USB-Cが映像出力に対応"], ["hdmi", "HDMIがある"], ["unknown", "分からない"]] },
      { id: "place", label: "2枚目の画面を使う場所", type: "radio", options: [["move", "外出先・部屋を移動"], ["fixed", "同じ机だけ"]] },
      { id: "need", label: "画面が足りず困る頻度", type: "radio", options: [["often", "ほぼ毎日"], ["rare", "たまに"]] },
    ],
    judge(v) {
      if (v.need === "rare") return { title: "まずは画面を2つに分けて試しましょう", text: "Windowsでは「Windowsキー＋左右の矢印」で、画面を半分ずつ使えます。1週間試して、それでも足りない作業が残るかを見てください。", points: ["左右の分割を試す", "文字の表示倍率を下げてみる", "足りない作業を書き留める"], cta: [] };
      if (v.port === "unknown") return { title: "買う前に、映像出力の確認が先です", text: "PCの型番で公式の仕様表を開き、USB-Cの欄に「DisplayPort Alt Mode」「映像出力」「Thunderbolt」などの記載があるかを探します。", points: ["充電できても映るとは限らない", "差し込み口ごとに違うことがある", "HDMIがあれば別の選択肢になる"], cta: [] };
      if (v.place === "fixed") return { title: "据え置きのモニターも比べてください", text: "同じ机だけで使うなら、大きい画面のほうが見やすく、高さも合わせやすくなります。机の奥行きを測ってから比べます。", points: ["持ち運ばないなら軽さは不要", "机の奥行きを測る", v.port === "usbc" ? "USB-C対応なら配線を減らせる" : "HDMIでつなげる"], cta: ["deskMonitor"] };
      return { title: v.port === "usbc" ? "USB-Cでつなぐモバイルモニターが候補です" : "HDMI対応のモバイルモニターが候補です", text: v.port === "usbc" ? "映像に対応したケーブルが付くか、別の電源が必要かを確認します。" : "HDMIは映像用なので、画面の電源を別に取る必要があります。持ち歩く電源とケーブルも含めて考えます。", points: ["付属ケーブルの対応を見る", "カバーやスタンド込みの重さを見る", v.port === "usbc" ? "PCの電池の減りが早くなる" : "HDMIの端子の大きさを確認"], cta: ["mobileMonitor"] };
    },
    conclusion: "外でも使うならモバイルモニター、家の机だけなら据え置き。どちらも、買う前にPCのUSB-Cが映像に対応しているかを見てください。",
    sections: [
      { h: "USB-Cなのに映らない理由", html: `<p>USB-Cは差し込み口の形の名前です。充電だけ、データだけ、映像も出せるものが、同じ形をしています。映像を出すには、PC側の差し込み口が「DisplayPort Alt Mode」などに対応している必要があります。</p><p>ケーブルにも違いがあります。充電用のケーブルでは映らないことがあるため、モニターの付属品か、映像対応と書かれたものを使います。</p>` },
      { h: "モバイルと据え置きの違い", table: [["種類", "向く場面", "向かない場面", "確認したい点"], ["モバイルモニター", "外出先や部屋を移して使う", "同じ机で長時間使う", "映像入力、電源、カバー込みの重さ"], ["据え置きモニター", "決まった机で長く使う", "片づける必要がある", "机の奥行き、高さ調整、端子"], ["画面の分割", "たまに2つ並べたい", "細かい表や図を常に並べる", "今のPCで無料で試せる"]] },
      { h: "見やすさは高さで変わる", html: `<p>モバイルモニターは、机に直接置くと画面が低くなります。長く使うなら、台やスタンドで高さを合わせられるかを見ておきます。光が映り込みにくい表面かどうかも、窓の近くで使う人には大事な点です。</p>` },
    ],
    skip: ["画面の分割で作業が回っている", "PCの映像出力をまだ確認していない", "自宅のテレビやモニターをつなげば足りる"],
    steps: ["PCの型番で、公式の仕様表を開く。", "USB-CとHDMIの映像対応を、差し込み口ごとに見る。", "付属ケーブルの種類と長さを確認する。", "電源をPCから取るのか、別に用意するのかを見る。", "カバーやスタンドを含む重さを確認する。"],
    faq: [["スマートフォンもつなげますか？", "映像出力に対応した機種ならつなげます。USB-Cでも対応しない機種があるため、スマートフォン側の仕様を確認してください。"], ["ゲーム機でも使えますか？", "HDMIなどの入力があれば使える場合があります。ゲーム機側の公式情報で、つなぎ方と必要な電源を確認します。"]],
    sources: [["ASUS USB-Cポートがポータブルディスプレイの表示に対応しているか確認する方法", "https://www.asus.com/jp/support/FAQ/1048768"]],
    related: ["/shopping/ai-study-laptop-check/", "/shopping/usb-c-charger-watt-check/", "/ai-presentation-shiryou-tsukurikata/"],
  },
  {
    slug: "usb-c-charger-watt-check",
    published: true,
    group: "持ち歩く",
    title: "USB-C充電器の選び方｜必要なW数を計算する",
    short: "USB-C充電器",
    h1: "出張の充電器、<br>1つに<wbr>まとめる。",
    description: "ノートPCとスマートフォンを1台で充電したい人向けに、必要なW数を計算します。同時に使うと出力が分かれる点と、ケーブルの60W・240W表示の見方も整理しました。",
    hook: "PC用、スマホ用、タブレット用。3つの充電器を1つに減らせます。",
    lead: "PC用、スマホ用、タブレット用。出かけるたびに充電器を3つ詰めるのは重いし、ホテルのコンセントも足りません。必要なW数が分かれば、1つにまとめられます。下に数字を入れると計算できます。",
    picks: [
      { key: "chargerPc", tag: "ノートPCとスマホをまとめて", name: "ノートPC対応のUSB-C充電器", text: "PCに付いてきた大きな充電器は、家に置いたままにできます。カバンが軽くなり、出張の荷造りで入れ忘れる物も1つ減ります。", weak: "2台つなぐと、1台あたりの出力が下がります。商品ページの「同時使用時」の表を見てください。" },
      { key: "chargerSmall", tag: "スマホとタブレットだけなら", name: "小型のUSB-C充電器", text: "ポーチに入る大きさのものが多く、コンセントの隣もふさぎにくい形を選べます。家用とは別に、カバンに入れておく1つにも向きます。", weak: "ノートPCの充電には力が足りないことがあります。" },
    ],
    toolTitle: "自分に必要なW数を計算する",
    fields: [
      { id: "pc", label: "ノートPCの充電器(W)", type: "number", value: 65, min: 0, max: 240, step: 1, hint: "本体や純正充電器の表示。V×Aでも計算できます。使わなければ0" },
      { id: "phone", label: "スマホ・タブレットの合計(W)", type: "number", value: 20, min: 0, max: 200, step: 1 },
      { id: "same", label: "同時に充電する？", type: "radio", options: [["yes", "同時にする"], ["no", "1台ずつ"]] },
      { id: "have", label: "今の充電器で困っている？", type: "radio", options: [["yes", "荷物・差し込み口を減らしたい"], ["no", "特に困っていない"]] },
    ],
    judge(v) {
      const need = v.same === "yes" ? v.pc + v.phone : Math.max(v.pc, v.phone);
      if (need <= 0) return { title: "充電する機器のW数を入れてください", text: "純正の充電器に書かれた数字を入れると計算できます。", points: ["「20V 3.25A」なら65W", "分からなければ機種の公式仕様を見る"], cta: [] };
      const cable = Math.max(v.pc, v.phone) > 60 ? "ケーブルは60W用では足りず、240W表示のものが目安" : "ケーブルは60W表示のもので足りる計算";
      const base = (v.same === "yes" ? "同時に使う合計" : "いちばん大きい機器") + "は" + need + "W";
      if (v.have === "no") return { title: "今の充電器のままで大丈夫です", text: "困っていないなら、そのままで大丈夫です。出張で荷物を減らしたくなったら、この数字以上のものを選んでください。", points: [base, cable], cta: [] };
      return { title: (v.same === "yes" ? "合計" : "") + need + "W以上が目安です", text: "「合計」の数字だけでなく、2台つないだときに各差し込み口が何Wになるかを、商品の表で確認します。" + (v.pc > 0 ? "PC側に" + v.pc + "W以上が割り当てられるものを選びます。" : ""), points: [base, cable, "PSEマークを確認する"], cta: v.pc > 0 ? ["chargerPc"] : ["chargerSmall"] };
    },
    conclusion: "PCの充電器に書かれたW数に、スマホの分を足した数字以上のものを選びます。「2台同時につないだとき、PCに何W届くか」まで見れば失敗しにくくなります。",
    sections: [
      { h: "「合計100W」でもPCに100Wは届かないことがある", html: `<p>差し込み口が複数ある充電器は、つなぐ台数で出力が分かれます。たとえば1台なら100W、2台なら65Wと30Wのように変わる商品があります。商品ページの「同時使用時の出力」の表を見てください。</p><p>PCに届くW数が足りないと、充電が遅くなったり、使いながらだと電池が減ったりすることがあります。</p>` },
      { h: "ケーブルにも上限がある", html: `<p>USB-C同士のケーブルには、対応するW数があります。現在の規格の表示は60Wと240Wの2種類です。以前の規格の100W対応品も売られています。PCを60Wより大きい出力で充電するなら、ケーブルの表示も確認します。</p>` },
      { h: "使い方ごとの選び方", table: [["使い方", "見る点", "注意点"], ["スマホ1台", "機種が対応する充電規格", "大きいW数を買っても、機種の上限より速くはならない"], ["PCとスマホを同時に", "2台つないだときの配分", "PCに必要なW数が保たれるか"], ["出張・通勤", "大きさ、重さ、プラグが折りたためるか", "コンセントで隣をふさがないか"]] },
    ],
    skip: ["純正の充電器で困っていない", "PCがUSB-Cでの充電に対応していない", "職場と自宅にすでに充電器がある"],
    steps: ["PCと純正充電器のW数を確認する。", "PCがUSB-C充電に対応しているか、公式仕様で見る。", "同時に使ったときの出力の表を見る。", "ケーブルの対応W数を確認する。", "PSEマークと保証を確認する。"],
    faq: [["必要より大きいW数の充電器を使っても大丈夫ですか？", "USB PDでは、機器と充電器がやり取りして受け取る電力を決めます。そのため、規格に沿ったもの同士なら、大きい充電器を使うこと自体は問題ありません。機器側の案内も確認してください。"], ["ノートPCは、どれもUSB-Cで充電できますか？", "できない機種もあります。USB-Cがあっても、充電に対応していない場合があります。機種の公式仕様で確認します。"]],
    sources: [["USB-IF USB Charger (USB Power Delivery)", "https://www.usb.org/usb-charger-pd"]],
    related: ["/shopping/mobile-battery-flight-check/", "/shopping/mobile-monitor-check/"],
  },
  {
    slug: "external-ssd-capacity-check",
    published: true,
    group: "仕事と学びの机",
    title: "外付けSSDの容量の選び方｜必要なGBを計算する",
    short: "外付けSSD",
    h1: "「容量が<wbr>いっぱいです」を、<br>もう<wbr>見たくない。",
    description: "今のデータ量と毎月増える量から、外付けSSDに必要な容量を計算します。1台だけではバックアップにならない理由と、HDDやクラウドとの使い分けも整理しました。",
    hook: "写真や動画を消さずに、PCの空きを取り戻す。必要な容量も計算できます。",
    lead: "どの写真を消そうか迷う時間は、もったいない。外付けの保存先に移せば、消さずにPCの空きを増やせます。何GB買えばいいかは、下の計算で分かります。",
    picks: [
      { key: "externalSsd", tag: "持ち歩く・つないだまま作業するなら", name: "外付けSSD", text: "中に動く部品がないので、カバンに入れて持ち歩く使い方に向きます。写真の整理や動画の編集を、つないだまま進めたい人はこちらです。", weak: "同じ容量なら、HDDより高めです。" },
      { key: "externalHdd", tag: "とにかくたくさん残したいなら", name: "外付けHDD", text: "同じ予算なら、SSDより大きな容量を選びやすいのがHDDです。家に置いて、写真や動画をまとめて残しておく使い方に向きます。", weak: "落とすと壊れやすいので、持ち歩きには向きません。" },
    ],
    toolTitle: "何GB買えばいいか計算する",
    fields: [
      { id: "now", label: "今入れたいデータ(GB)", type: "number", value: 200, min: 0, max: 20000, step: 10 },
      { id: "add", label: "1か月に増える量(GB)", type: "number", value: 10, min: 0, max: 2000, step: 1 },
      { id: "years", label: "使う年数", type: "number", value: 3, min: 1, max: 10, step: 1 },
      { id: "role", label: "主な目的", type: "radio", options: [["work", "作業・持ち運び"], ["backup", "バックアップ"], ["archive", "あまり開かない保管"]] },
    ],
    judge(v) {
      const total = v.now + v.add * 12 * v.years;
      const need = Math.ceil(total / 0.8);
      const sizes = [500, 1000, 2000, 4000];
      const pick = sizes.find((s) => s >= need);
      const name = (s) => (s >= 1000 ? s / 1000 + "TB" : s + "GB");
      const base = v.years + "年後の合計は約" + total + "GB";
      const room = "2割の空きを残すと約" + need + "GB";
      if (total < 50) return { title: "買わずに、今ある保存先で足りそうです", text: "この量なら、PCの空きや、いま使っているクラウドに入るかもしれません。先に空き容量を見てください。", points: [base, "PCの空き容量を見る", "クラウドの残りを見る"], cta: [] };
      if (!pick || v.role === "archive") return { title: "容量を優先して、HDDも比べてください", text: "たまにしか開かないデータや大きな容量では、速さより保存できる量を優先できます。落下に弱い点には注意します。", points: [base, room, "HDDは持ち歩きより据え置き向き"], cta: ["externalHdd"] };
      return { title: name(pick) + "が目安です", text: v.role === "backup" ? "バックアップなら、元のデータを消さずに残すことが前提です。SSDに移して元を消すと、1か所にしかない状態に戻ります。" : "作業用なら、PC側の差し込み口の速さも確認します。古い差し込み口では、SSDの速さを生かせません。", points: [base, room, "表示より実際に使える容量は少なく見える"], cta: ["externalSsd"] };
    },
    conclusion: "持ち歩いて使うならSSD、家で大量に残すならHDD。容量は、計算で出た数字より1つ上を選ぶと、すぐ足りなくなるのを防げます。",
    sections: [
      { h: "移しただけではバックアップにならない", html: `<p>PCの空きを作るためにデータを外付けへ移し、元を消すと、そのデータは1か所にしかありません。落とす、なくす、壊れると、そこで終わりです。</p><p>なくすと困るものは、PC・外付け・クラウドのうち2か所以上に置きます。月に1回、実際に開けるかも確かめておくと安心です。</p>` },
      { h: "SSD・HDD・クラウドの違い", table: [["保存先", "向く使い方", "気になる点"], ["外付けSSD", "持ち運び、作業しながらの読み書き", "同じ容量のHDDより高い傾向"], ["外付けHDD", "大量の保管、据え置きのバックアップ", "衝撃に弱く、持ち歩きに向かない"], ["クラウド", "複数の機器で使う、災害や紛失への備え", "継続費用、通信、入れてよい情報の決まり"]] },
      { h: "速さは差し込み口との組み合わせで決まる", html: `<p>商品に書かれた最大の速さは、PC側も同じ規格に対応しているときの数字です。写真や文書を保存するだけなら、最速の製品を選ばなくても困りにくいでしょう。動画を直接編集する人は、PCの差し込み口の規格から確認します。</p><p>極端に大きな容量なのに安すぎる商品は、表示どおりに保存できない場合があります。メーカー名、保証、販売元を確認してください。</p>` },
    ],
    skip: ["PCかクラウドに十分な空きがある", "使わないデータを消せば足りる", "会社のデータで、外付けへの保存が禁止されている"],
    steps: ["今のデータ量と空き容量を確認する。", "先月から何GB増えたかを見る。", "PCの差し込み口の形と規格を確認する。", "大事なデータの、もう1つの置き場所を決める。", "保証期間と販売元を確認する。"],
    faq: [["1TBなのに、PCでは少なく表示されるのはなぜですか？", "メーカーとPCで、容量の数え方が違うためです。1TBのSSDは、Windowsでは約931GBと表示されます。故障ではありません。"], ["USBメモリでは足りませんか？", "書類を受け渡すだけなら足ります。長く保管するデータや、何度も書き込む作業には、SSDなどのほうが向きます。"]],
    sources: [],
    related: ["/ai-prompt-kanri-memo/", "/shopping/ai-study-laptop-check/"],
  },
];

// ---------------------------------------------------------------------------

const EXISTING = {
  "/shopping/ai-recorder-cost-check/": "AIレコーダーは必要？3年総額と用途で診断",
  "/shopping/carry-on-suitcase-1-3-nights/": "1〜3泊向け機内持ち込み対応スーツケースの選び方",
};

export const activeGuides = GUIDES.filter((g) => g.published || PREVIEW);
export const guidePath = (g) => `/shopping/${g.slug}/`;
export const guideLinkKeys = (g) => [...new Set([...g.judge.toString().matchAll(/cta: ([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/"([A-Za-z]+)"/g)].map((x) => x[1])))];

function esc(s) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// 関連リンクの文言は、実在する記事のタイトルから取る。公開されていないページへは張らない。
function relatedTitle(url) {
  if (EXISTING[url]) return EXISTING[url];
  const g = GUIDES.find((x) => guidePath(x) === url);
  if (g) return activeGuides.includes(g) ? g.title : null;
  const learning = url.startsWith("/learning/");
  const slug = url.split("/").filter(Boolean).pop();
  const file = path.join(HERE, "..", learning ? "learning" : "affiliate", "content", `${slug}.md`);
  const m = fs.readFileSync(file, "utf8").match(/^title:\s*(.+)$/m);
  if (!m) throw new Error(`関連リンクの記事が見つかりません: ${url}`);
  return m[1].trim();
}

function field(f) {
  if (f.type === "number") {
    return `<label class="guide-number"><span>${esc(f.label)}</span><input type="number" name="${f.id}" value="${f.value}" min="${f.min}" max="${f.max}" step="${f.step}" inputmode="decimal" required>${f.hint ? `<small>${esc(f.hint)}</small>` : ""}</label>`;
  }
  return `<fieldset class="guide-choice"><legend>${esc(f.label)}</legend><div class="guide-options" style="--n:${f.options.length}">${f.options
    .map(([v, t]) => `<label class="answer-option"><input type="radio" name="${f.id}" value="${v}" required><span>${esc(t)}</span></label>`)
    .join("")}</div></fieldset>`;
}

function table(rows) {
  const [head, ...body] = rows;
  return `<div class="comparison-wrap" role="region" aria-label="比較表" tabindex="0"><table class="comparison"><thead><tr>${head.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

export function createGuidePage(g, { siteUrl, disclosureHtml, cta }) {
  const canonical = siteUrl + guidePath(g);
  const numbers = g.fields.filter((f) => f.type === "number");
  const radios = g.fields.filter((f) => f.type === "radio");
  const related = g.related.map((u) => [u, relatedTitle(u)]).filter(([, t]) => t);
  const body = `
  <main id="main">
    <div class="container">
      <nav class="crumbs" aria-label="パンくず"><ol>
        <li><a href="/">Petrichor</a></li><li><a href="/shopping/">Shopping</a></li><li aria-current="page">${esc(g.short)}</li>
      </ol></nav>
      ${disclosureHtml}
    </div>
    <header class="hero article-hero guide-hero">
      <div class="container">
        <p class="eyebrow">${esc(g.short)}</p>
        <h1>${g.h1}</h1>
        <p class="hero-lead">${esc(g.lead)}</p>
        <div class="hero-actions">
          <a class="button button-primary" href="#picks">合うタイプを見る <span aria-hidden="true">↓</span></a>
          <a class="button button-secondary" href="#check">${g.fields.some((f) => f.type === "number") ? "計算する" : "1分で判定する"} <span aria-hidden="true">↓</span></a>
        </div>
      </div>
    </header>
    <section class="container guide-picks" id="picks" aria-labelledby="picks-title">
      <h2 id="picks-title">使い方で選ぶ、${g.picks.length}つのタイプ</h2>
      <div class="type-grid pick-grid">
        ${g.picks.map((k, i) => `<article class="type-card${i === 0 ? " featured-type" : ""}">
          <span class="tag">${esc(k.tag)}</span>
          <h3>${esc(k.name)}</h3>
          <p>${esc(k.text)}</p>
          <p class="pick-weak"><strong>気をつけること：</strong>${esc(k.weak)}</p>
          ${cta(k.key, "pick")}
        </article>`).join("\n        ")}
      </div>
    </section>
    <div class="container guide-tool-wrap" id="check">
      <section class="guide-tool" aria-labelledby="tool-title">
        <h2 id="tool-title">${esc(g.toolTitle)}</h2>
        <form id="guide-form">
          ${numbers.length ? `<div class="guide-numbers">${numbers.map(field).join("")}</div>` : ""}
          ${radios.map(field).join("")}
          <div class="guide-submit"><button class="button button-primary" type="submit">判定する <span aria-hidden="true">→</span></button><span>入力内容は送信・保存しません</span></div>
        </form>
        <div class="guide-result" id="guide-result" aria-live="polite" tabindex="-1" hidden>
          <p class="eyebrow">あなたの結果</p>
          <h3 data-title></h3>
          <p data-text></p>
          <ul data-points></ul>
          <div class="guide-ctas">
            ${guideLinkKeys(g).map((k) => `<div data-cta="${k}" hidden>${cta(k, "result_primary")}</div>`).join("")}
            <p data-nobuy hidden>今回は、買わずに済みそうです。</p>
          </div>
        </div>
        <noscript><p>計算と判定にはJavaScriptが必要です。タイプ別の説明と比較表は、そのまま読めます。</p></noscript>
      </section>
    </div>
    <article class="article-body">
      <div class="reading">
        <div class="lead-box"><strong>迷ったら：</strong>${esc(g.conclusion)}</div>
        ${g.sections.map((s) => `<h2>${esc(s.h)}</h2>${s.html || ""}${s.table ? table(s.table) : ""}`).join("\n        ")}
        <h2>買わなくてよい人</h2>
        <ul>${g.skip.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        <h2>注文する前に見るところ</h2>
        <ol class="checklist">${g.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
        <p><a class="button button-primary" href="#picks">タイプ別のおすすめに戻る <span aria-hidden="true">↑</span></a></p>
        <section class="faq"><h2>よくある質問</h2>${g.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</section>
        ${related.length ? `<h2>あわせて読みたい</h2><ul>${related.map(([u, t]) => `<li><a href="${u}">${esc(t)}</a></li>`).join("")}</ul>` : ""}
        ${g.sources.length ? `<h2>確認した情報</h2><ul>${g.sources.map(([t, u]) => `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(t)}</a></li>`).join("")}</ul>` : ""}
        <p class="guide-about">商品を実際に使ったレビューではありません。公式情報と仕様をもとに、選び方をまとめています（${CHECKED}確認）。価格と在庫は、楽天市場の商品ページで見てください。</p>
      </div>
    </article>
  </main>`;
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, mainEntityOfPage: canonical, author: { "@type": "Organization", name: "Petrichor" }, publisher: { "@type": "Organization", name: "Petrichor", url: siteUrl } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Petrichor", siteUrl], ["Shopping", `${siteUrl}/shopping/`], [g.short, canonical]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
  ];
  const nums = JSON.stringify(numbers.map((f) => f.id));
  const script = `(() => {
    const judge = ${g.judge.toString().replace(/^judge/, "function")};
    const form = document.getElementById("guide-form"), box = document.getElementById("guide-result");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      for (const k of ${nums}) v[k] = Number(v[k]);
      const r = judge(v);
      box.querySelector("[data-title]").textContent = r.title;
      box.querySelector("[data-text]").textContent = r.text;
      box.querySelector("[data-points]").replaceChildren(...r.points.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
      box.querySelectorAll("[data-cta]").forEach((el) => { el.hidden = !r.cta.includes(el.dataset.cta); });
      box.querySelector("[data-nobuy]").hidden = r.cta.length > 0;
      box.hidden = true; void box.offsetWidth; box.hidden = false;
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  })();`;
  return { title: `${g.title}｜Petrichor Shopping`, description: g.description, canonical, body, jsonLd, script };
}

// 一覧ページの棚。既存の2本も同じ棚に並べる。
export function guideShelf() {
  if (!activeGuides.length) return "";
  const all = [
    { group: "会議・録音", url: "/shopping/ai-recorder-cost-check/", name: "AIレコーダー", text: "録音から文字起こし、要約まで。会議のあとの議事録づくりを軽くします。" },
    { group: "持ち歩く", url: "/shopping/carry-on-suitcase-1-3-nights/", name: "機内持ち込みスーツケース", text: "荷物の受け取りを待たずに、着いたらすぐ動ける。1〜3泊向けの選び方です。" },
    ...activeGuides.map((g) => ({ group: g.group, url: guidePath(g), name: g.short, text: g.hook })),
  ];
  const groups = [...new Set(all.map((x) => x.group))];
  return `
    <section class="section" id="guides"><div class="container">
      <h2>何に困っていますか？</h2>
      <p class="section-intro">困りごとから、合う道具を選べます。</p>
      ${groups.map((gr) => `<h3 class="shelf-title">${esc(gr)}</h3><div class="path-grid">${all.filter((x) => x.group === gr).map((x) => `<a class="path-card shelf-card" href="${x.url}"><h4>${esc(x.name)}</h4><p>${esc(x.text)}</p><span class="shelf-go">おすすめのタイプを見る →</span></a>`).join("")}</div>`).join("")}
    </div></section>`;
}

export const shelfCss = `
.shelf-title { margin: 2.2rem 0 0.8rem; font-family: var(--font-display); font-size: 1.05rem; }
.shelf-card { display: flex; flex-direction: column; padding-top: 1.25rem; color: var(--ink); text-decoration: none; }
.shelf-card h4 { margin: 0; font-family: var(--font-display); font-size: 1.15rem; }
.shelf-go { margin-top: auto; padding-top: 1rem; color: var(--cobalt); font-size: 0.85rem; font-weight: 700; }
`;

export const guideCss = `
.guide-hero { padding-bottom: 2.5rem; }
.guide-picks { padding-top: 2.8rem; padding-bottom: 3.5rem; scroll-margin-top: 5rem; }
.guide-picks h2 { margin: 0 0 1.2rem; font-size: clamp(1.35rem, 3vw, 1.8rem); }
.pick-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); }
.pick-grid .type-card { display: flex; flex-direction: column; }
.pick-grid .rakuten-link-block { margin-top: auto; padding-top: 0.6rem; }
.pick-grid .tag { align-self: flex-start; }
.pick-weak { font-size: 0.86rem; color: var(--muted); }
.pick-weak strong { color: var(--ink); }
.guide-about { margin-top: 2.5rem; font-size: 0.85rem; color: var(--muted); }
.guide-tool-wrap { position: relative; scroll-margin-top: 5rem; }
.guide-tool { padding: clamp(1.2rem, 4vw, 2.4rem); border: 1px solid var(--line); border-top: 5px solid var(--cobalt); border-radius: var(--radius); background: #fff; box-shadow: var(--shadow); }
.guide-tool h2 { margin: 0 0 1.2rem; font-size: clamp(1.35rem, 3vw, 1.8rem); }
.guide-numbers { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 1rem; margin-bottom: 1.2rem; }
.guide-number span { display: block; margin-bottom: 0.4rem; font-weight: 700; font-size: 0.92rem; }
.guide-number input { width: 100%; min-height: 50px; padding: 0.6rem 0.8rem; border: 1px solid #b9c3d6; border-radius: 4px; font: 700 1.1rem var(--font-display); color: var(--ink); background: #fff; }
.guide-number small { display: block; margin-top: 0.35rem; color: var(--muted); line-height: 1.5; }
.guide-choice { margin: 0 0 1.2rem; padding: 0; border: 0; min-width: 0; }
.guide-choice legend { margin-bottom: 0.5rem; padding: 0; font-weight: 700; font-size: 0.92rem; }
.guide-options { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 0.6rem; }
.answer-option { position: relative; }
.answer-option input { position: absolute; inline-size: 1px; block-size: 1px; opacity: 0; }
.answer-option span { min-height: 54px; display: flex; align-items: center; justify-content: center; padding: 0.6rem; border: 1px solid var(--line); border-radius: 4px; text-align: center; font-size: 0.88rem; font-weight: 700; line-height: 1.45; cursor: pointer; transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease; }
.answer-option input:hover + span { border-color: var(--cobalt); background: var(--cobalt-soft); }
.answer-option input:focus-visible + span { outline: 3px solid var(--warm-dark); outline-offset: 2px; }
.answer-option input:checked + span { border-color: var(--cobalt); background: var(--cobalt); color: #fff; }
.guide-submit { display: flex; flex-wrap: wrap; align-items: center; gap: 0.9rem; color: var(--muted); font-size: 0.8rem; }
.guide-submit button { cursor: pointer; }
.guide-result { margin-top: 1.6rem; padding: clamp(1.2rem, 4vw, 2rem); border-radius: var(--radius); color: #fff; background: var(--cobalt-dark); outline: none; }
.guide-result[hidden], .guide-ctas [hidden] { display: none; }
.guide-result .eyebrow { color: #b9cdfd; }
.guide-result h3 { margin: 0; color: #fff; font-size: clamp(1.35rem, 3vw, 1.9rem); }
.guide-result p, .guide-result li { color: #dbe5ff; }
.guide-result .affiliate-nearby-disclosure { color: #dbe5ff; }
.guide-result .rakuten-affiliate-source { background: #fff; }
.guide-result .rakuten-affiliate-source a { color: #8a3208; }
.guide-result .button-warm span { color: #fff; }
@media (prefers-reduced-motion: no-preference) { .guide-result { animation: mo-item 0.5s cubic-bezier(0.22, 1, 0.36, 1); } }
@media (max-width: 620px) { .guide-options { grid-template-columns: 1fr; } .comparison { min-width: 560px; } }
`;
