export const presets={
 "רומן קלאסי":{heading:"center",indent:"1.3em",gap:"0",cap:true,ornament:"✦",quote:"1.5em",note:".86em"},
 "ספרותי מודרני":{heading:"start",indent:"0",gap:".85em",ornament:"◆",quote:"1em",note:".9em"},
 "עיון":{heading:"start",indent:"0",gap:".7em",ornament:"• • •",quote:"2em",note:".85em"},
 "שירה":{heading:"center",indent:"0",gap:"1.2em",ornament:"⁂",quote:".5em",note:".8em"},
 "מינימלי":{heading:"center",indent:"0",gap:"1em",ornament:"·",quote:"1em",note:".9em"},
};
export const presetFor=name=>presets[name]||presets["רומן קלאסי"];
export function presetCSS(name){
 const p=presetFor(name);
 return `h1{text-align:${p.heading};margin:1.5em 0 .8em;line-height:1.25}p{margin:0 0 ${p.gap};text-indent:${p.indent}}p:first-of-type,p.opening,p.scene,p.letter,blockquote p,aside p{text-indent:0}blockquote{margin:1em ${p.quote};font-style:italic}p.letter{margin:1em 2em;font-style:italic}.scene{text-align:center;margin:1.5em 0}aside{font-size:${p.note};border-top:1px solid;padding-block-start:.4em}.opening{font-weight:bold}`+
 (p.cap?'h1 ~ p:first-of-type::first-letter{float:right;font-size:2.7em;line-height:1;margin-inline-end:.08em}':'');
}
