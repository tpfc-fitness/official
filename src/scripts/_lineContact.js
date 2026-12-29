/*
 * 預約區塊「點擊此處」（LINE 預約）→ Meta Contact。
 *
 * 不用 Lead：這裡只知道點了按鈕，不知道有沒有真的傳訊息。
 * Lead 保留給表單送出（thankyou.js），廣告優化才不會去找只愛點按鈕的人。
 *
 * 同一次造訪只算一次；已經送出過表單（lead_fired）的人再點也不算。
 * 反過來不擋：先點 LINE 再填表單，表單那一筆照送，那才是確定的預約。
 */
const FLAG = 'line_contact_fired';

function read(key) {
  try {
    return sessionStorage.getItem(key) || '';
  } catch (err) {
    return '';
  }
}

export default function lineContact() {
  let fired = false;

  /* 掛在 document：petite-vue 掛載時節點若被重建，直接綁在連結上會失效 */
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-line-contact]')) return;
    if (fired || read(FLAG) || read('lead_fired')) return;
    if (typeof window.fbq !== 'function') return;

    window.fbq('track', 'Contact', {
      content_name: 'LINE 預約點擊',
      content_category: read('tpfc-kv-type'),
    });
    fired = true;

    try {
      sessionStorage.setItem(FLAG, '1');
    } catch (err) {
      /* 無痕模式等情況存不進去，頂多重整後多算一筆 */
    }
  });
}
