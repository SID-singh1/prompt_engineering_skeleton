/**
 * Prompt Memory dashboard: your own numbers, History and saved prompts.
 *
 * Everything shown is counted from the signed-in account. Someone who is only
 * looking around gets sample data made in this file, labelled as a sample.
 */

const API_BASE = import.meta.env?.VITE_API_URL || (
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:8000'
        : (localStorage.getItem('pm_api_url') || 'https://siddhm11-prompt-engine.hf.space')
);

const token = localStorage.getItem('pm_token');
const isSample = !token && localStorage.getItem('pm_guest_mode') === 'true';
if (!token && !isSample) window.location.replace('/login');

const $ = (id) => document.getElementById(id);
const state = { days: 30, data: null, prompts: [], open: new Set() };

/* ── Small helpers ───────────────────────────────────────────── */
const numberFormat = new Intl.NumberFormat();
const fmt = (n) => numberFormat.format(Math.round(n || 0));

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]
    ));
}

function minutesLabel(minutes) {
    const total = Math.round(minutes || 0);
    if (total < 60) return `${total}<small>min</small>`;
    const hours = Math.floor(total / 60);
    const rest = total % 60;
    return `${hours}<small>h</small> ${rest}<small>min</small>`;
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
function timeAgo(iso) {
    if (!iso) return '';
    const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
    const steps = [[60, 'second'], [60, 'minute'], [24, 'hour'], [7, 'day'], [4.35, 'week'], [12, 'month'], [Infinity, 'year']];
    let value = seconds;
    for (const [size, unit] of steps) {
        if (Math.abs(value) < size) return relative.format(Math.round(value), unit);
        value /= size;
    }
    return '';
}

function dayLabel(isoDate, options = { weekday: 'short', day: 'numeric', month: 'short' }) {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString(undefined, options);
}

const STYLE_NAMES = { deep: 'Standard', quick: 'Shorter', concise: 'Shorter', shorter: 'Shorter', detailed: 'More detail', creative: 'Open-ended', open: 'Open-ended' };
const styleName = (mode) => STYLE_NAMES[mode] || (mode ? mode[0].toUpperCase() + mode.slice(1) : 'Standard');

function toast(message, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = message;
    $('toasts').appendChild(el);
    setTimeout(() => el.classList.add('is-out'), 2600);
    setTimeout(() => el.remove(), 3000);
}

function countTo(el, target, { decimals = 0, duration = 700 } = {}) {
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (v) => { el.textContent = decimals ? v.toFixed(decimals) : fmt(v); };
    if (reduce || !target) { show(target || 0); return; }
    const start = performance.now();
    const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        show(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

function confirmDialog(title, text, okLabel = 'Delete') {
    const dialog = $('confirm');
    $('c-title').textContent = title;
    $('c-text').textContent = text;
    $('c-ok').textContent = okLabel;
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return new Promise((resolve) => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    });
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        toast('Copied');
    } catch {
        toast('Could not copy. Select the text instead.', 'bad');
    }
}

/* ── Session ─────────────────────────────────────────────────── */
function signOut(reason) {
    ['pm_token', 'pm_guest_mode', 'pm_email', 'pm_user_id'].forEach((key) => localStorage.removeItem(key));
    window.location.href = reason ? `/login?reason=${reason}` : '/login';
}

async function api(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            Authorization: `Bearer ${token}`,
            ...options.headers,
        },
    });
    if (response.status === 401) {
        signOut('expired');
        throw new Error('Signed out');
    }
    if (!response.ok) throw new Error(`The server answered ${response.status}`);
    return response.json();
}

function needsAccount() {
    if (!isSample) return false;
    toast('This is sample data. Sign in to do that.');
    return true;
}

/* ── Sample data (only for "look around" mode) ───────────────── */
function sampleData(days) {
    const pairs = [
        ['ChatGPT', 'hw do i sort a list of dicts by a key in python, some dont have the key', 'Show me how to sort a list of dictionaries in Python by a specific key, handling cases where some dictionaries might not have that key. Provide a robust solution that avoids KeyError, explain the choice between a default value and filtering, and include a short code example.', true],
        ['Claude', 'email to alex, move checkin from tue to thu, keep it short', 'Write a friendly email to my teammate Alex asking to move our project check-in from Tuesday to Thursday. Keep it under 100 words, and do not invent a reason for the change.', true],
        ['Gemini', 'postgres vs mongo for a small saas?? which one', 'Compare PostgreSQL and MongoDB for a small SaaS product built by a small team. Cover data modelling, scaling, hosting cost and developer experience, then recommend one and state the assumptions behind the recommendation.', false],
        ['Perplexity', 'latest research on sleep and memory, sources pls', 'Summarise recent peer-reviewed research on how sleep affects memory consolidation. Cite each source with a link, note the study type and sample size, and separate well-established findings from early results.', true],
        ['ChatGPT', 'explain this regex', 'Explain what this regular expression matches, part by part. Give two strings that match and two that do not, and point out any edge cases it handles badly.', true],
        ['Claude', 'make this paragraph sound less robotic', 'Rewrite the paragraph below so it reads naturally, as if a person wrote it. Keep every fact and the original meaning, vary the sentence length, and do not add new claims.', false],
    ];
    const pattern = [0, 2, 1, 3, 0, 0, 4, 2, 5, 1, 0, 3, 2, 6, 0, 1, 4, 3, 0, 2, 5, 1, 0, 0, 3, 4, 2, 6, 1, 3];
    const today = new Date();
    const daily = [];
    for (let d = days - 1; d >= 0; d -= 1) {
        const date = new Date(today);
        date.setDate(today.getDate() - d);
        const count = pattern[(days - 1 - d) % pattern.length];
        daily.push({ date: date.toISOString().slice(0, 10), count, used: Math.round(count * 0.7) });
    }
    const rewrites = daily.reduce((sum, day) => sum + day.count, 0);
    const used = daily.reduce((sum, day) => sum + day.used, 0);
    const recent = pairs.map(([platform, original, enhanced, kept], i) => ({
        id: `sample-${i}`, original, enhanced, platform, mode: i === 4 ? 'quick' : 'deep', input_method: 'text',
        latency: 1.2 + i * 0.15, used: kept, evaluation: null,
        timestamp: new Date(Date.now() - (i * 7 + 1) * 3600e3).toISOString(),
    }));
    const wordsSaved = used * 34;
    return {
        is_sample: true,
        totals: { rewrites: rewrites + 61, used: used + 44, saved_prompts: 5 },
        window: {
            days, rewrites, used, use_rate: rewrites ? used / rewrites : null,
            days_active: daily.filter((day) => day.count).length,
            words_typed: rewrites * 11, words_received: rewrites * 45, words_saved: wordsSaved,
            typing_minutes_saved: wordsSaved / 40, voice_rewrites: Math.round(rewrites * 0.08),
            avg_latency_seconds: 1.6, truncated: false,
        },
        assumptions: { typing_words_per_minute: 40 },
        platforms: { ChatGPT: Math.round(rewrites * 0.46), Claude: Math.round(rewrites * 0.3), Gemini: Math.round(rewrites * 0.15), Perplexity: Math.round(rewrites * 0.09) },
        modes: { deep: Math.round(rewrites * 0.72), quick: Math.round(rewrites * 0.18), creative: Math.round(rewrites * 0.1) },
        daily_activity: daily,
        recent_enhancements: recent,
    };
}

const SAMPLE_PROMPTS = [
    { id: 's1', title: 'Code review template', content: 'Review this diff like a senior engineer: correctness first, then readability, then tests. List problems in order of severity and suggest a fix for each.', tags: ['code', 'review'], created_at: new Date(Date.now() - 6 * 864e5).toISOString() },
    { id: 's2', title: 'Bug report triage', content: 'Turn this report into steps to reproduce, the expected result, the actual result, and the most likely cause. Ask me for anything that is missing.', tags: ['support'], created_at: new Date(Date.now() - 11 * 864e5).toISOString() },
    { id: 's3', title: 'Weekly update', content: 'Summarise the notes below for the team in five bullets: what shipped, what slipped, risks, decisions needed, and next week.', tags: ['writing'], created_at: new Date(Date.now() - 19 * 864e5).toISOString() },
    { id: 's4', title: 'About our API', content: 'Our API returns ISO 8601 dates in UTC. Pagination is cursor based, and every list endpoint takes a limit of up to 100. Errors use RFC 7807.', tags: ['context'], created_at: new Date(Date.now() - 27 * 864e5).toISOString() },
];

/* An older server sends a different shape, and sample data to accounts with
   no rewrites. Read what is real from it and leave the rest unknown. */
function normalize(data, days) {
    if (data.window) return data;
    const real = !data.is_demo;
    const recent = real ? (data.recent_enhancements || []) : [];
    const daily = real ? (data.daily_activity || []).map((d) => ({ date: d.date, count: d.count || 0, used: 0 })) : [];
    const words = (text) => String(text || '').trim().split(/\s+/).filter(Boolean).length;
    const total = real ? (data.metrics?.total_enhancements || 0) : 0;
    return {
        legacy: true,
        totals: { rewrites: total, used: null, saved_prompts: data.metrics?.saved_prompts_count && real ? data.metrics.saved_prompts_count : 0 },
        window: {
            days, rewrites: daily.reduce((sum, d) => sum + d.count, 0) || total, used: null, use_rate: null,
            days_active: daily.filter((d) => d.count).length,
            words_typed: recent.reduce((sum, r) => sum + words(r.original), 0),
            words_received: recent.reduce((sum, r) => sum + words(r.enhanced), 0),
            sampled: recent.length, words_saved: null, typing_minutes_saved: null, voice_rewrites: null,
            avg_latency_seconds: real ? data.metrics?.avg_latency_seconds : null,
        },
        assumptions: { typing_words_per_minute: 40 },
        platforms: real ? (data.platforms || {}) : {},
        modes: real ? (data.modes || {}) : {},
        daily_activity: daily,
        recent_enhancements: recent.map((r) => ({ ...r, used: null, evaluation: null })),
    };
}

/* ── Loading ─────────────────────────────────────────────────── */
async function loadAnalytics() {
    document.body.classList.add('is-loading');
    try {
        state.data = isSample
            ? sampleData(state.days)
            : normalize(await api(`/api/user/analytics?days=${state.days}`), state.days);
        renderOverview();
        renderHistory();
    } catch (error) {
        if (error.message !== 'Signed out') showBanner(`We could not load your numbers. ${error.message}.`, 'bad', 'Try again', loadAnalytics);
    } finally {
        document.body.classList.remove('is-loading');
    }
}

async function loadLibrary() {
    try {
        state.prompts = isSample ? SAMPLE_PROMPTS : (await api('/saved-prompts')).prompts || [];
        renderLibrary();
    } catch (error) {
        if (error.message !== 'Signed out') $('library').innerHTML = `<p class="none">We could not load your library. ${escapeHtml(error.message)}.</p>`;
    }
}

async function loadUsage() {
    if (isSample) {
        $('acct-usage').textContent = 'Sample account';
        return;
    }
    try {
        const usage = await api('/enhance/usage');
        const text = `${usage.count} of ${usage.limit} rewrites used today`;
        $('acct-usage').textContent = text;
        $('acct-usage-bar').style.width = `${Math.min(100, (usage.count / Math.max(1, usage.limit)) * 100)}%`;
        const chip = $('usage-chip');
        chip.textContent = `${usage.count}/${usage.limit} today`;
        chip.classList.remove('hidden');
    } catch {
        $('acct-usage').textContent = 'Not available right now';
    }
}

function showBanner(text, kind = '', actionLabel = '', action = null) {
    const banner = $('banner');
    banner.className = `banner ${kind}`;
    banner.innerHTML = `<span>${escapeHtml(text)}</span>`;
    if (actionLabel) {
        const button = document.createElement(typeof action === 'string' ? 'a' : 'button');
        button.textContent = actionLabel;
        if (typeof action === 'string') button.href = action;
        else button.addEventListener('click', () => { banner.classList.add('hidden'); action(); });
        banner.appendChild(button);
    }
}

/* ── Overview ────────────────────────────────────────────────── */
function renderOverview() {
    const { totals, window: win, assumptions, platforms, modes, daily_activity: daily, recent_enhancements: recent, legacy } = state.data;
    $('range-label').textContent = win.days;

    const nothingYet = !totals.rewrites && !win.rewrites;
    $('empty-overview').classList.toggle('hidden', !nothingYet);
    $('overview-body').classList.toggle('hidden', nothingYet);
    $('n-history').textContent = recent.length || '';
    if (nothingYet) return;

    // Tiles
    countTo($('t-rewrites'), win.rewrites);
    $('t-rewrites-sub').textContent = `${fmt(totals.rewrites)} all time`;

    const unknown = win.use_rate === null || win.use_rate === undefined;
    if (unknown) {
        $('t-kept').textContent = '—';
        $('t-kept-unit').textContent = '';
        $('t-kept-bar').style.width = '0%';
        $('t-kept-sub').textContent = legacy ? 'Shown once the server is updated' : 'No rewrites in this period';
    } else {
        const pct = Math.round(win.use_rate * 100);
        countTo($('t-kept'), pct);
        $('t-kept-unit').textContent = '%';
        requestAnimationFrame(() => { $('t-kept-bar').style.width = `${pct}%`; });
        $('t-kept-sub').textContent = `${fmt(win.used)} of ${fmt(win.rewrites)} went into the chat box`;
    }

    $('wpm').textContent = assumptions?.typing_words_per_minute || 40;
    if (win.typing_minutes_saved === null || win.typing_minutes_saved === undefined) {
        $('t-time').innerHTML = '—';
        $('t-time-sub').textContent = 'Shown once the server is updated';
    } else {
        $('t-time').innerHTML = minutesLabel(win.typing_minutes_saved);
        $('t-time-sub').textContent = `About ${fmt(win.words_saved)} words you did not have to type`;
    }
    countTo($('t-saved'), totals.saved_prompts);

    renderChart(daily);

    // What a rewrite adds
    const basis = win.sampled ?? win.rewrites;
    const typed = basis ? win.words_typed / basis : 0;
    const got = basis ? win.words_received / basis : 0;
    const longest = Math.max(typed, got, 1);
    $('adds-in-n').textContent = fmt(typed);
    $('adds-out-n').textContent = fmt(got);
    requestAnimationFrame(() => {
        $('adds-in').style.width = `${(typed / longest) * 100}%`;
        $('adds-out').style.width = `${(got / longest) * 100}%`;
    });
    $('adds-note').textContent = typed >= 1 && got > typed
        ? `A rewrite is about ${(got / typed).toFixed(1)}× the length of your draft. The extra words are the context, constraints and format you would otherwise type yourself.`
        : 'Appears after your first few rewrites.';

    renderBars('bars-platforms', platforms, (name) => name);
    renderBars('bars-modes', modes, styleName);

    $('f-days').textContent = `${win.days_active} of ${win.days}`;
    $('f-latency').textContent = win.avg_latency_seconds ? `${Number(win.avg_latency_seconds).toFixed(1)} s` : '—';
    $('f-voice').textContent = win.voice_rewrites === null || win.voice_rewrites === undefined ? '—' : fmt(win.voice_rewrites);
    $('f-all').textContent = fmt(totals.rewrites);

    $('latest').innerHTML = recent.slice(0, 4).map(rowHtml).join('') || '<p class="none">Nothing in this period.</p>';
}

function renderChart(daily) {
    const chart = $('chart');
    const max = Math.max(1, ...daily.map((d) => d.count));
    chart.innerHTML = daily.map((d, i) => {
        const total = (d.count / max) * 100;
        const kept = d.count ? (d.used / d.count) * 100 : 0;
        return `<button class="col" type="button" data-i="${i}" style="--h:${total}%;--k:${kept}%;--n:${i}" aria-label="${escapeHtml(dayLabel(d.date))}: ${d.count} rewrites, ${d.used} kept"><i></i></button>`;
    }).join('');
    const pick = [0, Math.floor((daily.length - 1) / 2), daily.length - 1];
    $('chart-axis').innerHTML = pick.map((i) => `<span>${escapeHtml(dayLabel(daily[i].date, { day: 'numeric', month: 'short' }))}</span>`).join('');
    const readout = $('chart-readout');
    const idle = 'Rewrites per day';
    const show = (event) => {
        const col = event.target.closest('.col');
        if (!col) return;
        const d = daily[Number(col.dataset.i)];
        readout.textContent = `${dayLabel(d.date)} · ${d.count} ${d.count === 1 ? 'rewrite' : 'rewrites'}${d.count ? `, ${d.used} kept` : ''}`;
    };
    chart.onpointerover = show;
    chart.onfocusin = show;
    chart.onpointerleave = () => { readout.textContent = idle; };
}

function renderBars(id, values, label) {
    const merged = {};
    for (const [key, count] of Object.entries(values || {})) {
        if (count > 0) merged[label(key)] = (merged[label(key)] || 0) + count;
    }
    const entries = Object.entries(merged).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (!entries.length) { $(id).innerHTML = '<p class="none">Nothing in this period.</p>'; return; }
    const sum = entries.reduce((total, [, count]) => total + count, 0);
    const max = entries[0][1];
    $(id).innerHTML = entries.map(([name, count]) => `
        <div class="bar">
            <span class="bar-name">${escapeHtml(name)}</span>
            <span class="bar-n">${Math.round((count / sum) * 100)}%</span>
            <div class="bar-track"><i style="--w:${(count / max) * 100}%"></i></div>
        </div>`).join('');
}

/* ── Rewrites (Overview + History) ───────────────────────────── */
function rowHtml(item) {
    const open = state.open.has(item.id);
    const kept = item.used === true ? '<span class="tag tag-kept">Kept</span>' : '';
    const voice = item.input_method === 'voice' ? '<span class="tag">Voice</span>' : '';
    const score = item.evaluation?.enhanced_score
        ? `<p class="judge"><b>Judge score</b> ${item.evaluation.original_score ?? '—'} → ${item.evaluation.enhanced_score} out of 100${item.evaluation.verdict ? `. ${escapeHtml(item.evaluation.verdict)}` : ''}</p>`
        : '';
    return `
    <article class="row${open ? ' is-open' : ''}" data-id="${escapeHtml(item.id)}">
        <button class="row-main" type="button" aria-expanded="${open}">
            <span class="row-meta"><b>${escapeHtml(item.platform || 'Unknown')}</b><span>${escapeHtml(timeAgo(item.timestamp))}</span><span>${escapeHtml(styleName(item.mode))}</span>${voice}${kept}</span>
            <span class="row-draft">${escapeHtml(item.original)}</span>
            <span class="row-out">${escapeHtml(item.enhanced)}</span>
        </button>
        <div class="row-more">
            <div class="pair">
                <div><p class="pair-label">Your draft</p><p class="pair-draft">${escapeHtml(item.original)}</p></div>
                <div><p class="pair-label">The rewrite</p><p class="pair-out">${escapeHtml(item.enhanced)}</p></div>
            </div>
            ${score}
            <div class="row-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-act="copy">Copy rewrite</button>
                <button class="btn btn-ghost btn-sm" type="button" data-act="save">Save to library</button>
                <button class="btn btn-danger btn-sm" type="button" data-act="delete">Delete</button>
            </div>
        </div>
    </article>`;
}

function renderHistory() {
    const items = state.data?.recent_enhancements || [];
    const select = $('h-platform');
    const chosen = select.value;
    const sites = [...new Set(items.map((item) => item.platform).filter(Boolean))].sort();
    select.innerHTML = '<option value="">All sites</option>' + sites.map((site) => `<option${site === chosen ? ' selected' : ''}>${escapeHtml(site)}</option>`).join('');

    const query = $('h-search').value.trim().toLowerCase();
    const keptOnly = $('h-kept').checked;
    const shown = items.filter((item) => (
        (!chosen || item.platform === chosen)
        && (!keptOnly || item.used === true)
        && (!query || `${item.original} ${item.enhanced}`.toLowerCase().includes(query))
    ));
    const total = state.data?.window.rewrites || 0;
    $('h-count').textContent = items.length
        ? `${shown.length} of your ${items.length} most recent rewrites${total > items.length ? ` (${fmt(total)} in the last ${state.data.window.days} days)` : ''}`
        : '';
    $('history').innerHTML = shown.map(rowHtml).join('')
        || `<p class="none">${items.length ? 'Nothing matches that search.' : 'No rewrites in this period yet.'}</p>`;
}

async function onRowClick(event) {
    const row = event.target.closest('.row');
    if (!row) return;
    const id = row.dataset.id;
    const item = state.data.recent_enhancements.find((entry) => entry.id === id);
    if (!item) return;
    const action = event.target.closest('[data-act]')?.dataset.act;

    if (!action) {
        if (!event.target.closest('.row-main')) return;
        const open = !state.open.has(id);
        if (open) state.open.add(id); else state.open.delete(id);
        document.querySelectorAll(`.row[data-id="${CSS.escape(id)}"]`).forEach((el) => {
            el.classList.toggle('is-open', open);
            el.querySelector('.row-main').setAttribute('aria-expanded', String(open));
        });
        return;
    }
    if (action === 'copy') { copyText(item.enhanced); return; }
    if (needsAccount()) return;

    if (action === 'save') {
        try {
            const result = await api('/saved-prompts', { method: 'POST', body: JSON.stringify({ content: item.enhanced, platform: item.platform }) });
            toast(result.duplicate ? 'Already in your library' : 'Saved to your library');
            loadLibrary();
        } catch (error) { toast(`Could not save. ${error.message}.`, 'bad'); }
    }
    if (action === 'delete') {
        if (!await confirmDialog('Delete this rewrite?', 'The draft and its rewrite are removed from your History. This cannot be undone.')) return;
        try {
            await api(`/api/user/prompt-history/${encodeURIComponent(item.log_id || item.id)}`, { method: 'DELETE' });
            toast('Deleted');
            loadAnalytics();
        } catch (error) { toast(`Could not delete. ${error.message}.`, 'bad'); }
    }
}

/* ── Library ─────────────────────────────────────────────────── */
function renderLibrary() {
    $('n-library').textContent = state.prompts.length || '';
    const query = $('l-search').value.trim().toLowerCase();
    const shown = state.prompts.filter((p) => !query || `${p.title || ''} ${p.content} ${(p.tags || []).join(' ')}`.toLowerCase().includes(query));
    $('l-count').textContent = state.prompts.length ? `${shown.length} of ${state.prompts.length} prompts` : '';
    if (!state.prompts.length) {
        $('library').innerHTML = '<div class="empty"><h2>Your library is empty</h2><p>Save the prompts and details you keep retyping. Type <code>//</code> in any supported chat to drop one in.</p></div>';
        return;
    }
    $('library').innerHTML = shown.map((p) => `
        <article class="card" data-id="${escapeHtml(p.id)}">
            <h3>${escapeHtml(p.title || p.content.split('\n')[0].slice(0, 60))}</h3>
            <p class="card-text">${escapeHtml(p.content)}</p>
            <p class="card-tags">${(p.tags || []).map((tag) => `<em>${escapeHtml(tag)}</em>`).join('')}<span>${escapeHtml(timeAgo(p.created_at))}</span></p>
            <div class="card-actions">
                <button type="button" data-act="copy">Copy</button>
                <button type="button" data-act="edit">Edit</button>
                <button type="button" data-act="delete" class="danger">Delete</button>
            </div>
        </article>`).join('') || '<p class="none">Nothing matches that search.</p>';
}

let editingId = null;
function openEditor(prompt = null) {
    editingId = prompt?.id || null;
    $('editor-title').textContent = prompt ? 'Edit prompt' : 'New prompt';
    $('e-title').value = prompt?.title || '';
    $('e-content').value = prompt?.content || '';
    $('e-tags').value = (prompt?.tags || []).join(', ');
    $('e-error').textContent = '';
    $('editor').showModal();
    $(prompt ? 'e-content' : 'e-title').focus();
}

async function saveEditor(event) {
    event.preventDefault();
    const content = $('e-content').value.trim();
    if (!content) { $('e-error').textContent = 'Write the prompt text first.'; return; }
    const body = {
        title: $('e-title').value.trim() || null,
        content,
        tags: $('e-tags').value.split(',').map((tag) => tag.trim()).filter(Boolean),
    };
    $('e-save').disabled = true;
    try {
        if (editingId) await api(`/saved-prompts/${encodeURIComponent(editingId)}`, { method: 'PUT', body: JSON.stringify(body) });
        else await api('/saved-prompts', { method: 'POST', body: JSON.stringify(body) });
        $('editor').close();
        toast(editingId ? 'Prompt updated' : 'Prompt saved');
        await loadLibrary();
        if (state.data) { state.data.totals.saved_prompts = state.prompts.length; $('t-saved').textContent = fmt(state.prompts.length); }
    } catch (error) {
        $('e-error').textContent = `Could not save. ${error.message}.`;
    } finally {
        $('e-save').disabled = false;
    }
}

async function onCardClick(event) {
    const action = event.target.closest('[data-act]')?.dataset.act;
    const card = event.target.closest('.card');
    if (!action || !card) return;
    const prompt = state.prompts.find((p) => p.id === card.dataset.id);
    if (!prompt) return;
    if (action === 'copy') { copyText(prompt.content); return; }
    if (needsAccount()) return;
    if (action === 'edit') { openEditor(prompt); return; }
    if (action === 'delete') {
        if (!await confirmDialog('Delete this prompt?', 'It is removed from your library on every computer. This cannot be undone.')) return;
        try {
            await api(`/saved-prompts/${encodeURIComponent(prompt.id)}`, { method: 'DELETE' });
            toast('Deleted');
            await loadLibrary();
            if (state.data) $('t-saved').textContent = fmt(state.prompts.length);
        } catch (error) { toast(`Could not delete. ${error.message}.`, 'bad'); }
    }
}

/* ── Wiring ──────────────────────────────────────────────────── */
function showView(name) {
    document.querySelectorAll('.tab').forEach((tab) => {
        const on = tab.dataset.view === name;
        tab.classList.toggle('is-on', on);
        tab.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.view').forEach((view) => view.classList.toggle('is-on', view.id === `view-${name}`));
    if (window.location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
    window.scrollTo({ top: 0 });
}

function start() {
    const email = localStorage.getItem('pm_email') || '';
    $('acct-email').textContent = isSample ? 'Not signed in (sample data)' : (email || 'Your Google account');
    $('avatar').textContent = (email[0] || (isSample ? 'S' : '·')).toUpperCase();
    $('avatar').title = email;
    const name = email.split('@')[0];
    $('hello').textContent = isSample ? 'Sample dashboard' : (name ? `Hello, ${name}` : 'Your dashboard');
    if (isSample) {
        showBanner('You are looking at sample data, not a real account.', 'note', 'Sign in', '/login');
        $('signout').textContent = 'Leave the sample';
    }

    document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)));
    document.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => showView(el.dataset.goto)));
    document.querySelectorAll('.seg button').forEach((button) => button.addEventListener('click', () => {
        document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('is-on', b === button));
        state.days = Number(button.dataset.days);
        loadAnalytics();
    }));

    $('latest').addEventListener('click', onRowClick);
    $('history').addEventListener('click', onRowClick);
    $('h-search').addEventListener('input', renderHistory);
    $('h-platform').addEventListener('change', renderHistory);
    $('h-kept').addEventListener('change', renderHistory);

    $('library').addEventListener('click', onCardClick);
    $('l-search').addEventListener('input', renderLibrary);
    $('lib-add').addEventListener('click', () => { if (!needsAccount()) openEditor(); });
    $('editor-form').addEventListener('submit', saveEditor);
    $('e-cancel').addEventListener('click', () => $('editor').close());
    $('signout').addEventListener('click', () => signOut());

    const initial = window.location.hash.slice(1);
    if (['history', 'library', 'account'].includes(initial)) showView(initial);

    loadAnalytics();
    loadLibrary();
    loadUsage();
}

if (token || isSample) start();
