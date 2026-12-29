export const levels = ["מתחילים", "ביניים", "מתקדמים", "מומחים"] as const;
export type Level = typeof levels[number];

export const stages = [
  { title: "לקרוא ולחקור", summary: "פתחו ספר בטלפון, בדקו מה משתנה עם המסך וגלו מה מסתתר מאחורי העטיפה." },
  { title: "לבנות ספר", summary: "קחו כתב יד, בנו פרקים ותוכן עניינים וארזו בעצמכם את קובץ ה־EPUB." },
  { title: "לעצב בעברית", summary: "התמודדו עם טקסט דו־לשוני, שירה, מפות וטבלאות במסכים ובגופנים שונים." },
  { title: "להכין מהדורה להפצה", summary: "שלבו הקראה, בחנו נגישות והכריעו אילו תקלות מחייבות לעצור את ההפצה." },
] as const;
export const stageSize = 10;
export const courseSize = stages.length * stageSize;
export const stageFor = (step: number) => Math.floor((step - 1) / stageSize);
export const stepLabel = (step: number) => String(step).padStart(2, "0");
