import {plain} from "./model";
export function wordDiff(before, after) {
  const tokens = html => plain(html.replace(/<\/(p|li|h[23])>/gi," </$1>")).trim().split(/\s+/).filter(Boolean);
  const a=tokens(before), b=tokens(after), out=[];
  let i=0,j=0;
  while(i<a.length || j<b.length){
    if(i<a.length && a[i]===b[j]) { out.push(["span",a[i++]]); j++; continue; }
    let distance=Infinity, left=a.length-i, right=b.length-j;
    const offsets=new Map();
    for(let n=j;n<Math.min(b.length,j+80);n++) if(!offsets.has(b[n])) offsets.set(b[n],n-j);
    for(let n=i;n<Math.min(a.length,i+80);n++){
      const gap=offsets.get(a[n]);
      if(gap!==undefined && n-i+gap<distance) {left=n-i;right=gap;distance=left+right;}
    }
    out.push(...a.slice(i,i+left).map(t=>["del",t]),...b.slice(j,j+right).map(t=>["ins",t]));
    i+=left;j+=right;
  }
  return out;
}
