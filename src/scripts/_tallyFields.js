/*
 * 把廣告來源帶進 Tally 表單的隱藏欄位。
 *
 * Tally 的隱藏欄位只讀「表單自己的網址」上的參數。表單是用 iframe
 * 嵌進來的，iframe 的網址寫死在 13-form.ejs，訪客網址上的 utm 不會
 * 自己傳進去 —— 不接的話每一筆回覆的來源欄都是空的。
 *
 * 來源不從目前網址讀，而是讀落地時存下來的那份（見 App.ejs）：
 * 使用者可能先從廣告進首頁、逛了幾頁才到 contact，那時網址上已經
 * 沒有 utm 了。
 *
 * ⚠️ 下面的欄位名稱要和 Tally 後台的隱藏欄位名稱一字不差，
 * 那邊改名這裡要一起改。
 */
const FIELDS = ['utm_source', 'utm_medium', 'utm_term', 'utm_campaign', 'utm_content'];

const read = (key, fallback) => {
  try {
    return window.sessionStorage.getItem(key) || fallback;
  } catch (err) {
    /* 無痕模式或封鎖儲存時會拋錯，就當沒有來源 */
    return fallback;
  }
};

export default function tallyFields() {
  const iframe = document.querySelector('[data-tally-form]');

  if (!iframe) return;

  let campaign = {};

  try {
    campaign = JSON.parse(read('tpfc-campaign', '{}'));
  } catch (err) {
    campaign = {};
  }

  const url = new URL(iframe.getAttribute('src'));
  let changed = false;

  FIELDS.forEach((key) => {
    if (campaign[key]) {
      url.searchParams.set(key, campaign[key]);
      changed = true;
    }
  });

  /* KV 切角由 _kvVariant.js 決定並存起來，所以要在它之後呼叫 */
  const kvType = read('tpfc-kv-type', '');

  if (kvType) {
    url.searchParams.set('kv_type', kvType);
    changed = true;
  }

  /*
   * 沒有任何值就不動 src：iframe 是 lazy 載入、在頁面最下方，
   * 這時通常還沒開始載，但沒必要的話連這個風險都不冒。
   */
  if (changed) iframe.setAttribute('src', url.toString());
}
