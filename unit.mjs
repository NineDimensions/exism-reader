import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Script} from 'node:vm';
const src=fs.readFileSync('worker.mjs','utf8');
const {classify,count,run,default:w}=await import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {classify,count}').toString('base64'));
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
assert.equal(card.version,'0.3.0');
const js=await (await w.fetch(new Request('https://example.org/examples.js'))).text();
new Script(js);
for(const [name,metric] of [['find_problems','lab_search'],['read_problem','lab_problem'],['read_research_history','lab_history'],['check_research_updates','lab_baseline']]){
 assert.equal(classify(name,{}, {},8),metric);
}
const since='v1-'+'x'.repeat(60);
for(const [savedDay,returned,expected] of [[undefined,1,'lab_check'],[8,1,'lab_same_day'],[7,1,'lab_return_new'],[7,0,'lab_return_empty']]){
 const m=classify('check_research_updates',{since,savedDay},{returned},8);
 assert.equal(m,expected);await count(adapter,m,'2027-01-01');
}
const data=await run('check_research_updates',{since},async(url,options)=>{
 assert.equal(url,'https://exism.net/?exa=math-lab&view=changes&since='+since);
 assert.equal(options.method,'GET');
 return Response.json({schema:'exism-math-lab/changes/1',available:true,cursor:since,mode:'comparison',changes:[],current:[]});
});
assert.equal(data.returned,0);assert.deepEqual(data.cursor,{since});
await assert.rejects(run('find_problems',{},async()=>new Response(null,{status:503})),/Keep your cursor/);
console.log('Research, counters and catalog passed',src.trim().split('\n').length);
