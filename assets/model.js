'use strict';
const platforms=['淘宝','京东','抖音','拼多多','其他'];
const domains=[['taobao.com','tmall.com','tb.cn','tmall.hk','taobao.cn'],['jd.com','jd.hk','3.cn','jd.cn'],['douyin.com','jinritemai.com','douyinec.com','douyinmall.com'],['yangkeduo.com','pinduoduo.com','pdd.cn']];
function site(link){
  try {
    if(!/^https:\/\//i.test(link)||link.length>2000||link.includes('\\'))return -1;
    const u=new URL(link);
    if(u.username||u.password||u.port)return -1;
    return domains.findIndex(ds=>ds.some(d=>u.hostname===d||u.hostname.endsWith('.'+d)));
  }catch(e){return -1}
}
// Never turn an invalid detail URL into an implicit keyword search.
function shopLink(text,i){
  const matches=String(text||'').match(/https?:\/\/[\w.:/?%#@&=_~+\-!,;*'()\[\]]+/ig)||[];
  for(let raw of matches){
    raw=raw.replace(/^http:/i,'https:').replace(/[.,;!')\]]+$/,'');
    if(site(raw)<0||(i!=null&&site(raw)!==i))continue;
    const u=new URL(raw);
    if(u.pathname==='/'&&!u.search || /^(?:search|so|s|login|passport)\./.test(u.hostname) ||
       /\/(?:search|search_result|login|passport|pay|cart)(?:[._\/]|$)/i.test(u.pathname))continue;
    if(u.href.length<=2000)return u.href;
  }
  return '';
}
function newer(tag,current){
  if(!/^v\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(tag))return false;
  const v=tag.slice(1).split('.'),w=current.split('.');
  for(let k=0;k<3;k++)if(+v[k]!==+w[k])return +v[k]>+w[k];
  return false;
}
function parseLine(text){
  const url=shopLink(text);
  let plain=text.replace(/https?:\/\/[\w.:/?%#@&=_~+\-!,;*'()\[\]]+/ig,' ').replace(/，/g,' ').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').trim();
  let i=site(url);
  if(i<0){i=[/淘宝|天猫|淘寶/,/京东|京東|\bJD\b/i,/抖音|抖店/,/拼多多|百亿补贴拼团/].findIndex(r=>r.test(plain))}
  let name=(plain.match(/[「『《]([^」』》]{2,100})[」』》]/)||[])[1]||'';
  let price='',warn='';
  let finals=plain.match(/(?:实付|券后(?:价)?|到手(?:价)?|成交价|结算价)\s*[:：]?\s*[￥¥]?\s*(\d+(?:\.\d{1,2})?)(?![.\d])/);
  let labels=plain.match(/[¥￥]\s*\d+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?\s*元/g)||[];
  let short=plain.match(/^(?:【?(?:淘宝|京东|天猫|抖音|拼多多|其他)】?\s*[:：]?\s*)?(\d+(?:\.\d{1,2})?)$/);
  if(/定金|订金|分期|月付|每期|预付|元起|\d起|[0-9]\s*[~～-]\s*[¥￥]?\d/.test(plain))warn='可能是区间或分期价，请手填全款';
  else if(finals)price=finals[1];
  else if(labels.length===1&&!/优惠券|立减|满减|运费|省\s*[¥￥]?\s*\d|\d+元券/.test(plain))price=labels[0].replace(/[^.0-9]/g,'');
  else if(short)price=short[1];
  else if(labels.length)warn='有多个金额或优惠信息，请手填价格';
  if(!name&&!short)name=plain.replace(/【[^】]+】/g,' ').replace(/^(淘宝|天猫|京东|抖音|拼多多)[:：\s]*/,'').split(/到手|实付|券后|优惠|[¥￥]|点击|复制|\d+(?:\.\d+)?元/)[0].trim().slice(0,80);
  return {i:i<0?4:i,price,link:url,title:name,warn};
}
function cents(t){
  let s=String(t).trim();
  if(!/^(?:\d{1,7}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s))return NaN;
  return Math.round(Number(s)*100);
}
function total(o){return cents(o.price)+cents(o.ship)-cents(o.coupon)}
function validMeasure(o){
  return (!o.amount&&!o.scale)||(measures[o.scale]&&/^\d{1,6}(?:\.\d{1,3})?$/.test(o.amount)&&+o.amount>0);
}
function valid(o){
  return validMeasure(o)&&Number.isInteger(o.i)&&o.i>=0&&o.i<=4&&cents(o.price)>0&&cents(o.coupon)>=0&&cents(o.coupon)<=cents(o.price)&&cents(o.ship)>=0&&/^[1-9]\d{0,4}$/.test(o.qty);
}
function rank(r){
  return r.offers.slice().sort((a,b)=>per(a,r.unit)-per(b,r.unit));
}
function metric(o,unit){return per(o,unit)}
function priceStr(c){return (Math.round(c)/100).toFixed(2)}

const measures={'g':['重',1],'克':['重',1],'kg':['重',1000],'千克':['重',1000],'公斤':['重',1000],'斤':['重',500],'ml':['容',1],'毫升':['容',1],'l':['容',1000],'升':['容',1000]};
function specs(text){
  const raw=String(text||'').normalize('NFKC').toLowerCase();
  const t=raw.replace(/\s+/g,'').replace(/x(?=\d)/g,'×');
  const m=t.match(/(\d+(?:\.\d+)?)(千克|公斤|毫升|kg|ml|斤|克|升|g|l)(?![a-z])/);
  const pack=t.match(/(?:[×x*])(\d{1,4})(?:件|盒|包|瓶|袋|罐|支|卷|桶|片|个|套|枚|箱|$)/)||t.match(/(\d{1,4})(?:件|盒|包|瓶|袋|罐|支|卷|桶|片|个|套|枚)装/);
  const mem=raw.match(/\d+(?:\.\d+)?\s*(?:gb|tb)(?![a-z])/g);
  const model=raw.match(/(?:iphone|ipad|小米|红米|华为|荣耀|oppo|vivo|一加|realme|mate|galaxy|redmi)\s*[a-z]{0,6}\s*\d{1,3}(?:\s*(?:pro\s*max|pro|ultra|max|plus|mini|se|s))?/);
  const u=m?m[2]:'',unit=({'克':'g','公斤':'kg','千克':'kg','毫升':'ml','升':'l'})[u]||u;
  return {amount:m?m[1]:'',scale:unit,qty:pack?Number(pack[1]):1,mem:mem&&mem[mem.length-1].replace(/\s+/g,''),model:model&&model[0].replace(/\s+/g,'')};
}
function sizeOf(o){
  const u=measures[o.scale];
  return u&& +o.amount>0?{dim:u[0],base:Math.round(+o.amount*u[1]*1000)*o.qty/1000}:null;
}
function compareSpec(name,title){
  const a=specs(name),b=specs(title),x=sizeOf(a),y=sizeOf(b);
  if(/保护壳|手机壳|贴膜|钢化膜|保护套/.test(title)&&!/壳|膜|套/.test(name))return -1;
  if((a.mem&&b.mem&&a.mem!==b.mem)||(a.model&&b.model&&a.model!==b.model)||(x&&y&&
      (x.dim!==y.dim||x.base!==y.base||a.qty!==b.qty)))return -1;
  return a.mem&&b.mem||a.model&&b.model||x&&y?1:0;
}
function dimension(b){
  const sizes=b.offers.map(sizeOf);
  return sizes.length&&sizes[0]&&sizes.every(v=>v&&v.dim===sizes[0].dim)?sizes[0].dim:'';
}
function unitName(unit){return ({'重':'100克','容':'升','斤':'斤'})[unit]||'件'}
function per(o,mode){
  const size=sizeOf(o);
  if(size&&typeof mode==='string')return total(o)*({'重':100,'斤':500,'容':1000}[mode]||1)/size.base;
  return total(o)/(mode?o.qty:1);
}
function specText(o){return o.amount&&o.scale?esc(o.amount)+' '+esc(o.scale==='l'?'L':o.scale==='ml'?'mL':o.scale)+' × '+o.qty:o.qty+' 件'}
