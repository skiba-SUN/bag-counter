// מאסטר או בודקים: הכלל היחיד, לכל הקבצים
export const MASTER = /\/v3\//.test(location.pathname) || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]master=1/.test(location.search)); // הכלל היחיד: המאסטר רק ב-/v3/, וכל כתובת אחרת היא גרסת הבודקים
