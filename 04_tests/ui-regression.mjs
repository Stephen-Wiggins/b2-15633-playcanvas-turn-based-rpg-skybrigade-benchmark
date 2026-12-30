import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const require=createRequire(path.resolve('03_reference_solution/package.json'))
const {chromium}=require('playwright')
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(mac)?mac:undefined),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
const snapshot=()=>p.evaluate(()=>window.__GAME_DEBUG__)
const wait=()=>p.waitForFunction(()=>window.__GAME_DEBUG__?.ready)
const tap=async k=>p.locator('[data-act="'+k+'"]').tap()
const sizes=[[320,568],[375,667],[390,844],[430,932],[667,375],[844,390],[768,1024],[1024,768],[1280,720],[1280,800],[1440,900]]
try{
p.setDefaultTimeout(10000)
await p.context().setOffline(true)
const name=fs.readdirSync('.').find(f=>/^AetherTurn-\d+.html$/.test(f))
await p.goto(pathToFileURL(path.resolve(name)).href)
await wait()
const start=await snapshot()
await p.locator('#roster [data-n="5"]').tap()
assert.equal((await snapshot()).target,5)
await p.keyboard.press('q')
assert.equal((await snapshot()).target,3)
await tap('help');await p.keyboard.press('1');assert.equal((await snapshot()).ready,false)
await tap('close');assert.deepEqual(await snapshot(),start)
await tap('reset');await tap('close');assert.deepEqual(await snapshot(),start)
const issues=[];for(const [width,height] of sizes){
 await p.setViewportSize({width,height})
 await p.waitForFunction(()=>{const c=document.querySelector('#field');return c.width===Math.round(c.clientWidth*Math.min(1.5,devicePixelRatio))&&c.height===Math.round(c.clientHeight*Math.min(1.5,devicePixelRatio))})
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(null)))))
 const bad=await p.evaluate(()=>{
 const bad=[]
 if(document.documentElement.scrollWidth>innerWidth+1||document.querySelector('footer').getBoundingClientRect().bottom>innerHeight+1)bad.push('overflow')
 for(const b of document.querySelectorAll('button[data-act]:enabled')){
 if(!b.offsetWidth)continue
 const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
 if(r.left < -1 || r.right > innerWidth+1 || r.bottom>innerHeight+1 || r.top < -1)bad.push('clipped '+b.dataset.act)
 if(document.elementFromPoint(x,y)?.closest('button')!==b)bad.push(b.dataset.act+' '+(b.dataset.n||''))
 }
 return bad})
 if(bad.length)issues.push({width,height,bad})
}
await p.setViewportSize({width:390,height:844})
assert.deepEqual(issues,[],JSON.stringify(issues))
await tap('spell');await wait()
assert.equal((await snapshot()).actor,1)
await tap('pass')
await tap('log')
const checkpoint=await snapshot()
await p.waitForTimeout(900)
assert.deepEqual(await snapshot(),checkpoint)
await tap('close')
await wait()
await tap('reset');await tap('restart');await wait()
assert.deepEqual(await snapshot(),start)
assert.deepEqual(errors,[])
console.log(JSON.stringify({result:'PASS',sizes,errors,offline:true,touch:true,pause:true,restart:true}))
}finally{await browser.close()}
