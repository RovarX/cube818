const requireValid=(x,msg='文件格式不正确')=>{if(!x)throw Error(msg)}
const xml=s=>{
  requireValid(!/<!DOCTYPE/i.test(s))
  const d=new DOMParser().parseFromString(s,'application/xml')
  requireValid(!d.querySelector('parsererror'))
  return d.documentElement
}
const elements=(x,t)=>Array.from(x.getElementsByTagNameNS('*',t))
const str=(x,t)=>elements(x,t).map(e=>e.textContent).join('')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pad=x=>String(x).padStart(2,'0')
function day(date=new Date()){
  return [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-')
}
function plus(s,n){
  const date=new Date(s+'T12:00:00')
  date.setDate(date.getDate()+n)
  return day(date)
}
async function readBook(file) {
  requireValid(file.size<12000000&&/^818\.xlsx$/i.test(file.name),'请选择原文件 818.xlsx')
  const zip=await JSZip.loadAsync(await file.arrayBuffer())
  async function part(name){
    const f=zip.file(name)
    requireValid(f && f._data.uncompressedSize<16000000,'无法读取 '+name)
    return xml(await f.async('string'))
  }
  const names=await part('xl/workbook.xml'),rels=await part('xl/_rels/workbook.xml.rels')
  const ss=zip.file('xl/sharedStrings.xml')?elements(await part('xl/sharedStrings.xml'),'si').map(e=>str(e,'t')):[]
  async function sheet(name){
    const sh=elements(names,'sheet').find(e=>e.getAttribute('name')===name)
    requireValid(sh,'找不到工作表 '+name)
    const id=Array.from(sh.attributes).find(a=>a.localName==='id').value
    const path=elements(rels,'Relationship').find(e=>e.getAttribute('Id')===id).getAttribute('Target')
    const cells={}
    for(const c of elements(await part(path.startsWith('/')?path.slice(1):'xl/'+path),'c')){
      const type=c.getAttribute('t'),v=str(c,'v')
      const value=type==='inlineStr'?str(c,'t'):type==='s'&&v?ss[Number(v)]:v
      if(value?.trim())cells[c.getAttribute('r')]=value.trim()
    }
    return cells
  }
  const net=await sheet('Sheet1'), cells=await sheet('角'),cards={}
  for(const [addr,code] of Object.entries(cells)){
    if(!/^[ADGJ]\d+$/.test(addr)||!(/^[A-Z]{2}$/.test(code)))continue
    const col=i=>String.fromCharCode(addr.charCodeAt(0)+i)+addr.slice(1)
    const moves=cells[col(1)],comm=cells[col(2)]
    if(!moves||!comm?.includes('[')||!comm.includes(']'))continue
    requireValid(!cards[code],'重复编码 '+code)
    const version=moves+'|'+comm
    cards[code]={code,moves,comm,version,key:code+'|'+version,source:addr+':'+col(2),core:comm.slice(comm.indexOf('[')),setup:comm.includes(':')?comm.split(':')[0].trim():'无'}
  }
  requireValid(Object.keys(cards).length,'未找到完整的角块公式')
  return {net,cards}
}
const fields=['Id','Code','Version','Other','Mode','Time','Grade','Hint','Recall','Turn']
const instant=t=>Date.parse(t.replace(/(\.\d{3})\d+/,'$1'))
const signature=a=>a.Id||JSON.stringify([a.Code,a.Version,a.Mode,instant(a.Time),a.Time.match(/\.\d{3}(\d*)/)?.[1].replace(/0+$/,'')||'',a.Grade,a.Hint])
function merge(state,s){
  const root=xml(s)
  requireValid(root.nodeName==='History','请选择 818 导出的 XML 进度文件')
  const dates={...state.dates},log=state.log.slice(),known=new Set(log.map(signature))
  let skipped=0,changed=0,mismatch=0
  for(const d of elements(root,'EntryDate')){
    const k=str(d,'Key'),when=str(d,'Day').slice(0,10)
    requireValid(/^[A-Z]{2}\|.+\|.+/.test(k)&&/^\d{4}-\d\d-\d\d$/.test(when)&&plus(when,0)===when,'背诵日期无效')
    if(!dates[k]||when<dates[k]){dates[k]=when;changed++}
  }
  const attempts=elements(root,'Attempt')
  requireValid(attempts.length||elements(root,'EntryDate').length,'没有可合并的进度')
  for(const node of attempts){
    const a=Object.fromEntries(fields.map(k=>[k,str(node,k)]))
    for(const k of ['Grade','Hint','Recall','Turn']){
      a[k]=Number(a[k]||(['Recall','Turn'].includes(k)?-1:0))
      requireValid(Number.isFinite(a[k]))
    }
    requireValid(/^[A-Z]{2}$/.test(a.Code)&&a.Version.includes('|')&&a.Mode&&Number.isFinite(instant(a.Time))&&[1,2,3,4].includes(a.Grade)&&[0,1,2,3,4].includes(a.Hint),'进度中有无效记录')
    const id=signature(a)
    if(known.has(id)){skipped++;continue}
    if(state.cards[a.Code]?.version!==a.Version)mismatch++
    known.add(id);log.push(a)
    const k=a.Code+'|'+a.Version,when=day(new Date(instant(a.Time)))
    if(!dates[k]||dates[k]>when)dates[k]=when
  }
  log.sort((a,b)=>instant(a.Time)-instant(b.Time))
  return {log,dates,changed,skipped,mismatch,added:log.length-state.log.length}
}
function exportXml(state){
  const tag=(k,v)=>'<'+k+'>'+esc(v)+'</'+k+'>'
  const log=state.log.map(a=>'<Attempt>'+fields.filter(f=>a[f]!==''&&a[f]!=null).map(f=>tag(f,a[f])).join('')+'</Attempt>').join('')
  const versions=Object.values(state.cards).map(c=>tag('string',c.key)).join('')
  const dates=Object.entries(state.dates).map(([k,v])=>'<EntryDate>'+tag('Key',k)+tag('Day',v+'T00:00:00')+'</EntryDate>').join('')
  return '<?xml version="1.0" encoding="utf-8"?><History><Log>'+log+'</Log><Versions>'+versions+'</Versions><Dates>'+dates+'</Dates></History>'
}
const formal=a=>['实拧','不计时'].includes(a.Mode)
const success=a=>a.Grade===4&&!a.Hint
function status(state,c){
  let last=null,level=0,due=plus(state.dates[c.key],1),weak=false
  for(const a of state.log){
    if(a.Code!==c.code||a.Version!==c.version||!formal(a))continue
    const when=day(new Date(instant(a.Time)))
    if(!success(a)){level=0;due=plus(when,1);weak=true}
    else if(last!==when){level=Math.min(5,level+1);due=plus(when,[1,3,7,14,30][level-1]);weak=false}
    last=when
  }
  return {due,level,last,weak,ready:due<=day()}
}
function database(){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('cube818',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('storage')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      resolve(value=>new Promise((ok,fail)=>{
        const tx=db.transaction('storage',value?'readwrite':'readonly'),store=tx.objectStore('storage')
        const req=value?store.put(value,'main'):store.get('main')
        tx.oncomplete=()=>ok(req.result)
        tx.onabort=()=>fail(tx.error)
      }))
    }
  })
}

