# alc-layouts

[English](README.md)

給 [alc](https://github.com/treeleaves30760/all-code) 遠端頁面用的十個版面。
**版面**決定整個頁面的樣子：主題、每個小工具放哪裡、背景，還有終端機的字型；
它列出的 **mod** 負責畫出裡面的東西：一個重新打扮頁面的 skin，加上這個風格專屬的
小工具、視窗和小遊戲。每個版面都是同一個頁面的不同詮釋，想回到原本的樣子，
到工作室 → 版面 → **預設** 就行。

## 版面一覽

| | |
|---|---|
| ![Retro 98](previews/retro98.jpg) **Retro 98**：九〇年代末的桌面，藍綠色桌布、立體邊框的視窗、附啟動選單的工作列，還有「除蟲大作戰」這款找蟲小遊戲。 | ![Mainframe](previews/mainframe.jpg) **Mainframe**：綠色磷光主機終端，全大寫字加雙線框，開機自我檢測、系統監看，背後跑著生命遊戲。 |
| ![Broadsheet](previews/broadsheet.jpg) **Broadsheet**：一份晨報，報頭會依你的 session 寫出今日頭條，還有用量跑馬燈。 | ![Synthwave](previews/synthwave.jpg) **Synthwave**：夕陽與流動網格上的霓虹線條，agent 工作時捲軸會轉的卡帶座。 |
| ![Blueprint](previews/blueprint.jpg) **Blueprint**：一張工程圖，量測網格上的青色線稿，面板上有尺寸線，終端機下方是圖框標題欄。 | ![Pixel Quest](previews/pixel-quest.jpg) **Pixel Quest**：8-bit 冒險，每個 session 是一位有像素頭像和等級的隊員，待辦事項變成能賺經驗值的任務。 |
| ![Sumi](previews/sumi.jpg) **Sumi**：暖色紙上的墨，寬留白、一枚朱印、緩緩暈開的墨痕，還有一個會呼吸的圓相陪你數今天的專注次數。 | ![Starbridge](previews/starbridge.jpg) **Starbridge**：星艦艦橋主控台，切角面板、琥珀色警示、把每個 session 畫成光點的雷達，終端機上方還有遙測列。 |
| ![Brutal](previews/brutal.jpg) **Brutal**：新粗獷主義，超大黑字、硬陰影、一種刺眼的黃，加上列出所有 session 的翻牌看板。 | ![Fishtank](previews/fishtank.jpg) **Fishtank**：粉彩水族箱，每個 session 是一條可以餵的魚，配額則畫成潮位。 |

每個版面另外有 session 清單的圖（`previews/<id>-list.jpg`）和手機上的圖
（`previews/<id>-phone.jpg`）。

## 安裝

需要 alc 2.9.0 以上：版面和 `--enable-mods` 是從 2.9.0 開始有的。

```sh
alc remote web install treeleaves30760/alc-layouts   # 所有 mod 裝好時都是關的
alc remote web layout list                           # 看看裝了哪些
alc remote web layout apply retro98 --enable-mods    # 先讀過它的 mod 再套用
```

也可以在頁面上操作：工作室 → 版面 → **新增版面** → **GitHub**，輸入
`treeleaves30760/alc-layouts`，再按版面卡片上的 **套用**。

要回到原樣，可以用工作室 → 版面 → **預設**、指令面板的「版面: 預設」，或
`alc remote web layout reset`。版面開過的 mod 會關掉，你自己的主題、強調色、
密度和終端機字型也會還原。

## 安全

mod 是在頁面裡執行的腳本，權限和頁面一樣。在操作者連結上，這個權限包括在你的
session 裡打字，所以開啟前請先讀過。從這裡安裝不會開啟任何東西。套用版面時，
會先列出將被開啟的 mod 和各自的來源，你同意之前什麼都不會套用（指令列上要加
`--enable-mods`）。

這裡的每個 mod 都遵守以下幾點：

- **網路：** 除了用 `alc.api(...)` 讀頁面自己的 JSON，不發任何請求。不用 `fetch`、
  `eval`、`new Function` 或 WebSocket；`scripts/check.mjs` 會檢查這些。
- **資料：** 什麼都不會離開頁面。mod 的狀態存在 hub（`mod.save`）或瀏覽器裡
  （`mod.local`）。
- **動態：** 開啟「減少動態效果」時只畫一張靜止的畫面，分頁隱藏時計時器會暫停。
- **美術：** 全部原創，用 CSS、內嵌 SVG 和 canvas 畫成。字型和圖片都不從別處
  載入，文字用的是你系統上已有的字型。

## 自己做一個

執行 `alc remote web path` 找到你的頁面資料夾。裡面的 `AGENTS.md` 說明 mod API、
skin 可以依賴的樣式掛點，以及 `layouts/<id>.json` 的格式；這份檔案也可以直接交給
你的 agent。這裡的 `layouts/retro98.json` 和 `mods/retro98-skin/` 是完整的範例：

- skin 的每條規則都寫在 `body[data-layout="<id>"]` 之下；
- keyframes 名稱以版面 id 開頭；
- 範圍大的規則用 `:where(...)`，才不會蓋過頁面本身的狀態樣式。

送版面過來之前，先跑：

```sh
node scripts/check.mjs        # id、範圍、檔案大小、禁用的呼叫、預覽圖
node scripts/shots.mjs --url '<含 #k= 的頁面連結>' --alc alc --layouts <id>
```

`shots.mjs` 需要 Playwright（`npx -y -p playwright node scripts/shots.mjs ...`），
以及一個裝好這個資料夾的 hub。它會套用版面、拍下三張預覽圖，而且只要畫面上的文字
提到你這台電腦，就拒絕存檔。用量 API 會拿到虛構的數字，所以你真實的用量不會出現
在任何圖裡。

## 授權

MIT，見 [LICENSE](LICENSE)。
