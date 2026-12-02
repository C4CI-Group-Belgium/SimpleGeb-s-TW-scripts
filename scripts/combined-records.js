/* Simple Geb — Combined daily records v0.3.1
 * Script Library review candidate. No third-party requests or automatic game actions.
 * Records may have been achieved on different dates; this is not one day's income.
 */
(function () {
    'use strict';
    const TYPES = ['scavenge', 'loot_res', 'loot_vil'];
    const CATEGORY_NAMES = {scavenge:'scavenging', loot_res:'plundered resources', loot_vil:'villages plundered'};
    const MAX_DISCOVERY_PROBES = 30;
    const MAX_PAGES_PER_CATEGORY = 10000;
    const REQUEST_TIMEOUT_MS = 20000;
    function parseScore(value) {
        const text = value.trim();
        if (!/^(?:\d+|\d{1,3}(?:([.,\s\u00a0\u202f])\d{3})+)$/.test(text)) throw new Error('Invalid resource score.');
        const n = Number(text.replace(/[.,\s\u00a0\u202f]/g, ''));
        if (!Number.isSafeInteger(n) || n < 0) throw new Error('Resource score is outside the supported range.');
        return n;
    }
    function gameURL(base, values) {
        const current = new URL(base);
        const url = new URL('game.php', current);
        for (const key of ['village', 't']) if (current.searchParams.has(key)) url.searchParams.set(key, current.searchParams.get(key));
        for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
        return url.href;
    }
    function safeLink(anchor, base, screen) {
        if (!anchor) return null;
        const url = new URL(anchor.getAttribute('href'), base);
        if (url.origin !== new URL(base).origin || !url.pathname.endsWith('/game.php') || url.searchParams.get('screen') !== screen || !/^\d+$/.test(url.searchParams.get('id') || '')) throw new Error('Unexpected ranking link.');
        const classes = screen === 'info_player' ? [...anchor.classList].filter(name => /^(?:cosmetic-name|cosmetic-name-animated|cosmetic-name-(?:pink|green|turquoise|blue|red|purple|brown))$/.test(name)) : [];
        return {id: url.searchParams.get('id'), name: anchor.textContent.trim(), classes, href: gameURL(base, {screen, id: url.searchParams.get('id')})};
    }
    function parsePage(document, base, type, probe = false) {
        if (document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box')) throw new Error('Game returned a login, verification or error page. Stop and check the game.');
        const select = [...document.querySelectorAll('select')].find(el => el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
        // Observable category failures must stay fatal even when a probe has no table.
        if (select && !select.querySelector(`option[value="${type}"]`)) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        if (select && select.value !== type) throw new Error('Ranking response displays a different category.');
        const table = document.querySelector('#in_a_day_ranking_table');
        if (!table || table.querySelectorAll('tr:first-child th').length !== 5) {
            const error=new Error('Unsupported or unavailable ranking layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        if (!select) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        const rows = [];
        for (const tr of table.querySelectorAll('tr')) {
            if (tr.querySelector('th')) continue;
            const cells = [...tr.children];
            // Some worlds display a single informational row for an empty ranking.
            if (cells.length === 1 && cells[0].hasAttribute('colspan')) continue;
            if (cells.length !== 5) throw new Error('Unsupported ranking row.');
            const player = safeLink(cells[1].querySelector('a[href]'), base, 'info_player');
            if (!player || !player.name) throw new Error('Missing ranking player.');
            const tribe = safeLink(cells[2].querySelector('a[href]'), base, 'info_ally');
            const date = cells[4].textContent.trim();
            if (!date) throw new Error('Missing record date.');
            const rankText=cells[0].textContent.trim();
            const sourceRank=/^\d+$/.test(rankText) && Number.isSafeInteger(Number(rankText)) ? Number(rankText) : null;
            rows.push({...player, tribe, score: parseScore(cells[3].textContent), date, sourceRank});
        }
        const offset = Number(new URL(base).searchParams.get('offset') || 0);
        const ordinal = rows.length > 0 && rows.every((row,i)=>row.sourceRank !== null && row.sourceRank === rows[0].sourceRank+i) && rows[0].sourceRank > 0;
        const actualOffset = ordinal ? rows[0].sourceRank-1 : null;
        const navigationOffset = probe && actualOffset !== null ? actualOffset : offset;
        const candidates = [];
        for (const a of document.querySelectorAll('a[href]')) {
            const u = new URL(a.getAttribute('href'), base);
            if (u.origin !== new URL(base).origin || !u.pathname.endsWith('/game.php') || u.searchParams.get('screen') !== 'ranking' || u.searchParams.get('mode') !== 'in_a_day' || u.searchParams.get('type') !== type) continue;
            const raw = u.searchParams.get('offset');
            if (raw && /^\d+$/.test(raw) && Number(raw) > navigationOffset) candidates.push(Number(raw));
        }
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        if (nextOffset !== null && nextOffset !== navigationOffset + rows.length) {
            const error=new Error(`Unsupported pagination gap [category=${type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}; returned offset=${actualOffset === null ? 'unknown' : actualOffset}; rows=${rows.length}; next offset=${nextOffset}]; no complete ranking can be produced.`);
            error.code='UNSUPPORTED_RANKING_PAGINATION';throw error;
        }
        return {rows, ordinal, actualOffset, next: nextOffset === null ? null : gameURL(base, {screen:'ranking', mode:'in_a_day', type, offset:nextOffset})};
    }
    function combine(scavenge, loot, villages = []) {
        const records = new Map();
        for (const [list, key] of [[scavenge, 'scavenge'], [loot, 'loot']]) for (const row of list) {
            const record = records.get(row.id) || {...row, scavenge:0, loot:0, scavengeDate:'—', lootDate:'—'};
            record[key] = row.score; record[key + 'Date'] = row.date;
            records.set(row.id, record);
        }
        const villageRecords = new Map(villages.map(row=>[row.id,row]));
        const result = [...records.values()].map(row => {
            const village = villageRecords.get(row.id);
            row.villages = village ? village.score : 0;
            row.villagesDate = village ? village.date : '—';
            const total = row.scavenge + row.loot;
            if (!Number.isSafeInteger(total)) throw new Error('Combined total exceeds the supported range.');
            return {...row, total};
        }).sort((a,b) => b.total - a.total || a.id.localeCompare(b.id, 'en', {numeric:true}));
        result.forEach((row,i) => { row.rank = i && row.total === result[i-1].total ? result[i-1].rank : i+1; });
        return result;
    }
    function aborted(signal) { if (signal && signal.aborted) throw new Error('Loading cancelled.'); }
    function pause(ms, signal) {
        return new Promise((resolve,reject) => {
            aborted(signal);
            const finish = () => { if (signal) signal.removeEventListener('abort', cancel); resolve(); };
            const timer = setTimeout(finish, ms);
            const cancel = () => { clearTimeout(timer); reject(new Error('Loading cancelled.')); };
            if (signal) signal.addEventListener('abort', cancel, {once:true});
        });
    }
    async function loadRankings(options) {
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, delay = 300} = options;
        let requests=0, overallPages=0;
        const states=TYPES.map(type=>({type,cache:new Map(),total:null,probes:0}));
        const overallTotal=()=>states.every(state=>state.total !== null) ? states.reduce((sum,state)=>sum+state.total,0) : null;
        const emit=(state,phase,pages=0,players=0)=>onProgress({phase,type:state.type,pages,totalPages:state.total,overallPages,overallTotalPages:overallTotal(),players,requests});
        const pageURL=(type,offset)=>gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset});
        // Every probe and collection request shares the same spacing, timeout and cancellation.
        async function request(state,offset,probe=false) {
            aborted(signal);
            if(state.cache.has(offset)) return state.cache.get(offset);
            if(requests) await pause(delay,signal);
            aborted(signal);
            const controller=new AbortController(),cancel=()=>controller.abort();
            if(signal) signal.addEventListener('abort',cancel,{once:true});
            const timeout=setTimeout(cancel,REQUEST_TIMEOUT_MS);
            const next=pageURL(state.type,offset);
            let html;
            try {
                requests++;
                const response=await fetchPage(next,{credentials:'same-origin',signal:controller.signal,redirect:'error'});
                if(!response.ok) throw new Error(`Ranking request failed (${response.status}).`);
                if(response.url && new URL(response.url).origin !== new URL(url).origin) throw new Error('Unexpected ranking redirect.');
                html=await response.text();
            } finally {
                clearTimeout(timeout);
                if(signal) signal.removeEventListener('abort',cancel);
            }
            aborted(signal);
            let parsed;
            try {parsed=parsePage(parseHTML(html),next,state.type,probe);}
            catch(error) {
                // Optional count probes may encounter unsupported navigation beyond the real list.
                // Keep the denominator unknown; ordinary collection errors remain fatal.
                if(probe && ['UNSUPPORTED_RANKING_LAYOUT','UNSUPPORTED_RANKING_PAGINATION'].includes(error.code)) return {unsupported:true};
                throw error;
            }
            // Never cache a clamped/ignored-offset response under the requested offset.
            if(!probe || parsed.ordinal && parsed.actualOffset === offset) state.cache.set(offset,parsed);
            return parsed;
        }
        async function discover(state) {
            emit(state,'discover');
            const first=await request(state,0);
            if(!first.next) {state.total=1;emit(state,'discover');return;}
            const size=first.rows.length;
            if(!size || !first.ordinal || first.actualOffset !== 0 || Number(new URL(first.next).searchParams.get('offset')) !== size) return;
            let lower=0,upper=null,index=1;
            async function probe(page) {
                if(state.probes>=MAX_DISCOVERY_PROBES) return null;
                state.probes++;emit(state,'discover');
                const parsed=await request(state,page*size,true);
                if(parsed.unsupported) return {unknown:true};
                if(!parsed.rows.length) return parsed.next ? {unknown:true} : {empty:true};
                if(!parsed.ordinal || parsed.rows.length>size) return {unknown:true};
                if(parsed.actualOffset === page*size) {
                    if(!parsed.next) return {terminal:page+1};
                    if(parsed.rows.length !== size) return {unknown:true};
                    return {present:true};
                }
                // A terminal clamp is useful only after confirming that page directly.
                if(parsed.actualOffset<page*size && parsed.actualOffset%size===0 && !parsed.next) {
                    if(state.probes>=MAX_DISCOVERY_PROBES) return {unknown:true};
                    state.probes++;
                    const verified=await request(state,parsed.actualOffset,true);
                    if(!verified.unsupported && verified.ordinal && verified.actualOffset===parsed.actualOffset && !verified.next && verified.rows.length===parsed.rows.length && verified.rows.every((row,i)=>row.id===parsed.rows[i].id)) return {terminal:parsed.actualOffset/size+1};
                }
                return {unknown:true};
            }
            while(state.probes<MAX_DISCOVERY_PROBES) {
                const found=await probe(index);
                if(!found || found.unknown) return;
                if(found.terminal) {state.total=found.terminal;return;}
                if(found.empty) {upper=index;break;}
                lower=index;
                if(index===MAX_PAGES_PER_CATEGORY-1) return;
                index=Math.min(index*2,MAX_PAGES_PER_CATEGORY-1);
            }
            while(upper !== null && upper-lower>1 && state.probes<MAX_DISCOVERY_PROBES) {
                const middle=Math.floor((lower+upper)/2),found=await probe(middle);
                if(!found || found.unknown) return;
                if(found.terminal) {state.total=found.terminal;return;}
                if(found.empty) upper=middle;else lower=middle;
            }
            if(upper !== null && upper-lower===1) state.total=upper;
        }
        // Discover all three denominators before collection so overall progress is meaningful.
        for(const state of states) await discover(state);
        const lists=[];
        for(const state of states) {
            const rows=[],players=new Set(),visited=new Set();
            let next=pageURL(state.type,0),pages=0;
            while(next) {
                aborted(signal);
                if(visited.has(next) || visited.size>=MAX_PAGES_PER_CATEGORY) throw new Error('Repeated or excessive ranking pages.');
                visited.add(next);
                const offset=Number(new URL(next).searchParams.get('offset'));
                const parsed=await request(state,offset);
                for(const row of parsed.rows) {
                    if(players.has(row.id)) throw new Error('Repeated player across ranking pages; reload once the rankings settle.');
                    players.add(row.id);rows.push(row);
                }
                if(!parsed.rows.length && parsed.next) throw new Error('Empty page with more ranking pages.');
                next=parsed.next;pages++;overallPages++;
                // Follow native navigation even when the discovered boundary has changed.
                if(!next) state.total=pages;
                else if(state.total !== null && pages>=state.total) state.total=null;
                emit(state,'load',pages,rows.length);
            }
            lists.push(rows);
        }
        return combine(...lists);
    }
    function mount(window) {
        const document = window.document;
        const existing = document.getElementById('sg-combined-records');
        if (existing) { existing.scrollIntoView?.(); return; }
        const panel = document.createElement('section'); panel.id = 'sg-combined-records'; panel.className = 'vis';
        panel.style.cssText = 'padding:12px;margin:12px 0;overflow-x:auto;';
        const add = (tag,text,parent=panel) => { const el=document.createElement(tag); if (text !== undefined) el.textContent=text; if (tag === 'td') el.className='lit-item'; parent.append(el); return el; };
        add('h2','Combined daily records');
        add('p','Best scavenging day + best plundering day. These records may be from different dates. Only players with at least one listed record are included.');
        const status=add('p','Ready. Load all three full rankings to calculate totals and village records.'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
        const load=add('button','Load rankings'); load.dataset.action='load'; load.type='button';
        const cancel=add('button','Cancel'); cancel.dataset.action='cancel'; cancel.type='button'; cancel.disabled=true;
        const close=add('button','Close'); close.dataset.action='close'; close.type='button';
        const output=add('div'); let controller=null;
        const stop=()=>controller?.abort(); cancel.onclick=stop; close.onclick=()=>{stop();panel.remove();};
        load.onclick=async()=>{
            output.replaceChildren(); load.disabled=true; cancel.disabled=false; controller=new AbortController();
            try {
                const current=new URL(window.location.href);
                if (current.pathname !== '/game.php' || current.searchParams.get('screen') !== 'ranking' || current.searchParams.get('mode') !== 'in_a_day') throw new Error('Open Rankings → In a day before running this script.');
                const rows=await loadRankings({url:current.href, fetch:window.fetch.bind(window), parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'), signal:controller.signal,
                    onProgress:p=>{
                        if(p.phase === 'discover') status.textContent=`Discovering page totals: ${CATEGORY_NAMES[p.type]}; ${p.requests} requests made.`;
                        else status.textContent=`Loading ${CATEGORY_NAMES[p.type]}: ${p.pages} of ${p.totalPages === null ? 'unknown' : p.totalPages} pages; overall ${p.overallPages} of ${p.overallTotalPages === null ? 'unknown' : p.overallTotalPages} pages; ${p.players} records in this category.`;
                    }});
                const completed = new Date().toLocaleString();
                status.textContent=`Complete: ${rows.length} players. Loaded ${completed}. Records can change while loading; this is not an atomic snapshot.`;
                let page=0, pageSize=25;
                const viewer=window.game_data?.player;
                // Maxima must come from the complete dataset, not the visible output page.
                const maxima=rows.reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
                const withPercentage=(value,maximum)=>{
                    const percent=maximum === 0 ? '—' : value === maximum ? '100%' : `${Math.min(99.99,value/maximum*100).toLocaleString(undefined,{maximumFractionDigits:2})}%`;
                    return `${value.toLocaleString()} (${percent})`;
                };
                const render=()=>{
                    output.replaceChildren();
                    const pages=Math.max(1,Math.ceil(rows.length/pageSize));
                    const table=add('table',undefined,output); table.className='vis'; table.style.width='100%';
                    const head=add('thead',undefined,table), hr=add('tr',undefined,head);
                    for (const title of ['Rank','Player','Tribe','Combined total','Plundered record','Date','Scavenged record','Date']) add('th',title,hr);
                    const body=add('tbody',undefined,table);
                    const link=(cell,record)=>{
                        cell.classList.add('nowrap');
                        if(record?.href){const a=add('a',record.name,cell);a.href=record.href;a.classList.add(...(record.classes || []));}
                        else cell.textContent='—';
                    };
                    for(const row of rows.slice(page*pageSize,(page+1)*pageSize)) {
                        const tr=add('tr',undefined,body);
                        if(viewer && row.id === String(viewer.id)) {tr.className='lit';tr.title='Your player';}
                        else if(viewer?.ally && String(viewer.ally) !== '0' && row.tribe?.id === String(viewer.ally)) {tr.className='lit2';tr.title='Your tribe';}
                        add('td',String(row.rank),tr); link(add('td',undefined,tr),row); link(add('td',undefined,tr),row.tribe);
                        const total=add('td',undefined,tr);total.classList.add('nowrap');add('strong',withPercentage(row.total,maxima.total),total);
                        const plunder=add('td',undefined,tr);plunder.classList.add('nowrap');
                        const villageDetail=`Best daily villages plundered record: ${row.villages.toLocaleString()}; date: ${row.villagesDate}. This record may be from a different day than the resource record.`;
                        add('span',withPercentage(row.loot,maxima.loot)+' - ',plunder);
                        const villageCount=add('span',row.villages.toLocaleString(),plunder);villageCount.title=villageDetail;
                        plunder.title=villageDetail;plunder.setAttribute('aria-label',`${withPercentage(row.loot,maxima.loot)}. ${villageDetail}`);add('td',row.lootDate,tr);
                        add('td',withPercentage(row.scavenge,maxima.scavenge),tr).classList.add('nowrap');add('td',row.scavengeDate,tr);
                    }
                    const controls=add('div',undefined,output);
                    const prev=add('button','Previous',controls);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>{page--;render();};
                    add('span',` Page ${page+1} of ${pages} `,controls);
                    const next=add('button','Next',controls);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>{page++;render();};
                    const sizeLabel=add('label',' Players per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';
                    for(const count of [25,50,100,250]) {const option=add('option',String(count),size);option.value=String(count);}
                    size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;page=0;render();}};
                    const jump=add('form',undefined,controls);jump.style.display='inline-block';
                    const jumpLabel=add('label',' Go to page ',jump),input=add('input',undefined,jumpLabel);
                    input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.style.width='5em';
                    const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
                    const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
                    const navigate=()=>{
                        const value=Number(input.value);
                        if(!input.value.trim() || !Number.isInteger(value) || value<1 || value>pages) {error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}
                        page=value-1;render();
                    };
                    // Validate ourselves so invalid values receive an inline explanation in every browser.
                    jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();navigate();};
                }; render();
            } catch(error) { status.textContent=`No ranking produced: ${error.message}`; }
            finally { load.disabled=false;cancel.disabled=true;controller=null; }
        };
        (document.getElementById('content_value') || document.body).prepend(panel);
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = {parseScore, gameURL, parsePage, combine, loadRankings, mount};
    else mount(window);
}());
