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
