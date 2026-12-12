const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const path=require('node:path');
(async()=>{
 const file=process.env.RACE_FILE||'index.html';
 const b=await chromium.launch({executablePath:process.env.RACE_CHROMIUM_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const mobile of process.env.RACE_BASELINE ? [true] : [true,false]){
  const c=await b.newContext(mobile?devices['iPhone 13']:{viewport:{width:520,height:730},deviceScaleFactor:2});
  const p=await c.newPage(),error=[];p.on('pageerror',e=>error.push(e.message));
  // Simula un dispositivo que no alcanza 60 FPS sin tocar el motor.
  await p.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(t=>setTimeout(()=>cb(performance.now()),34));});
  await c.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.endsWith('/three.module.js'))return process.env.RACE_THREE_PATH?r.fulfill({path:process.env.RACE_THREE_PATH,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}):r.continue();
   if(u.hostname==='race.test')return u.pathname==='/version.json'?r.fulfill({json:{b:'20261212230230'}}):r.fulfill({path:path.join(__dirname,'..',file),contentType:'text/html'});
   return r.abort();
  });
  await p.goto('https://race.test/');
  await p.waitForFunction(()=>!!window.__juego);
  assert.equal(await p.evaluate(()=>__r.getContext().getContextAttributes().antialias),true);
  const medir=()=>p.evaluate(()=>({dpr:__r.getPixelRatio(),w:__r.domElement.width,h:__r.domElement.height}));
  const inicial=await medir();assert.equal(inicial.dpr,1.5);
  await p.evaluate(()=>{__juego.inv=120;});
  await p.locator('#jugar').click();
  await p.keyboard.down('ArrowUp');
  await p.waitForTimeout(7300);
  await p.keyboard.up('ArrowUp');
  assert.equal(await p.evaluate(()=>__juego.jugando&&__juego.dist>5),true);
  const final=await medir();
  if (mobile && !process.env.RACE_BASELINE) assert.deepEqual(final,inicial);
  else assert.ok(final.dpr<inicial.dpr,JSON.stringify({inicial,final}));
  assert.deepEqual(error,[]);
  console.log('PASS',file,mobile?'iPhone emulado':'escritorio',inicial,final);
  await c.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
