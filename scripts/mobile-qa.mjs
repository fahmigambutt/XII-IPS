import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { build } from 'vite';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createApp } from '../server/app.js';
import { createAdmin } from '../server/database.js';

const projectDir=resolve(import.meta.dirname,'..');
const outputDir=join(projectDir,'docs/qa');
const dataDir=await mkdtemp(join(tmpdir(),'yearbook-mobile-'));
const username='mobile-qa';
const password=randomBytes(24).toString('base64url');
const results={suite:'isolated-mobile-rendering',startedAt:new Date().toISOString(),checks:[],screenshots:[],metrics:[],browserErrors:[],limits:['Headless desktop Chrome with mobile touch/DPR emulation and disabled graphics contexts; physical Android/in-app Chrome must be checked separately.']};
let app,server,browser,base,photoURL;

async function check(name,work){
  const started=performance.now();
  try{await work();results.checks.push({name,status:'pass',durationMs:Math.round(performance.now()-started)});console.log(`PASS ${name}`);}
  catch(error){results.checks.push({name,status:'fail',error:error.message});throw error;}
}
async function launchBrowser(){
  if(process.env.BROWSER_EXECUTABLE)return chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true});
  try{return await chromium.launch({channel:'chrome',headless:true});}catch{return chromium.launch({headless:true});}
}
async function newPhone(viewport,mode='normal'){
  const context=await browser.newContext({viewport,deviceScaleFactor:3,isMobile:true,hasTouch:true});
  if(mode!=='normal')await context.addInitScript(mode=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(mode==='no-webgl'&&/webgl/i.test(String(type)))return null;
      if(mode==='no-webgl2'&&type==='webgl2')return null;
      return native.call(this,type,...args);
    };
  },mode);
  const page=await context.newPage();page.setDefaultTimeout(20000);
  page.on('pageerror',error=>results.browserErrors.push({viewport,mode,message:error.message}));
  page.on('console',message=>{if(/Refused to|Content Security Policy/i.test(message.text()))results.browserErrors.push({viewport,mode,message:message.text()});});
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(base);
  await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');
  await page.locator('#loading').waitFor({state:'hidden'});
  return{context,page};
}
async function state(page,name='READING',editorialPage){
  await page.waitForFunction(({name,editorialPage})=>window.__YEARBOOK__?.state===name&&(editorialPage===undefined||window.__YEARBOOK__.page===editorialPage),{name,editorialPage});
}
async function next(page,target){await page.locator('#next').tap();await state(page,'READING',target);}
async function open(page){await page.locator('#mobile-open-book').tap();await state(page,'READING',2);}
async function close(page){await page.locator('#close-book').tap();await state(page,'CLOSED_IDLE');}
async function inViewport(page,selector){
  const box=await page.locator(selector).boundingBox();
  const viewport=page.viewportSize();
  assert.ok(box&&box.width>0&&box.height>0,`${selector} should be visible`);
  assert.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,`${selector} leaves the viewport: ${JSON.stringify(box)}`);
}
async function screenshot(page,name){
  await page.screenshot({path:join(outputDir,name)});results.screenshots.push(`docs/qa/${name}`);
}
async function checkLayout(page){
  assert.equal(await page.locator('#fallback-note').isVisible(),false);
  assert.equal(await page.locator('#connection-status').isVisible(),false);
  assert.equal(await page.locator('#reader,#reader-toggle,.chapter-rail').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const visibleSurfaces=await page.locator('#stage canvas').evaluateAll(canvases=>canvases.filter(canvas=>{
    const box=canvas.getBoundingClientRect();return box.width>40&&box.height>40&&getComputedStyle(canvas).visibility!=='hidden';
  }).length);
  assert.ok(visibleSurfaces>0,'The bound book needs a visible canvas surface');
}
async function zoom(page){
  const before=await page.evaluate(()=>window.__YEARBOOK__.rig.view.zoom);
  await page.locator('#zoom-in').tap();
  await page.waitForFunction(before=>window.__YEARBOOK__.rig.view.zoom>before,before);
  await page.locator('#reset-view').tap();
  await page.waitForFunction(()=>Math.abs(window.__YEARBOOK__.rig.view.zoom-1)<.001);
}
async function adminReachable(page,login=false){
  await inViewport(page,'#admin-link');await page.locator('#admin-link').tap();
  await page.getByLabel('Username',{exact:true}).waitFor();
  if(login){
    await page.getByLabel('Username',{exact:true}).fill(username);await page.getByLabel('Password',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Masuk dashboard'}).tap();
    await page.getByRole('heading',{name:'Ringkasan',exact:true}).waitFor();
  }
}
async function photoAndLetter(page){
  await page.waitForFunction(url=>window.__YEARBOOK__.rig.textures.photoHotspots.get(3)?.some(photo=>photo.url===url),photoURL);
  const canvas=page.locator('.css-book-page canvas[data-page="3"]');
  const box=await canvas.boundingBox();assert.ok(box);
  const hotspot=await page.evaluate(()=>window.__YEARBOOK__.rig.textures.photoHotspots.get(3)[0]);
  await page.touchscreen.tap(box.x+(hotspot.x+hotspot.width/2)*box.width,box.y+(hotspot.y+hotspot.height/2)*box.height);
  await page.locator('#photo-dialog').waitFor({state:'visible'});
  assert.equal(await page.locator('#full-photo').getAttribute('src'),photoURL);
  await page.getByRole('button',{name:'Tutup foto',exact:true}).tap();
  for(let target=4;target<=11;target++)await next(page,target);
  await inViewport(page,'#write-letter');await page.locator('#write-letter').tap();
  await page.getByLabel('Surat ini untuk').selectOption('1');
  const body='Pesan dari buku ponsel tanpa WebGL yang tetap tersimpan untuk dimoderasi.';
  await page.getByLabel('Yang ingin kamu sampaikan').fill(body);
  await page.getByRole('button',{name:'Kirim surat'}).tap();
  await page.getByText('Surat tersimpan. Pesanmu menunggu persetujuan admin.').waitFor();
  assert.equal(app.locals.db.prepare('SELECT status FROM messages WHERE body=?').get(body).status,'pending');
  await page.locator('#letter-dialog [data-dialog-close]').tap();
}

try{
  await mkdir(outputDir,{recursive:true});
  await build({root:projectDir,logLevel:'error'});
  app=createApp({dataDir,production:true,secureCookies:false});
  await createAdmin(app.locals.db,username,password);
  server=await new Promise(resolvePromise=>{const listener=app.listen(0,'127.0.0.1',()=>resolvePromise(listener));});
  base=`http://127.0.0.1:${server.address().port}`;
  const login=await fetch(`${base}/api/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(login.status,200);
  const session=await login.json();
  const headers={Cookie:login.headers.get('set-cookie').split(';')[0],'x-csrf-token':session.csrfToken};
  const png=await sharp({create:{width:240,height:320,channels:3,background:'#a25635'}}).png().toBuffer();
  const form=new FormData();form.set('file',new Blob([png],{type:'image/png'}),'mobile-fixture.png');
  const uploaded=await fetch(`${base}/api/admin/upload`,{method:'POST',headers,body:form});
  assert.equal(uploaded.status,201);photoURL=(await uploaded.json()).url;
  const content=await(await fetch(`${base}/api/content`)).json();content.teacher.photo=photoURL;
  const saved=await fetch(`${base}/api/admin/content`,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({content})});
  assert.equal(saved.status,200);
  browser=await launchBrowser();
  for(const viewport of[{width:360,height:800},{width:390,height:844},{width:412,height:915},{width:390,height:650}]){
    for(const mode of['normal','no-webgl']){
      await check(`${viewport.width}×${viewport.height} DPR3 ${mode}: visible book, touch navigation, zoom and admin`,async()=>{
        const{context,page}=await newPhone(viewport,mode);
        try{
          await checkLayout(page);
          const renderer=await page.evaluate(()=>window.__YEARBOOK__.metrics().renderer);
          assert.equal(renderer,mode==='normal'?'webgl':'css-3d');
          await inViewport(page,'#mobile-open-book');
          if(viewport.width===390&&viewport.height===844&&mode==='no-webgl')await screenshot(page,'mobile-css-closed-390.png');
          await open(page);await checkLayout(page);
          for(const selector of['#zoom-in','#reset-view','#close-book','#next'])await inViewport(page,selector);
          await next(page,3);await next(page,4);await page.locator('#prev').tap();await state(page,'READING',3);
          await zoom(page);
          results.metrics.push({viewport,mode,...await page.evaluate(()=>window.__YEARBOOK__.metrics())});
          if(viewport.width===390&&viewport.height===844)await screenshot(page,mode==='no-webgl'?'mobile-css-open-390.png':'mobile-webgl-open-390.png');
          if(viewport.height===650&&mode==='no-webgl')await screenshot(page,'mobile-css-open-short-390.png');
          if(viewport.width===390&&viewport.height===844&&mode==='no-webgl')await photoAndLetter(page);
          await close(page);await adminReachable(page,viewport.width===390&&viewport.height===844&&mode==='no-webgl');
        }finally{await context.close();}
      });
    }
  }
  await check('WebGL2 unavailable on DPR3 phone automatically uses the working CSS 3D book',async()=>{
    const{context,page}=await newPhone({width:390,height:844},'no-webgl2');
    try{
      assert.equal(await page.evaluate(()=>window.__YEARBOOK__.metrics().renderer),'css-3d');
      await checkLayout(page);await open(page);await next(page,3);await zoom(page);await close(page);await adminReachable(page);
    }finally{await context.close();}
  });
  await check('A phone losing its WebGL context keeps its active page and recovers navigation automatically',async()=>{
    const{context,page}=await newPhone({width:390,height:844});
    try{
      await open(page);await next(page,3);await next(page,4);
      await page.locator('#stage>canvas').dispatchEvent('webglcontextlost',{cancelable:true});
      await page.waitForFunction(()=>window.__YEARBOOK__.metrics().renderer==='css-3d'&&window.__YEARBOOK__.state==='READING');
      assert.equal(await page.evaluate(()=>window.__YEARBOOK__.page),4);
      await checkLayout(page);await next(page,5);await zoom(page);await close(page);await adminReachable(page);
    }finally{await context.close();}
  });
  assert.deepEqual(results.browserErrors,[]);
}catch(error){console.error(error);results.failure=error.stack;process.exitCode=1;}
finally{
  if(browser)await browser.close();
  if(server)await new Promise(resolvePromise=>server.close(resolvePromise));
  app?.locals.close();
  results.finishedAt=new Date().toISOString();
  await mkdir(outputDir,{recursive:true});await writeFile(join(outputDir,'mobile-results.json'),JSON.stringify(results,null,2));
  assert.equal(dirname(resolve(dataDir)),resolve(tmpdir()));assert.ok(dataDir.includes('yearbook-mobile-'));
  await rm(dataDir,{recursive:true,force:true});
}
