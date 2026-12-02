const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const source = fs.existsSync('scripts/combined-records.js') ? require('../scripts/combined-records.js') : {};
const base = 'https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day&type=scavenge';
function doc(html) { return new JSDOM(html).window.document; }
function page(rows, next = '', type = 'scavenge', offset = 0) {
 return `<select name="type"><option value="scavenge" ${type === 'scavenge' ? 'selected' : ''}></option><option value="loot_res" ${type === 'loot_res' ? 'selected' : ''}></option><option value="loot_vil" ${type === 'loot_vil' ? 'selected' : ''}></option></select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${rows.map(([id,n],i)=>`<tr><td>${offset+i+1}</td><td><a href="?screen=info_player&id=${id}">Player ${id}</a></td><td><a href="?screen=info_ally&id=5">Tribe</a></td><td>${n}</td><td>yesterday</td></tr>`).join('')}</table>${next ? `<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${next}">next</a>`:''}`;
}
test('parses localized integer resource separators and rejects invalid scores',()=>{
 for(const value of ['1.234.567','1,234,567','1 234 567','1\u202f234\u202f567','1234567']) assert.equal(source.parseScore(value),1234567);
 for(const value of ['-12','1.2','abc','','9007199254740993']) assert.throws(()=>source.parseScore(value));
});
test('combines by player ID with complete-list zeroes and competition ties',()=>{
 const rec=(id,score)=>({id,name:`P${id}`,score,date:'today'});
 const result=source.combine([rec('1',100),rec('2',80),rec('3',10)],[rec('2',20),rec('4',90)]);
 assert.deepEqual(result.map(r=>[r.id,r.total,r.rank]),[['1',100,1],['2',100,1],['4',90,3],['3',10,4]]);
 assert.equal(result[0].loot,0);
});
test('parses actual-shaped markup and follows offset without localized labels',()=>{
 const p=source.parsePage(doc(page([['7','78<span>.</span>108']],1)),base,'scavenge');
 assert.equal(p.rows[0].score,78108); assert.equal(p.rows[0].id,'7'); assert.equal(new URL(p.next).searchParams.get('offset'),'1');
 assert.equal(new URL(p.next).origin,new URL(base).origin);
});
test('rejects login, malformed tables and cross-origin player links',()=>{
 assert.throws(()=>source.parsePage(doc('<form id="login_form"></form>'),base,'scavenge'));
 assert.throws(()=>source.parsePage(doc(page([['1','bad']])),base,'scavenge'));
 assert.throws(()=>source.parsePage(doc(page([['1','12']]).replace('?screen=info_player','https://evil.test/?screen=info_player')),base,'scavenge'));
});
test('loads both complete rankings sequentially across pages on the current world',async()=>{
 const urls=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,delay:0,fetch:async(url)=>{
 urls.push(url); const u=new URL(url),type=u.searchParams.get('type'),offset=u.searchParams.get('offset');
 return {ok:true,url, text:async()=>type==='scavenge' ? (offset==='1'?page([['2','80']],'',type,1):page([['1','100']],1)) : page([['2','30']],'',type)};
 }});
 assert.equal(urls.length,4); assert.ok(urls.every(u=>new URL(u).host==='en999.tribalwars.net'));
 assert.deepEqual(result.map(r=>[r.id,r.total]),[['2',110],['1',100]]);
});
test('rejects repeated pages, unavailable scavenging, and failed requests',async()=>{
 const opts={url:base,parseHTML:doc,delay:0};
 await assert.rejects(source.loadRankings({...opts,fetch:async(url)=>({ok:true,url,text:async()=>page([['1','100']],1,new URL(url).searchParams.get('type'))})}),/repeat|duplicate/i);
 await assert.rejects(source.loadRankings({...opts,fetch:async(url)=>({ok:true,url,text:async()=>page([]).replace(/<option value="scavenge"[^>]*><\/option>/,'')})}),/scaveng/i);
 await assert.rejects(source.loadRankings({...opts,fetch:async()=>({ok:false,status:503})}),/503/);
});
test('cancellation stops collection without returning a partial ranking',async()=>{
 const controller=new AbortController(); controller.abort(); let calls=0;
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,signal:controller.signal,fetch:async()=>{calls++;}}),/abort|cancel/i);
 assert.equal(calls,0);
});
test('browser UI only renders completed totals and uses safe text',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'});
 dom.window.fetch=async(url)=>({ok:true,url,text:async()=>page([['1','100']],'',new URL(url).searchParams.get('type'))});
 dom.window.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=dom.window.document.getElementById('sg-combined-records'); assert.ok(panel);
 assert.equal(panel.querySelectorAll('tbody tr').length,0);
 panel.querySelector('[data-action="load"]').click();
 const deadline=Date.now()+5000;
 while(!panel.textContent.includes('Complete:') && Date.now()<deadline) await new Promise(resolve=>setTimeout(resolve,20));
 assert.match(panel.textContent,/200/); assert.match(panel.textContent,/Complete/);
 panel.querySelector('[data-action="close"]').click(); assert.equal(dom.window.document.getElementById('sg-combined-records'),null);
 dom.window.close();
});
test('synthetic saved-page fixture preserves dates and separate navigation',()=>{
 const html=fs.readFileSync('tests/fixtures/scavenge.html','utf8');
 const result=source.parsePage(doc(html),base,'scavenge');
 assert.deepEqual(result.rows.map(row=>[row.id,row.score,row.date]),[['101',78108,'30.11.2026'],['102',76108,'yesterday']]);
 assert.equal(new URL(result.next).searchParams.get('offset'),'2');
});
test('world and market URLs preserve village and sitter context without old parameters',()=>{
 for(const host of ['de234.die-staemme.de','nl99.tribalwars.nl','zz1.tribalwars.net']) {
 const url=source.gameURL(`https://${host}/game.php?village=99&t=55&screen=ranking&mode=in_a_day&type=scavenge&offset=500&junk=x`,{screen:'ranking',mode:'in_a_day',type:'loot_res',offset:0});
 const parsed=new URL(url); assert.equal(parsed.host,host); assert.equal(parsed.searchParams.get('t'),'55'); assert.equal(parsed.searchParams.get('village'),'99');assert.equal(parsed.searchParams.get('offset'),'0');assert.equal(parsed.searchParams.has('junk'),false);
 }
});
test('rejects a response displaying a different ranking category',()=>{
 const html=page([['1','100']]);
 assert.throws(()=>source.parsePage(doc(html),base.replace('type=scavenge','type=loot_res'),'loot_res'),/category/i);
});
test('rejects pagination gaps instead of claiming complete results',()=>{
 assert.throws(()=>source.parsePage(doc(page([['1','100']],50)),base,'scavenge'),/pagination/i);
});

async function loadedUI(rows, {lootRows=rows, villageRows=[], player, transformHTML=html=>html}={}) {
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'});
 if(player) dom.window.game_data={player};
 let requests=0;
 dom.window.fetch=async(url)=>{
  requests++; const type=new URL(url).searchParams.get('type');
  return {ok:true,url,text:async()=>transformHTML(page(type==='scavenge'?rows:type==='loot_res'?lootRows:villageRows,'',type))};
 };
 dom.window.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=dom.window.document.getElementById('sg-combined-records');
 panel.querySelector('[data-action="load"]').click();
 const deadline=Date.now()+5000;
 while(!panel.textContent.includes('Complete:') && Date.now()<deadline) await new Promise(resolve=>setTimeout(resolve,20));
 assert.match(panel.textContent,/Complete:/);
 return {dom,panel,requests:()=>requests};
}
function change(window,field,value) {field.value=value;field.dispatchEvent(new window.Event('change'));}
test('current player and same tribe retain native row highlighting and safe cosmetic names',async()=>{
 const html=page([['1','100'],['2','80']]).replace('>Player 2</a>',' class="cosmetic-name cosmetic-name-blue unrelated" onclick="bad()">Player 2</a>');
 const parsed=source.parsePage(doc(html),base,'scavenge');
 assert.deepEqual(parsed.rows[1].classes,['cosmetic-name','cosmetic-name-blue']);
 const {dom,panel}=await loadedUI([['1','100'],['2','80']],{player:{id:1,ally:5},transformHTML:html=>html.replace('>Player 2</a>',' class="cosmetic-name cosmetic-name-blue unrelated" onclick="bad()">Player 2</a>')});
 try {
  const rows=panel.querySelectorAll('tbody tr');
  assert.ok(rows[0].classList.contains('lit'));
  assert.ok(rows[1].classList.contains('lit2'));
  assert.ok([...rows[0].cells].every(cell=>cell.classList.contains('lit-item')));
  assert.ok(rows[0].cells[1].classList.contains('nowrap'));
  const name=rows[1].cells[1].querySelector('a');
  assert.ok(name.classList.contains('cosmetic-name-blue'));assert.equal(name.classList.contains('unrelated'),false);assert.equal(name.hasAttribute('onclick'),false);
 } finally {dom.window.close();}
});
test('missing tribe identity does not highlight unrelated players',async()=>{
 const {dom,panel}=await loadedUI([['1','100'],['2','80']],{player:{id:9,ally:'0'}});
 try { assert.equal(panel.querySelectorAll('tr.lit, tr.lit2').length,0); }
 finally {dom.window.close();}
});
test('25 players default, page jumps and size changes navigate locally with input validation',async()=>{
 const input=Array.from({length:61},(_,i)=>[String(i+1),String(1000-i)]);
 const {dom,panel,requests}=await loadedUI(input);
 try {
  const tableRows=()=>panel.querySelectorAll('tbody tr');
  assert.equal(tableRows().length,25);
  assert.deepEqual([...panel.querySelectorAll('thead th')].map(th=>th.textContent),['Rank','Player','Tribe','Combined total','Plundered record','Date','Scavenged record','Date']);
  assert.ok(panel.querySelector('[data-action="previous"]').disabled);
  assert.equal(panel.querySelector('[data-field="page-size"]').value,'25');
  let jump=panel.querySelector('[data-field="page-number"]');
  jump.value='3'; panel.querySelector('[data-action="go"]').click();
  assert.equal(tableRows().length,11); assert.equal(tableRows()[0].cells[0].textContent,'51');
  assert.ok(panel.querySelector('[data-action="next"]').disabled);
  for(const invalid of ['0','4','1.5','']) {
   jump=panel.querySelector('[data-field="page-number"]');jump.value=invalid;
   panel.querySelector('[data-action="go"]').click();
   assert.equal(tableRows()[0].cells[0].textContent,'51');
   assert.match(panel.querySelector('[data-role="page-error"]').textContent,/whole|valid|between/i);
  }
  panel.querySelector('[data-action="previous"]').click();
  assert.equal(tableRows()[0].cells[0].textContent,'26');
  change(dom.window,panel.querySelector('[data-field="page-size"]'),'50');
  assert.equal(tableRows().length,50);assert.equal(tableRows()[0].cells[0].textContent,'1');
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');
  panel.querySelector('[data-action="next"]').click();
  assert.equal(tableRows().length,11);
  change(dom.window,panel.querySelector('[data-field="page-size"]'),'250');
  assert.equal(tableRows().length,61);
  assert.equal(requests(),3);
 } finally {dom.window.close();}
});
test('scavenged and total percentages use global column leaders across output pages',async()=>{
 const input=Array.from({length:30},(_,i)=>[String(i+1),String(100-i)]);
 const loot=input.map(([id])=>[id,id==='30'?'10000':'0']);
 const {dom,panel}=await loadedUI(input,{lootRows:loot});
 try {
  let first=panel.querySelector('tbody tr');
  assert.match(first.cells[6].textContent,/\(71%\)/);
  assert.match(first.cells[3].textContent,/\(100%\)/);
  const playerOne=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[1].textContent==='Player 1');
  assert.match(playerOne.cells[6].textContent,/\(100%\)/);
  assert.match(playerOne.cells[3].textContent,/\(0\.99%\)/);
  panel.querySelector('[data-action="next"]').click();
  first=panel.querySelector('tbody tr');
  assert.match(first.cells[6].textContent,/\(76%\)/);
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
 } finally {dom.window.close();}
});
test('leader ties show 100 percent and zero column has an undefined percentage',async()=>{
 const {dom,panel}=await loadedUI([['1','0'],['2','0']],{lootRows:[['1','10'],['2','10']]});
 try {
  for(const row of panel.querySelectorAll('tbody tr')) {
   assert.match(row.cells[6].textContent,/\(—\)/);
   assert.match(row.cells[3].textContent,/\(100%\)/);
  }
 } finally {dom.window.close();}
});

test('plundered percentages use their global leader and retain ties and zero handling',async()=>{
 const input=Array.from({length:30},(_,i)=>[String(i+1),String(5000-i*100)]);
 const loot=input.map(([id])=>[id,id==='30'?'100':id==='29'?'100':id==='1'?'50':'0']);
 const {dom,panel}=await loadedUI(input,{lootRows:loot});
 try {
  const playerOne=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[1].textContent==='Player 1');
  assert.match(playerOne.cells[4].textContent,/50 \(50%\)/);
  panel.querySelector('[data-action="next"]').click();
  for(const name of ['Player 29','Player 30']) {
   const row=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[1].textContent===name);
   assert.match(row.cells[4].textContent,/100 \(100%\)/);
  }
 } finally {dom.window.close();}
 const zero=await loadedUI([['1','10']],{lootRows:[['1','0']]});
 try {assert.match(zero.panel.querySelector('tbody tr').cells[4].textContent,/0 \(—\)/);}
 finally {zero.dom.window.close();}
});

function rankingServer(data,{clamp=false,invalidRanks=false}={}) {
 const calls=[];
 return {calls,fetch:async(url)=>{
  const u=new URL(url),type=u.searchParams.get('type'),requested=Number(u.searchParams.get('offset'));
  calls.push({type,offset:requested});
  const rows=data[type]||[],size=2;
  const offset=clamp && rows.length && requested>=rows.length ? Math.floor((rows.length-1)/size)*size : requested;
  let html=page(rows.slice(offset,offset+size),offset+size<rows.length?offset+size:'',type,offset);
  if(invalidRanks)html=html.replace(/<tr><td>\d+<\/td>/g,'<tr><td>?</td>');
  return {ok:true,url,text:async()=>html};
 }};
}
test('village records join by ID without adding players or changing resource totals',()=>{
 const rec=(id,score,date)=>({id,name:'Player '+id,score,date});
 const result=source.combine([rec('1',100,'a')],[rec('2',50,'b')],[rec('1',2204,'other day'),rec('9',999,'c')]);
 assert.deepEqual(result.map(r=>[r.id,r.total,r.villages,r.villagesDate]),[['1',100,2204,'other day'],['2',50,0,'—']]);
});
test('discovery establishes source totals, caches probes, and keeps progress separate',async()=>{
 const data={scavenge:[['1','100'],['2','90'],['3','80'],['4','70'],['5','60']],loot_res:[['1','10']],loot_vil:[['1','2204']]};
 const server=rankingServer(data),progress=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,delay:0,fetch:server.fetch,onProgress:p=>progress.push(p)});
 assert.equal(result[0].villages,2204);
 const loading=progress.filter(p=>p.phase==='load');
 assert.ok(progress.some(p=>p.phase==='discover'));
 assert.equal(loading[0].totalPages,3);assert.equal(loading[0].overallTotalPages,5);
 assert.equal(loading.at(-1).overallPages,5);assert.equal(loading.at(-1).overallTotalPages,5);
 const keys=server.calls.map(c=>c.type+':'+c.offset);assert.equal(new Set(keys).size,keys.length);
});
test('empty beyond-end and correctly clamped terminal pages establish bounded totals',async()=>{
 const data={scavenge:Array.from({length:8},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]};
 for(const clamp of [false,true]) {
  const server=rankingServer(data,{clamp}),progress=[];
  const result=await source.loadRankings({url:base,parseHTML:doc,delay:0,fetch:server.fetch,onProgress:p=>progress.push(p)});
  assert.equal(result.length,8);
  assert.equal(progress.find(p=>p.phase==='load').totalPages,4);
  assert.ok(server.calls.some(c=>c.offset===8));
 }
});
test('unproven ordinal ranks keep totals unknown until native traversal finishes',async()=>{
 const server=rankingServer({scavenge:[['1','10'],['2','9'],['3','8']],loot_res:[],loot_vil:[]},{invalidRanks:true}),progress=[];
 await source.loadRankings({url:base,parseHTML:doc,delay:0,fetch:server.fetch,onProgress:p=>progress.push(p)});
 const loading=progress.filter(p=>p.phase==='load' && p.type==='scavenge');
 assert.equal(loading[0].totalPages,null);assert.equal(loading.at(-1).totalPages,2);
});
test('failed and cancelled discovery never publishes partial records',async()=>{
 const server=rankingServer({scavenge:[['1','10'],['2','9'],['3','8']],loot_res:[],loot_vil:[]});
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,delay:0,fetch:async(url,opts)=>new URL(url).searchParams.get('offset')==='0'?server.fetch(url,opts):{ok:false,status:503}}),/503/);
 const controller=new AbortController();let calls=0;
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,delay:0,signal:controller.signal,fetch:async(url,opts)=>{calls++;if(calls===2)controller.abort();return server.fetch(url,opts);}}),/cancel|abort/i);
 assert.equal(calls,2);
});
test('plunder details show independent village record and date accessibly',async()=>{
 const {dom,panel}=await loadedUI([['1','100']],{lootRows:[['1','50']],villageRows:[['1','2204']],transformHTML:html=>html.includes('value="loot_vil" selected')?html.replace('yesterday','01.12.2026'):html});
 try {
  const cell=panel.querySelector('tbody tr').cells[4];
  assert.match(cell.textContent,/50 \(100%\) - 2,204/);
  assert.match(cell.title,/best daily|Best daily/);assert.match(cell.title,/01.12.2026/);
  assert.match(cell.getAttribute('aria-label'),/01.12.2026/);
 } finally {dom.window.close();}
});

test('ignored offsets retain forward navigation and never establish a false terminal count',async()=>{
 const progress=[];
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,delay:0,onProgress:p=>progress.push(p),fetch:async(url)=>{
  const type=new URL(url).searchParams.get('type');
  return {ok:true,url,text:async()=>type==='scavenge'?page([['1','10'],['2','9']],2,type):page([],'',type)};
 }}),/repeat/i);
 assert.equal(progress.find(p=>p.phase==='load').totalPages,null);
});
test('unsupported discovery layout falls back to native traversal without a guessed total',async()=>{
 const data={scavenge:Array.from({length:10},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]};
 const server=rankingServer(data),progress=[];let unsupported=true;
 const result=await source.loadRankings({url:base,parseHTML:doc,delay:0,onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  if(unsupported && new URL(url).searchParams.get('type')==='scavenge' && new URL(url).searchParams.get('offset')==='4') {unsupported=false;return {ok:true,url,text:async()=>'<p>No supported table at this offset</p>'};}
  return server.fetch(url,opts);
 }});
 assert.equal(result.length,10);assert.equal(progress.find(p=>p.phase==='load').totalPages,null);
});

test('known category mismatch remains fatal during structurally unsupported discovery',async()=>{
 const server=rankingServer({scavenge:Array.from({length:10},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]});
 const progress=[];
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,delay:0,onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  const u=new URL(url);
  if(u.searchParams.get('type')==='scavenge' && u.searchParams.get('offset')==='4') return {ok:true,url,text:async()=>'<select><option value="scavenge"></option><option value="loot_res" selected></option></select>'};
  return server.fetch(url,opts);
 }}),/category/i);
 assert.equal(progress.some(p=>p.phase==='load'),false);
});

test('unsupported forward navigation on an empty count probe keeps totals unknown and collection working',async()=>{
 const data={scavenge:Array.from({length:8},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]};
 const server=rankingServer(data),progress=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,delay:0,onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  const u=new URL(url),offset=Number(u.searchParams.get('offset'));
  if(u.searchParams.get('type')==='scavenge' && offset===8) {
   const html=page([],10,'scavenge',offset).replace('</table>','<tr><td colspan="5">No records at this offset</td></tr></table>');
   return {ok:true,url,text:async()=>html};
  }
  return server.fetch(url,opts);
 }});
 assert.equal(result.length,8);
 const collection=progress.filter(p=>p.phase==='load' && p.type==='scavenge');
 assert.equal(collection[0].totalPages,null);
 assert.equal(collection.at(-1).totalPages,4);
});
test('collection pagination gaps remain fatal and expose numeric context without account data',()=>{
 let failure;
 try {source.parsePage(doc(page([['1','100']],50)),base,'scavenge');} catch(error) {failure=error;}
 assert.ok(failure);
 assert.equal(failure.code,'UNSUPPORTED_RANKING_PAGINATION');
 assert.match(failure.message,/category=scavenge/);
 assert.match(failure.message,/phase=ranking-page/);
 assert.match(failure.message,/requested offset=0/);
 assert.match(failure.message,/returned offset=0/);
 assert.match(failure.message,/rows=1/);
 assert.match(failure.message,/next offset=50/);
 assert.doesNotMatch(failure.message,/village=|Player 1|https:/);
});
