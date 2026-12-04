export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const words=s=>(s.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[׳״'’"][\p{L}\p{M}\p{N}]+)*/gu)||[]).length
export const plain=html=>new DOMParser().parseFromString(html,'text/html').body.textContent
export const count=c=>words(plain(c.html.replace(/<\/(p|h[123]|li)>/gi,' </$1>')))
export const uid=()=>crypto.randomUUID()
export const day=()=>new Date().toLocaleDateString('sv-SE')
export function chapter(book,title='פרק ראשון',html='<p></p>'){return {id:uid(),book,title,html}}
export function newBook(title='ספר ללא שם'){return {id:uid(),title,author:'',subtitle:'',publisher:'',description:'',language:'he',isbn:'',date:day(),updated:Date.now(),order:[],preset:'רומן',font:'מערכת'}}
export const maqaf='־'
export function smart(before,ch,after='',style='standard'){
if(ch==='-'&&before.endsWith('–'))return [1,'—']
if(ch==='-'&&before.endsWith('-'))return [1,'–']
if(ch==='.'&&before.endsWith('..'))return [2,'…']
const heb=/[א-ת][\u0591-\u05bd\u05bf-\u05c7]*$/u
if(heb.test(ch)&&/[א-ת][”"]$/u.test(before))return [1,'״'+ch]
if(ch==='"'&&heb.test(before)&&/^[א-ת]/.test(after))return [0,'״']
if(ch==="'"&&heb.test(before))return [0,'׳']
const open=!before||/[\s([{]$/.test(before)
if(ch==='"')return [0,open?(style==='low-high'?'„':'“'):'”']
if(ch==="'")return [0,open?'‘':'’']
}
