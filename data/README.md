# 地標資料目錄

地標檔案由 `js/config.js` 的 `ATLAS_LIST` 管理。新增主題時集中登記 id、名稱、路徑與顏色；不需要修改搜尋、篩選或進度清單。

| 檔案 | 主題 | 筆數 |
|---|---|---:|
| taiwan100smallpeaks.json | 臺灣小百岳 | 100 |
| taiwan100peaks.json | 臺灣百岳 | 100 |
| japan100mountains.json | 日本百名山 | 100 |
| korea100mountains.json | 韓國百名山 | 100 |
| japan100castles.json | 日本百名城 | 100 |
| japan100continuedcastles.json | 續日本百名城 | 100 |
| shikoku88.json | 四國遍路 | 88 |
| kumanoNakahechi.json | 熊野古道中邊路 | 41 |

合計729筆。此次正式版整合未改寫以上八份JSON，已與整合前備份逐位元比較。

共通必要欄位為 `id`、名稱、數值型態的 `lat`、`lng`。ID必須全域唯一且長期固定；它同時對應使用者儲存紀錄，不可因排序或改名而重新編號。不同地點的高度／地點欄位由顯示層相容處理。

名稱與來源核對資料保留原位置：

- [NAME_REVIEW.md](NAME_REVIEW.md)／[NAME_REVIEW.csv](NAME_REVIEW.csv)：名稱核對與來源。
- [NAME_RELATIONS.md](NAME_RELATIONS.md)：別名與關聯山峰。
- [PILGRIMAGE_SOURCES.md](PILGRIMAGE_SOURCES.md)：遍路與古道來源。

底圖樣式位於 `assets/maps/`，第三方依賴位於 `assets/vendor/`，不和地標JSON混在一起。


## 系列名單參考

以下資料用於比對系列名單。原始地標資料中的座標、高度及英文名稱仍需逐筆核對。

- 臺灣小百岳。[i運動資訊平台臺灣小百岳](https://isports.sa.gov.tw/apps/TIS/TIS05/TIS0550M_03v1.aspx)
- 臺灣百岳。[臺灣登山申請一站式服務網附件二百岳分級](https://hike.taiwan.gov.tw/nationpark/manasystem/news/files/news/39f9c4a9-9ca3-452e-89fc-743aabc66ea1.pdf)
- 韓國百名山。[韓國山林廳百名山電子書](https://www.forest.go.kr/images/data/fonDown/100_mountain_ebook.pdf)

## 舊採集對話提供的來源

這些網址用於追溯採集線索及欄位核對。逐筆來源沿用 JSON 中已有的來源欄位。

| 系列 | 名單、順序與名稱 | 座標核對 |
|---|---|---|
| 臺灣百岳 | [中華民國山岳協會舊採集連結](https://www.mountaineering.org.tw/Article/Index/174)。本次讀取停在瀏覽器驗證頁；可交叉參考上方百岳分級。 | 舊對話未指明座標來源。現有 `tp001` 玉山主峰與舊對話範例相符。 |
| 臺灣小百岳 | [輝哥的天空小百岳列表](https://輝哥的天空.tw/mountain/nopaiA/001lettlenomountain-main.htm)。 | [OpenStreetMap 上的小百岳](https://osm.kcwu.csie.org/analyze/peak2.html) 使用網友提供的座標與 2017 年 OSM 資料比較。作者提醒原始座標可能有誤差。 |
| 日本百名山 | [momonayama.net 日本百名山一覽表](https://www.momonayama.net/hundred_mt_list_data/list.html) 可作順序核對。 | 此處記錄的是順序參考，現有座標仍待溯源。 |
| 韓國百名山 | [韓國山林廳名單](https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mn=AR02_02_05_01#m100_06)；[中文維基名單](https://zh.wikipedia.org/zh-tw/Template:%E9%9F%93%E5%9C%8B100%E5%90%8D%E5%B1%B1) 為舊對話的中文名稱參考。現有 100 筆均有中文、英文、韓文欄位。 | [韓國公共資料入口 15112801](https://www.data.go.kr/data/15112801/fileData.do) 提供含 X、Y 欄位的官方 CSV。需確認座標系統、點位代表的地點及與現有地標的對應。 |
| 日本百名城 | [日本城郭協會官方名單](https://jokaku.jp/business/great-castles/) 已用於現有 100 筆的日文名稱核對。 | [日本城郭協會地圖](https://jokaku.jp/business/castles-search/) 可供另行查核，原採集座標來源未找回。 |
| 續日本百名城 | [日本城郭協會官方名單](https://jokaku.jp/business/great-castles-sequel/) 已用於現有 100 筆的日文名稱核對。 | [Tripo 續日本 100 名城地圖發布文](https://blog.wingzero.tw/posts/2026-08-tripo-100-b7b1ce3ae4) 確認有 100 個地點。公開座標匯出方式與現有點位是否取自 Tripo 仍待確認。 |
