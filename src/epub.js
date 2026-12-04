import JSZip from 'jszip'
import {esc} from './model'
export async function buildEpub(book,chapters,cover,fontData){
const zip=new JSZip(),put=(n,s)=>zip.file(n,s,{createFolders:false}),add=(n,s)=>put('OEBPS/'+n,s)
zip.file('mimetype','application/epub+zip',{compression:'STORE'});put('META-INF/container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
const title=esc(book.title),lang=esc(book.language||'he'),id='urn:uuid:'+book.id
const page=(t,body)=>`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}" dir="rtl"><head><title>${t}</title><link rel="stylesheet" href="book.css" type="text/css"/></head><body>${body}</body></html>`
let manifest='',spine=''
function item(id,href,type,prop=''){manifest+=`<item id="${id}" href="${href}" media-type="${type}" ${prop?'properties="'+prop+'"':''}/>`}
item('css','book.css','text/css');item('nav','nav.xhtml','application/xhtml+xml','nav');item('ncx','toc.ncx','application/x-dtbncx+xml')
if(fontData){add('font.woff2',fontData);item('font','font.woff2','font/woff2')}
add('book.css',(fontData?'@font-face{font-family:Writing;src:url(font.woff2)}':'')+`body{font-family:Writing,${book.preset==='עיון'?'sans-serif':'serif'};line-height:1.8;margin:5%}p{margin:0 0 ${book.preset==='מינימלי'?'1em':'.5em'}}h1{margin-top:12%}img{max-width:100%}.scene{text-align:center}`)
let coverBody='<h1>'+title+'</h1><p>'+esc(book.subtitle)+'</p>'
if(cover){const path=cover.type==='image/png'?'cover.png':'cover.jpg';add(path,new Uint8Array(await cover.arrayBuffer()));item('cover-image',path,cover.type,'cover-image');coverBody='<img src="'+path+'" alt="כריכה"/>'}
add('cover.xhtml',page(title,coverBody));item('cover','cover.xhtml','application/xhtml+xml');spine='<itemref idref="cover"/>'
let toc='',ncx=''
chapters.forEach((c,i)=>{const file='chapter'+(i+1)+'.xhtml',t=esc(c.title||'פרק'),notes=[]
function render(n){if(n.nodeType===3)return esc(n.nodeValue).replaceAll('\u00a0','&#160;');if(n.nodeType!==1)return '';if(n.hasAttribute('data-note')){const j=notes.push(n.dataset.note);return `<a epub:type="noteref" href="#fn${j}" id="fnref${j}">${j}</a>`}
const tag=n.localName,inner=Array.from(n.childNodes,render).join('');if(tag==='hr')return '<p class="scene">* * *</p>';if(tag==='br')return '<br/>';if(tag==='a'&&/^(https?:|mailto:)/i.test(n.getAttribute('href')||''))return '<a href="'+esc(n.getAttribute('href'))+'">'+inner+'</a>';return ['p','h2','h3','ul','ol','li','strong','em','blockquote','b','i','sub','sup'].includes(tag)?'<'+tag+'>'+inner+'</'+tag+'>':inner}
const body=render(new DOMParser().parseFromString(c.html,'text/html').body)
add(file,page(t,'<h1>'+t+'</h1>'+body+notes.map((n,k)=>`<aside epub:type="footnote" id="fn${k+1}"><p><a href="#fnref${k+1}">${k+1}</a> ${esc(n)}</p></aside>`).join('')))
item('ch'+i,file,'application/xhtml+xml');spine+='<itemref idref="ch'+i+'"/>';toc+='<li><a href="'+file+'">'+t+'</a></li>';ncx+=`<navPoint id="ch${i}" playOrder="${i+1}"><navLabel><text>${t}</text></navLabel><content src="${file}"/></navPoint>`})
add('nav.xhtml',page('תוכן העניינים','<nav epub:type="toc"><h1>תוכן העניינים</h1><ol>'+toc+'</ol></nav><nav epub:type="landmarks"><h2>ציוני דרך</h2><ol><li><a epub:type="cover" href="cover.xhtml">כריכה</a></li><li><a epub:type="bodymatter" href="chapter1.xhtml">תחילת הספר</a></li></ol></nav>'))
add('toc.ncx',`<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${title}</text></docTitle><navMap>${ncx}</navMap></ncx>`)
add('content.opf',`<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${id}</dc:identifier><dc:title>${title}</dc:title><dc:language>${lang}</dc:language><dc:creator>${esc(book.author||'ללא שם')}</dc:creator>${['description','publisher','date'].map(k=>book[k]?'<dc:'+k+'>'+esc(book[k])+'</dc:'+k+'>':'').join('')}${book.isbn?'<dc:identifier>'+esc(book.isbn)+'</dc:identifier>':''}<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/,'Z')}</meta>${cover?'<meta name="cover" content="cover-image"/>':''}</metadata><manifest>${manifest}</manifest><spine toc="ncx" page-progression-direction="rtl">${spine}</spine></package>`)
return zip.generateAsync({type:'uint8array',compression:'DEFLATE',mimeType:'application/epub+zip'})}
