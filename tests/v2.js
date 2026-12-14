const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try{
  const p=await browser.newPage({viewport:{width:390,height:820},isMobile:true,hasTouch:true});
  const errors=[],outside=[];
  p.setDefaultTimeout(4500);
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)});
  p.on('console',msg=>console.log('Web:',msg.text().slice(0,220)));
  await p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname!=='bijia.invalid'){outside.push(u.hostname);return route.abort()}
    return route.fulfill({path:'assets/'+(u.pathname.slice(1)||'index.html')})
  });
  await p.goto('https://bijia.invalid/');
  const tap=a=>p.locator('[data-act="'+a+'"]').first().click();
  const shot=async n=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:'/tmp/v2-'+n+'.png',animations:'disabled'})};
  const input=(id,v)=>p.fill('#'+id,v);
  await p.evaluate(()=>{
    let c=document.createElement('canvas');c.width=780;c.height=360;
    let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,780,360);
    g.fillStyle='#262626';g.font='bold 45px sans-serif';g.fillText('京东',50,70);
    g.fillText('纯牛奶 250ml × 12盒',50,155);
    g.fillStyle='#c14324';g.font='bold 62px sans-serif';g.fillText('到手价 ¥39.90',50,275);
    photoInput(c.toDataURL());
  });
  await shot('crop');await p.click('#ocrStart');
  await p.locator('#picprice').waitFor({timeout:46500});
  const raw=await p.locator('details p').textContent();console.log('OCR text:',raw);
  await shot('ocr');assert.ok(raw.includes('39.90'));assert.equal(await p.locator('#picprice').inputValue(),'39.90');
  assert.deepEqual(outside,[]);
  await input('picname','纯牛奶 250ml × 12盒');await p.selectOption('#picstore','1');await tap('picadd');
  assert.equal(await p.inputValue('#amount'),'250');assert.equal(await p.inputValue('#qty'),'12');
  await tap('save:1');await tap('star');await tap('watch');await input('goal','36');await tap('watchsave');
  await tap('record');await input('ref','45.9');await tap('purchased');
  for(const price of ['40.5','37','35.5']){
    await tap('edit:1');await input('price',price);await tap('save:1');
  }
  await tap('edit:0');await input('note','纯牛奶 1L × 6盒');await input('price','60');await tap('save:0');
  await tap('measure');
  assert.equal(await p.locator('.sum .cash').innerText(),'¥10.00');
  await tap('trend');await tap('period:90');await p.selectOption('#pastPack','1');await shot('trend');
  assert.equal(await p.locator('.line').count(),4);await tap('close');
  await tap('tab:2');await shot('watch');assert.match(await p.innerText('main'),/现低 ¥4.40/);assert.match(await p.innerText('main'),/1 项已达标/);
  await tap('tab:3');assert.match(await p.innerText('main'),/35.50/);
  await tap('tab:4');await tap('theme:2');await shot('mine');assert.match(await p.innerText('main'),/6.00/);
  await tap('big');await p.reload();await tap('tab:3');await tap('book:0');await p.setViewportSize({width:320,height:660});await shot('small');
  assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('night')),true);
  await tap('tab:4');await tap('forget:0');await tap('forgetok:0');
  await tap('tab:2');assert.doesNotMatch(await p.innerText('main'),/现低/);
  await tap('tab:0');await p.setViewportSize({width:390,height:820});await tap('tab:4');await tap('big');await tap('tab:1');await tap('book:0');
  await shot('dark');
  const checks=await p.evaluate(()=>{
    const w=specs('洗衣液 3kg×2袋'),a=Object.assign(w,{price:'30',ship:'0',coupon:'0'});
    return [metric(a,'重'),metric(a,'斤'),compareSpec('iPhone 16 Pro 256GB','iPhone16Pro 128GB'),compareSpec('牛奶1L','牛奶1000ml'),compareSpec('牛奶 250ml ×12盒','纯牛奶 250ml×16盒'),compareSpec('小米15','小米15手机壳')];
  });
  assert.deepEqual(checks,[50,250,-1,1,-1,-1]);assert.deepEqual(errors,[]);
  await tap('tab:1');assert.match(await p.innerText('main'),/全部比价单/);
  await tap('book:0');
  await tap('edit:1');await input('url','https://item.jd.com/1234.html');await tap('save:1');
  await p.evaluate(()=>photoReview('京东\n纯牛奶 500ml x 6盒\n到手价 ¥19.90'));
  assert.equal(await p.inputValue('#picnote'),'纯牛奶 500ml x 6盒');
  await tap('picadd');await tap('reuse:1');assert.equal(await p.inputValue('#url'),'https://item.jd.com/1234.html');
  assert.equal(await p.inputValue('#amount'),'500');assert.equal(await p.inputValue('#qty'),'6');
  await tap('save:1');await tap('tab:2');assert.match(await p.innerText('main'),/0 项已达标/);
  await tap('tab:4');await tap('licenses');await p.getByText('Tesseract.js-core',{exact:false}).first().waitFor();await tap('close');
  assert.deepEqual(await p.evaluate(()=>{
    const b={unit:'容',offers:[specs('大米 0.5kg×2袋')]};
    initBook(b);
    const phone=specs('iPhone 16 256 GB');
    return [b.unit,phone.model,phone.mem, specs('牛奶 ２５０ｍｌ X １２盒').amount,dimension(b)];
  }),[false,'iphone16','256gb','250','重']);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  console.log('v2 checks passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
