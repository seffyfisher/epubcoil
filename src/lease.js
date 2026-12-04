export const alive = (record, now=Date.now()) => record && record.until>now;
export function bookLease(change, saved, reload) {
  const channel=new BroadcastChannel("writer-sync"), tab=crypto.randomUUID();
  let active=null, owner=false, unlock, sequence=0;
  const key=id=>"writer-lease:"+id;
  const read=id=>JSON.parse(localStorage.getItem(key(id))||"null");
  const beat=()=>localStorage.setItem(key(active),JSON.stringify({tab,until:Date.now()+8000}));
  function role(value){owner=value;change(value);}
  function release(){
    sequence++;
    if(active && read(active)?.tab===tab)localStorage.removeItem(key(active));
    unlock?.();unlock=null;owner=false;active=null;
  }
  async function claim(id, fresh=false){
    if(active===id && !fresh)return;
    release();active=id;
    const token=sequence;
    const acquire=async()=>{
      if(fresh) await reload(id);
      if(sequence!==token)return;
      beat();role(true);
    };
    if(navigator.locks){
      role(false);
      await navigator.locks.request(key(id),{ifAvailable:!fresh},async lock=>{
        if(!lock || sequence!==token)return;
        const held=new Promise(resolve=>unlock=resolve);
        await acquire();await held;
      });
    }else{
      const lease=read(id);
      if(!alive(lease)||lease.tab===tab) await acquire(); else role(false);
    }
  }
  const post=(type,id,target)=>channel.postMessage({type,id,target,tab});
  channel.onmessage=async({data:m})=>{
    if(m.type==="save"){if(!active || (!owner && active===m.id))await reload(m.id);return;}
    if(m.id!==active)return;
    if(m.type==="request" && owner){
      const id=active;role(false);await saved();release();active=id;post("grant",id,m.tab);
    }
    if(m.type==="grant" && m.target===tab)claim(m.id,true);
  };
  setInterval(()=>{if(owner)beat();},2000);
  addEventListener("pagehide",release);
  addEventListener("storage",e=>{if(owner && e.key===key(active) && alive(read(active)) && read(active).tab!==tab)role(false);});
  return {claim,release,changed:id=>post("save",id),take(){
    if(!alive(read(active)))claim(active,true);else post("request",active);
  }};
}
