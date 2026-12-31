// מאסטר או בודקים: הכלל היחיד, לכל הקבצים
export const MASTER = /\/v3\//.test(location.pathname) || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]master=1/.test(location.search)); // הכלל היחיד: המאסטר רק ב-/v3/, וכל כתובת אחרת היא גרסת הבודקים
export const MAIN_BOX = MASTER || /\/duo\//.test(location.pathname); // הזוגות מעלים לתיקייה הראשית ובתור של המאסטר: מה שלא הספיק לעלות משם, עולה כשפותחים את המאסטר
