/**
 * Hebrew (RTL) localization strings and formatting helpers for the epub.co.il reader.
 */

export const STRINGS = {
  appTitle: 'קורא EPUB — epub.co.il',
  eyebrow: 'epub.co.il',
  libraryTitle: 'הספרייה שלי',
  openFileBtn: 'פתיחת ספר או מסמך',
  demoTitle: 'ספר ההדגמה',
  demoSubtitle: 'מהו EPUB — מדריך קצר בעברית (מימין לשמאל)',
  dropNote: 'אפשר גם לגרור לכאן ספר או מסמך',
  emptyLibrary: 'עדיין אין ספרים שמורים במכשיר.',
  unknownAuthor: 'מחבר לא ידוע',
  untitledBook: 'ספר ללא כותרת',

  // Actions & Confirmations
  openBookAria: 'פתיחת ספר',
  removeBookAria: 'מחיקת ספר מהמכשיר',
  confirmRemoveBook: 'האם למחוק את הספר מהמכשיר?',
  confirmClearAll: 'האם למחוק את כל הספרים השמורים, הסימניות וההגדרות מהמכשיר?',
  dataClearedToast: 'כל הנתונים והספרים השמורים נמחקו.',
  quotaExceededToast: 'אין די מקום פנוי לשמירת הספר במכשיר; הקריאה תימשך ללא שמירה מקומית.',

  // Reader Topbar & Controls
  backToLibrary: 'חזרה לספרייה',
  tocTitle: 'תוכן עניינים',
  bookmarksTitle: 'סימניות',
  bookmarkAdd: 'הוספת סימנייה לעמוד זה',
  bookmarkRemove: 'הסרת סימנייה מעמוד זה',
  searchTitle: 'חיפוש בספר',
  settingsTitle: 'הגדרות',
  fullscreenEnter: 'מעבר למסך מלא',
  fullscreenExit: 'יציאה ממסך מלא',
  closeDrawer: 'סגירה',

  // Tap Zones & Navigation
  nextPageAria: 'עמוד הבא',
  prevPageAria: 'עמוד קודם',
  toggleChromeAria: 'הצגת או הסתרת סרגלי הכלים',
  loadingBook: 'טוען את הספר…',
  progressAria: 'התקדמות בקריאה',
  goToPercentLabel: 'מעבר ל־',
  goToPercentAria: 'מעבר לאחוז בספר',
  chapterFallback: index => `פרק ${index + 1}`,
  pageOfTotal: (x, y, exact = true) =>
    exact ? `עמוד ${x} מתוך ${y}` : `עמוד ~${x} מתוך ~${y}`,
  pagesLeftInChapter: remaining => {
    if (remaining <= 0) return 'עמוד אחרון בפרק';
    if (remaining === 1) return 'נותר עמוד אחד בפרק';
    return `נותרו ${remaining} עמודים בפרק`;
  },
  liveProgress: (percent, chapter) =>
    chapter ? `${chapter}, ${percent} אחוז` : `התקדמות קריאה ${percent} אחוז`,

  // TOC & Bookmarks
  emptyToc: 'אין תוכן עניינים זמין בספר זה.',
  emptyBookmarks: 'עדיין לא נוספו סימניות בספר זה.',
  addBookmarkHere: 'הוספת סימנייה למיקום הנוכחי',
  deleteBookmarkAria: 'מחיקת סימנייה',
  defaultBookmarkLabel: 'סימנייה',

  // Search
  searchPlaceholder: 'הזינו מילה או ביטוי לחיפוש…',
  searchSubmit: 'חיפוש',
  searchCancel: 'ביטול',
  searchingStatus: 'מחפש בספר…',
  searchCancelled: 'החיפוש הופסק.',
  searchNoResults: 'לא נמצאו תוצאות עבור החיפוש.',
  searchResultsCount: count =>
    count === 1 ? 'נמצאה תוצאה אחת' : `נמצאו ${count} תוצאות`,
  searchFailed: 'אירעה שגיאה במהלך החיפוש.',

  // Settings Labels
  settingTheme: 'ערכת צבעים',
  themeAuto: 'אוטומטי',
  themeLight: 'בהיר (נייר)',
  themeSepia: 'ספיה',
  themeDark: 'כהה',
  themeOled: 'שחור OLED',
  settingFontSize: 'גודל גופן',
  settingLineHeight: 'גובה שורה',
  settingMargins: 'שולי עמוד',
  settingMaxWidth: 'רוחב טור מרבי',
  settingFontFamily: 'גופן',
  fontDefault: 'ברירת מחדל של הספר',
  fontFrank: 'Frank Ruhl Libre',
  fontDavid: 'David Libre',
  fontNoto: 'Noto Serif Hebrew',
  fontHeebo: 'Heebo',
  fontAssistant: 'Assistant',
  fontSystem: 'גופן מערכת',
  settingFlow: 'פריסת קריאה',
  flowPaginated: 'עמודים',
  flowScrolled: 'גלילה',
  settingColumns: 'טורים במסך רחב',
  columnsAuto: 'אוטומטי (עד 2)',
  columnsOne: 'טור יחיד',
  columnsTwo: 'שני טורים',
  settingJustify: 'יישור טקסט מלא',
  settingHyphenate: 'מיקוף אוטומטי (אנגלית/LTR)',
  settingWakeLock: 'מניעת כיבוי מסך בקריאה',
  footerSettingsHeading: 'שורת מידע תחתונה',
  settingFooterPage: 'מספר עמוד (עמוד X מתוך Y)',
  settingFooterPagesLeft: 'עמודים שנותרו בפרק',
  settingFooterPercent: 'אחוז התקדמות בשורה התחתונה',
  settingFooterChapter: 'שם הפרק בשורה התחתונה',
  clearAllBtn: 'מחיקת כל הנתונים',
  storageProtected: 'האחסון מוגן מפני מחיקה אוטומטית',
  storageUnprotected: 'האחסון אינו מוגן מפני מחיקה אוטומטית',

  // PWA & Install
  swUpdateAvailable: 'גרסה חדשה זמינה — רענון',
  swUpdateBtn: 'רענון',
  installPromptText: 'התקינו את הקורא לגישה מהירה וקריאה ללא חיבור',
  installBtn: 'התקנה',
  installIosText: 'הקישו על שיתוף ואז על "הוספה למסך הבית"',
  dismissInstallAria: 'סגירת הודעת התקנה',

  // Errors
  errors: {
    'invalid-document': 'לא ניתן לקרוא את המסמך. בדקו שהקובץ תקין ושסיומת הקובץ מתאימה לתוכן שלו.',
    'empty-document': 'המסמך ריק או שאין בו תוכן שניתן להציג.',
    'large-document': 'המסמך גדול מדי לעיבוד במכשיר. נסו לחלק אותו לקבצים קטנים יותר.',
    'locked-document': 'המסמך מוגן בסיסמה. יש לבחור עותק שאינו מוגן.',
    'slow-document': 'עיבוד המסמך ארך זמן רב מדי. נסו לפתוח מסמך קטן יותר.',
    'unsupported-file': 'סוג הקובץ אינו נתמך. אפשר לבחור ספר EPUB, PDF, FB2 או CBZ, מסמך Word, ODT או RTF, קובץ Markdown, HTML או TXT.',
    'not-epub': 'הקובץ אינו ספר EPUB תקין. יש לבחור קובץ בפורמט EPUB.',
    drm: 'הספר מוגן ב־DRM (ניהול זכויות דיגיטלי) ולכן לא ניתן לפתוח אותו בקורא זה.',
    corrupt: 'קובץ ה־EPUB פגום או לא שלם. נסו להוריד את הקובץ מחדש.',
    'missing-opf': 'קובץ ה־EPUB חסר מידע מבני (OPF) או שהוא ריק מתוכן.',
    'demo-offline': 'לא ניתן לטעון את ספר ההדגמה כעת. בדקו את החיבור או הנתיב.',
    generic: 'לא ניתן לפתוח את הקובץ. נסו קובץ אחר.',
    'wrong-kind-pdf': 'הקובץ שבחרתם הוא מסמך PDF ולא ספר EPUB.',
    'wrong-kind-epub': 'הקובץ שבחרתם הוא בעצם ספר EPUB (למרות סיומת הקובץ).',
    'not-pdf': 'הקובץ אינו מסמך PDF תקין. בחרו קובץ PDF אחר.',
  },
  openInPdfReader: 'פתיחה בקורא PDF',
  openInEpubReader: 'פתיחה בקורא EPUB',
  emptyPdfLibrary: 'עדיין אין ספרים במדף התלת־ממדי.',
  pdfPagesCount: n => (n === 1 ? 'עמוד אחד' : `${n} עמודים`),
  pdfDirRtl: 'ימין לשמאל',
  pdfDirLtr: 'שמאל לימין',
  errorRetryBtn: 'ניסיון חוזר',
  errorBackBtn: 'חזרה לספרייה',
};

/**
 * Safely escape text for HTML insertion.
 */
export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return ch;
    }
  });
}
