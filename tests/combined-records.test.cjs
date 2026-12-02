const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const source = fs.existsSync('scripts/combined-records.js') ? require('../scripts/combined-records.js') : {};
const base = 'https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day&type=scavenge';
function doc(html) { return new JSDOM(html).window.document; }
function page(rows, next = '', type = 'scavenge') {
 return `<select name="type"><option value="scavenge" ${type === 'scavenge' ? 'selected' : ''}></option><option value="loot_res" ${type === 'loot_res' ? 'selected' : ''}></option></select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${rows.map(([id,n])=>`<tr><td>1</td><td><a href="?screen=info_player&id=${id}">Player ${id}</a></td><td><a href="?screen=info_ally&id=5">Tribe</a></td><td>${n}</td><td>yesterday</td></tr>`).join('')}</table>${next ? `<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${next}">next</a>`:''}`;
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
 return {ok:true,url, text:async()=>type==='scavenge' ? (offset==='1'?page([['2','80']]):page([['1','100']],1)) : page([['2','30']],'','loot_res')};
 }});
 assert.equal(urls.length,3); assert.ok(urls.every(u=>new URL(u).host==='en999.tribalwars.net'));
 assert.deepEqual(result.map(r=>[r.id,r.total]),[['2',110],['1',100]]);
});
test('rejects repeated pages, unavailable scavenging, and failed requests',async()=>{
 const opts={url:base,parseHTML:doc,delay:0};
 await assert.rejects(source.loadRankings({...opts,fetch:async(url)=>({ok:true,url,text:async()=>page([['1','100']],1)})}),/repeat|duplicate/i);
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
 await new Promise(resolve=>setTimeout(resolve,700));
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

async function loadedUI(rows, {lootRows=rows, player, transformHTML=html=>html}={}) {
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'});
 if(player) dom.window.game_data={player};
 let requests=0;
 dom.window.fetch=async(url)=>{
  requests++; const type=new URL(url).searchParams.get('type');
  return {ok:true,url,text:async()=>transformHTML(page(type==='scavenge'?rows:lootRows,'',type))};
 };
 dom.window.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=dom.window.document.getElementById('sg-combined-records');
 panel.querySelector('[data-action="load"]').click();
 const deadline=Date.now()+2000;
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
  assert.deepEqual([...panel.querySelectorAll('thead th')].map(th=>th.textContent),['Rank','Player','Tribe','Combined total','Scavenged record','Date','Plundered record','Date']);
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
  assert.equal(requests(),2);
 } finally {dom.window.close();}
});
test('scavenged and total percentages use global column leaders across output pages',async()=>{
 const input=Array.from({length:30},(_,i)=>[String(i+1),String(100-i)]);
 const loot=input.map(([id])=>[id,id==='30'?'10000':'0']);
 const {dom,panel}=await loadedUI(input,{lootRows:loot});
 try {
  let first=panel.querySelector('tbody tr');
  assert.match(first.cells[4].textContent,/\(71%\)/);
  assert.match(first.cells[3].textContent,/\(100%\)/);
  const playerOne=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[1].textContent==='Player 1');
  assert.match(playerOne.cells[4].textContent,/\(100%\)/);
  assert.match(playerOne.cells[3].textContent,/\(0\.99%\)/);
  panel.querySelector('[data-action="next"]').click();
  first=panel.querySelector('tbody tr');
  assert.match(first.cells[4].textContent,/\(76%\)/);
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
 } finally {dom.window.close();}
});
test('leader ties show 100 percent and zero column has an undefined percentage',async()=>{
 const {dom,panel}=await loadedUI([['1','0'],['2','0']],{lootRows:[['1','10'],['2','10']]});
 try {
  for(const row of panel.querySelectorAll('tbody tr')) {
   assert.match(row.cells[4].textContent,/\(—\)/);
   assert.match(row.cells[3].textContent,/\(100%\)/);
  }
 } finally {dom.window.close();}
});
