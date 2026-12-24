// AIツール図鑑(/zukan/)のデータ。AIツール診断(shindan.json)からも参照する。
//
// 載せるときの決まり:
// - 公式サイトか公式発表で「何をする道具か」を確かめたものだけ載せる。
// - 料金・無料枠・商用利用の可否・日本での提供状況は書かない(改定が早く、古いまま残るため)。
// - 星やランクは付けない。根拠を示せない評価になるため。
// - 公式の売り文句(No.1など)は写さない。
// リンク先と名前の変化は `node affiliate/zukan-check.mjs` で確かめる。

export const ZUKAN_CHECKED = "2026-12-24";

export const ZUKAN_CATEGORIES = [
  { id: "agent", name: "まとめて任せる・相談する", lead: "質問に答えるだけでなく、調べて形にするところまで頼める道具です。" },
  { id: "video", name: "動画を作る・編集する", lead: "文章から映像を作るものと、手元の動画を編集するものがあります。やりたいのがどちらかで、選ぶ道具が変わります。" },
  { id: "image", name: "画像・デザイン", lead: "絵を作る、ロゴを作る、商品写真を整える、文章を図にする。作りたい物で向く道具が変わります。" },
  { id: "slide", name: "資料・スライド", lead: "構成から任せるものと、見た目を整えるものに分かれます。" },
  { id: "build", name: "アプリ・サイト・プログラム", lead: "言葉で頼んで形にするものと、プログラムを書く人を手伝うものがあります。" },
  { id: "auto", name: "作業の自動化", lead: "いくつかのサービスをつなぎ、毎回同じ作業を自動で進める道具です。" },
  { id: "study", name: "調べもの・論文・授業", lead: "答えの元になった資料を、自分で開いて確かめられるものを選びましょう。" },
  { id: "audio", name: "音声・音楽・録音", lead: "読み上げ、曲作り、音の補正、会議の記録に使う道具です。" },
];

// slug は当サイトの解説記事。aff は links.json のID(あれば公式リンクの代わりに使う)。
export const ZUKAN = [
  { id: "chatgpt", cat: "agent", name: "ChatGPT", maker: "OpenAI", desc: "対話型AI。文章、相談、調べものまで幅広く使えます。", url: "https://chatgpt.com/", slug: "chatgpt-tsukaikata-nyumon" },
  { id: "claude", cat: "agent", name: "Claude", maker: "Anthropic", desc: "対話型AI。長い文章の読み込みや整理、プログラムの相談に使えます。", url: "https://claude.ai/", slug: "claude-toha-nani" },
  { id: "gemini", cat: "agent", name: "Gemini", maker: "Google", desc: "対話型AI。Googleのサービスと組み合わせて使えます。", url: "https://gemini.google.com/", slug: "gemini-katsuyou-jutsu" },
  { id: "muse", cat: "agent", name: "Muse", maker: "Meta", desc: "用事を伝えると計画を立てて進める、個人向けのAIエージェント。画像や音声付きの動画も作れます。日本では18歳以上が対象です。", url: "https://muse.ai/" },
  { id: "manus", cat: "agent", name: "Manus", desc: "調査、資料、Webサイト作りなどを、手順ごと任せるタイプのAIエージェントです。", url: "https://manus.im/" },
  { id: "genspark", cat: "agent", name: "Genspark", desc: "スライド、表、文書を作るAIエージェントを1か所にまとめた作業環境です。", url: "https://www.genspark.ai/" },
  { id: "skywork", cat: "agent", name: "Skywork", desc: "調査をもとに、文書、スライド、表、Webページなどを作ります。", url: "https://skywork.ai/" },

  { id: "seedance", cat: "video", name: "Seedance", maker: "ByteDance", desc: "文章や画像から動画を作るAIモデル。複数の場面が続く動画に対応しています。", url: "https://seed.bytedance.com/en/seedance" },
  { id: "kling", cat: "video", name: "Kling AI", desc: "文章、画像、参考素材から動画や画像を作ります。", url: "https://kling.ai/" },
  { id: "higgsfield", cat: "video", name: "Higgsfield", desc: "動画、画像、音声の生成と編集を1か所で扱えます。", url: "https://higgsfield.ai/" },
  { id: "runway", cat: "video", name: "Runway", desc: "映像制作の現場も対象にした、動画の生成と編集のサービスです。", url: "https://runway.com/" },
  { id: "flow", cat: "video", name: "Google Flow", maker: "Google", desc: "Googleの生成AIを使って、映像や画像を作る制作環境です。", url: "https://flow.google.com/" },
  { id: "pika", cat: "video", name: "Pika", desc: "文章や画像から動画を作ります。画像、音声、音楽も同じ場所で作れます。", url: "https://pika.art/" },
  { id: "luma", cat: "video", name: "Luma", maker: "Luma AI", desc: "動画と画像を作るサービス。AIエージェントに、企画から仕上げまでの流れを頼むこともできます。", url: "https://lumalabs.ai/" },
  { id: "vidu", cat: "video", name: "Vidu", desc: "文章、画像、参考素材から、SNSや広告向けの動画を作ります。", url: "https://www.vidu.com/" },
  { id: "invideo", cat: "video", name: "invideo", desc: "AIエージェントに頼みながら、動画の作成と編集を進めます。", url: "https://invideo.io/" },
  { id: "fliki", cat: "video", name: "Fliki", desc: "台本やブログ記事の文章を、読み上げ音声の付いた動画に変えます。", url: "https://fliki.ai/" },
  { id: "heygen", cat: "video", name: "HeyGen", desc: "人物のアバターが話す動画を作ります。毎回撮影しない解説動画に使えます。", url: "https://www.heygen.com/" },
  { id: "opusclip", cat: "video", name: "OpusClip", desc: "長い動画から見どころを切り出し、短い動画に編集します。", url: "https://www.opus.pro/" },
  { id: "descript", cat: "video", name: "Descript", desc: "文字起こしした文章を直すと、動画や音声も編集される仕組みです。", url: "https://www.descript.com/" },
  { id: "capcut", cat: "video", name: "CapCut", desc: "テンプレートや効果を使って編集する動画エディタ。スマホ、PC、ブラウザで使えます。", url: "https://www.capcut.com/" },
  { id: "vrew", cat: "video", name: "Vrew", desc: "音声認識で字幕を自動で付け、文章を見ながら動画を編集できます。", url: "https://vrew.ai/" },

  { id: "canva", cat: "image", name: "Canva", desc: "テンプレートから、画像、資料、印刷物まで作れるデザインツールです。", url: "https://www.canva.com/", slug: "canva-ai-design-nyumon" },
  { id: "midjourney", cat: "image", name: "Midjourney", desc: "作風を細かく指定して絵を作りたい人向けの画像生成AIです。", url: "https://www.midjourney.com/", slug: "midjourney-hajimekata" },
  { id: "lovart", cat: "image", name: "Lovart", desc: "ブランドの方向を伝えると、ロゴ、包装、SNS画像などをまとめて作るデザイン用エージェントです。", url: "https://www.lovart.ai/" },
  { id: "recraft", cat: "image", name: "Recraft", desc: "写真風の画像のほか、拡大しても粗くならないベクター画像も作れます。", url: "https://www.recraft.ai/" },
  { id: "ideogram", cat: "image", name: "Ideogram", desc: "画像の生成と編集を行うサービスです。", url: "https://ideogram.ai/" },
  { id: "firefly", cat: "image", name: "Adobe Firefly", maker: "Adobe", desc: "複数のAIモデルで、画像、動画、音声を作れる制作環境です。", url: "https://firefly.adobe.com/" },
  { id: "photoroom", cat: "image", name: "Photoroom", desc: "商品写真を、ネット販売の掲載用の画像や動画に整えます。", url: "https://www.photoroom.com/" },
  { id: "napkin", cat: "image", name: "Napkin AI", desc: "文章を貼り付けると、内容に合う図解の候補を出します。", url: "https://www.napkin.ai/" },

  { id: "irusiru", cat: "slide", name: "イルシル", desc: "スライドの構成から作らせたいときの、日本語のサービスです。", url: "https://irusiru.jp/", slug: "irusiru-ai-slide-tsukurikata", aff: "irusiru" },
  { id: "miricanvas", cat: "slide", name: "MiriCanvas", desc: "テンプレートを選んで、資料や画像を仕上げます。", url: "https://www.miricanvas.com/", slug: "miricanvas-tsukaikata", aff: "miricanvas" },
  { id: "gamma", cat: "slide", name: "Gamma", desc: "文章での指示から、プレゼン資料やWebページを作ります。", url: "https://gamma.app/" },
  { id: "decktopus", cat: "slide", name: "Decktopus", desc: "資料を作り、発表の練習や閲覧状況の確認までできます。", url: "https://www.decktopus.com/" },

  { id: "lovable", cat: "build", name: "Lovable", desc: "作りたいものを言葉で伝えると、Webアプリやサイトを組み立てます。", url: "https://lovable.dev/" },
  { id: "bolt", cat: "build", name: "Bolt", desc: "言葉で頼みながら、サイトやアプリ、試作品を作ります。", url: "https://bolt.new/" },
  { id: "v0", cat: "build", name: "v0", maker: "Vercel", desc: "Webアプリの画面から中身まで、AIと相談しながら作ります。", url: "https://v0.app/" },
  { id: "replit", cat: "build", name: "Replit", desc: "ブラウザ上で、AIに頼みながらアプリを作れる環境です。", url: "https://replit.com/" },
  { id: "github-copilot", cat: "build", name: "GitHub Copilot", maker: "GitHub", desc: "エディタの中で、プログラムの続きを補います。", url: "https://github.com/features/copilot", slug: "github-copilot-hajimekata" },
  { id: "cursor", cat: "build", name: "Cursor", desc: "AIに作業を渡しながらプログラムを書く、開発者向けのエディタです。", url: "https://cursor.com/" },
  { id: "claude-code", cat: "build", name: "Claude Code", maker: "Anthropic", desc: "プロジェクト全体を読み、ファイルの修正やコマンドの実行まで進める開発用エージェントです。", url: "https://claude.com/product/claude-code" },
  { id: "codex", cat: "build", name: "Codex", maker: "OpenAI", desc: "機能の追加、書き直し、確認などを任せる開発用エージェントです。", url: "https://openai.com/codex/" },

  { id: "zapier", cat: "auto", name: "Zapier", desc: "多くのアプリをつなぎ、決まった作業を自動で流します。AIエージェントも組み込めます。", url: "https://zapier.com/" },
  { id: "make", cat: "auto", name: "Make", desc: "作業の流れを画面上で図のように組み立てて自動化します。", url: "https://www.make.com/" },
  { id: "n8n", cat: "auto", name: "n8n", desc: "コードも書ける自動化ツール。細かく作り込みたい技術者に向きます。", url: "https://n8n.io/" },
  { id: "dify", cat: "auto", name: "Dify", desc: "AIモデルを選んで、自社用のAIエージェントを作り、管理します。", url: "https://dify.ai/" },
  { id: "gumloop", cat: "auto", name: "Gumloop", desc: "社内の人がそれぞれAIエージェントを作れる、会社向けのサービスです。", url: "https://www.gumloop.com/" },

  { id: "perplexity", cat: "study", name: "Perplexity", desc: "Webを調べて、出典を示しながら答えます。", url: "https://www.perplexity.ai/", slug: "perplexity-kensaku-katsuyo" },
  { id: "gemini-notebook", cat: "study", name: "Gemini Notebook（旧NotebookLM）", maker: "Google", desc: "自分が渡した資料をもとに答え、引用元も示します。音声や図にまとめることもできます。", url: "https://notebook.google.com/" },
  { id: "elicit", cat: "study", name: "Elicit", desc: "先行研究を探して整理する、研究向けのサービスです。", url: "https://elicit.com/" },
  { id: "consensus", cat: "study", name: "Consensus", desc: "査読を受けた論文を対象にした検索エンジンです。", url: "https://consensus.app/" },
  { id: "scispace", cat: "study", name: "SciSpace", desc: "論文を探して読み、文献を整理する作業を手伝います。", url: "https://scispace.com/" },
  { id: "exa", cat: "study", name: "Exa", desc: "AIのシステムに最新のWeb情報を渡すための検索サービス。開発者向けです。", url: "https://exa.ai/" },
  { id: "magicschool", cat: "study", name: "MagicSchool", desc: "授業の計画や課題作りなど、先生の仕事に合わせた道具を集めています。", url: "https://www.magicschool.ai/" },
  { id: "wayground", cat: "study", name: "Wayground（旧Quizizz）", desc: "小テストやワークシートの下書きをAIで作れる、授業向けのサービスです。", url: "https://wayground.com/" },

  { id: "elevenlabs", cat: "audio", name: "ElevenLabs", desc: "文章を、多くの言語の自然な音声で読み上げます。", url: "https://elevenlabs.io/" },
  { id: "voicevox", cat: "audio", name: "VOICEVOX", desc: "日本語の読み上げと歌声の合成ができるソフト。抑揚を細かく直せます。", url: "https://voicevox.hiroshiba.jp/" },
  { id: "suno", cat: "audio", name: "Suno", desc: "言葉で伝えたイメージから曲を作ります。", url: "https://suno.com/" },
  { id: "udio", cat: "audio", name: "Udio", desc: "言葉で伝えたイメージから曲を作ります。2025年10月に、作った曲のダウンロードを止めると公式が発表しました。曲を保存して使いたい人は、今できるかを先に確かめてください。", url: "https://www.udio.com/" },
  { id: "moises", cat: "audio", name: "Moises", desc: "曲から歌や楽器の音を分けます。楽器の練習に使えます。", url: "https://moises.ai/" },
  { id: "adobe-podcast", cat: "audio", name: "Adobe Podcast", maker: "Adobe", desc: "声の録音、文字起こし、編集をブラウザ上で行えます。", url: "https://podcast.adobe.com/" },
  { id: "notta-memo", cat: "audio", name: "Notta Memo", desc: "録音から文字起こし、要約までをつなげる録音機器です。", url: "https://www.notta.ai/", slug: "ai-voice-recorder-hikaku", aff: "notta-memo" },
  { id: "plaud", cat: "audio", name: "Plaud", desc: "対面の会話を手元で録り、文字起こしや要約につなげる録音機器です。", slug: "ai-voice-recorder-hikaku", aff: "plaud" },
];
