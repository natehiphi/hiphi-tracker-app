# One person's hands and eyes in a practice week (R-440), for an agent who plays that person: it sees the screen and presses what is on it, nothing else.
#   python3 tools/practice_play.py open  RECORD KR [--phone] [--port=8860]     opens Kris's page in a browser that stays open (leave it running in the background)
#   python3 tools/practice_play.py RECORD KR look                              what is on the screen, in words; what can be pressed has a number in [ ]
#   python3 tools/practice_play.py RECORD KR press 12                          press number 12      (then the screen again)
#   python3 tools/practice_play.py RECORD KR type 7 "words"                    write into box 7 (it replaces what is there); choose 7 "Kris" for a list
#   python3 tools/practice_play.py RECORD KR key Escape | scroll down | scroll up | back | picture
# "picture" saves a photo of the screen and says where. Everything done is written to RECORD-KR.log beside it, with the time on the practice clock.
import json, os, re, socket, sys, tempfile, time
from urllib.parse import parse_qs, unquote, urlparse
A = [a for a in sys.argv[1:] if not a.startswith('--')]; OPT = [a for a in sys.argv[1:] if a.startswith('--')]; DIR = os.path.join(tempfile.gettempdir(), 'practice-play'); os.makedirs(DIR, exist_ok=True)
# The screen as a person has it: only what is inside the window and not covered. What lies further down is said to be there, not shown.
SEE = r"""() => { const leaf = document.querySelector('#leaf:not([hidden])'), H = innerHeight, W = innerWidth, out = []; let n = 0; document.querySelectorAll('[data-play]').forEach(e => e.removeAttribute('data-play'));
  const CTRL = 'button,a[href],input,textarea,select,[role=button]', shown = e => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05; }, inside = r => r.width > 1 && r.height > 1 && r.bottom > 2 && r.top < H - 2 && r.right > 2 && r.left < W - 2;
  const top = (e, r) => { const x = Math.min(W - 2, Math.max(1, r.left + Math.min(r.width / 2, 40))), y = Math.min(H - 2, Math.max(1, (Math.max(r.top, 0) + Math.min(r.bottom, H)) / 2)), t = document.elementFromPoint(x, y); return !!t && (t.matches('.cover') && t.parentElement?.closest('.in,li,.fld,.job,div')?.parentElement.contains(e) || e.contains(t) || t.contains(e) || !!t.closest(CTRL)?.contains(e)); };
  const name = e => (e.innerText || e.getAttribute('aria-label') || e.placeholder || '').replace(/\s+/g, ' ').trim(), label = e => (e.getAttribute('aria-label') || (e.labels && e.labels[0] && e.labels[0].innerText) || e.placeholder || '').replace(/\s+/g, ' ').trim();
  const walk = (e, under) => { if (e.nodeType === 3) { const t = e.data.replace(/\s+/g, ' ').trim(); if (!t || under) return; const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (inside(r) && top(e.parentElement, r)) out.push([r.top, r.left, t, 0]); return; }
    if (e.nodeType !== 1 || /^(SCRIPT|STYLE|SVG|svg)$/.test(e.tagName) || e.hidden || !shown(e) || e.classList.contains('sr') || e.inert) return;
    if (e.matches(CTRL)) { const r = e.getBoundingClientRect(); if (inside(r) && top(e, r)) { const i = ++n; e.dataset.play = i; const box = /^(INPUT|TEXTAREA)$/.test(e.tagName) && !/checkbox|radio/.test(e.type), list = e.tagName === 'SELECT', off = e.disabled || e.getAttribute('aria-disabled') === 'true', on = e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-current') || e.checked;
        out.push([r.top, r.left, `[${i}] ${box ? `(box) ${label(e)}: "${e.value}"` : list ? `(list) ${label(e)}: ${e.selectedOptions[0]?.text || ''}  of: ${[...e.options].slice(0, 14).map(o => o.text).join(' / ')}` : name(e) || 'a button without words'}${on ? '  (chosen)' : ''}${off ? '  (cannot be pressed)' : ''}`, 1]); } if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) return; return [...e.childNodes].forEach(c => c.nodeType === 1 && c.querySelector(CTRL) && walk(c, true)); }
    [...e.childNodes].forEach(c => walk(c, under)); };
  walk(document.body, false); if (leaf) out.unshift([-2, 0, '(A panel is open over the page.)', 1]);
  const rows = []; out.forEach(([y, x, t, c]) => { const l = rows[rows.length - 1]; if (l && Math.abs(l.y - y) < 10 && !c && !l.c) l.t += ' ' + t; else rows.push({ y, t, c }); });
  const more = [...document.querySelectorAll('*')].some(e => { const r = e.getBoundingClientRect(); return /auto|scroll/.test(getComputedStyle(e).overflowY) && inside(r) && (!leaf || leaf.contains(e)) && e.scrollHeight - e.clientHeight - e.scrollTop > 12; }) || (!leaf && document.scrollingElement.scrollHeight - innerHeight - scrollY > 12);
  return rows.map(r => r.t).join('\n') + (more ? '\n(There is more further down: scroll down.)' : ''); }"""
def sock(rec, who): return os.path.join(DIR, f'{rec}-{who}.port')
if A and A[0] == 'open':
    from playwright.sync_api import sync_playwright
    rec, who = A[1], A[2]; phone = '--phone' in OPT; port = next((o[7:] for o in OPT if o.startswith('--port=')), '8860'); log = open(os.path.join(DIR, f'{rec}-{who}.log'), 'a')
    with sync_playwright() as p:
        b = p.chromium.launch(); keepf = os.path.join(DIR, f'{rec}-{who}-state.json'); c = b.new_context(**({'storage_state': keepf} if os.path.exists(keepf) else {}), viewport={'width': 390, 'height': 844} if phone else {'width': 1280, 'height': 800}, has_touch=phone, is_mobile=phone, reduced_motion='reduce'); pg = c.new_page()
        c.route(lambda u: not u.startswith(f'http://127.0.0.1:{port}/') and 'fonts.g' not in u, lambda r: r.abort())      # nothing leaves this computer, whatever is pressed
        # An email or a page that opens beside the app: it is not loaded, but the person is told what would be there.
        beside = []; c.on('page', lambda x: beside.append(x)); pg.add_init_script("document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && (a.target === '_blank' || /^mailto:/.test(a.href))) window.__beside = a.href; }, true)")
        def other():
            u = pg.evaluate("(() => { const u = window.__beside; window.__beside = null; return u; })()"); [x.close() for x in beside]; beside.clear()
            if not u: return ''
            q = parse_qs(urlparse(u).query); return f"\n(Another window opened. {'Your email, ready to send. To: ' + (unquote(urlparse(u).path) if u.startswith('mailto:') else q.get('to', [''])[0]) + '. Subject: ' + q.get('su', q.get('subject', ['']))[0] + '. Message: ' + q['body'][0] if 'body' in q else 'It shows ' + u.split('?')[0]})"
        ready = lambda: (pg.wait_for_function("document.documentElement.dataset.ready === '1' && !!document.querySelector('#wk')", timeout=30000), pg.wait_for_timeout(500)); pg.goto(f'http://127.0.0.1:{port}/nextup-weeks.html?shared={rec}&as={who}'); ready()
        # A teammate's change redraws the page and takes the numbers with it. The person still means the button they read: it is looked for by its words, and pressed only when exactly one has them.
        said, hit = {}, {}; look = lambda: (lambda t: (said.clear(), said.update({int(m[1]): m[2] for m in re.finditer(r'^\[(\d+)\] (.*)$', t, re.M)}), t)[2])(pg.evaluate(SEE))
        def again(n):
            if pg.locator(f'[data-play="{n}"]').count(): return n
            was = said.get(n); look(); l = [k for k, v in said.items() if v == was]
            if was and len(l) == 1: return l[0]
            raise Exception('that button is not on the screen any more, because the page changed. Nothing was pressed.')      # never whatever has its number now
        def act(a):
            do = a[0]; el = (lambda: pg.locator(f'[data-play="{again(int(a[1]))}"]').first)
            if do == 'picture': f = os.path.join(DIR, f'{rec}-{who}-{int(time.time())}.png'); pg.screenshot(path=f); return f
            if do == 'press':      # where a finger would land: the part of it that is in sight. The log keeps the words that were read and the words under the finger, so a wrong press can be judged later
                hit.clear(); hit['read'] = said.get(int(a[1])); el().wait_for(state='attached', timeout=4000); hit['pressed'] = el().evaluate("e => (e.innerText || e.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim().slice(0, 90)"); x, y = el().evaluate("e => { const r = e.getBoundingClientRect(); return [Math.min(innerWidth - 2, Math.max(1, r.left + Math.min(r.width / 2, 40))), Math.min(innerHeight - 2, Math.max(1, (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2))]; }"); (pg.touchscreen.tap if phone else pg.mouse.click)(x, y)
            elif do == 'type': el().fill(a[2], timeout=4000)
            elif do == 'choose': el().select_option(label=a[2], timeout=4000)
            elif do == 'key': pg.keyboard.press(a[1])
            elif do == 'scroll': pg.evaluate("d => { const leaf = document.querySelector('#leaf:not([hidden])'), l = [...document.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 12 && e.clientHeight > 120 && e.getClientRects().length && (!leaf || leaf.contains(e))).sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0] || document.scrollingElement; l.scrollBy(0, d * l.clientHeight * .8); }", 1 if a[1] == 'down' else -1)
            elif do == 'back': pg.go_back()
            elif do != 'look': return 'I do not know that. Use: look, press N, type N "words", choose N "name", key NAME, scroll down, scroll up, back, picture'
            pg.wait_for_timeout(300 if do == 'look' else 1100); ready(); o = other(); return look() + o
        s = socket.socket(); s.bind(('127.0.0.1', 0)); s.listen(4); s.settimeout(.25); open(sock(rec, who), 'w').write(str(s.getsockname()[1])); print('open', flush=True); going = True
        while going:
            try: k, _ = s.accept()
            except socket.timeout: pg.wait_for_timeout(20); continue
            a = json.loads(k.makefile().readline())
            if a == ['close']: going = False; r = 'closed'; c.storage_state(path=keepf)      # the next visit goes on from here, as in a real browser
            else:
                try: r = act(a)
                except Exception as e: r = f'That did not work: {str(e).splitlines()[0][:160]}\nLook again: the numbers change with the screen.'
                try: t = pg.evaluate("new Date().toLocaleString('sv', { timeZone: 'Pacific/Honolulu' }).slice(0, 16)")
                except Exception: t = ''
                log.write(json.dumps({'t': t, 'wall': round(time.time()), 'did': a, 'chars': len(r), **(hit if a[0] == 'press' else {}), **({'app': 'refused'} if 'Nothing was pressed' in r else {})}, ensure_ascii=False) + '\n'); log.flush()
            k.sendall(r.encode()); k.close()
        os.remove(sock(rec, who)); b.close()
else:
    if len(A) < 3 or not os.path.exists(sock(A[0], A[1])): sys.exit('Nobody has that page open. See the top of this file.')
    k = socket.create_connection(('127.0.0.1', int(open(sock(A[0], A[1])).read())), timeout=60); k.sendall((json.dumps(A[2:]) + '\n').encode()); print(k.makefile().read())
