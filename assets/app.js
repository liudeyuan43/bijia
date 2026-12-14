'use strict';
const VERSION='2.0.0';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const icon=(n,cls='')=>'<svg class="'+cls+'" aria-hidden="true"><use href="#'+n+'" xlink:href="#'+n+'"/></svg>';
const badge=i=>'<span class="badge b'+i+'">'+['淘','京','抖','拼','…','慢'][i]+'</span>';
const btn=(act,t,cls='',extra='')=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+extra+'>'+t+'</button>';
const label=(t,id,v='',attrs='')=>'<label class="grow">'+t+'<input id="'+id+'" value="'+esc(v)+'" '+attrs+'></label>';
const money=(t,id,v)=>label(t,id,v,'inputmode="decimal" maxlength="10" placeholder="0.00"');
const stamp=ms=>{const d=new Date(ms),pad=n=>('0'+n).slice(-2);return (d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
let list=[],r=null,timer,draft,parsed;
const INDEX='books.index.2', KEY='book.2.';
let ids=[];
try{
  const index=localStorage.getItem(INDEX);
  if(index){
    ids=JSON.parse(index);
    list=ids.map(id=>JSON.parse(localStorage.getItem(KEY+id))).filter(Boolean);
  }else{
    list=JSON.parse(localStorage.getItem('books.v1')||'[]');
    if(list.length){
      for(const b of list)localStorage.setItem(KEY+b.id,JSON.stringify(b));
      ids=list.map(b=>b.id);
      localStorage.setItem(INDEX,JSON.stringify(ids));
      localStorage.removeItem('books.v1');
    }
  }
}catch(e){}
const toast=t=>{clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,2800)};
function persist(){
  if(r&&!r.demo){
    r.at=Date.now();list=[r].concat(list.filter(b=>b.id!==r.id));
    if(list.length>50){
      const old=list.slice(1).reverse().find(b=>!b.star&&!b.watch);
      if(old)list=list.filter(b=>b!==old);
    }
  }
  if(r&&r.demo)return;
  try{
    if(r)localStorage.setItem(KEY+r.id,JSON.stringify(r));
    const next=list.map(b=>b.id);
    localStorage.setItem(INDEX,JSON.stringify(next));
    ids.filter(id=>!next.includes(id)).forEach(id=>localStorage.removeItem(KEY+id));
    ids=next;
    if(!list.length)localStorage.removeItem('books.v1');
  }catch(e){toast('存储空间不足，请清理旧记录后重试')}
}
function sheet(title,html){
  if(photo)releasePhoto();
  $('toast').hidden=true;
  $('overlay').hidden=false;
  $('sheet').innerHTML='<div class="row"><h2>'+esc(title)+'</h2>'+btn('close',icon('x'),'close','aria-label="关闭"')+'</div>'+html;
  $('sheet').scrollTop=0;document.body.style.overflow='hidden';
}
function closeSheet(){if(photo)releasePhoto();$('overlay').hidden=true;$('sheet').innerHTML='';document.body.style.overflow=''}
const head=(title)=>'<header>'+(r?btn('home',icon('back'),'','aria-label="返回"'):icon('logo','brand'))+title+btn('help',icon('ask')+' 帮助','help')+'</header>';
function goHome(){tab=returnTab;r=null;parsed=[];sourceText='';draft=null;paint();scrollTo(0,0)}
window.backStep=()=>{if(!$('overlay').hidden){closeSheet();return true}if(r){goHome();return true}if(tab){changeTab(0);return true}return false};
const art='<svg class="art" viewBox="0 0 104 96"><path fill="#46a980" d="M11 47 34 13l42 5-9 64-52-20z"/><path fill="#b9ec89" d="M30 34 54 8l38 27v48H30z"/><circle cx="56" cy="23" r="5" fill="#075c4a"/><path d="m49 39 12 13 12-13M47 53h28M47 61h28M61 52v19" stroke="#075c4a" stroke-width="4"/><path d="M86 5v16M78 13h16M14 69v11M9 74h10" stroke="#fffce1" stroke-width="2.5"/></svg>';
function home(){
  return head('比价簿')+'<section class="hero">'+art+'<h1>同款商品，<em>比一比</em></h1><p>看清券后价、运费和每件成本</p>'+
  '<form class="search" id="search">'+icon('lens')+'<input id="q" aria-label="商品关键词" maxlength="8000" placeholder="输入型号或粘贴商品链接" enterkeyhint="search"><button type="submit">比价</button></form>'+
  '<div class="actions">'+btn('photo',icon('camera')+'截图识价')+btn('import',icon('clip')+'导入报价')+btn('demo',icon('down')+'示例')+'</div></section>'+
  '<div class="sites">'+[0,1,2,3,5].map(i=>btn('site:'+i,badge(i)+(i===5?'慢慢买':platforms[i]))).join('')+'</div>'+
  '<div class="bar"><h2>最近比价</h2>'+(list.length?btn('clear','清空记录','thin'):'<span class="thin">仅保存在本机</span>')+'</div>'+
  (list.length?itemRows(list):'<section class="card empty">'+icon('clip')+'<h3>还没有比价记录</h3><p>搜一次商品，或从购物应用分享文字到比价簿。</p>'+btn('import','粘贴商品信息','soft wide')+'</section>')+
  '<div class="foot">仅比较已核实的报价 · 以平台结算页为准</div>';
}
function displayPrice(n){
  return n>0&&n<1?'&lt; ¥0.01':'¥'+priceStr(n);
}
function direct(o){return o&&o.link?shopLink(o.link,o.i):''}
function offer(i,sorted){
  const o=r.offers.find(x=>x.i===i),scan=r.inbox.find(x=>x.i===i);
  const saved=r.saved&&r.saved[i],link=direct(o)||direct(saved);
  const best=o&&sorted.length>1&&metric(o,r.unit)===metric(sorted[0],r.unit);
  const scanBtn=scan&&scan.items.length?btn('pick:'+i,scan.items.length+' 个候选','soft'):btn('scan:'+i,'查这家');
  return '<section class="card offer '+(best?'best':'')+'"><div class="row"><div class="name">'+badge(i)+'<div><h3>'+platforms[i]+'</h3>'+
  (best?'<span class="tag">'+(r.unit==='重'||r.unit==='容'||r.unit==='斤'?'单位最低':r.unit?'单件最低':'到手最低')+'</span>':'')+'</div></div>'+
  (o?'<div style="text-align:right"><div class="cash">'+displayPrice(metric(o,r.unit))+(r.unit?'<small>/'+unitName(r.unit)+'</small>':'')+'</div><small>'+(r.unit?'整单 ¥'+priceStr(total(o)) : displayPrice(metric(o,true))+' /件')+'</small></div>':btn('edit:'+i,icon('add')+'填价格','soft'))+'</div>'+
  (o?'<div class="sub">'+(o.note?esc(o.note)+'<br>':'')+'标价 '+esc(o.price)+' − 优惠 '+esc(o.coupon)+' + 运费 '+esc(o.ship)+' · '+specText(o)+'</div><div class="thin">'+(r.demo?'虚构报价':stamp(o.time)+' 确认'+(Date.now()-o.time>86400000?' · 已超 24 小时，请复核':''))+'</div>':'')+
  (saved&&!o?'<div class="thin">已存商品链接 · 补价后参与排名</div>':'')+
  (scan&&!r.demo?'<div class="thin">'+stamp(scan.at)+' · '+(scan.status?esc(scan.status):'候选未计入排名，需核对规格')+'</div>':'')+
  '<div class="row between">'+(o?btn('edit:'+i,'编辑'):saved?btn('unsave:'+i,'移除链接'):'')+(i<4&&!r.demo?scanBtn+(link?btn('link:'+i,'直达商品'+icon('out'),'primary'):btn('site:'+i,'去搜同款'+icon('out'))):'')+'</div></section>';
}
function table(a){
  if(a.length<2)return '';
  return '<section class="card matrix"><table><thead><tr><th>平台</th><th>件数</th><th>到手价</th><th>每'+unitName(r.unit)+'价</th>'+(r.demo?'':'<th>商品</th>')+'</tr></thead><tbody>'+
    a.map(o=>{
      const best=metric(o,r.unit)===metric(a[0],r.unit);
      return '<tr class="'+(best?'lowest':'')+'"><td>'+platforms[o.i]+'</td><td>'+o.qty+'</td><td class="'+(r.unit?'':'key')+'">'+displayPrice(total(o))+'</td><td class="'+(r.unit?'key':'')+'">'+displayPrice(metric(o,r.unit||true))+'</td>'+(r.demo?'':'<td>'+(direct(o)?btn('link:'+o.i,'直达'+icon('out'),'jump'):o.i<4?btn('edit:'+o.i,'补链接','mini'):'—')+'</td>')+'</tr>';
    }).join('')+'</tbody></table></section>';
}
function detail(){
  initBook(r);
  const a=rank(r),n=a.length,low=n&&metric(a[0],r.unit),gap=n&&metric(a[n-1],r.unit)-low;
  const target=a.find(o=>metric(o,r.unit)===low&&direct(o));
  const same=n>1&&a.every(x=>metric(x,r.unit)===low);
  const anyDiff=n>1&&a.some(x=>+x.qty!==+a[0].qty);
  const d=dimension(r);
  const diffSize=d&&a.some(x=>Math.abs(sizeOf(x).base/x.qty-sizeOf(a[0]).base/a[0].qty)>0.00001);
  const ids=a.map(x=>x.i).concat(r.demo?[]:[0,1,2,3].filter(i=>!a.some(o=>o.i===i)));
  return head(r.demo?'演示比价':'同款比价')+'<section class="hero sum">'+(r.demo?'<span class="tag sample">虚构示例 · 不保存</span>':'')+
  '<h2>'+esc(r.name)+'</h2><div class="row"><div class="grow">'+(n?'<span class="cash">'+displayPrice(low)+'</span> '+(r.unit?'/'+unitName(r.unit):''):'<p>还没有确认报价</p>')+'</div>'+
  (n?'<span class="thin">'+n+' 家已确认</span>':'')+'</div><p>'+
  (n>=2?(same?'各家价格相同':a.filter(x=>metric(x,r.unit)===low).map(x=>platforms[x.i]).join('、')+(typeof r.unit==='string'?' 单位最低':r.unit?' 单件最低':' 到手最低')+' · 比最高价低 '+displayPrice(gap)):n?'再添加一家即可对比':'查找公开标价，也可直接填写或导入报价')+'</p>'+
  (target?btn('link:'+target.i,'去'+platforms[target.i]+'看商品 '+icon('out'),'primary wide buy'):'')+
  (r.demo?btn('home','用真实商品比价','primary wide'):'<div class="row">'+btn('scan:-1',icon('lens')+'查四家',target?'grow':'primary grow')+btn('import',icon('clip')+'导入报价')+btn('copy','复制词')+'</div>')+'</section>'+
  toolRow()+'<div class="bar mode"><h2>平台报价</h2>'+measureToggle()+'</div>'+
  table(a)+(a.some(sizeOf)&&!dimension(r)?'<p>含量不全或单位类型不同，暂不按重量或容量排名。</p>':'')+(diffSize?'<p>单件含量不同，请按每'+unitName(d)+'的价格比较。</p>':anyDiff?'<p>件数不同，请核对单件规格，再对比每件价。</p>':'')+
  (r.demo?'':'<p>核对型号、容量和版本后再录入。未确认的候选不参与排名。</p>')+ids.map(i=>offer(i,a)).join('')+
  (r.demo?'':'<div class="row">'+(!a.some(x=>x.i===4)?btn('edit:4','＋ 其他平台','soft grow'):'')+btn('site:5','慢慢买搜同款 '+icon('out'),'soft grow')+'</div><div class="bar">'+btn('rename','修改关键词')+btn('delete','删除此单','danger')+'</div>')+
  '<div class="foot">仅比较本单报价 · 不代表全网最低价</div>';
}
let previousScreen='';
function paint(){
  const screen=r?(r.id||'demo'):'tab'+tab;
  const main=$('main');
  if(previousScreen!==screen&&main.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    main.animate([{opacity:.85,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:155,easing:'ease-out'});
  }
  previousScreen=screen;
  closeSheet();$('main').innerHTML=r?detail():tab?tabView():home();nav();
  if(!r&&!tab)$('search').onsubmit=e=>{e.preventDefault();start()};
}
function make(name,render=true){
  let old=list.find(x=>x.name===name);
  if(!old&&list.length>=50&&list.every(x=>x.star||x.watch)){toast('清单已满，请先删除一张已保存的比价单');return false}
  r=old||{id:Date.now().toString(),name,offers:[],inbox:[],unit:false};
  if(render){persist();paint();scrollTo(0,0)}return true;
}
function start(){
  let q=$('q').value.trim();
  if(!q){$('q').focus();toast('先输入一个商品名或型号');return}
  if(/https?:\/\/|[￥¥]|【淘宝】/.test(q)){importText(q);return}
  if(q.length>100)return toast('关键词请控制在 100 字内');
  if(make(q))askScan(-1);
}
function demo(){
  r={demo:true,name:'纯牛奶 250 mL · 同款多包装',offers:[['59.90',5,0,16],['45.90',3,3,12],['69.90',8,0,24],['49.90',2,0,12]].map((x,i)=>({i,price:x[0],coupon:x[1],ship:x[2],qty:x[3],amount:'250',scale:'ml',note:'250 mL × '+x[3]+' 盒'})),inbox:[],unit:false};
  paint();scrollTo(0,0);
}
function askScan(i){
  sheet(i===-1?'查四家公开标价':'查询'+platforms[i],'<h3 style="margin-top:13px">'+esc(r.name)+'</h3><p>将把这条关键词发送给'+(i<0?'淘宝、京东、抖音和拼多多':platforms[i])+'，依次打开公开搜索页。每站最多约 10 秒，可随时停止。</p><p>未登录价格可能不同。若遇验证、页面不兼容或无报价，请点「去搜同款」，在购物应用里核价后分享或填写。查价不会替换已确认价格。</p>'+
    btn('run:'+i,'开始查价','primary wide')+btn('close','只在本机填价','wide'));
}
window.scanned=raw=>{
  let data=JSON.parse(raw),b=list.find(x=>x.id===data.key);
  if(!b)return;
  r=b;let count=0;
  data.rows.forEach(x=>{x.items.forEach(p=>p.link=shopLink(p.link,x.i));x.items.sort((a,b)=>compareSpec(r.name,b.title)-compareSpec(r.name,a.title));x.at=Date.now();count+=x.items.length;r.inbox=r.inbox.filter(y=>y.i!==x.i);r.inbox.push(x)});
  persist();paint();scrollTo(0,0);toast(count?'读到 '+count+' 个候选，请点开核对':'本次未获取价格，可去平台搜同款或导入');
};
function choose(i){
  const res=r.inbox.find(x=>x.i===i);
  sheet(platforms[i]+' · 核对同款','<p>以下是 '+stamp(res.at)+' 读取的公开标价，可能含配件、广告或其他规格。选中后请核对实际订单金额。</p>'+
    res.items.map((p,j)=>'<div class="candidate">'+btn('select:'+i+':'+j,'<small class="'+(compareSpec(r.name,p.title)<0?'danger':'')+'">'+['规格可能不符，请核对','规格待核对','部分规格匹配'][1+compareSpec(r.name,p.title)]+'</small><br>'+esc(p.title)+'<span class="row"><b>¥'+priceStr(cents(p.price))+'</b>核价 '+icon('go')+'</span>','choice')+(shopLink(p.link,i)?btn('visit:'+i+':'+j,'看商品'+icon('out'),'jump'):'')+'</div>').join('')+
    btn('site:'+i,'去平台搜同款','soft wide')+btn('scan:'+i,'重新查询','wide'));
}
function edit(i,pick){
  const o=r.offers.find(x=>x.i===i);
  draft=pick?{price:pick.price,note:pick.title,link:shopLink(pick.link,i)}:o||(r.saved&&r.saved[i])||{};
  const existing=direct(o)||direct(r.saved&&r.saved[i]);
  const guess=specs(draft.note||r.name);
  if(!o||pick)draft=Object.assign({},guess,draft);
  sheet(platforms[i]+' · '+(o?'更新报价':'确认报价'),
    '<p>'+esc(r.name)+'<br>请确认同一型号和规格。已填到手价时，优惠和运费都填 0。</p>'+
    (i<4&&!r.demo?'<div class="row"><label class="grow">商品链接或分享文字（选填）<input id="url" maxlength="8000" autocomplete="off" value="'+esc(shopLink(draft.link,i))+'" placeholder="粘贴这家商品的分享链接"></label>'+btn('peek:'+i,'打开'+icon('out'),'jump peek')+'</div><small id="urlHint"></small>':'')+
    (existing&&!draft.link?btn('reuse:'+i,'沿用这家已存的商品链接','mini'):'')+
    label('店铺或规格（选填）','note',draft.note,'maxlength="150" placeholder="如 256 GB，国行，全新"')+
    '<div class="row">'+money('商品总价（元）','price',draft.price)+label('总件数','qty',draft.qty||1,'inputmode="numeric" maxlength="5"')+'</div>'+
    measureForm(draft)+'<div class="row">'+money('优惠合计（元）','coupon',draft.coupon||'')+money('运费（元）','ship',draft.ship||'')+'</div>'+
    '<div class="row live" id="live"></div>'+btn('save:'+i,o?'同款，更新这家价格':'同款，加入比价','primary wide')+(o?btn('remove:'+i,'移除此报价','danger wide'):''));
  if($('url')){
    $('url').oninput=()=>{
      const raw=$('url').value.trim(),link=shopLink(raw,i);
      $('urlHint').textContent=link?'已识别 '+new URL(link).hostname:raw?'未识别到对应平台链接，请检查后再保存':'保存链接后，可从比价表直接打开商品';
      if(!$('price').value&&link)$('price').value=parseLine(raw).price;
      calc(i);
    };
    $('url').oninput();
  }
  $('note').oninput=()=>{
    const g=specs($('note').value);
    if(g.amount){$('amount').value=g.amount;$('scale').value=g.scale;$('qty').value=g.qty}
    $('specHint').textContent=compareSpec(r.name,$('note').value)<0?'规格可能不符，请核对后再录入':'请核对净含量和总件数';
    calc(i);
  };
  if(compareSpec(r.name,draft.note||'')<0)$('specHint').textContent='与比价单规格可能不同，请核对';
  ['price','coupon','ship','qty','amount','scale'].forEach(id=>$(id).oninput=()=>calc(i));calc(i);
}
function calc(i){
  const o={i,price:$('price').value.trim(),ship:$('ship').value.trim()||'0',coupon:$('coupon').value.trim()||'0',qty:$('qty').value.trim(),link:$('url')?shopLink($('url').value,i):'',note:$('note').value.trim(),time:Date.now()};
  o.amount=$('amount').value.trim();o.scale=$('scale').value;
  const size=sizeOf(o);
  $('live').innerHTML=!validMeasure(o)?'净含量和单位需同时填写，或同时留空':valid(o)?'<b>到手 ¥'+priceStr(total(o))+'</b><span>'+displayPrice(metric(o,size?size.dim:true))+' /'+unitName(size?size.dim:true)+'</span>':'请核对价格、优惠和件数';
  return o;
}
function add(o){
  remember(o);
  if(r.saved)delete r.saved[o.i];
  r.offers=r.offers.filter(x=>x.i!==o.i).concat(o);
}
function finishEdit(){
  initBook(r);persist();paint();scrollTo(0,0);
  if(targetHit(r))toast('达到目标价！请在平台核实当前价格');
  else if(purchases.some(e=>e.id===r.id&&lowerOrder(e)))toast('买后降价，查看「降价」了解价差');
}
function importText(text=''){
  sheet('导入报价',btn('photo',icon('camera')+'从截图识别价格','soft wide')+'<p>粘贴分享文字或手填，每行一家。只有口令或短链时需要补价，不会自动展开链接。</p><textarea id="source" aria-label="商品分享文字" maxlength="8000" rows="6" placeholder="淘宝 129&#10;京东 119&#10;抖音 109&#10;拼多多 115">'+esc(text)+'</textarea>'+btn('parse','识别并核对','primary wide'));
}
window.received=t=>{if(r&&r.demo)goHome();importText(t)};
function parse(){
  let lines=$('source').value.trim().split(/\n+|[，,、;；\s]+(?=(?:淘宝|天猫|京东|抖音|拼多多|其他)\s*[:：]?\s*[￥¥]?\d)/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length)return toast('请先粘贴文字');
  let arr=lines.map(parseLine);
  if(arr.length>1&&(arr.filter(p=>p.i<4||p.price).length<=1||(arr.filter(p=>p.price).length<=1 && new Set(arr.filter(p=>p.i<4).map(p=>p.i)).size<=1)))arr=[parseLine(lines.join(' '))];
  if(arr.length>5)return toast('每次最多 5 行，每家一行');
  parsed=arr;
  sheet('确认导入','<p>核对同款后，填入每家含运费的到手总价，自动提取包装信息，请核对后再保存。重复平台会覆盖原报价和链接。</p>'+
   label('比价单名称（可填已有名称）','name',r?r.name:arr[0].title,'maxlength="100" placeholder="输入商品名和型号"')+
   arr.map((p,j)=>'<div style="margin-top:14px"><small>'+esc(p.title||lines[j].slice(0,90))+' · '+specText(specs(p.title))+'</small>'+(p.link?btn('review:'+j,'打开商品核价 '+icon('out'),'mini'):'')+(p.warn?'<p class="danger">'+esc(p.warn)+'</p>':'')+
   '<div class="row"><select aria-label="平台" class="grow" id="p'+j+'">'+platforms.map((s,k)=>'<option value="'+k+'" '+(k===p.i?'selected':'')+'>'+s+'</option>').join('')+'</select><input aria-label="到手价" class="grow" id="v'+j+'" inputmode="decimal" maxlength="10" value="'+esc(p.price)+'" placeholder="到手价"></div></div>').join('')+
   btn('confirm','同款，保存报价','primary wide')+(arr.length===1&&arr[0].link?btn('keep','只保存商品链接，稍后填价','soft wide'):'')+(arr.length===1?btn('queryonly','仅用商品名查四家','soft wide'):'')+btn('revise','返回修改文字','wide'));
}
function keepLink(){
  const name=$('name').value.trim(),p=parsed[0],i=+$('p0').value;
  if(!name)return toast('给商品起个名字，方便下次找到');
  const link=shopLink(p.link,i);
  if(!link)return toast('请核对链接与平台');
  const old=list.find(b=>b.name===name),o=old&&old.offers.find(x=>x.i===i);
  if(o&&direct(o)!==link){
    r=old;paint();edit(i,{link,title:p.title||o.note,price:''});
    toast('已存在报价，请重新核价再保存');return;
  }
  if(!make(name,false))return;
  if(!o){
    if(!r.saved)r.saved={};
    r.saved[i]={i,link,note:p.title};
  }
  finishEdit();toast('已保存链接，随时可打开核价');
}
function confirmBatch(){
  const name=$('name').value.trim();if(!name)return toast('请填商品名称');
  let a=parsed.map((p,j)=>{
    let i=+$('p'+j).value;
    return {i,price:$('v'+j).value.trim(),qty:specs(p.title).qty,amount:specs(p.title).amount,scale:specs(p.title).scale,coupon:0,ship:0,note:p.title,link:site(p.link)===i?p.link:'',time:Date.now()};
  });
  if(!a.every(valid))return toast('请补全每家到手价，最多两位小数');
  if(new Set(a.map(x=>x.i)).size!==a.length)return toast('每家保留一行，请检查平台');
  if(!make(name,false))return;a.forEach(add);finishEdit();
}
function visit(i,raw){
  const link=shopLink(raw,i);
  if(!link)return toast('请粘贴对应平台的商品链接');
  if(window.Pocket)Pocket.open(i,'',link);
  else toast('请在 APK 内打开商品页');
}
function external(i,link=''){
  let q=r?r.name:$('q').value.trim();
  if(!q){$('q').focus();return toast('先输入要搜的商品')}
  if(!r){
    if(/https?:\/\/|[￥¥]|【淘宝】/.test(q))return importText(q);
    if(q.length>100)return toast('关键词请控制在 100 字内');
    if(!make(q))return;
  }
  if(window.Pocket)Pocket.open(i,q,link);
  else toast('请在 APK 内打开商品页');
}
window.onRelease=tag=>{
  if(!$('versionInfo'))return;
  $('checkVersion').disabled=false;
  $('versionInfo').textContent=!tag?'没有获取到版本号，可打开发布页查看':newer(tag,VERSION)?'发现新版 '+tag+'，可前往发布页下载':'当前已是最新版本';
};
function help(){
  sheet('使用说明','<div class="update"><h3>比价簿 '+VERSION+'</h3><small id="versionInfo">手动查询 GitHub 发行版，不会自动安装。</small><div class="row">'+btn('update','检查更新','soft grow','id="checkVersion"')+btn('release','版本下载 '+icon('out'),'grow')+'</div></div><h3>商品直达</h3><p>录入价格时保存商品网址，或导入带链接的分享文字。比价表里点「直达」即可打开商品。短链接由平台解析，可能失效，请核对商品和店铺。</p><h3>搜索与核价</h3><p>商品名写上品牌、型号和规格。「查四家」尝试识别各平台公开搜索页首屏的标题和价格，遇到验证会跳过。点「去搜同款」可在外部浏览器或购物应用搜索，抖音可能需切换到商品栏。慢慢买是额外的外部搜索入口。</p>'+
   '<h3>复制或分享</h3><p>在购物应用分享纯文字到比价簿，或手动粘贴。部分平台只提供口令或图片，请手动补价。每单每家保留最新报价。截图识别在本机运行，核对后才保存报价，不保存原图。</p>'+
   '<h3>价格口径</h3><p>到手价 = 总价 − 优惠 + 运费。每件价按总件数均摊。请自行确认会员资格、可用券、数量、交易条件和时效。仅排名已确认的本地记录，价格不会自动刷新。</p>'+
   '<h3>隐私与存储</h3><p>无账号、无自建服务器，不主动读剪贴板。查价会向对应网站发送关键词和正常网络请求。打开链接后适用对方隐私政策。仅导入非敏感商品信息。本地记录包括商品链接和未确认候选，最多保留 50 单，满时淘汰最早的未收藏且未设目标价的记录，可在首页清空。账本在「我的」单独管理。卸载会清除记录。</p><small>比价簿 · 独立工具，与各平台无隶属关系</small>');
}
let sourceText='';
document.addEventListener('click',ev=>{
  if(ev.target===$('overlay')){closeSheet();return}
  const b=ev.target.closest('button[data-act]');if(!b)return;
  const [action,index,j]=b.dataset.act.split(':'),i=Number(index);
  switch(action){
    default:action2(action,i,b);break;
    case 'home':goHome();break;
    case 'help':help();break;
    case 'update':if(window.Pocket){b.disabled=true;$('versionInfo').textContent='正在查询 GitHub…';Pocket.updates()}break;
    case 'release':if(window.Pocket)Pocket.releases();break;
    case 'close':closeSheet();break;
    case 'demo':demo();break;
    case 'book':returnTab=tab;r=list[i];paint();scrollTo(0,0);break;
    case 'site':external(i);break;
    case 'link':visit(i,(r.offers.find(x=>x.i===i)||r.saved[i]).link);break;
    case 'keep':keepLink();break;
    case 'reuse':$('url').value=direct(r.offers.find(x=>x.i===i))||direct(r.saved&&r.saved[i]);$('url').oninput();break;
    case 'unsave':delete r.saved[i];finishEdit();break;
    case 'visit':visit(i,r.inbox.find(x=>x.i===i).items[+j].link);break;
    case 'review':visit(parsed[i].i,parsed[i].link);break;
    case 'peek':visit(i,$('url').value);break;
    case 'scan':askScan(i);break;
    case 'run':closeSheet();if(window.Pocket)Pocket.scan(r.name,i,r.id);else toast('需在 APK 内查价');break;
    case 'pick':choose(i);break;
    case 'select':edit(i,r.inbox.find(x=>x.i===i).items[+j]);break;
    case 'edit':edit(i);break;
    case 'save':{let o=calc(i);if($('url')&&$('url').value.trim()&&!o.link)return toast('请核对链接所属平台，或清空链接');if(!validMeasure(o))return toast('净含量需大于 0，最多三位小数，并选择对应单位');if(!valid(o))return toast('请输入有效金额、正整数件数，优惠不能超过总价');add(o);finishEdit();break}
    case 'remove':r.offers=r.offers.filter(x=>x.i!==i);finishEdit();break;
    case 'unit':case 'total':if(r.unit!==(action==='unit')){r.unit=action==='unit';paint();persist()}break;
    case 'import':importText();break;
    case 'parse':sourceText=$('source').value;parse();break;
    case 'revise':importText(sourceText);break;
    case 'queryonly':{const kw=$('name').value.trim();if(!kw||/https?:/.test(kw))return toast('请先填写不含网址的商品名');if(make(kw))askScan(-1);break}
    case 'confirm':confirmBatch();break;
    case 'copy':if(window.Pocket){Pocket.copy(r.name);toast('已复制关键词')}break;
    case 'rename':sheet('修改关键词',label('已确认报价会保留，候选会清除','name',r.name,'maxlength="100"')+btn('changed','保存','primary wide'));break;
    case 'changed':{let name=$('name').value.trim();if(!name||list.some(x=>x!==r&&x.name===name))return toast('请填入不重复的名称');r.name=name;r.inbox=[];finishEdit();break}
    case 'delete':case 'clear':sheet(action==='clear'?'清空所有记录？':'删除这张比价单？','<p>收藏、目标价和对应历史也会删除，省钱账本独立保留。</p>'+btn(action==='clear'?'erase':'drop','确认删除','warn wide')+btn('close','取消','wide'));break;
    case 'drop':case 'erase':tab=returnTab=0;list=action==='erase'?[]:list.filter(x=>x.id!==r.id);r=null;persist();goHome();break;
  }
});
stylePrefs();paint();
