'use strict';
// The worker and data are read from the app bundle. No screenshot is sent over the network.
function ocrWorker(){
  self.onmessage=async function({data}){
    try{
      const m=await TesseractCore({wasmBinary:data.wasm,printErr:()=>{}});
      m.FS.writeFile('chi_sim.traineddata',new Uint8Array(data.lang));
      m.FS.writeFile('/input',new Uint8Array(data.png));
      const api=new m.TessBaseAPI();
      if(api.Init(null,'chi_sim',1))throw Error();
      api.SetPageSegMode(11);
      if(api.SetImageFile())throw Error();
      const text=api.GetUTF8Text().slice(0,4000);
      api.End();
      self.postMessage(text);
    }catch(e){self.postMessage('')}
  };
}
let ocrTask=null,ocrGeneration=0,photo=null;
function releasePhoto(){
  ocrGeneration++;
  if(ocrTask){clearTimeout(ocrTask.timer);ocrTask.worker.terminate();URL.revokeObjectURL(ocrTask.url)}
  ocrTask=null;photo=null;
}
function takePhoto(){
  if(window.Pocket&&Pocket.photo)Pocket.photo();
  else toast('请在新版 APK 中选择截图');
}
window.photoInput=src=>{
  if(r&&r.demo)goHome();
  releasePhoto();
  sheet('截图识价','<p>只在手机上识别。建议框住一件商品的标题和价格，避开个人信息。</p>'+
    '<div class="pic"><img id="photo" alt="已选择的截图"><div id="frame"></div></div>'+
    '<div class="row"><span>起点</span><input id="crop1" type="range" aria-label="顶部裁剪" value="0" max="99"></div>'+
    '<div class="row"><span>终点</span><input id="crop2" type="range" aria-label="底部裁剪" value="100" min="1"></div>'+
    '<button class="primary wide" id="ocrStart" disabled>识别选中区域</button><small id="progress" role="status"></small>');
  photo=$('photo');
  function bounds(){
    const a=+$('crop1').value,b=+$('crop2').value;
    $('frame').style.top=a+'%';$('frame').style.bottom=100-b+'%';
    $('ocrStart').disabled=b-a<3||!photo.naturalWidth;
    $('progress').textContent=b-a<3?'请扩大选区':'';
  }
  $('crop1').oninput=$('crop2').oninput=photo.onload=bounds;
  photo.onerror=()=>toast('图片读取失败');
  photo.src=src;
  $('ocrStart').onclick=recognize;
};
async function recognize(){
  const generation=ocrGeneration;
  const fail=()=>{
    if(generation!==ocrGeneration)return;
    releasePhoto();
    sheet('未读到商品文字','<p>可缩小截图范围，或更新 Android System WebView 后重试。</p>'+btn('photo','重新选图','primary wide')+btn('import','粘贴分享文字','wide'));
  };
  try{
    const c=document.createElement('canvas'),y=photo.naturalHeight*$('crop1').value/100,
      height=photo.naturalHeight*$('crop2').value/100-y,w=photo.naturalWidth;
    const ratio=Math.min(2,1080/w,Math.sqrt(2000000/(w*height)));
    c.width=Math.round(w*ratio);c.height=Math.round(height*ratio);
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(photo,0,y,w,height,0,0,c.width,c.height);
    $('crop1').disabled=$('crop2').disabled=$('ocrStart').disabled=true;
    $('ocrStart').textContent='正在本机识别…';$('progress').textContent='可关闭窗口取消识别';
    const [code,wasm,lang,png]=await Promise.all([
      fetch('ocr/core.js').then(x=>x.text()),fetch('ocr/core.wasm').then(x=>x.arrayBuffer()),
      fetch('ocr/chi_sim.traineddata').then(x=>x.arrayBuffer()),
      new Promise(resolve=>c.toBlob(resolve,'image/png')).then(blob=>new Response(blob).arrayBuffer())
    ]);
    c.width=c.height=1;
    if(generation!==ocrGeneration)return;
    const url=URL.createObjectURL(new Blob([code,'\n;(',ocrWorker.toString(),')();'],{type:'application/javascript'}));
    const worker=new Worker(url);
    ocrTask={worker,url,timer:setTimeout(fail,45000)};
    worker.onerror=fail;
    worker.onmessage=event=>{
      if(generation!==ocrGeneration)return;
      const text=event.data.trim();
      if(!text)return fail();
      releasePhoto();photoReview(text);
    };
    worker.postMessage({wasm,lang,png},[wasm,lang,png]);
  }catch(e){fail()}
}
function photoReview(text){
  const lines=text.split(/\n+/).map(s=>s.trim().replace(/([一-鿿])\s+(?=[一-鿿])/g,'$1')).filter(Boolean);
  const amounts=new Set();
  lines.forEach(s=>{
    if(/月付|分期|定金|减免|优惠券|运费|已售|人付款|[0-9]期/.test(s))return;
    const hits=s.match(/(?:[￥¥Yy羊]|到手价?|实付|券后价?)\s*[:：]?\s*\d+(?:[.．]\d{1,2})?|\d+[.．]\d{2}(?!\d)|\d+元/g)||[];
    hits.forEach(h=>{const n=h.replace('．','.').replace(/[^\d.]/g,'');if(cents(n)>0)amounts.add(n)});
  });
  const choices=Array.from(amounts).slice(0,12);
  const titles=lines.filter(x=>x.length>3&&x.length<=100&&/[一-鿿A-Za-z]/.test(x)&&!/[¥￥]|评价|优惠|付款|已售|到手|运费|客服|加购|店铺|购买/.test(x));
  titles.sort((a,b)=>b.length-a.length);
  const platform=parseLine(lines.join(' ')).i;
  sheet('核对截图内容','<p>识别可能有误。请核对名称和金额，留意定金、分期价和运费。</p>'+
    label(r?'加入比价单（可改名新建）':'商品名称','picname',r?r.name:titles[0],'maxlength="100"')+
    (r?label('截图中的商品规格（请核对）','picnote',titles[0],'maxlength="100"'):'')+
    '<div class="row"><label class="grow">平台<select id="picstore">'+platforms.map((x,i)=>'<option value="'+i+'" '+(i===platform?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+
    money('到手总价（元）','picprice',choices.length===1?choices[0]:'')+'</div>'+
    '<div class="flex chips">'+choices.map(x=>btn('amount','¥'+esc(x),'soft','data-price="'+esc(x)+'"')).join('')+'</div>'+
    '<details><summary>检查识别原文</summary><p style="white-space:pre-wrap">'+esc(text)+'</p></details>'+
    btn('picadd','下一步 · 核对规格','primary wide')+btn('picsearch','用商品名搜四家','wide'));
}
