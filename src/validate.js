import { count } from "./model";
export function proseIssues(text){
  return [
    [/[\u202a-\u202e\u2066-\u2069]/u,"תו כיווניות סמוי עלול לשבש את סדר הקריאה"],
    [/ {2,}/,"נמצאו רווחים כפולים"],
    [/["']/,"נותרו מירכאות ישרות"],
    [/[א-ת][IloO][א-ת]/,"אות לטינית בתוך מילה עברית"],
  ].flatMap(([re,message])=>{const m=re.exec(text);return m?[{message,needle:m[0]}]:[];});
}
export async function inspectPackage(zip,book,chapters,cover){
  const issues=[], docs=new Map();
  const add=(level,message,chapter,needle,field)=>issues.push({level,message,chapter,needle,field});
  if(!book.title.trim())add("error","דרושים שם לספר ופרק עם תוכן",null,null,"title");
  if(!book.language?.trim())add("error","חסרה שפת הספר",null,null,"language");
  if(!book.author.trim())add("warning","כדאי להוסיף את שם המחבר",null,null,"author");
  if(!cover)add("tip","תשמש כריכת ברירת המחדל",null,null,"cover");
  else {
    try{
      const image=await createImageBitmap(cover);
      if(image.width<600||image.height<800||image.width/image.height>0.85||image.width/image.height<0.5)add("warning","מומלצת כריכה אנכית ברוחב 600 ובגובה 800 פיקסלים לפחות",null,null,"cover");
      image.close();
    }catch{add("error","לא ניתן לקרוא את תמונת הכריכה",null,null,"cover");}
  }
  for(const name of Object.keys(zip.files)){
    if(!/^[a-z0-9._/-]+$/i.test(name)||name.includes(".."))add("error","שם קובץ לא תקין: "+name);
    if(!/\.(?:xml|opf|svg|xhtml|ncx)$/.test(name))continue;
    const doc=new DOMParser().parseFromString(await zip.file(name).async("string"),"application/xhtml+xml");
    docs.set(name,doc);
    if(doc.querySelector("parsererror"))add("error","מבנה הקובץ אינו תקין: "+name);
  }
  chapters.forEach((ch,i)=>{
    const doc=docs.get("OEBPS/chapter"+(i+1)+".xhtml");
    if(!count(ch))add("warning","הפרק ריק",ch.id);
    if(count(ch)>10000)add("warning","הפרק ארוך מעשרת אלפים מילים",ch.id);
    let level=1;
    for(const h of doc?.querySelectorAll("h1,h2,h3")||[]){
      const n=Number(h.localName[1]);if(n>level+1)add("warning","דילוג ברמת הכותרת",ch.id,h.textContent);level=n;
    }
    const original=new DOMParser().parseFromString(ch.html,"text/html");
    for(const el of original.querySelectorAll("a[href]")){
      if(!/^(https?:|mailto:)/i.test(el.getAttribute("href")))add("warning","הקישור לא יופיע בספר",ch.id,el.textContent);
    }
    for(const el of original.querySelectorAll("img:not([alt]),img[alt='']"))add("warning","לתמונה חסר תיאור",ch.id);
    for(const el of original.querySelectorAll("[data-note]"))if(!el.dataset.note.trim())add("warning","הערת שוליים ריקה",ch.id);
    for(const el of original.querySelectorAll("p,h2,h3"))for(const issue of proseIssues(el.textContent))add("tip",issue.message,ch.id,issue.needle);
    for(const ref of doc?.querySelectorAll("a[id^=fnref]")||[]){
      const note=doc.getElementById(ref.getAttribute("href").slice(1));
      if(note?.querySelector("a")?.getAttribute("href")!=="#"+ref.id)add("error","הערת השוליים אינה מקושרת בחזרה",ch.id);
    }
  });
  const opf=docs.get("OEBPS/content.opf"),nav=docs.get("OEBPS/nav.xhtml");
  const manifest=new Map([...opf?.querySelectorAll("manifest item")||[]].map(n=>[n.id,n.getAttribute("href")]));
  const spine=[...opf?.querySelectorAll("spine itemref")||[]].map(n=>manifest.get(n.getAttribute("idref")));
  if(!opf?.getElementById(opf.documentElement.getAttribute("unique-identifier"))||spine.some(n=>!n)||!spine.length)add("error","מזהה הספר או סדר הקריאה אינם תקינים");
  const toc=[...nav?.querySelectorAll("nav:first-of-type li a")||[]].map(n=>n.getAttribute("href"));
  if(JSON.stringify(toc)!==JSON.stringify(spine.slice(1)))add("error","תוכן העניינים שונה מסדר הפרקים");
  for(const [name,doc] of docs){
    if(!name.startsWith("OEBPS/"))continue;
    for(const el of doc.querySelectorAll("[href],[src]")){
      const href=el.getAttribute("href")??el.getAttribute("src");
      if(/^(https?:|mailto:)/i.test(href))continue;
      const [path,id]=href.split("#"), target=path?"OEBPS/"+path:name;
      if(!zip.file(target)||(id&&!docs.get(target)?.getElementById(id)))add("error","קישור פנימי שבור בקובץ "+name,chapters[Number(/chapter(\d+)/.exec(name)?.[1])-1]?.id);
    }
  }
  if(!chapters.some(ch=>count(ch)))add("error","דרושים שם לספר ופרק עם תוכן",chapters[0]?.id);
  return issues;
}
