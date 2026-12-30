import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync('worker.mjs','utf8');
const {classify,count,default:w}=await import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {classify,count}').toString('base64'));
const db=new DatabaseSync(':memory:');
const adapter={prepare:s=>({bind:(...args)=>({run:()=>db.prepare(s).run(...args)}),run:()=>db.prepare(s).run()})};
for(const [day,n,expected] of [[undefined,1,'other_check'],[8,1,'same_day'],[7,1,'return_new'],[7,0,'return_empty'],[7,0,'return_empty']]){
 const m=classify('check_updates',{savedDay:day},{returned:n},8);
 assert.equal(m,expected);await count(adapter,m,'2026-12-30');
}
assert.equal(db.prepare("SELECT calls FROM daily WHERE metric='return_empty'").get().calls,2);
const cat=await(await w.fetch(new Request('https://example.org/.well-known/ai-catalog.json'))).json();
const card=await(await w.fetch(new Request(cat.entries[0].url))).json();
assert.equal(card.remotes[0].url,cat.entries[0].identifier);
console.log('Counters and catalog passed',src.trim().split('\n').length);
