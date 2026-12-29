# 轉換追蹤

這份文件描述網站目前埋了什麼、廣告後台要怎麼配合、報表怎麼看。
**改動事件名稱或參數時，請連同這份文件一起改。**

最後更新：2026-12-29

---

## 一、網站這邊已經做好的事

### 追蹤碼（`src/App.ejs`，全站每一頁）

| | ID |
|---|---|
| Meta Pixel | `420754771004769` |
| GA4 | `G-RTM8FLSD1Z` |

### Microsoft Clarity（`src/App.ejs`，**只有 contact.html**）

| | ID |
|---|---|
| Clarity 專案 | `zmoea8l93t` |

熱圖與使用者錄影，用來看免費體驗頁在哪一段流失。廣告預算都花在這一頁，所以先只裝這裡。
要加其他頁：改 `App.ejs` 裡 Clarity 那段的 filename 陣列，隱私權政策也要一起改。
預約表單是 Tally 的 iframe，Clarity 錄不到裡面填的內容。

### 廣告來源記錄（`src/App.ejs` 的 inline script）

廣告參數只出現在**落地那一次**的網址上，表單送出後導向感謝頁就掉光了。
所以落地時先存進 `sessionStorage`，感謝頁再讀回來。

- 儲存鍵：`tpfc-campaign`
- 記錄的參數：`utm_source` `utm_medium` `utm_campaign` `utm_content` `utm_term` `fbclid` `gclid`
- **只記第一次** —— 同一個工作階段裡之後的頁面不會覆蓋掉來源

寫在 `App.ejs` 而不是各頁的 bundle，是因為每一頁都可能是落地頁，
而且這段要比 bundle 更早跑（使用者秒退時 bundle 還沒載完）。

KV 切角另外存在 `tpfc-kv-type`（`_kvVariant.js`）：網址帶 `type=` 時記那個，
沒帶時記隨機挑到的那個。

### Tally 隱藏欄位（`src/scripts/_tallyFields.js`）

Tally 的隱藏欄位只讀**表單自己的網址**，嵌在 iframe 裡時讀不到訪客網址上的 utm。
所以 contact 頁載入時，把上面存的來源接到 iframe 的 `src` 上：

| Tally 隱藏欄位 | 來源 |
|---|---|
| `utm_source` `utm_medium` `utm_term` `utm_campaign` `utm_content` | `tpfc-campaign`（落地那一次的網址） |
| `kv_type` | `tpfc-kv-type` |

- 讀的是落地時存的值，所以從首頁進來、逛幾頁才到 contact 也帶得到
- 直接打網址、沒帶 utm 進來的人，這幾欄本來就會是空的
- **欄位名稱要和 Tally 後台一字不差**，那邊改名要連 `_tallyFields.js` 一起改

### 轉換事件（`src/scripts/thankyou.js`）

在 **感謝頁載入時** 觸發，兩邊各送一次：

| 平台 | 事件 | 參數 |
|---|---|---|
| Meta | `Lead` | `content_name`（固定「免費體驗課預約」）、`content_category`（KV 切角） |
| GA4 | `generate_lead` | `kv_type`、`ad_campaign`、`ad_content`、`ad_source` |

其他行為：

- **跳出 iframe** —— Tally 嵌在 contact 頁的 iframe 裡，它的導向只會換掉
  iframe 自己。感謝頁偵測到自己被關在框裡時，會把最上層視窗換成自己，
  而且在框裡時不送任何事件（先送的話去重旗標會擋掉跳出去之後那一次）。
- **去重** —— `sessionStorage` 的 `lead_fired`，重整感謝頁不會重複計算。
- **兩邊各自記旗標** —— Meta 與 GA4 的 script 載入速度不同，
  綁在一起的話先到的會被還沒到的拖著一起漏掉。最多重試 5 秒。

> ⚠️ 事件綁在感謝頁的載入，所以**任何人直接開那個網址都會算一筆**。
> 自己測試時要有數。

### LINE 預約點擊（`src/scripts/_lineContact.js`）

contact 頁「預約免費體驗」區塊的「點擊此處」，點下去時送 Meta `Contact`（不送 GA4）：

| 參數 | 值 |
|---|---|
| `content_name` | 固定「LINE 預約點擊」 |
| `content_category` | KV 切角 |

- 同一次造訪只算一次；已經送出過表單的人再點不算
- 先點 LINE 再填表單，表單的 `Lead` 照送
- 記的是**點擊**，不代表對方真的傳了訊息，所以不用 `Lead`。
  廣告管理員的欄位加入「聯絡」就看得到，不會混進「潛在顧客」

### 免費資源頁的事件（`src/scripts/_resourcePage.js`、`nutrition-calculator.js`）

只送 GA4，不送 Meta。這兩個是**行為事件，不是轉換**，不要標成關鍵事件。

| 事件 | 什麼時候送 | 參數 |
|---|---|---|
| `nutrition_calc_result` | 營養計算機產生有效結果 | `goal`（maintain／cut／bulk）、`activity_level`（sedentary／light／moderate／active／extreme）、`difficulty`（easy／hell）、`calories_clamped`（yes／no，減脂熱量有沒有被拉回 BMR） |
| `cta_click` | 點資源頁底部的「預約免費體驗課」 | `cta_location`（哪一頁，例如 `nutrition-calculator`、`full-body-workout`、`resources`）、`link_url` |
| `resource_download` | 點資源頁的「下載」（課表圖片） | `resource_name`（哪一份，例如 `full-body-workout`）、`link_url` |

`nutrition_calc_result` 的規則：

- **一次載入最多送一次**，重新整理頁面才會再算一次
- 要**使用者自己動過欄位**、而且輸入停下來 1.5 秒結果仍然有效才送 ——
  打字打到一半會先湊出一組有效但不是本人的數字，不能每打一個字送一次
- 頁面一打開就看到的結果（localStorage 帶回上次的輸入）**不算**，那是回訪
- 不送年齡、身高、體重

IG 留言給的網址帶 `?utm_source=instagram&utm_medium=comment`，
GA4 會自動歸到「工作階段來源／媒介」＝ `instagram / comment`，不用另外設定。

---

## 二、Meta 廣告管理員要設定的事

在**廣告層級**（不是行銷活動、不是廣告組合），每一則廣告都要設：

### 1. 追蹤 →「網站事件」

勾選，並選擇頭等倉的 Pixel（`420754771004769`）。
**沒勾的話轉換不會歸因到這則廣告**，廣告管理員就看不到成效。

### 2. 網址參數

填入（不用開頭的 `?`，Meta 會自己接）：

```
utm_source=fb&utm_medium=cpc&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&type=train
```

- `{{campaign.name}}` `{{ad.name}}` 是 Meta 的動態參數，會自動帶入，不用手打
- **`type` 要每則廣告自己決定**（`train` / `self` / `fit`），它決定落地頁 KV 顯示哪一組標題
- 到達網址固定是 `https://tpfc-fitness.github.io/official/contact.html`

### 3. 廣告命名要有結構

`{{ad.name}}` 會原封不動帶進網址，中文和空格會被編碼成 `%E6%...`，
報表裡很難讀。建議像 `train-短影音-A` 這種，至少前綴看得出切角。

### 4. 發布後驗證

點一下自己的廣告，看網址列最後有沒有接上那串參數。

---

## 三、GA4 後台要設定的事

### 1. 標記關鍵事件

管理 →「事件」→ 找到 `generate_lead` → 打開右邊的開關。

> 這個清單是彙總報表，**新事件要等 24–48 小時才會出現**。
> 要立刻確認有沒有送出，用「即時」報表或 DebugView。

**只標記 `generate_lead` 一個**。下面的轉換率指標算的是「所有關鍵事件」，
多標幾個數字就不對了。

### 2. 註冊自訂維度

管理 →「自訂定義」→「建立自訂維度」

| 維度名稱 | 範圍 | 事件參數 |
|---|---|---|
| KV 切角 | 事件 | `kv_type` |

`ad_campaign` / `ad_content` / `ad_source` **不用註冊** ——
GA4 本來就會從網址自動抓 utm，在報表裡叫「工作階段廣告活動」
「工作階段手動廣告內容」，是內建維度。那三個參數是備份，
之後若要直接看事件本身的值再註冊。

#### 免費資源頁（選用）

想在報表裡依目標、活動程度拆開看計算機的使用情況，再註冊這幾個：

| 維度名稱 | 範圍 | 事件參數 |
|---|---|---|
| 計算機目標 | 事件 | `goal` |
| 活動程度 | 事件 | `activity_level` |
| 難度模式 | 事件 | `difficulty` |
| CTA 位置 | 事件 | `cta_location` |
| 下載的資源 | 事件 | `resource_name` |

不註冊也看得到「事件數」與來源，只是不能用這些參數切分。
**不要**把 `nutrition_calc_result`、`cta_click`、`resource_download` 標成關鍵事件（理由見上一節）。

### 3. IG 留言帶進來的人用了多少次計算機

報表 →「互動」→「事件」→ 點 `nutrition_calc_result`，
加上次要維度「工作階段來源／媒介」，看 `instagram / comment` 那一列。

---

## 四、怎麼看報表

### 快速版：每則廣告的轉換率（不用建報表）

報表 →「客戶開發」→「流量開發」

1. 把第一欄的維度改成 **「工作階段手動廣告內容」**（就是 `utm_content`，即廣告名稱）
2. 右邊直接看：**工作階段** / **關鍵事件** / **工作階段關鍵事件率**

「工作階段關鍵事件率」就是填表率。

### 完整版：切角 × 廣告 交叉表

探索 →「空白」→ 自由形式

| 欄位 | 放什麼 |
|---|---|
| 列 | 工作階段手動廣告內容（廣告名稱）|
| 欄 | KV 切角（`kv_type` 自訂維度）|
| 值 | 工作階段、關鍵事件、工作階段關鍵事件率 |

### Meta 那邊

廣告管理員本來就能按廣告拆分，**不需要 utm**（靠點擊時的 `fbclid` 歸因）。
欄位選「自訂」→ 加入「潛在顧客」。

GA4 與 Meta 的數字不會完全一致，這是正常的：

- 歸因模型不同（Meta 預設點擊後 7 天 / 瀏覽後 1 天；GA4 是工作階段）
- 廣告攔截器對兩邊的影響程度不同
- Meta 只算得到從 Meta 廣告點進來的，GA4 算所有來源

**看趨勢與相對高低，不要拿兩邊的絕對數字互相對帳。**

---

## 五、已知限制

- 直接開感謝頁網址就會算一筆轉換。之後若數字不對勁，
  可以改成要有「剛剛送出過表單」的標記才算。
- 廣告攔截器會擋掉 Pixel 與 GA4，實際轉換數會低估。
- Tally 是免費方案的嵌入，送出訊號完全依賴它的導向設定；
  導向若失效，轉換就記不到。
