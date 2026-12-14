'use strict';
let tab=0,returnTab=0,historyDays=30,historyPack='',purchases=[],theme='auto',big=false;
try{
  purchases=JSON.parse(localStorage.getItem('ledger.1')||'[]');
  theme=localStorage.getItem('theme.1')||'auto';
  big=localStorage.getItem('large.1')==='1';
}catch(e){}
const systemTheme=matchMedia('(prefers-color-scheme:dark)');
function stylePrefs(){
  const dark=theme==='dark'||theme==='auto'&&systemTheme.matches;
  document.documentElement.classList.toggle('night',dark);
  document.documentElement.classList.toggle('large',big);
  if(window.Pocket&&Pocket.night)Pocket.night(dark);
}
systemTheme.addListener(stylePrefs);
function usePrefs(){
  try{localStorage.setItem('theme.1',theme);localStorage.setItem('large.1',big?'1':'0')}catch(e){toast('未保存偏好')}
  stylePrefs();paint();
}
function nav(){
  const count=list.filter(b=>targetHit(b)).length;
  $('tabs').innerHTML=['首页','比价','降价','清单','我的'].map((text,i)=>
    btn('tab:'+i,icon(['house','compare','bell','heart','me'][i])+text+
      (i===2&&count?'<i>'+count+'</i>':''),(r?1:tab)===i?'active':'')).join('');
}
function changeTab(i){
  r=null;tab=i;returnTab=i;paint();scrollTo(0,0);
}
function empty(iconName,title,msg,button){
  return '<section class="card empty">'+icon(iconName)+'<h3>'+title+'</h3><p>'+msg+'</p>'+button+'</section>';
}
function itemRows(books){
  return books.map(b=>{
    const best=rank(b)[0];
    return btn('book:'+list.indexOf(b),'<div class="row"><span class="grow">'+(b.star?'★ ':'')+esc(b.name)+'</span>'+icon('go')+'</div><div class="row"><span class="thin">'+stamp(b.at)+' · '+b.offers.length+' 家已确认</span>'+(best?'<span class="cash">'+displayPrice(metric(best,b.unit))+(b.unit?'/'+unitName(b.unit):'')+'</span>':'<span class="thin">待核价</span>')+'</div>','card history');
  }).join('');
}
function packOf(o){
  const s=sizeOf(o),parsed=specs(o.note);
  return [o.qty,s?s.dim+s.base:'',parsed.mem||'',parsed.model||''].join('|');
}
function snapshot(o){
  return {i:o.i,t:o.time,c:total(o),pack:packOf(o),spec:specText(o)};
}
function initBook(b){
  if(!b.log)b.log=b.offers.map(snapshot);
  if(typeof b.unit==='string'&&dimension(b)!==(b.unit==='斤'?'重':b.unit))b.unit=false;
}
function remember(o){
  initBook(r);
  const now=snapshot(o);
  const last=r.log.slice().reverse().find(p=>p.i===o.i&&p.pack===now.pack);
  if(!last||last.c!==now.c||now.t-last.t>=3600000)r.log.push(now);
  else last.t=now.t;
  r.log=r.log.filter(x=>x.t>=Date.now()-90*86400000).slice(-300);
}
function targetOffer(b){
  if(!b.watch)return null;
  return b.offers.filter(o=>packOf(o)===b.watch.pack).sort((a,b)=>total(a)-total(b))[0];
}
function targetHit(b){const o=targetOffer(b);return o&&total(o)<=b.watch.c?o:null}
function watchForm(){
  const a=rank(r);
  if(!a.length)return toast('请先确认一家报价');
  sheet('设置目标价','<p>选择包装，按该包装在各平台的整单到手价比较。每次确认报价后在应用内提醒，不会在后台抓取。</p>'+
    '<label>参照报价<select id="basis">'+a.map(o=>'<option value="'+o.i+'" '+(r.watch&&r.watch.pack===packOf(o)?'selected':'')+'>'+platforms[o.i]+' · '+specText(o)+' · ¥'+priceStr(total(o))+'</option>').join('')+'</select></label>'+
    money('目标到手价（元）','goal',r.watch?priceStr(r.watch.c):'')+
    btn('watchsave','保存目标价','primary wide')+(r.watch?btn('watchoff','取消目标价','danger wide'):''));
}
function toolRow(){
  if(r.demo)return '';
  const hit=targetHit(r);
  return '<div class="tools card">'+
    btn('star',icon('heart')+(r.star?'已收藏':'收藏'),r.star?'liked':'')+
    btn('watch',icon('bell')+(r.watch?'目标 ¥'+priceStr(r.watch.c):'目标价'))+
    btn('trend',icon('down')+'价格走势')+
    btn('record',icon('ledger')+'记一笔')+'</div>'+
    (hit?'<div class="live">'+platforms[hit.i]+' 最近确认价已达目标 · ¥'+priceStr(total(hit))+'</div>':'');
}
function historySheet(){
  initBook(r);
  const log=r.log.slice().sort((a,b)=>b.t-a.t);
  if(!log.length)return toast('确认报价后开始记录历史');
  const packs=Array.from(new Set(log.map(x=>x.pack)));
  if(!packs.includes(historyPack))historyPack=packs[0];
  const points=log.filter(x=>x.pack===historyPack&&x.t>=Date.now()-historyDays*86400000).reverse();
  let view='<p>当前区间没有记录</p>';
  if(points.length){
    const values=points.map(p=>p.c),min=Math.min(...values),max=Math.max(...values),avg=values.reduce((a,b)=>a+b,0)/values.length;
    const path=points.map((p,i)=>[points.length===1?160:10+300*i/(points.length-1),max===min?63:110-(p.c-min)*94/(max-min)]);
    const last=path[path.length-1],current=values[values.length-1];
    view='<div class="chart"><div class="row"><span>最近确认价</span><b class="cash">¥'+priceStr(current)+'</b></div>'+
      '<svg viewBox="0 0 320 126" role="img" aria-label="报价变化，按确认先后等距排列">'+
      '<path stroke="currentColor" opacity=".18" d="M10 16H310M10 63H310M10 110H310" stroke-dasharray="3 4"/>'+
      '<polygon stroke="none" fill="currentColor" opacity=".08" points="10,118 '+path.join(' ')+' 310,118"/>'+
      '<polyline stroke-width="3" points="'+path.join(' ')+'"/>'+
      '<circle cx="'+last[0]+'" cy="'+last[1]+'" fill="currentColor" r="4"/></svg>'+
      '<div class="row"><span>最低 ¥'+priceStr(min)+'</span><span>均价 ¥'+priceStr(avg)+'</span><span>最高 ¥'+priceStr(max)+'</span></div></div>'+
      '<p>'+(points.length===1?'已有 1 个价格点，再确认一次新报价即可形成曲线。':'最近确认价'+(current===min?'是本区间最低记录。':avg>0?'比记录均价'+(current>=avg?'高':'低')+Math.abs((current/avg-1)*100).toFixed(1)+'%。':'已记录。'))+'</p>'+
      points.slice(-20).reverse().map(p=>'<div class="row line"><span>'+stamp(p.t)+' · '+platforms[p.i]+'</span><b>¥'+priceStr(p.c)+'</b></div>').join('');
  }
  sheet('本机价格走势','<p>'+esc(r.name)+' · 同包装各家报价，按确认顺序等距展示，非平台历史行情。</p>'+
    (packs.length>1?'<select id="pastPack" aria-label="包装">'+packs.map((k,j)=>'<option value="'+j+'" '+(k===historyPack?'selected':'')+'>'+log.find(p=>p.pack===k).spec+' '+esc(k.split('|').slice(2).join(' '))+'</option>').join('')+'</select>':'')+
    '<div class="bar"><small>'+points.length+' 次记录</small><div class="toggle">'+[30,90].map(n=>btn('period:'+n,n+' 天',n===historyDays?'on':'')).join('')+'</div></div>'+view);
  if($('pastPack'))$('pastPack').onchange=()=>{historyPack=packs[+$('pastPack').value];historySheet()};
}
function recordForm(){
  const a=rank(r);
  if(!a.length)return toast('请先填写商品价格');
  sheet('记录一次购买','<p>'+esc(r.name)+' · 只记录你实际购买的订单。对比价请填同款同量原本要支付的价格。</p>'+
    '<label>购买平台<select id="store">'+a.map(o=>'<option value="'+o.i+'">'+platforms[o.i]+' · '+specText(o)+'</option>').join('')+'</select></label>'+
    money('实际支付（元）','paid',priceStr(total(a[0])))+money('对比价（元，选填）','ref','')+
    '<div class="live" id="saving"></div>'+btn('purchased','确认已买，记入账本','primary wide'));
  const update=()=>{
    const n=cents($('ref').value)-cents($('paid').value);
    $('saving').textContent=Number.isFinite(n)?(n>=0?'比对比价节省 ':'比对比价多付 ')+'¥'+priceStr(Math.abs(n)):'未填对比价，只统计支出';
  };
  $('store').onchange=()=>{$('paid').value=priceStr(total(a.find(o=>o.i===+$('store').value)));$('ref').value='';update()};
  $('ref').oninput=$('paid').oninput=update;update();
}
function saveLedger(next){
  try{localStorage.setItem('ledger.1',JSON.stringify(next));purchases=next;return true}
  catch(e){toast('账本未能保存，请检查手机存储');return false}
}
function addPurchase(){
  const paid=cents($('paid').value),ref=$('ref').value.trim()?cents($('ref').value):null;
  if(!Number.isFinite(paid)||ref!==null&&!Number.isFinite(ref))return toast('请填写有效金额');
  const o=r.offers.find(x=>x.i===+$('store').value);
  const entry={id:r.id,name:r.name,paid,ref,i:o.i,t:Date.now(),pack:packOf(o),spec:specText(o)};
  if(saveLedger([entry].concat(purchases))){closeSheet();toast('已记入「我的」省钱账本')}
}
function lowerOrder(entry){
  const b=list.find(x=>x.id===entry.id);
  return b&&b.offers.find(o=>o.i===entry.i&&o.time>entry.t&&entry.pack===packOf(o)&&total(o)<entry.paid);
}
function monthLedger(){
  const now=new Date();
  const month=purchases.filter(p=>{const d=new Date(p.t);return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()});
  return {count:month.length,paid:month.reduce((s,x)=>s+x.paid,0),delta:month.reduce((s,x)=>s+(x.ref===null?0:x.ref-x.paid),0)};
}
function mine(){
  const stats=monthLedger();
  return head('我的')+'<div class="hero sum"><p>本月'+(stats.delta>=0?'净节省':'多支付')+' · '+stats.count+' 笔消费</p><div class="cash">¥'+priceStr(Math.abs(stats.delta))+'</div><p>实际支出 ¥'+priceStr(stats.paid)+' · 仅按自填对比价计算差额</p></div>'+
    '<div class="card"><div class="row"><h3>外观</h3><div class="toggle">'+['跟随','浅色','深色'].map((x,j)=>btn('theme:'+j,x,['auto','light','dark'][j]===theme?'on':'')).join('')+'</div></div>'+
    '<div class="row line"><span>大字模式</span>'+btn('big',big?'已开启':'开启','mini')+'</div>'+
    '<div class="row line"><span>比价簿 '+VERSION+'</span>'+btn('help','说明与更新 '+icon('go'),'mini')+'</div>'+btn('licenses','离线识别组件与许可','mini')+'</div>'+
    '<div class="bar"><h2>省钱账本</h2><small>共 '+purchases.length+' 笔</small></div>'+
    (purchases.length?purchases.map((x,i)=>'<section class="card"><div class="row"><b>'+esc(x.name)+'</b><b>¥'+priceStr(x.paid)+'</b></div><small>'+stamp(x.t)+' · '+platforms[x.i]+' · '+x.spec+'</small>'+
      '<div class="row"><small>'+(x.ref===null?'仅记录支出':'对比价 ¥'+priceStr(x.ref)+' · '+(x.ref>=x.paid?'省':'多付')+' ¥'+priceStr(Math.abs(x.ref-x.paid)))+'</small>'+btn('forget:'+i,'删除','mini danger')+'</div></section>').join(''):
      empty('ledger','还没记过账','确认购买后，在比价单里点「记一笔」。',btn('tab:1','去比价','soft wide')));
}
function alerts(){
  const w=list.filter(x=>x.watch),drops=purchases.filter(lowerOrder);
  return head('降价提醒')+'<p>只在你确认新报价后比较。没有后台盯价，请留意记录时间。</p>'+
    (drops.length?'<div class="bar"><h2>买后降价</h2><small>是否价保以订单为准</small></div>'+drops.map(e=>{
      const o=lowerOrder(e);
      return btn('book:'+list.findIndex(b=>b.id===e.id),esc(e.name)+'<div class="row"><small>'+platforms[e.i]+' · 已付 ¥'+priceStr(e.paid)+'</small>现低 ¥'+priceStr(e.paid-total(o))+'</div>','history card');
    }).join(''):'')+
    '<div class="bar"><h2>我的目标价</h2><small>'+w.filter(targetHit).length+' 项已达标</small></div>'+
    (w.length?w.map(b=>{
      const o=targetOffer(b);
      return btn('book:'+list.indexOf(b),'<div class="row"><span>'+esc(b.name)+'</span><span class="tag">'+(targetHit(b)?'已达标':'关注中')+'</span></div><p>目标 ¥'+priceStr(b.watch.c)+' · '+b.watch.spec+'</p><div class="row">'+(o?'<small>'+stamp(o.time)+' · '+platforms[o.i]+'</small>¥'+priceStr(total(o)):'<small>等待相同包装的报价</small>')+'</div>','history card');
    }).join(''):empty('bell','设个合适的入手价','打开已报价的比价单，选择「目标价」。',btn('tab:1','选择比价单','soft wide')));
}
function favorites(){
  const books=list.filter(x=>x.star),picks=books.map(b=>b.offers.slice().sort((a,b)=>total(a)-total(b))[0]).filter(Boolean);
  return head('收藏清单')+(books.length?
    '<div class="hero sum"><p>各取最低整单价 · '+picks.length+' 项有报价</p><div class="cash">¥'+priceStr(picks.reduce((s,x)=>s+total(x),0))+'</div><p>每项一单，按已填运费估算，不含跨店优惠。</p></div>'+
    '<div class="flex chips">'+platforms.map((n,i)=>{const rows=picks.filter(o=>o.i===i);return rows.length?'<span class="tag">'+n+' ¥'+priceStr(rows.reduce((s,x)=>s+total(x),0))+'</span>':''}).join('')+'</div>'+itemRows(books)
    :empty('heart','收藏想买的商品','在比价单里点「收藏」，这里会合计各家支出。',btn('tab:1','去比价','soft wide')));
}
function tabView(){
  if(tab===2)return alerts();
  if(tab===3)return favorites();
  if(tab===4)return mine();
  return head('比价')+'<div class="row featureButtons">'+btn('tab:0',icon('add')+'新建比价','primary grow')+btn('photo',icon('camera')+'截图','soft')+btn('import',icon('clip')+'导入','soft')+'</div>'+
    '<div class="bar"><h2>全部比价单</h2><small>'+list.length+' 项</small></div>'+
    (list.length?itemRows(list):empty('compare','从一件商品开始','可以先试试不同包装的牛奶怎么比。',btn('demo','打开演示','soft wide')));
}
function measureForm(o){
  return '<div class="row">'+label('单件净含量（选填）','amount',o.amount,'inputmode="decimal" maxlength="9" placeholder="如 250"')+
    '<label class="grow">单位<select id="scale">'+['','g','kg','斤','ml','l'].map((u,i)=>'<option value="'+u+'" '+(o.scale===u?'selected':'')+'>'+['不换算','克','千克','斤','毫升','升'][i]+'</option>').join('')+'</select></label></div>'+
    '<small id="specHint">总件数和净含量用于换算。请核对自动识别的包装。</small>';
}
function measureToggle(){
  const d=dimension(r),modes=[false,true].concat(d==='重'?['重','斤']:d?[d]:[]);
  return '<div class="toggle basis">'+modes.map((x,i)=>btn(['total','unit','measure','jin'][i],x?'每'+unitName(x):'到手价',r.unit===x?'on':'')).join('')+'</div>';
}
async function showLicense(){
  const text=await Promise.all(['NOTICE','LICENSE'].map(x=>fetch('ocr/'+x+'.txt').then(v=>v.text())));
  sheet('第三方组件','<p style="white-space:pre-wrap">'+esc(text.join('\n'))+'</p>');
}
function action2(action,i,b){
  switch(action){
    case 'tab':changeTab(i);break;
    case 'photo':takePhoto();break;
    case 'amount':$('picprice').value=b.dataset.price;break;
    case 'picadd':case 'picsearch':{
      const name=$('picname').value.trim(),title=$('picnote')&&$('picnote').value.trim()||name,price=$('picprice').value.trim(),shop=+$('picstore').value;
      if(!name)return toast('请补充商品名称');
      if(!make(name))return;
      if(action==='picsearch')askScan(-1);
      else edit(shop,{title,price,link:''});
      break;
    }
    case 'star':r.star=!r.star;persist();paint();toast(r.star?'已加入清单':'已取消收藏');break;
    case 'watch':watchForm();break;
    case 'watchsave':{
      const c=cents($('goal').value),o=r.offers.find(x=>x.i===+$('basis').value);
      if(!(c>0))return toast('请输入有效目标价');
      r.watch={c,pack:packOf(o),spec:specText(o)};finishEdit();break;
    }
    case 'watchoff':delete r.watch;finishEdit();break;
    case 'trend':historyPack='';historyDays=30;historySheet();break;
    case 'period':historyDays=i;historySheet();break;
    case 'record':recordForm();break;
    case 'purchased':addPurchase();break;
    case 'forget':sheet('删除这笔账？','<p>原比价单不受影响。</p>'+btn('forgetok:'+i,'确认删除','warn wide'));break;
    case 'forgetok':if(saveLedger(purchases.filter((_,j)=>i!==j)))paint();break;
    case 'theme':theme=['auto','light','dark'][i];usePrefs();break;
    case 'big':big=!big;usePrefs();break;
    case 'licenses':showLicense().catch(()=>toast('许可文件读取失败'));break;
    case 'measure':case 'jin':r.unit=action==='jin'?'斤':dimension(r);paint();persist();break;
  }
}
