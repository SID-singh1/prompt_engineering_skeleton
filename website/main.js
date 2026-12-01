// The landing page reads fully without JavaScript. This adds motion:
// the nav backdrop, scroll reveals, card spotlights and the hero demo.
const root = document.documentElement;
root.classList.add('js');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Nav ─────────────────────────────────────────────────────── */
const nav = document.querySelector('.nav');
function updateNavigation() {
    if (nav) nav.classList.toggle('nav-scrolled', window.scrollY > 12);
}
window.addEventListener('scroll', updateNavigation, { passive: true });
updateNavigation();

let signedIn = false;
try {
    signedIn = Boolean(localStorage.getItem('pm_token'));
} catch {
    // Storage can be blocked; the page works the same signed out.
}
const navLoginLink = document.getElementById('nav-login-link');
if (signedIn && navLoginLink) {
    navLoginLink.textContent = 'Dashboard';
    navLoginLink.href = '/dashboard';
}

/* ── Scroll reveals ──────────────────────────────────────────── */
const revealables = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('in');
            seen.unobserve(entry.target);
        }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealables.forEach((el) => seen.observe(el));
} else {
    revealables.forEach((el) => el.classList.add('in'));
}

/* ── Spotlight that follows the pointer on cards ─────────────── */
document.querySelectorAll('[data-spot]').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
        const box = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${event.clientX - box.left}px`);
        card.style.setProperty('--my', `${event.clientY - box.top}px`);
    });
});

/* ── Copy buttons (sample prompt, chrome://extensions) ───────── */
document.querySelectorAll('[data-copy]').forEach((button) => {
    // The visible word to swap: the inner <span> if there is one.
    const label = button.querySelector('span') || button;
    const idle = label.textContent;
    button.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(button.dataset.copy);
            label.textContent = 'Copied';
        } catch {
            label.textContent = 'Select to copy';
        }
        button.classList.add('is-copied');
        setTimeout(() => {
            label.textContent = idle;
            button.classList.remove('is-copied');
        }, 1800);
    });
});

/* ── Hero demo ───────────────────────────────────────────────── */
// Example text, written to show the kind of rewrite the extension makes.
const EXAMPLES = [
    {
        mode: 'Deep', context: 3,
        draft: 'hw do i sort a list of dicts by a key in python, some dont have the key',
        rewrite: 'Show me how to sort a list of dictionaries in Python by a specific key, handling cases where some dictionaries might not have that key. Provide a robust solution that avoids KeyError, explain the choice between a default value and filtering, and include a short code example.',
    },
    {
        mode: 'Deep', context: 1,
        draft: 'email to alex, move checkin from tue to thu, keep it short',
        rewrite: 'Write a friendly email to my teammate Alex asking to move our project check-in from Tuesday to Thursday. Keep it under 100 words, and do not invent a reason for the change.',
    },
    {
        mode: 'Deep', context: 2,
        draft: 'postgres vs mongo for a small saas?? which one',
        rewrite: 'Compare PostgreSQL and MongoDB for a small SaaS product built by a small team. Cover data modelling, scaling, hosting cost and developer experience, then recommend one and state the assumptions behind the recommendation.',
    },
    {
        mode: 'Deep', context: 0,
        draft: 'latest research on sleep and memory, sources pls',
        rewrite: 'Summarise recent peer-reviewed research on how sleep affects memory consolidation. Cite each source with a link, note the study type and sample size, and separate well-established findings from early results.',
    },
    {
        mode: 'Deep', context: 1,
        draft: 'bhai resume ke liye summary likh de, 3 saal backend exp, python aur aws',
        rewrite: 'Mere resume ke liye ek professional summary likho. Mera 3 saal ka backend development experience hai, mainly Python aur AWS mein. Summary 3 se 4 lines ki ho, aur sirf wahi details use karo jo maine di hain.',
    },
];

function startDemo() {
    const stage = document.getElementById('demo');
    if (!stage) return;
    const body = stage.querySelector('.stage-body');
    const tabs = [...stage.querySelectorAll('.stage-tab')];
    const card = document.getElementById('demo-card');
    const out = document.getElementById('demo-out');
    const input = document.getElementById('demo-in');
    const composer = document.getElementById('demo-composer');
    const trigger = document.getElementById('demo-trigger');
    const replace = document.getElementById('demo-replace');
    const pointer = document.getElementById('demo-pointer');
    const toggle = document.getElementById('demo-toggle');
    const modeLabel = document.getElementById('demo-mode');
    const contextCount = document.getElementById('demo-ctx');
    const contextChip = contextCount.closest('.pm-ctx');

    let index = 0;
    let run = 0;            // bumps whenever the sequence restarts; stale runs stop
    let userPaused = false;
    let visible = true;

    const stale = (id) => id !== run;
    const wait = (ms, id) => new Promise((resolve, reject) => {
        setTimeout(() => (stale(id) ? reject(new Error('stale')) : resolve()), ms);
    });

    function selectTab(i) {
        tabs.forEach((tab, n) => {
            tab.classList.toggle('is-on', n === i);
            tab.setAttribute('aria-selected', String(n === i));
        });
    }

    function reset(example) {
        card.classList.remove('is-open', 'is-streaming', 'is-done');
        composer.classList.remove('is-swapped');
        trigger.classList.remove('is-hover', 'is-down', 'is-busy');
        replace.classList.remove('is-hover', 'is-down');
        pointer.classList.remove('is-on');
        out.textContent = '';
        input.textContent = '';
        modeLabel.textContent = example.mode;
        contextCount.textContent = example.context;
        contextChip.style.visibility = example.context ? 'visible' : 'hidden';
    }

    function movePointerTo(target, dx = 0.5, dy = 0.6) {
        const frame = body.getBoundingClientRect();
        const box = target.getBoundingClientRect();
        const x = box.left - frame.left + box.width * dx;
        const y = box.top - frame.top + box.height * dy;
        pointer.style.transform = `translate(${x}px, ${y}px)`;
    }

    // Everything at once, for people who asked for less motion or paused.
    function showFinal(example) {
        reset(example);
        input.textContent = example.draft;
        out.textContent = example.rewrite;
        card.classList.add('is-open', 'is-done');
    }

    async function play(id) {
        const example = EXAMPLES[index];
        selectTab(index);
        reset(example);
        pointer.style.transform = `translate(${body.clientWidth * 0.55}px, ${body.clientHeight * 0.45}px)`;
        await wait(500, id);

        // 1. Type the rough draft.
        for (const char of example.draft) {
            input.textContent += char;
            await wait(char === ' ' ? 55 : 22 + Math.random() * 38, id);
        }
        await wait(550, id);

        // 2. Move to ⊕ and press it.
        pointer.classList.add('is-on');
        movePointerTo(trigger);
        await wait(900, id);
        trigger.classList.add('is-hover');
        await wait(220, id);
        trigger.classList.add('is-down');
        await wait(150, id);
        trigger.classList.remove('is-down');
        trigger.classList.add('is-busy');

        // 3. The card opens and the rewrite streams in.
        card.classList.add('is-open', 'is-streaming');
        await wait(520, id);
        for (const word of example.rewrite.split(' ')) {
            const span = document.createElement('span');
            span.className = 'w';
            span.textContent = `${word} `;
            out.appendChild(span);
            await wait(34 + Math.random() * 30, id);
        }
        card.classList.remove('is-streaming');
        card.classList.add('is-done');
        trigger.classList.remove('is-busy', 'is-hover');
        await wait(1500, id);

        // 4. Replace the draft. Nothing is sent.
        movePointerTo(replace);
        await wait(900, id);
        replace.classList.add('is-hover');
        await wait(260, id);
        replace.classList.add('is-down');
        await wait(150, id);
        replace.classList.remove('is-down');
        input.textContent = example.rewrite;
        composer.classList.add('is-swapped');
        card.classList.remove('is-open');
        await wait(500, id);
        pointer.classList.remove('is-on');
        await wait(2600, id);

        index = (index + 1) % EXAMPLES.length;
        play(id).catch(() => {});
    }

    function restart() {
        run += 1;
        if (reduceMotion || userPaused) {
            selectTab(index);
            showFinal(EXAMPLES[index]);
            return;
        }
        if (!visible) return;
        play(run).catch(() => {});
    }

    tabs.forEach((tab, i) => tab.addEventListener('click', () => {
        index = i;
        restart();
    }));

    toggle.addEventListener('click', () => {
        userPaused = !userPaused;
        toggle.classList.toggle('is-paused', userPaused);
        toggle.setAttribute('aria-label', userPaused ? 'Play the demo' : 'Pause the demo');
        restart();
    });
    if (reduceMotion) toggle.hidden = true;

    // Only run while someone can see it.
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            const now = entry.isIntersecting;
            if (now === visible) return;
            visible = now;
            if (visible) restart(); else run += 1;
        }, { threshold: 0.15 }).observe(stage);
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) run += 1; else restart();
    });

    restart();
}

startDemo();
