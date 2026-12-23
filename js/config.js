// 設定地標顏色
const COLORS = {
    shikoku88: "#B33D36",
    kumanoNakahechi: "#C65D24",
    taiwan100smallpeaks: "#F9A825",  // 黃
    taiwan100peaks: "#558B2F",    // 綠
    japan100mountains: "#2E7D32",       // 綠
    korea100mountains: "#00696C",    // 綠
    japan100castles: "#1565C0",      // 藍
    japan100continuedcastles: "#42A5F5",  // 藍
};


// Version data separately so open previews do not retain pre-migration JSON.
const ATLAS_DATA_VERSION = "english-names-1";

// 設定地標資料
const ATLAS_LIST = [
    { id: "taiwan100smallpeaks", name: "臺灣小百岳", file: "data/taiwan100smallpeaks.json", referenceUrl: "https://isports.sa.gov.tw/apps/TIS/TIS05/TIS0550M_03v1.aspx" },
    { id: "taiwan100peaks", name: "臺灣百岳", file: "data/taiwan100peaks.json", referenceUrl: "https://hike.taiwan.gov.tw/nationpark/manasystem/news/files/news/39f9c4a9-9ca3-452e-89fc-743aabc66ea1.pdf" },
    { id: "japan100mountains", name: "日本百名山", file: "data/japan100mountains.json" },
    { id: "korea100mountains", name: "韓國百名山", file: "data/korea100mountains.json", referenceUrl: "https://www.forest.go.kr/images/data/fonDown/100_mountain_ebook.pdf" },
    { id: "japan100castles", name: "日本百名城", file: "data/japan100castles.json" },
    { id: "japan100continuedcastles", name: "續日本百名城", file: "data/japan100continuedcastles.json" },
    { id: "shikoku88", name: "四國遍路", file: "data/shikoku88.json" },
    { id: "kumanoNakahechi", name: "熊野古道", detailName: "熊野古道 中邊路", file: "data/kumanoNakahechi.json" }
];
