(function(){
  // Only visible price labels and nearby descriptions on a public search result.
  var items=[],seen=new Set(),body=document.body;
  if(!body)return {items:[]};
  if(document.querySelector('input[type=password]')||/安全验证|请完成验证|滑动滑块|登录后查看|访问过于频繁|请先登录|验证码登录|拖动下方滑块/.test(body.innerText.slice(0,1400)))return {gate:true};
  // Prefer an explicit product anchor to a shop, search or promotion link.
  function detail(box){
    var anchors=[box.closest('a[href]')].concat(Array.from(box.querySelectorAll('a[href]')).slice(0,12));
    for(var a of anchors){
      if(!a||!/^https?:/.test(a.protocol))continue;
      var u=new URL(a.href);
      u.protocol='https:';
      if(/^(s|so|search|login|shop|store)\./i.test(u.hostname)||/\/search/i.test(u.pathname))continue;
      if(/(?:item|detail|goods|product|sku|commodity)/i.test(u.pathname+u.hostname)||
          /[?&](?:id|item_id|goods_id|sku|product_id)=\d+/i.test(u.search)||
          /^(?:m\.tb\.cn|u\.jd\.com|v\.douyin\.com|p\.pinduoduo\.com)$/.test(u.hostname))return u.href;
    }
    var rules=[
      [/(^|\.)jd\.com$/,'data-sku','https://item.jd.com/','.html'],
      [/(^|\.)taobao\.com$/,'data-item-id','https://item.taobao.com/item.htm?id=',''],
      [/(^|\.)yangkeduo\.com$/,'data-goods-id','https://mobile.yangkeduo.com/goods.html?goods_id=',''],
      [/(^|\.)douyin\.com$/,'data-product-id','https://haohuo.jinritemai.com/views/product/item2?id=','']
    ];
    for(var rule of rules){
      if(!rule[0].test(location.hostname))continue;
      var parent=box.closest('['+rule[1]+']');
      var id=parent&&parent.getAttribute(rule[1]);
      if(id&&/^\d{4,24}$/.test(id))return rule[2]+id+rule[3];
    }
    return '';
  }
  var list=body.querySelectorAll('[class*="price" i], [class*="money" i], [itemprop=price], b, strong, span, em, i');
  var amount=/(?:[¥￥]\s*\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d{1,2})?\s*元)/g;
  for(var j=0;j<Math.min(list.length,1800)&&items.length<6;j++){
    var el=list[j];
    if(!/[0-9]/.test(el.textContent)||el.textContent.length>100)continue;
    var rect=el.getBoundingClientRect();
    if(!rect.width||!rect.height||rect.top>innerHeight||rect.bottom<=0||rect.right<=0||rect.left>innerWidth||el.closest('s,del,strike,nav,header,footer,[hidden]'))continue;
    var label=el.innerText.trim().replace(/\s/g,'');
    if(!label||label.length>22||/定金|月付|每期|立减|优惠券|补贴额|运费|已省|起|满减|折扣|[~～-]/.test(label))continue;
    var m=label.match(amount);
    if(!m&&/price|money/i.test(el.className)&&/^\d+(\.\d{1,2})?$/.test(label))m=[label];
    if(!m||m.length!==1)continue;
    var n=Number(m[0].replace(/[¥￥元,]/g,''));
    if(!(n>0&&n<=9999999))continue;
    var box=el;
    for(var k=0;k<6&&box&&box!==body;k++,box=box.parentElement){
      var text=box.innerText.trim();
      if(text.length>480||/定金|月付|每期|元起|[0-9]起|预付|租赁|分期价|[0-9]\s*[~～-]\s*[¥￥]/.test(text))break;
      if((text.replace(/\s/g,'').match(amount)||[]).length>1)break;
      var name=box.querySelector('[class*="title" i],[class*="name" i],h2,h3,h4,img[alt]');
      var title=(name&&(name.innerText||name.alt)||'').trim();
      if(title.length<5)title=text.split(/\n/).map(function(x){return x.trim()}).filter(function(x){return x.length>=5&&!/[¥￥]|已售|人付款|去购买|加入购物车|月销|补贴|优惠券|满减/.test(x)}).sort(function(a,b){return b.length-a.length})[0]||'';
      if(title.length<5||!/[一-鿿A-Za-z]/.test(title)||title.indexOf('登录')>=0)continue;
      var link=detail(box);
      if(!seen.has(title+n)){
        items.push({price:n,title:title.slice(0,120),link:link});
        seen.add(title+n);
      }
      break;
    }
  }
  return {items:items};
})()
