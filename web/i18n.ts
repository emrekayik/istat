export type Language = "en" | "tr";

export type Messages = Record<string, string>;

export const messages: Record<Language, Messages> = {
  en: {
    "nav.home": "Home",
    "playground.openPage": "Open full playground ↗",
    "workspace.title": "Your iStat workspace",
    "workspace.metaTitle": "iStat Playground — browser workspace",
    "meta.title": "iStat — statistics for the terminal and the web",
    "meta.description": "iStat is a Bun-native statistical environment: a small language, a TypeScript statistics library, SVG charts, and a live browser playground.",
    "a11y.skip": "Skip to the playground",
    "nav.playground": "Playground",
    "nav.features": "Features",
    "nav.docs": "Docs",
    "nav.install": "Install",

    "hero.eyebrow": "Bun-native statistical computing",
    "hero.title": "Statistics that feel at home",
    "hero.titleAccent": "in your terminal.",
    "hero.lead":
      "iStat pairs a small, expressive language with a typed statistics library and a live browser studio. Import data, compute, and chart — without leaving your workflow.",
    "hero.ctaPlay": "Open the playground",
    "hero.ctaInstall": "Install iStat",
    "hero.metaFunctions": "built-in functions",
    "hero.metaFormats": "data formats",
    "hero.metaCharts": "charts",
    "hero.terminalNote": "Charts are returned as SVG — ready to save or embed.",

    "stats.functions": "built-in functions",
    "stats.formats": "data in, data out",
    "stats.charts": "chart types, pure SVG",
    "stats.runtime": "runtime and package scripts",

    "playground.eyebrow": "Live playground",
    "playground.title": "Run iStat in your browser",
    "playground.lead":
      "The same interpreter as the CLI, compiled to the web. No server, no sign-up — your code stays in this tab.",
    "playground.hint": "Runs locally in this tab",

    "studio.examples": "Example",
    "studio.reset": "Reset",
    "studio.run": "Run",
    "studio.shortcut": "⌘ ↵ / Ctrl ↵ to run",
    "studio.consoleEyebrow": "REPL console",
    "studio.consoleTitle": "Output",
    "studio.showChart": "Chart",
    "studio.hideChart": "Hide chart",
    "studio.clear": "Clear",
    "studio.downloadSvg": "Download SVG",
    "studio.placeholder": "Type an expression and press Enter…",
    "studio.send": "Run",

    "status.ready": "Ready",
    "status.running": "Running…",
    "status.done": "Done",
    "status.error": "Error",
    "status.edited": "Edited",

    "docs.eyebrow": "Reference",
    "docs.title": "Documentation",
    "docs.loading": "Loading documentation…",
    "docs.bundledEyebrow": "Bundled files",
    "docs.bundled":
      "The playground includes examples/measurements.csv, examples/records.json, and examples/measurements.xlsx. File writes download to your computer.",
    "docs.error": "Could not load the documentation.",
    "docs.copy": "Copy",
    "docs.copied": "Copied",

    "features.eyebrow": "Why iStat",
    "features.title": "Small language. Serious statistics.",
    "features.lead":
      "Everything you need for exploratory analysis, from a quick mean to a regression model and a chart you can drop into a report.",
    "feature.language.title": "A language built for data",
    "feature.language.body":
      "Vectors, matrices, ranges, loops, functions, and missing values — with MATLAB-like syntax that stays out of the way.",
    "feature.stats.title": "Statistics included",
    "feature.stats.body":
      "Descriptive statistics, correlation, regression, probability distributions, and the building blocks for deeper analysis.",
    "feature.charts.title": "Charts as SVG",
    "feature.charts.body":
      "Histograms, line charts, bar charts, and scatter plots return plain SVG — ready to save, embed, or download.",
    "feature.data.title": "Bring your data",
    "feature.data.body":
      "Read and write CSV, XLSX, and JSON. Handle missing cells explicitly with the nan* function family.",
    "feature.terminal.title": "Terminal-native",
    "feature.terminal.body":
      "A TUI REPL with a variables sidebar, session transcript, and fullscreen chart history. Stay in the flow.",
    "feature.typed.title": "Typed from the inside",
    "feature.typed.body":
      "The same statistical core is a TypeScript library. Import it, compose it, and ship it in your own projects.",

    "install.eyebrow": "Get started",
    "install.title": "From zero to a histogram in one command.",
    "install.lead":
      "Clone the repository, install the Bun dependencies, and start the REPL. Prefer a packaged build? Grab the latest CLI archive from GitHub Releases.",
    "install.github": "View on GitHub",
    "install.releases": "Download a release",
    "install.source": "From source",
    "install.copy": "Copy",
    "install.copied": "Copied",
    "install.studio": "Local Studio",
    "install.studioNote":
      "Opens the local editor at 127.0.0.1:4173. Use --port 0 to pick a free port.",
    "footer.tagline":
      "A Bun-based statistical environment with its own language and a typed TypeScript library.",

    "output.script": "Script",
    "output.variables": "Variables",
    "output.answer": "ans",
    "output.noOutput": "The code ran without output.",
    "output.noCode": "There is no code to run.",
    "output.cleared": "Console cleared. Session variables are kept.",
    "output.running": "Running…",
    "output.errorPrefix": "Error",
    "output.help": "Enter iStat expressions; use vars, clear, or help.",
    "output.varsCleared": "All session variables cleared.",
    "output.noVariables": "No variables defined.",
    "output.replIntro": "Run commands here, one at a time. Try x = 1:5",

    "chart.title": "Chart",
    "chart.downloaded": "SVG downloaded.",
    "chart.none": "No chart in this result.",

    "app.loading": "Loading…",
    "app.initError": "The playground could not start.",
    "app.aceError": "The code editor could not load; using a plain text editor.",
    "app.filesError": "The bundled example files could not load.",
    "app.examplesError": "The examples could not load.",
    "app.docsError": "The documentation could not load.",
    "app.copyError": "Could not copy to the clipboard.",
  },
  tr: {
    "nav.home": "Ana sayfa",
    "playground.openPage": "Playground’ı ayrı sayfada aç ↗",
    "workspace.title": "iStat çalışma alanın",
    "workspace.metaTitle": "iStat Playground — tarayıcı çalışma alanı",
    "meta.title": "iStat — terminal ve web için istatistik",
    "meta.description": "iStat; küçük bir dil, tipli bir TypeScript istatistik kütüphanesi, SVG grafikler ve tarayıcıda çalışan canlı bir playground sunan, Bun tabanlı bir istatistik ortamıdır.",
    "a11y.skip": "Playground'a geç",
    "nav.playground": "Playground",
    "nav.features": "Özellikler",
    "nav.docs": "Dokümanlar",
    "nav.install": "Kurulum",

    "hero.eyebrow": "Bun tabanlı istatistiksel hesaplama",
    "hero.title": "İstatistik, tam da olması gereken yerde:",
    "hero.titleAccent": "terminalinizde.",
    "hero.lead":
      "iStat; küçük ve ifade gücü yüksek bir dili, tipli bir istatistik kütüphanesini ve tarayıcıda çalışan canlı bir stüdyoyu bir araya getirir. Verinizi içe aktarın, hesaplayın ve grafiğe dökün — iş akışınızdan çıkmadan.",
    "hero.ctaPlay": "Playground'u aç",
    "hero.ctaInstall": "iStat'ı kur",
    "hero.metaFunctions": "yerleşik fonksiyon",
    "hero.metaFormats": "veri formatı",
    "hero.metaCharts": "grafik",
    "hero.terminalNote": "Grafikler SVG olarak döner — kaydetmeye veya gömmeye hazır.",

    "stats.functions": "yerleşik fonksiyon",
    "stats.formats": "veri girer, veri çıkar",
    "stats.charts": "grafik türü, saf SVG",
    "stats.runtime": "çalışma zamanı ve paket betikleri",

    "playground.eyebrow": "Canlı playground",
    "playground.title": "iStat'ı tarayıcınızda çalıştırın",
    "playground.lead":
      "CLI ile aynı yorumlayıcı, web için derlendi. Sunucu yok, kayıt yok — kodunuz bu sekmede kalır.",
    "playground.hint": "Bu sekmede yerel olarak çalışır",

    "studio.examples": "Örnek",
    "studio.reset": "Sıfırla",
    "studio.run": "Çalıştır",
    "studio.shortcut": "Çalıştırmak için ⌘ ↵ / Ctrl ↵",
    "studio.consoleEyebrow": "REPL konsolu",
    "studio.consoleTitle": "Çıktı",
    "studio.showChart": "Grafik",
    "studio.hideChart": "Grafiği gizle",
    "studio.clear": "Temizle",
    "studio.downloadSvg": "SVG indir",
    "studio.placeholder": "Bir ifade yazıp Enter'a basın…",
    "studio.send": "Çalıştır",

    "status.ready": "Hazır",
    "status.running": "Çalışıyor…",
    "status.done": "Tamamlandı",
    "status.error": "Hata",
    "status.edited": "Düzenlendi",

    "docs.eyebrow": "Referans",
    "docs.title": "Dokümantasyon",
    "docs.loading": "Dokümantasyon yükleniyor…",
    "docs.bundledEyebrow": "Paketli dosyalar",
    "docs.bundled":
      "Playground; examples/measurements.csv, examples/records.json ve examples/measurements.xlsx dosyalarını içerir. Dosya yazma işlemleri bilgisayarınıza indirilir.",
    "docs.error": "Dokümantasyon yüklenemedi.",
    "docs.copy": "Kopyala",
    "docs.copied": "Kopyalandı",

    "features.eyebrow": "Neden iStat?",
    "features.title": "Küçük dil. Ciddi istatistik.",
    "features.lead":
      "Hızlı bir ortalamadan regresyon modeline ve raporunuza ekleyebileceğiniz bir grafiğe kadar keşifsel analiz için ihtiyacınız olan her şey.",
    "feature.language.title": "Veri için tasarlanmış bir dil",
    "feature.language.body":
      "Vektörler, matrisler, aralıklar, döngüler, fonksiyonlar ve eksik değerler — yolunuzdan çekilen MATLAB benzeri sözdizimiyle.",
    "feature.stats.title": "İstatistik dahil",
    "feature.stats.body":
      "Tanımlayıcı istatistikler, korelasyon, regresyon, olasılık dağılımları ve daha derin analizler için yapı taşları.",
    "feature.charts.title": "SVG olarak grafikler",
    "feature.charts.body":
      "Histogramlar, çizgi grafikleri, çubuk grafikler ve saçılım grafikleri saf SVG döndürür — kaydetmeye, gömmeye veya indirmeye hazır.",
    "feature.data.title": "Verinizi getirin",
    "feature.data.body":
      "CSV, XLSX ve JSON okuyup yazın. Eksik hücreleri nan* fonksiyon ailesiyle açıkça yönetin.",
    "feature.terminal.title": "Terminalin içinde",
    "feature.terminal.body":
      "Değişken kenar çubuğu, oturum dökümü ve tam ekran grafik geçmişi olan bir TUI REPL. Akışınızda kalın.",
    "feature.typed.title": "İçten tipli",
    "feature.typed.body":
      "Aynı istatistiksel çekirdek bir TypeScript kütüphanesidir. İçe aktarın, birleştirin ve kendi projelerinizde kullanın.",

    "install.eyebrow": "Başlayın",
    "install.title": "Sıfırdan histograma tek komut.",
    "install.lead":
      "Depoyu klonlayın, Bun bağımlılıklarını kurun ve REPL'i başlatın. Paketlenmiş bir sürüm mü tercih edersiniz? GitHub Releases'ten en son CLI arşivini indirin.",
    "install.github": "GitHub'da görüntüle",
    "install.releases": "Sürüm indir",
    "install.source": "Kaynaktan",
    "install.copy": "Kopyala",
    "install.copied": "Kopyalandı",
    "install.studio": "Yerel Studio",
    "install.studioNote":
      "Yerel düzenleyiciyi 127.0.0.1:4173 adresinde açar. Boş bir port için --port 0 kullanın.",
    "footer.tagline":
      "Kendi dili ve tipli TypeScript kütüphanesi olan, Bun tabanlı bir istatistik ortamı.",

    "output.script": "Betik",
    "output.variables": "Değişkenler",
    "output.answer": "ans",
    "output.noOutput": "Kod hatasız çalıştı.",
    "output.noCode": "Çalıştırılacak kod yok.",
    "output.cleared": "Konsol temizlendi. Oturum değişkenleri korunuyor.",
    "output.running": "Çalışıyor…",
    "output.errorPrefix": "Hata",
    "output.help": "iStat ifadeleri girin; vars, clear veya help kullanın.",
    "output.varsCleared": "Tüm oturum değişkenleri temizlendi.",
    "output.noVariables": "Tanımlı değişken yok.",
    "output.replIntro": "Komutları burada sırayla çalıştırın. Örnek: x = 1:5",

    "chart.title": "Grafik",
    "chart.downloaded": "SVG indirildi.",
    "chart.none": "Bu sonuçta grafik yok.",

    "app.loading": "Yükleniyor…",
    "app.initError": "Playground başlatılamadı.",
    "app.aceError": "Kod editörü yüklenemedi; basit metin düzenleyici kullanılıyor.",
    "app.filesError": "Paketli örnek dosyalar yüklenemedi.",
    "app.examplesError": "Örnekler yüklenemedi.",
    "app.docsError": "Dokümantasyon yüklenemedi.",
    "app.copyError": "Panoya kopyalanamadı.",
  },
};

export function translate(language: Language, key: string): string {
  return messages[language][key] ?? messages.en[key] ?? key;
}
