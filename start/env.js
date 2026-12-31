// מאסטר, בודקים או מסלול: הכלל היחיד, לכל הקבצים
const L = globalThis.location || { pathname: "", hostname: "", search: "" }, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(L.hostname); // בלי דפדפן (qa): כמו בודקים
export const START = /\/start\//.test(L.pathname) || (LOCAL && /[?&]start=1/.test(L.search)); // האפליקציה הנפרדת "סופר מכות · מסלול" (עדן 31.12.2026)
export const MASTER = !START && (/\/v3\//.test(L.pathname) || (LOCAL && /[?&]master=1/.test(L.search))); // הכלל היחיד: המאסטר רק ב-/v3/, וכל כתובת אחרת היא גרסת הבודקים
export const MAIN_BOX = !START && (MASTER || /\/duo\//.test(L.pathname)); // הזוגות מעלים לתיקייה הראשית ובתור של המאסטר: מה שלא הספיק לעלות משם, עולה כשפותחים את המאסטר
// כל האפליקציות באותו אתר, ולכן באותו זיכרון של הטלפון. במסלול כל מפתח, מאגר ומנעול מקבל קידומת, ואין גישה ישירה לזיכרון משום קובץ (qa/apart.mjs)
export const K = (k) => (START ? "start_" + k : k);
const box = (name) => ({ getItem: (k) => globalThis[name].getItem(K(k)), setItem: (k, v) => globalThis[name].setItem(K(k), v), removeItem: (k) => globalThis[name].removeItem(K(k)) });
export const LS = box("localStorage"), SS = box("sessionStorage");
export const openDB = (name, v) => indexedDB.open(K(name), v);
