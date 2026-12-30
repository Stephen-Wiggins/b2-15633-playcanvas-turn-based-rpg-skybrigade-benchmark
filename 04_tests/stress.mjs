import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from '../03_reference_solution/node_modules/vite/dist/node/index.js'
const root=fileURLToPath(new URL('../03_reference_solution/',import.meta.url))
const server=await createServer({root,server:{middlewareMode:true,ws:false,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true,include:[]}})
try {
const load=n=>server.ssrLoadModule('/src/'+n+'.ts')
const {create,play}=await load('game')
const {reachable}=await load('tactics')
const {order}=await load('turn_queue')
const {can}=await load('skill_matrix')
const {C,ALLY_COUNT=3}=await load('party_ledger')
let actions=0,won=0,lost=0
for(let i=1;i<=180;i++){
 let seed=i*79+3
 function run(){
 let rng=seed
 const pick=xs=>xs[((rng=Math.imul(rng,1664525)+1013904223>>>0)>>>8)%xs.length]
 const s=create(seed)
 const before=structuredClone(s)
 for(const cmd of [['target',-1],['move',-1],['move',2.5],['ai'],['invalid']]){
   assert.equal(play(s,...cmd),false)
   assert.deepEqual(s,before)
 }
 for(let j=0;j<450&&['SUPPLY','PLAY'].includes(s.phase);j++){
 const a=s.units[s.actor]
 if(s.phase==='SUPPLY')assert(play(s,pick(['armor','power'])))
 else if(a.id>=ALLY_COUNT)assert(play(s,'ai'))
 else{
 const moves=Array.from(reachable(s))
 if(moves.length&&pick([true,true,false])){
 let [dest,cost]=pick(moves),prev=a.ap
 assert(play(s,'move',dest));assert.equal(a.pos,dest);assert.equal(a.ap,prev-cost)}
 if(pick([true,false])) assert(play(s,'target',pick(s.units.filter(u=>u.id>=ALLY_COUNT&&u.hp)).id))
 const w=pick(['spell','spell','spell','basic','basic','special','guard','pass'].filter(k=>can(s,k)))
 assert(play(s,w))
 }
 actions++
 const alive=s.units.filter(u=>u.hp)
 assert.equal(new Set(alive.map(u=>u.pos)).size,alive.length)
 assert(alive.every(u=>!C.blocks?.includes(u.pos)&&u.pos>=0&&u.pos<35))
 assert(s.units.every(u=>u.hp>=0&&u.hp<=u.maxHp&&u.mp>=0&&u.mp<=6&&u.cd>=0&&u.shield>=0&&u.dot>=0&&u.dot<=3))
 assert(s.units.filter(u=>!u.hp).every(u=>u.atb===0))
 assert(order(s).every(id=>s.units[id].hp>0))
 if(s.phase==='PLAY')assert(s.units[s.actor].hp&&s.units[s.target].hp)
 }
 assert(['VICTORY','DEFEAT'].includes(s.phase))
 if(s.phase==='DEFEAT')assert(s.units.slice(0,ALLY_COUNT).every(u=>!u.hp))
 else assert(s.units.slice(0,ALLY_COUNT).some(u=>u.hp)&&s.units.slice(ALLY_COUNT).every(u=>!u.hp))
 return s
 }
 const v=run();assert.deepEqual(v,run())
 if(v.phase==='VICTORY')won++;else lost++
}
console.log(JSON.stringify({result:'PASS',seeds:180,runs:360,actions,won,lost}))
}finally{await server.close()}
