# koyutung — 網站說明

靜態網站，部署在 Vercel（koyutung.art），原始碼在 GitHub `GezziArchive/koyutung`。
每次部署時，Vercel 會先執行 `build.mjs`，把隨筆文章轉成網頁，再把整個網站放上線（上線的是自動產生的 `dist/` 資料夾）。

## 資料夾結構

```
koyutung/
├── index.html        ← 首頁結構、Info 頁的 CV
├── style.css         ← 所有樣式（首頁和隨筆共用）
├── i18n.js           ← 語言清單（LANGS）和介面翻譯（I18N）
├── site.js           ← 語言切換、素描紙／影子（全站共用）
├── main.js           ← 首頁的作品集、作品頁、動畫
├── works.js          ← ⭐ 作品資料，最常改這裡
├── carnet/           ← ⭐ 隨筆文章（.md），一篇一個檔案
│   └── _template.md  ← 新文章的範本
├── sitemap.xml       ← 給搜尋引擎的網址與圖片清單（隨筆的網址會在建置時自動加上）
├── robots.txt        ← 告訴搜尋引擎可以爬哪些頁面、sitemap 在哪
├── build.mjs         ← 建置程式，平常不用動
├── preview.mjs       ← 本機預覽用
├── package.json      ← 建置需要的套件（marked：把 .md 轉成網頁）
├── vercel.json       ← 告訴 Vercel 要先建置、上線 dist/
├── .vercelignore     ← 哪些檔案不上傳到 Vercel（不能用 ! 開頭的規則，會讓圖片全部消失）
└── images/
    ├── web/          ← 作品集的圖片（.webp）
    ├── carnet/       ← 隨筆的圖片（.webp）
    └── char_*.png    ← 首頁「戈羽彤」三個字
```

## 新增隨筆

1. 複製 `carnet/_template.md`，改名成 **日期.md** 或 **日期-短名稱.md**
   - 例如 `2026-11-28.md`、`2026-11-28-pigment.md`（同一天寫兩篇就用短名稱區分）
   - 短名稱只能用英文小寫、數字和 `-`
   - 檔名就是網址：`2026-11-28-pigment.md` → `koyutung.art/carnet/2026-11-28-pigment/`
2. 改檔案最上面三行：

   ```
   ---
   title: 標題
   lang: zh
   description: 一兩句話的摘要（給列表頁和 Google 看，可以不寫）
   ---
   ```

   `lang` 填這篇用的語言：`zh` 中文、`en` 英文、`fr` 法文
3. 在下面寫內文
4. 上傳到 GitHub（可以直接在 GitHub 網頁上按 Add file），Vercel 約一分鐘後會自動上線

### 內文寫法

| 想要 | 這樣寫 |
|---|---|
| 新段落 | 空一行 |
| 換行 | 直接按 Enter |
| 小標題 | `## 小標題` |
| 斜體、粗體 | `*斜體*`、`**粗體**` |
| 連結 | `[連結文字](https://網址)` |
| 引用 | 段落開頭加 `> ` |

### 插圖

1. **先把圖片轉成 `.webp`**（長邊約 1600–2000px），檔名用英文和底線
2. 放進 `images/carnet/`
3. 在內文裡單獨寫一行：

   ```
   ![圖片說明](檔名.webp)
   ```

   圖片說明會顯示在圖片下方；不要說明就寫 `![](檔名.webp)`。
   作品集已經有的圖（`images/web/` 裡的）直接寫檔名就能用，不用再放一份。

### 其他

- **暫時不想公開**：在最上面那三行裡加一行 `draft: true`
- **刪除文章**：刪掉那個 `.md` 檔即可，列表和 sitemap 會自動更新
- **還沒有文章時**：導覽列不會顯示「隨筆」，`/carnet/` 也不存在；放進第一篇、部署之後就會自動出現
- **字體**：中文文章用 Noto Serif TC，夾在中文裡的西文和數字用 EB Garamond 並放大 1.15 倍；英文、法文文章的內文是 17px。段落最大寬度：西文 28em（一行約 70 個字母）、中文 34em（一行 34 字）。都在 `style.css` 的 CARNET 段落
- **寫錯了會怎樣**：那一篇不會出現，其他文章和整個網站照常上線。原因會寫在 Vercel 該次部署的 Build Logs 裡（⚠️ 開頭的訊息）
- **切換網站語言**：只會換介面文字，列表一律顯示所有語言的文章，每篇旁邊標 EN／中／FR
- **翻譯**：每篇目前只有一種語言。之後若要替某篇補翻譯，`build.mjs` 已預留 `translations` 欄位，可以接上 hreflang 互相連結

## 本機預覽

需要 Node.js。在這個資料夾執行：

```powershell
npm install
```

```powershell
npm run preview
```

然後打開 http://localhost:4173 （停止：在終端機按 Ctrl+C）

## 新增作品

1. 把圖片轉成 `.webp`（長邊約 1600–2000px），放進 `images/web/`
2. 檔名用英文和底線，例如 `She_is_Coral_Detail.webp`
3. 在 `works.js` 的 `WORKS` 陣列加一個物件（越前面越早出現在首頁）：

```js
{
  image: 'Title.webp',                          // 封面縮圖
  images: ['Title.webp', 'Title_Detail.webp'],  // 作品頁可滑動的圖（單張就整行刪掉）
  ratio: 'sq',                                  // tall 2:3 · port 3:4 · sq 1:1 · wide 4:3
  tag: 'Fine Art',                              // Fine Art / Sculpture / Printmaking
  title: { en: '', zh: '', fr: '' },
  meta: '媒材 · 年份',                            // 只有一種語言
  note: { en: '', zh: '', fr: '' },             // 可以留空 ''
},
```

`tag` 填 `'Exhibition'` 或 `'Artist'` 的項目不會進作品集，只會出現在 Info 頁的 Photos 區。

## 修改 CV

要改兩個地方：
1. `index.html` 的 Info 區加一個 `cv-row`，`data-i18n` 給一個新的 key
2. `i18n.js` 的 `I18N` 裡，`en` / `zh` / `fr` 三個語言都加上同一個 key

## 新增語言（例如日文）

1. `i18n.js` 最上面的 `LANGS` 加一行：`{ code: 'ja', label: '日', html: 'ja' },`
2. `i18n.js` 的 `I18N` 加一組 `ja: { ... }`，例如 `'nav.journal': '随筆'`。沒翻到的字會自動顯示英文
3. 語言按鈕、隨筆的語言標記、文章的 `lang: ja` 都會自動支援
4. 作品標題和筆記：在 `works.js` 的 `title`、`note` 裡加 `ja: '...'`（沒加的會顯示英文）

## Gezzi 外連

`index.html` 導覽列的 `Coulisses ↗` 連到 `https://www.gezziarchive.com/`。
隨筆頁的導覽列在 `build.mjs` 裡（`page()` 那段），要改連結時兩邊一起改。

## 素描紙／影子（淺色／深色模式）

- 顏色在 `style.css` 最上面：`:root` 是素描紙（#e2e6e6），`[data-theme="dark"]` 和 `prefers-color-scheme: dark` 那兩段是影子（#161f27），兩段要一起改
- 訪客沒按過按鈕時跟隨手機／電腦的系統設定；按過之後會記住選擇（語言也會記住）
