/* Simple Geb — Combined daily records v0.2.0
 * Script Library review candidate. No third-party requests or automatic game actions.
 * Records may have been achieved on different dates; this is not one day's income.
 */
(function () {
    'use strict';
    const TYPES = ['scavenge', 'loot_res'];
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
    function parsePage(document, base, type) {
        if (document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box')) throw new Error('Game returned a login, verification or error page. Stop and check the game.');
        const table = document.querySelector('#in_a_day_ranking_table');
        if (!table || table.querySelectorAll('tr:first-child th').length !== 5) throw new Error('Unsupported or unavailable ranking layout.');
        const select = [...document.querySelectorAll('select')].find(el => el.querySelector('option[value="scavenge"], option[value="loot_res"]'));
        if (!select || !select.querySelector(`option[value="${type}"]`)) throw new Error(`${type === 'scavenge' ? 'Scavenging' : 'Plundering'} ranking is unavailable on this world.`);
        if (select.value !== type) throw new Error('Ranking response displays a different category.');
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
            rows.push({...player, tribe, score: parseScore(cells[3].textContent), date});
        }
        const offset = Number(new URL(base).searchParams.get('offset') || 0);
        const candidates = [];
        for (const a of document.querySelectorAll('a[href]')) {
            const u = new URL(a.getAttribute('href'), base);
            if (u.origin !== new URL(base).origin || !u.pathname.endsWith('/game.php') || u.searchParams.get('screen') !== 'ranking' || u.searchParams.get('mode') !== 'in_a_day' || u.searchParams.get('type') !== type) continue;
            const raw = u.searchParams.get('offset');
            if (raw && /^\d+$/.test(raw) && Number(raw) > offset) candidates.push(Number(raw));
        }
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        if (nextOffset !== null && nextOffset !== offset + rows.length) throw new Error('Unsupported pagination gap; no complete ranking can be produced.');
        return {rows, next: nextOffset === null ? null : gameURL(base, {screen:'ranking', mode:'in_a_day', type, offset:nextOffset})};
    }
    function combine(scavenge, loot) {
        const records = new Map();
        for (const [list, key] of [[scavenge, 'scavenge'], [loot, 'loot']]) for (const row of list) {
            const record = records.get(row.id) || {...row, scavenge:0, loot:0, scavengeDate:'—', lootDate:'—'};
            record[key] = row.score; record[key + 'Date'] = row.date;
            records.set(row.id, record);
        }
        const result = [...records.values()].map(row => {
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
        const lists = [];
        let count = 0;
        for (const type of TYPES) {
            const rows = [], players = new Set(), visited = new Set();
            let next = gameURL(url, {screen:'ranking', mode:'in_a_day', type, offset:0});
            while (next) {
                aborted(signal);
                if (visited.has(next) || visited.size >= MAX_PAGES_PER_CATEGORY) throw new Error('Repeated or excessive ranking pages.');
                visited.add(next);
                if (count) await pause(delay, signal);
                const controller = new AbortController();
                const cancel = () => controller.abort();
                if (signal) signal.addEventListener('abort', cancel, {once:true});
                const timeout = setTimeout(cancel, REQUEST_TIMEOUT_MS);
                let html;
                try {
                    const response = await fetchPage(next, {credentials:'same-origin', signal:controller.signal, redirect:'error'});
                    if (!response.ok) throw new Error(`Ranking request failed (${response.status}).`);
                    if (response.url && new URL(response.url).origin !== new URL(url).origin) throw new Error('Unexpected ranking redirect.');
                    html = await response.text();
                } finally {
                    clearTimeout(timeout);
                    if (signal) signal.removeEventListener('abort', cancel);
                }
                aborted(signal);
                const parsed = parsePage(parseHTML(html), next, type);
                for (const row of parsed.rows) {
                    if (players.has(row.id)) throw new Error('Repeated player across ranking pages; reload once the rankings settle.');
                    players.add(row.id); rows.push(row);
                }
                if (!parsed.rows.length && parsed.next) throw new Error('Empty page with more ranking pages.');
                next = parsed.next; count++;
                onProgress({type, pages:count, players:rows.length});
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
        const status=add('p','Ready. Load both full rankings to calculate totals.'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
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
                    onProgress:p=>{status.textContent=`Loading ${p.type === 'scavenge'?'scavenging':'plundering'}: ${p.pages} pages loaded; ${p.players} records in this category.`;}});
                const completed = new Date().toLocaleString();
                status.textContent=`Complete: ${rows.length} players. Loaded ${completed}. Records can change while loading; this is not an atomic snapshot.`;
                let page=0, pageSize=25;
                const viewer=window.game_data?.player;
                // Maxima must come from the complete dataset, not the visible output page.
                const maxima=rows.reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),total:Math.max(max.total,row.total)}),{scavenge:0,total:0});
                const withPercentage=(value,maximum)=>{
                    const percent=maximum === 0 ? '—' : value === maximum ? '100%' : `${Math.min(99.99,value/maximum*100).toLocaleString(undefined,{maximumFractionDigits:2})}%`;
                    return `${value.toLocaleString()} (${percent})`;
                };
                const render=()=>{
                    output.replaceChildren();
                    const pages=Math.max(1,Math.ceil(rows.length/pageSize));
                    const table=add('table',undefined,output); table.className='vis'; table.style.width='100%';
                    const head=add('thead',undefined,table), hr=add('tr',undefined,head);
                    for (const title of ['Rank','Player','Tribe','Combined total','Scavenged record','Date','Plundered record','Date']) add('th',title,hr);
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
                        add('td',withPercentage(row.scavenge,maxima.scavenge),tr).classList.add('nowrap');add('td',row.scavengeDate,tr);
                        add('td',row.loot.toLocaleString(),tr).classList.add('nowrap');add('td',row.lootDate,tr);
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
