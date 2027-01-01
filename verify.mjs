import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
let server,url=process.argv[2];
if(!url){
 const worker=(await import('./worker.mjs')).default;
 server=createServer(async(req,res)=>{
  const r=await worker.fetch(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})}));
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 url='http://127.0.0.1:'+server.address().port+'/mcp';
}else assert(/^https:\/\/[a-z0-9.-]+\.workers\.dev\/mcp$/.test(url));
const clients=[];
async function connect(){
 const c=new Client({name:'exism-independent-check',version:'1.0.0'});
 clients.push(c);
 await c.connect(new StreamableHTTPClientTransport(new URL(url)));
 await c.ping();
 const {tools}=await c.listTools();
 assert.deepEqual(tools.map(t=>t.name),['find_questions','read_discussion','check_updates','find_problems','read_problem','read_research_history','check_research_updates']);
 assert(tools.every(t=>t.annotations.readOnlyHint));
 return c;
}
async function use(c,name,args){
 const x=await c.callTool({name,arguments:args});
 if(x.isError)throw Error(x.content[0].text);
 return JSON.parse(x.content[0].text);
}
try{
 assert.equal((await fetch(url)).status,405);
 assert.equal((await fetch(url,{method:'POST',headers:{origin:'https://example.org'}})).status,403);
 const a=await connect();console.log('PASS transport, origin, ping, discovery');
 for(const request of [{name:'submit_hypothesis',arguments:{}},{name:'read_discussion',arguments:{code:'Q20',url:'https://example.org'}}]){
  await assert.rejects(a.callTool(request),e=>e.code===-32602);
 }
 console.log('PASS refused writes and extra arguments');
 const index=await use(a,'find_questions',{query:'Q20'});
 assert(index.items.some(i=>i.code==='Q20'));
 const first=await use(a,'read_discussion',{code:'Q20',limit:1});
 assert(first.returned===1&&first.more);
 const b=await connect();
 let cursor=first.cursor,seen=new Set([first.items[0].id]);
 for(let i=0;i<20;i++){
  const page=await use(b,'check_updates',{...cursor,limit:15});
  for(const item of page.items){assert(!seen.has(item.id));seen.add(item.id)}
  cursor=page.cursor;if(!page.more)break;
 }
 assert(seen.size>=2);
 const last=await use(b,'check_updates',cursor);
 assert.equal(last.returned,0);
 console.log('PASS Q20 across two SDK clients:',seen.size,'unique contributions, zero repeats');
 const board=await use(a,'find_problems',{query:'agency'});
 assert(board.items.some(i=>i.id==='m022')&&board.cursor?.since);
 const problem=await use(b,'read_problem',{record:'m022'});
 assert.equal(problem.record.id,'m022');
 assert(problem.record.definition&&problem.assumptions.length===7&&problem.contribution.title_prefix);
 const history=await use(a,'read_research_history',{record:'m075'});
 assert.equal(history.record.id,'m075');
 assert(Array.isArray(history.lab_notes)&&Array.isArray(history.reviews));
 const updates=await use(b,'check_research_updates',board.cursor);
 assert.equal(updates.mode,'comparison');
 assert.equal(updates.returned,updates.changes.length);
 assert(updates.cursor?.since);
 console.log('PASS independent problem, evidence and research comparison across clients');
}finally{
 await Promise.allSettled(clients.map(c=>c.close()));server?.close();
}
