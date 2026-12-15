'use strict'
const $=q=>document.querySelector(q),main=$('main'),nav=$('nav')
let db,state,screen='home',chosen='',multi=new Set(),multiMode=false,toastId,offline=false
const actions=[]
const codes=()=>Object.keys(state.cards).sort()
const mix=list=>{
  const result=[...list]
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}
const sec=n=>n>=0?n.toFixed(2)+' s':'—'
const modes=['实拧','不计时','编码直反','默写','交换子默写','起手','连续回忆']
const labels=['今日','公式','专项','记录','同步']
const routes=['home','map','groups','stats','files']
const icons=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z','M12 3A9 9 0 1 0 21 12M12 8A4 4 0 1 0 16 12M12 12L21 3M17 3V7H21','M4 20V12M12 20V4M20 20V8','M4 9A8 8 0 0 1 19 8L21 10M21 4V10H15M20 15A8 8 0 0 1 5 16L3 14M3 20V14H9']
function msg(s){
  clearTimeout(toastId);$('#toast').textContent=s;$('#toast').hidden=false
  toastId=setTimeout(()=>$('#toast').hidden=true,3500)
}
function save(){
  return db(state).catch(()=>{alert('本机保存失败，请先导出进度备份。')})
}
function btn(label,fn,cls=''){
  const id=actions.push(fn)-1
  return '<button type="button" class="'+cls+'" data-id="'+id+'">'+esc(label)+'</button>'
}
const go=(label,fn)=>btn(label,fn,'primary')
const sel=(id,list,val)=>'<select id="'+id+'">'+list.map(v=>'<option '+(v===val?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'
const stat=(title,value)=>'<article><strong>'+esc(value)+'</strong><small>'+esc(title)+'</small></article>'
const panel=(title,body)=>'<section><h3>'+esc(title)+'</h3>'+body+'</section>'
const line=(x,y)=>'<div class="line"><b>'+esc(x)+'</b><span>'+esc(y)+'</span></div>'
function draw(view=screen,keep=false){
  $('#toast').hidden=true
  clearInterval(ticker)
  screen=view;actions.length=0
  nav.hidden=view==='practice'
  nav.innerHTML=routes.map((r,i)=>'<button data-page="'+r+'" class="'+(view===r?'active':'')+'"><svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+labels[i]+'</button>').join('')
  const idx=routes.indexOf(view)
  const title=['今日复习','公式地图','专项训练','复习记录','文件同步'][idx]||'本轮完成'
  const top='<header><div class="row"><img src="icon.png" alt=""><h1>'+title+'</h1></div><small>818　/　盲拧训练</small></header>'
  main.innerHTML=(view==='practice'?'':top)+({home,map,groups,stats,files,practice,summary}[view])()
  if(!keep)window.scrollTo(0,0)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||!main.contains(b)&&!nav.contains(b))return
  if(b.dataset.page)draw(b.dataset.page)
  else actions[+b.dataset.id]?.()
})
const loadFile=id=>{$(id).value='';$(id).click()}
function intro(){
  return '<div class="hero"><img alt="" src="cube.png"><small>818　/　角块复习</small><h2>导入你的公式</h2><p>选择「文件」中的 818.xlsx，题库只保存在这台设备。</p>'+btn('选择 818.xlsx',()=>loadFile('#xlsx'))+'</div>'+
    panel('从电脑继续复习','<p>先在 Safari 中添加到主屏幕，再从主屏幕打开。导入题库后，到「同步」选择电脑导出的 progress.xml。</p>'+btn('打开文件同步',()=>draw('files'),'soft'))
}
function home(){
  const keys=codes()
  if(!keys.length)return intro()
  const st=Object.fromEntries(keys.map(k=>[k,status(state,state.cards[k])]))
  const due=mix(keys).filter(k=>st[k].ready).sort((a,b)=>st[a].due.localeCompare(st[b].due))
  const fresh=keys.filter(k=>state.dates[state.cards[k].key]===day())
  const untested=mix(fresh.filter(k=>!st[k].last))
  const r=state.round,list=(due.length?due:untested.length?untested:mix(keys)).slice(0,10)
  const title=r?'继续'+r.mode:due.length?'到期复习':untested.length?'闭卷抽查':'随机巩固'
  const ranges={'全部公式':keys,'今日背过':fresh,'到期复习':due,'需巩固':keys.filter(k=>st[k].weak)}
  for(const k of keys)(ranges[k[0]+' 组']??=[]).push(k)
  return '<div class="hero"><img alt="" src="cube.png"><small>'+day().replaceAll('-',' / ')+'</small><h2>'+title+'</h2><p>'+(r?'第 '+(r.i+1)+' 题，共 '+r.q.length+' 题':'看编码回忆手法，本轮 '+list.length+' 题。')+'</p>'+
    btn(r?'继续练习　→':'开始复习　→',()=>r?resume():start(list,'实拧'))+'</div>'+
    '<div class="stats">'+stat('到期',due.length)+stat('今日已复习',keys.filter(k=>st[k].last===day()).length)+stat('已背公式',keys.length)+'</div>'+
    panel('自选练习','<label>范围'+sel('range',Object.keys(ranges))+'</label><div class="two"><label>模式'+sel('mode',modes,state.mode)+'</label><label>题量'+sel('count',['3 题','5 题','10 题','20 题','全部'],'10 题')+'</label></div>'+
    go('开始训练',()=>start(mix(ranges[$('#range').value]).slice(0,parseInt($('#count').value)||keys.length),$('#mode').value)))+
    panel('编码直反','<small>只看字母，想起手法就点屏幕。单独记录是否依赖位置，不影响复习日期。</small>'+btn('随机 10 题　→',()=>start(mix(keys).slice(0,10),'编码直反'),'flat'))
}
function files(){
  return panel('01　更新公式库','<p>当前 '+codes().length+' 条。只读取 818.xlsx 的「角」与 Sheet1。新公式按今天背过处理，明天复习。</p>'+go('选择 818.xlsx',()=>loadFile('#xlsx')))+
  panel('02　同步进度','<p>本机共 '+state.log.length+' 条记录。导入合并后重新导出，传回电脑即可双向同步。请在结束本轮评分后交换文件。</p>'+
    btn('导入并合并进度',()=>loadFile('#xml'),'soft')+go('导出 progress.xml',download)+
    (navigator.canShare?btn('分享或保存到“文件”',share,'flat'):'')+
    '<small>文件含公式和历史。两端分别保留未完成的题单。删除或撤销操作不会传到另一端。</small>')+
  panel('离线与备份','<p id="offline">'+(offline?'离线资源已就绪':'等待离线资源，首次使用请联网。')+'</p><small>请先从 Safari 分享菜单添加到主屏幕，再打开导入文件。清除网站数据可能丢失进度，请定期导出。</small>')
}
function xmlFile(){
  requireValid(state.log.length||Object.keys(state.dates).length,'没有进度可导出')
  return new File([exportXml(state)],'progress.xml',{type:'application/xml'})
}
function download(){
  try{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(xmlFile());a.download='progress.xml'
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }catch(e){msg(e.message)}
}
async function share(){
  try{
    const data={files:[xmlFile()]}
    if(!navigator.canShare(data))return download()
    await navigator.share(data)
  }catch(e){if(e.name!=='AbortError')msg(e.message)}
}
$('#xlsx').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
    const next=await readBook(file),keys=Object.keys(next.cards)
    const diff=keys.filter(k=>next.cards[k].key!==state.cards[k]?.key)
    const lost=codes().filter(k=>!next.cards[k])
    const invalid=state.round?.q.some(k=>lost.includes(k)||diff.includes(k))
    if(!confirm('读到 '+keys.length+' 条公式，新增或变化 '+diff.length+' 条，移除 '+lost.length+' 条。保留历史。'+(invalid?'当前题单受影响，将结束本轮。':'')+'确认更新？'))return
    if(invalid)state.round=null
    Object.assign(state,next)
    for(const c of Object.values(state.cards))state.dates[c.key]??=day()
    multi.clear();chosen='';await save();draw('home');msg('题库已更新')
  }catch(err){alert('读取失败，原题库保留。'+err.message)}
}
$('#xml').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
    requireValid(file.size<32000000,'进度文件过大')
    const m=merge(state,await file.text())
    if(!confirm('新增 '+m.added+' 条，跳过重复 '+m.skipped+' 条。背诵日期取较早值。'+(m.mismatch?'有 '+m.mismatch+' 条与本机题库版本不符，仅保留历史。':'')+'确认合并？'))return
    state.log=m.log;state.dates=m.dates;await save();draw('files');msg('已合并 '+m.added+' 条记录')
  }catch(err){alert('导入失败。'+err.message)}
}
function net(c){
  let html=''
  for(let y=1;y<=9;y++)for(let x=0;x<12;x++){
    const v=y%3!==2&&x%3!==1?state.net[String.fromCharCode(65+x)+y]||'':''
    html+=(y>=4&&y<=6||x>=3&&x<=5)?'<i class="'+(v===c.code[0]?'first':v===c.code[1]?'second':'')+'">'+esc(v)+'</i>':'<span></span>'
  }
  return '<div class="net">'+html+'</div>'
}
const formula=c=>'<small>完整公式</small><code>'+esc(c.moves)+'</code><small>交换子</small><code class="green">'+esc(c.comm)+'</code><small>818.xlsx　/　角　/　'+esc(c.source)+'</small>'
function map(){
  if(!codes().length)return intro()
  if(!state.cards[chosen])chosen=codes()[0]
  const c=state.cards[chosen],s=status(state,c)
  return '<section><div class="row"><b>'+codes().length+' 条公式</b>'+btn(multiMode?'取消多选':'多选',()=>{multi.clear();multiMode=!multiMode;draw('map',true)},'soft')+'</div><small>橙色到期，红色需巩固，绿色已熟练</small><div class="cards">'+codes().map(k=>{
    const t=status(state,state.cards[k])
    return btn(k,()=>{chosen=k;if(multiMode)multi.has(k)?multi.delete(k):multi.add(k);draw('map',true)},(multi.has(k)?'checked ':k===chosen?'chosen ':'')+(t.ready?'warn':t.weak?'bad':t.level>=3?'soft':''))
  }).join('')+'</div>'+sel('mode',modes,state.mode)+go('练习选中 '+(multi.size||1)+' 条',()=>start(mix(multi.size?multi:[chosen]),$('#mode').value))+'</section>'+
    panel(chosen+'　/　'+s.due+' 复习',formula(c)+net(c))
}
function compare(a,b){
  const x=a.moves.replaceAll('/',' ').split(/\s+/),y=b.moves.replaceAll('/',' ').split(/\s+/)
  const dp=Array.from({length:x.length+1},()=>Array(y.length+1).fill(0))
  for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)dp[i][j]=x[i]===y[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1])
  let j=0
  return '<small>'+a.code+'</small><code>'+x.map((v,i)=>{
    while(j<y.length&&v!==y[j]&&dp[i][j+1]>dp[i+1][j])j++
    if(v===y[j]){j++;return esc(v)}
    return '<mark>'+esc(v)+'</mark>'
  }).join(' ')+'</code>'
}
function groups(){
  const keys=codes()
  if(!keys.length)return intro()
  const sets=new Map()
  for(const k of keys){const core=state.cards[k].core;if(!sets.has(core))sets.set(core,[]);sets.get(core).push(k)}
  const pairs=state.log.filter(a=>a.Other&&state.cards[a.Other]&&state.cards[a.Code]&&a.Grade===2&&a.Mode!=='编码直反').reverse()
  const a=pairs[0]?.Code||chosen||keys[0],b=pairs[0]?.Other||keys.find(k=>k!==a&&state.cards[k].core===state.cards[a].core)||keys.at(-1)
  const pair=(x,y)=>compare(state.cards[x],state.cards[y])+compare(state.cards[y],state.cards[x])
  return panel('易混对比','<div class="row">'+sel('left',keys,a)+sel('right',keys,b)+'</div><div id="diff">'+pair(a,b)+'</div>'+
    btn('更新对比',()=>$('#diff').innerHTML=pair($('#left').value,$('#right').value),'soft')+
    btn('闭卷抽查',()=>start(mix(new Set([$('#left').value,$('#right').value])),'实拧'),'flat'))+
    panel('相同核心分组',sel('mode',modes,state.mode)+[...sets].sort((a,b)=>b[1].length-a[1].length).map(([core,list])=>'<details><summary>'+esc(core)+'　'+list.length+' 条</summary><small>'+list.join('　')+'</small>'+go('练习这组',()=>start(mix(list),$('#mode').value))+'</details>').join(''))
}
const grades=['','忘了','记混了','卡顿','顺利']
const directGrades=['','没想起','记混了','靠位置','直接想起']
const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—'
function stats(){
  const all=state.log,seen=new Set(),first=all.filter(a=>{
    const d=day(new Date(instant(a.Time))),k=d+a.Code
    if(!formal(a)||d<plus(day(),-6)||seen.has(k))return false
    seen.add(k);return true
  })
  const direct=all.filter(a=>a.Mode==='编码直反'),times=direct.filter(a=>a.Grade===4&&a.Recall>=0)
  const weak=codes().filter(k=>status(state,state.cards[k]).weak)
  return '<div class="stats">'+stat('已熟练',codes().filter(k=>status(state,state.cards[k]).level>=3).length)+stat('7 天独立率',pct(first.filter(success).length,first.length))+stat('需巩固',weak.length)+'</div>'+
  panel('编码直反　/　'+direct.length+' 次',line('直接想起',pct(times.length,direct.length))+line('依赖位置',pct(direct.filter(a=>a.Grade===3).length,direct.length))+line('直接回忆均时',sec(times.length?times.reduce((n,a)=>n+a.Recall,0)/times.length:-1)))+
  (weak.length?panel('需要巩固',btn('重练 '+weak.length+' 条',()=>start(mix(weak),'实拧'),'soft')):'')+
  panel('最近 50 次',all.slice(-50).reverse().map(a=>line(a.Code+' '+a.Mode+' '+(a.Hint?'提示':(a.Mode==='编码直反'?directGrades:grades)[a.Grade]),day(new Date(instant(a.Time))).slice(5)+' · '+sec(a.Recall))).join('')||'<small>尚无记录</small>')
}


let ticker,phase,startTime,elapsed,recall,turn,hint,typed='',checked=null,finished,prev
const round=()=>state.round
const current=()=>state.cards[round().q[round().i]]
const clean=s=>s.replace(/[\s/]/g,'').replace(/[’′＇]/g,"'")
const clock=()=>elapsed+(performance.now()-startTime)/1000
function start(list,mode){
  if(!list.length)return msg('范围内没有可练的公式')
  if(round()&&!confirm('替换未完成题单？已评分记录会保留。'))return
  state.mode=mode
  state.round={q:mode==='连续回忆'?list.slice(0,5):list,mode,i:0,hint:0,seen:false,ids:[]}
  prev=null;finished=null;resume()
}
function resume(){
  const r=round()
  if(r.seen)r.hint=4
  phase=r.mode==='连续回忆'?(r.i?'answer':'memo'):'recall'
  elapsed=0;recall=turn=-1;typed='';checked=null;hint=0
  startTime=performance.now()
  save();draw('practice')
}
function reveal(){
  const r=round()
  if(phase==='turn')turn=clock()
  if(phase==='recall'&&r.mode==='编码直反')recall=clock()
  if(r.mode.includes('默写')){
    typed=$('#typed').value
    checked=clean(typed)===clean(r.mode==='默写'?current().moves:current().comm)
  }
  r.seen=true;phase='answer';save();draw()
}
function rating(grade,other=''){
  const r=round(),c=current()
  prev={r:structuredClone(r),id:null}
  if(grade){
    const a={Id:crypto.randomUUID().replaceAll('-',''),Code:c.code,Version:c.version,Mode:r.mode,Time:new Date().toISOString(),Grade:grade,Hint:r.hint,Recall:recall,Turn:turn,Other:other}
    state.log.push(a);r.ids.push(a.Id);prev.id=a.Id
    if((formal(a)||a.Mode==='编码直反')&&!success(a)&&r.q.filter(k=>k===a.Code).length<3&&!r.q.slice(r.i+1).includes(a.Code))r.q.splice(r.i+3,0,a.Code)
  }
  r.i++;r.hint=0;r.seen=false
  if(r.i<r.q.length)return resume()
  finished=r;state.round=null;save();draw('summary')
}
function undo(){
  if(!prev)return
  if(prev.id)state.log=state.log.filter(a=>a.Id!==prev.id)
  state.round=prev.r;prev=null;finished=null;resume()
}
function summary(){
  const ids=new Set(finished.ids),list=[...new Set(finished.q)],entries=state.log.filter(a=>ids.has(a.Id))
  const first=list.map(k=>entries.find(a=>a.Code===k)).filter(Boolean)
  const missed=[...new Set(entries.filter(a=>!success(a)).map(a=>a.Code))]
  return panel(finished.mode+'　/　首轮表现','<h2>'+first.filter(success).length+' / '+list.length+'</h2><p>首次无提示顺利完成，补练单独记录。</p>'+
    (missed.length?go('重练 '+missed.length+' 条',()=>start(mix(missed),finished.mode)):'')+
    go('再练一轮',()=>start(mix(list),finished.mode))+btn('撤销上一题',undo,'flat')+btn('返回今日复习',()=>draw('home'),'flat'))
}
let pausedPhase
function pause(){
  if(screen!=='practice'||phase==='paused'||phase==='answer')return
  if($('#typed'))typed=$('#typed').value
  elapsed=clock();pausedPhase=phase;phase='paused';draw()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
function practice(){
  const r=round(),c=current(),m=r.mode,direct=m==='编码直反'
  const header='<header>'+btn('‹ 保存退出',()=>{prev=null;draw('home')},'flat')+'<b>'+esc(m)+'</b><small>'+(r.i+1)+' / '+r.q.length+'</small></header><progress max="'+r.q.length+'" value="'+(r.i+(phase==='answer'?1:0))+'"></progress>'
  const back=prev?btn('撤销上一题',undo,'flat'):''
  if(phase==='paused')return header+panel('已暂停',go('继续',()=>{phase=pausedPhase;startTime=performance.now();draw()}))
  if(phase==='memo'||phase==='hidden')return header+panel('按顺序回忆',phase==='memo'?'<h2 class="center">'+r.q.join('　')+'</h2>'+go('隐藏编码',()=>{phase='hidden';draw()}):go('完成，逐条核对',reveal))
  if(phase==='answer'){
    const result=checked==null?'':'<p class="'+(checked?'green':'bad')+'">'+(checked?'与原表一致':'与原表有差异')+'　'+esc(typed)+'</p>'
    const answer=panel(c.code+'　'+(recall>=0?'回忆 '+sec(recall):'')+(turn>=0?'　实拧 '+sec(turn):''),result+formula(c)+(r.hint?'<p>已用提示，不计独立完成。</p>':'')+(direct?'':'<details><summary>查看贴纸位置</summary>'+net(c)+'</details>'))
    const score=checked!==null?go('记录并继续',()=>rating(checked?4:1)):
      '<div class="two grade">'+[4,3,2,1].map((g,i)=>btn((direct?directGrades:grades)[g],()=>rating(g,g===2?$('#other')?.value||'':''),['primary','warn','','bad'][i])).join('')+'</div>'
    return header+answer+(checked===null&&!direct?'<details><summary>记混时可指定误用编码</summary>'+sel('other',['',...codes().filter(k=>k!==c.code)])+'</details>':'')+score+
      '<div class="row">'+btn('跳过',()=>rating(0),'flat')+back+'</div>'
  }
  const timed=direct||m==='实拧'
  if(timed)ticker=setInterval(()=>{if($('#clock'))$('#clock').textContent=sec(clock())},60)
  let task=''
  if(m.includes('默写'))task='<input id="typed" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="输入'+(m==='默写'?'完整公式':'交换子')+'" value="'+esc(typed)+'">'+go('核对答案',reveal)
  else if(m==='起手')task='<p>选择交换子冒号前的准备动作</p><div class="two">'+mix([c.setup,...mix(new Set(Object.values(state.cards).map(x=>x.setup).filter(x=>x!==c.setup))).slice(0,3)]).map(v=>btn(v,()=>{checked=v===c.setup;typed=v;reveal()})).join('')+'</div>'
  else task=btn(direct?'已想起，核对':phase==='turn'?'完成实拧':timed?'开始实拧':'翻牌核对',()=>{
    if(!direct&&timed&&phase==='recall'){
      recall=clock();elapsed=0;startTime=performance.now();phase='turn';hint=0;draw()
    }else reveal()
  },'big')
  const tips=phase==='recall'&&!direct&&m!=='起手'?'<div class="row">'+['贴纸位置','起手','核心手法'].map((s,i)=>btn(s,()=>{typed=$('#typed')?.value||'';hint=i+1;r.hint=Math.max(hint,r.hint);save();draw()})).join('')+'</div>':''
  const help=hint===1?net(c):hint?'<code>'+esc(hint===2?c.setup:c.core)+'</code>':''
  return header+'<section class="center"><small>'+(phase==='turn'?'实拧中':direct?'直接回忆起手与完整手法':'回忆公式')+'</small><div class="pair">'+c.code+'</div>'+
    (timed?'<div class="timer" id="clock">'+sec(clock())+'</div>':'')+help+task+tips+
    (timed&&phase==='recall'?btn('没想起来，查看答案',()=>{r.hint=4;reveal()},'flat'):'')+'</section><div class="row">'+btn('暂停',pause,'flat')+back+'</div>'
}
async function boot(){
  try{
    db=await database()
    state=await db()||{net:{},cards:{},log:[],dates:{},mode:'实拧',round:null}
    draw()
    if('serviceWorker' in navigator){
      try{
        await navigator.serviceWorker.register('./sw.js')
        await navigator.serviceWorker.ready
        offline=true
        if($('#offline'))$('#offline').textContent='离线资源已就绪'
        navigator.storage?.persist?.().catch(()=>{})
      }catch(e){msg('离线缓存未就绪，请联网重试')}
    }
  }catch(e){main.textContent='无法打开本地存储，请在非隐私模式下打开。'+e.message}
}
boot()
