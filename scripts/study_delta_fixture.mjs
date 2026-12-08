// Synthetic browser storage only. Real SQL semantics/RLS are exercised separately.
const receipts=new WeakMap();
export function applyStudyDeltaFixture(state,payload){
 let ids=receipts.get(state);if(!ids){ids=new Set();receipts.set(state,ids);}
 const duplicate=ids.has(payload.p_operation_id);
 if(!duplicate){
  ids.add(payload.p_operation_id);
  for(const entry of payload.p_changes){
   const container=state[entry.section]??={};
   if(entry.section==='highlights'){
    const list=(container[entry.key]||[]).filter(row=>row.id!==entry.id);
    if(!entry.deleted)list.push(structuredClone(entry.value));container[entry.key]=list;
   }else if(entry.deleted)delete container[entry.key];
   else if(entry.before&&entry.key.startsWith('activity:')){
    const prior=entry.before,next=entry.value,latest=container[entry.key]||{},value={...latest,types:{...latest.types}};
    for(const field of ['opens','seconds'])value[field]=(latest[field]||0)+Math.max(0,(next[field]||0)-(prior[field]||0));
    for(const key of Object.keys(next.types||{}))value.types[key]=(latest.types?.[key]||0)+Math.max(0,(next.types[key]||0)-(prior.types?.[key]||0));
    value.lastOpenedAt=[latest.lastOpenedAt||'',next.lastOpenedAt||''].sort().at(-1);container[entry.key]=value;
   }else{
    const latest=container[entry.key],value=entry.value;
    if((entry.key.startsWith('exam-answer:')||entry.key.startsWith('classroom-answer:'))&&latest?.answeredAt&&value?.answeredAt&&latest.answeredAt<=value.answeredAt)continue;
    if(entry.key.startsWith('classroom-note:')&&latest?.updatedAt&&value?.updatedAt&&latest.updatedAt>value.updatedAt)continue;
    container[entry.key]=structuredClone(value);
   }
  }
  if(payload.p_login_log.length){const logs=new Map([...(state.loginLog||[]),...payload.p_login_log].map(row=>[row.at,row]));state.loginLog=[...logs.values()].sort((a,b)=>a.at.localeCompare(b.at)).slice(-500);}
 }
 return {applied:true,duplicate,updated_at:new Date().toISOString()};
}
