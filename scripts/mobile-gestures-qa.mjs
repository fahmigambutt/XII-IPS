import {chromium} from '@playwright/test';
import {createApp} from '../server/app.js';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import assert from 'node:assert/strict';
const dataDir=await mkdtemp(join(tmpdir(),'yearbook-gestures-'));
const app=createApp({dataDir,production:true});
const server=await new Promise(resolve=>{const server=app.listen(0,'127.0.0.1',()=>resolve(server));});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={suite:'mobile-touch-gestures',checks:[]};
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 await context.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:original.call(this,type,...args);};});
 const page=await context.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');await page.locator('#loading').waitFor({state:'hidden'});
 await page.locator('.css-book-front canvas').tap();await page.waitForFunction(()=>window.__YEARBOOK__.state==='READING');
 const box=await page.locator('.css-book-page canvas[data-page="2"]').boundingBox();
 const client=await context.newCDPSession(page);
 const start={x:box.x+box.width*.75,y:box.y+box.height*.6};
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:1}]});
 for(let i=1;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x-i*24,y:start.y,id:1}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(()=>window.__YEARBOOK__.page===3&&window.__YEARBOOK__.state==='READING');
 report.checks.push({name:'Touching the cover opens the book, and a real touch swipe advances one page',status:'pass'});
 const center={x:195,y:390};
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:center.x-30,y:center.y,id:1},{x:center.x+30,y:center.y,id:2}]});
 for(let i=1;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:center.x-30-i*9,y:center.y,id:1},{x:center.x+30+i*9,y:center.y,id:2}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(()=>window.__YEARBOOK__.rig.view.zoom>1.5);
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.locator('#reset-view').tap();await page.waitForFunction(()=>Math.abs(window.__YEARBOOK__.rig.view.zoom-1)<.001);
 report.checks.push({name:'Real two-finger pinch zooms the book and reset restores the view',status:'pass'});
 console.log(JSON.stringify(report));
}catch(error){report.error=error.message;console.error(error.message);process.exitCode=1;}
finally{await writeFile('docs/qa/mobile-gestures-results.json',JSON.stringify(report,null,2));await browser.close();await new Promise(resolve=>server.close(resolve));app.locals.close();assert.equal(dirname(resolve(dataDir)),resolve(tmpdir()));await rm(dataDir,{recursive:true,force:true});}
