# staff8 Start a new issue and a draft issue's page (R-431 BUILD.md section 4, ISSUES; the words are staff7's issue_new.js and
# issue_draft.js, R-398 and R-409): the Issues builder's own browser test. Practice memory only: every draft made here is gone on reload.
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844: no page error, no console error, no request outside this server and Google
# Fonts, no sideways scroll, exactly one visible h1, at most one filled button in view, no link to staff7 inside the page, and at 390 every
# visible button and link in <main> at least 44px tall (inline links inside running text left out). Then what the pages do:
#   - "Start a new issue" on Issues opens #/issues/new: the name, the topic (one of the six) and the description that can wait; on a phone
#     each topic chip is a 44px target (a tap at its top or bottom edge picks it, though its round button is 18px: R-431 checker I-1)
#   - R-431 fix round: on a laptop (1440x900, 1280x800) Save as draft is in view on arrival, with the intro on one line and the description
#     folded behind "Add a description (can wait)" (review CR-2); each topic's round button is centred on its words (CR-12); pressing Add a
#     description opens the field with the cursor in it, and words put back by Undo show it open
#   - Save as draft with nothing filled says "Give the issue a name." and "Choose a topic." and puts the cursor in the name
#   - a name the team already uses is refused, with "Use that one" to that issue
#   - Escape leaves the form and keeps the words; coming back shows them
#   - Save as draft opens the draft's own page ("Saved as a draft. Nate has been told."; Nate himself: "Saved as a draft."); Undo takes the
#     draft away and puts the words back in the form
#   - Home's Finish step (#/do/fi-<id>) opens the draft and the address becomes the draft's own
#   - the draft's checklist: each line saves as it is left (the goal, three talking points), a bill is put on from it; the count and the ticks
#     follow; when all four are done Nate (the admin) has the one filled "Open in public mode to publish" to #/public/issue/<id>, and his
#     Publish step (#/do/pi-<id>) opens the draft too
#   - Issues lists the draft under Drafts; Back from the draft returns to Issues
#   - someone who neither leads a draft nor is an admin reads it, with no fields and no Remove (Put a bill on it stays: anyone on staff may)
#   - Remove this draft goes back to Issues, with Undo that puts it back
# Screenshots at 1440x900 and 390x844 (KR, NT, and JS's read-only draft) go to shots-r431/issues/.
#   python3 tests/staff8_newissue.py [base]        base defaults to http://127.0.0.1:8872
import os, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'issues'))
SHOOT = {'KR', 'NT'}
CLASH = ('Lower the DUI limit to .05', 'feee6603-3185-485b-93f7-5b839e09a80a')   # Rick's issue on the practice copy
KR_ISSUE = '9a70eb2b-91c3-4df0-a963-251b6401b2cd'                                # KR leads it (its owner_id is Kris's id)
JM_RISK = 'af1314ec-37df-4208-9823-438b79b2543e'                                 # JM leads it

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 32px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    s7: [...main.querySelectorAll('a[href*="staff7"]')].map(a => a.getAttribute('href')).slice(0, 3),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)) }; }"""
VIS = "s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }"
TXT = "s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : null; }"
FOCUS = "() => document.activeElement && document.activeElement.id"
ISS = "([id, k]) => { const i = (window.__staff8.ctx.S.issues || []).find(x => String(x.id) === id); return i ? i[k] ?? null : 'missing'; }"
DONE = "k => !!document.querySelector('#issCk-' + k + '.done')"
# the form on arrival: where Save as draft ends, the intro's lines, the description folded or open, each topic button's centre less its words'
LAYOUT = """() => { const q = s => document.querySelector(s), d = q('.iss-top .iss-desc'), b = q('#issNewSave').getBoundingClientRect();
  return { save: Math.round(b.bottom), lines: Math.round(d.getBoundingClientRect().height / parseFloat(getComputedStyle(d).lineHeight)), desc: !!q('#issNewDesc'),
    go: q('#issNewDescGo') ? q('#issNewDescGo').innerText.trim() : '', radio: [...document.querySelectorAll('#issNewTopic label.iss-topic')].map(l => {
      const a = l.querySelector('input').getBoundingClientRect(), t = l.querySelector('span').getBoundingClientRect(); return +((a.top + a.height / 2) - (t.top + t.height / 2)).toFixed(2); }) }; }"""
DRAFTS = "() => [...document.querySelectorAll('#issList .iss-g[data-g=drafts] li a')].map(a => [a.getAttribute('href'), a.innerText.replace(/\\s+/g, ' ').trim()])"
# a draft that someone else leads, made in the page itself (practice drafts live only in the tab): staff6's DB.createIssue, then its lead set
MAKE_OTHER = """async ([who, name]) => { const c = window.__staff8.ctx; const i = await c.DB.createIssue({ name, description: 'Someone else wrote this.', category: c.S.categories[0].key });
  const r = c.S.issues.find(x => x.id === i.id) || i; r.owner_id = who; r.created_by = who; return String(r.id); }"""

def check(pg, errs, bad, tag, h, phone):
    pg.wait_for_timeout(200)
    c = pg.evaluate(CHECK)
    pg.evaluate('() => window.__staff8.tick()')   # the minute's redraw must not break the page
    pg.wait_for_timeout(60)
    c2 = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if c2['h1'] != c['h1']: probs.append(f"the minute's redraw changed the h1 {c2['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if c['s7']: probs.append(f"links to staff7 in the page {c['s7']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0][:60]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def wait_hash(pg, before, t=10000):
    pg.wait_for_function('h => location.hash !== h', arg=before, timeout=t); pg.wait_for_timeout(200)
    return pg.evaluate('() => location.hash')

def nav_click(pg, sel):
    before = pg.evaluate('() => location.hash'); pg.click(sel); return wait_hash(pg, before)

def toast_text(pg):
    return pg.evaluate(TXT, '#toastMsg') or ''

os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag = f'{w}x{hgt} {who}'
            ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
            def block(route, bad=bad):
                u = route.request.url
                if 'fonts.g' in u: return route.continue_()
                bad.append(u); route.abort()
            ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
            pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}')
            try: pg.wait_for_selector('html[data-ready]', timeout=60000)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]}) {errs[:2]}'); ctx.close(); continue
            pg.evaluate(FONTS); pg.wait_for_timeout(200)
            big = (w, hgt) in [(1440, 900), (390, 844)]
            def snap(name, who=who):
                pg.evaluate(FONTS); pg.wait_for_timeout(150)
                if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = 'hidden'; })")   # a fixed bar would sit mid-page in a full-page picture
                pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-{name}.png'), full_page=phone)
                if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = ''; })")
            shoot = (lambda name: snap(name)) if who in SHOOT and big else (lambda name: None)
            admin = who == 'NT'
            name = f'Safe routes to school {who}'
            desc = 'More kids walk and bike to school safely.'
            try:
                # ---- the form, from Issues
                pg.evaluate(GO, '#/issues')
                hh = nav_click(pg, '#issNewGo')
                h1 = pg.evaluate(TXT, 'main h1'); back = pg.evaluate(TXT, '.backbar .back') or ''
                tops = pg.evaluate("() => [...document.querySelectorAll('#issNewTopic input[name=issCat]')].length")
                ok(hh == '#/issues/new' and h1 == 'Start a new issue' and back.startswith('Back to') and tops == 6 and pg.evaluate(TXT, '#issNewSave') == 'Save as draft',
                   f'{tag} Start a new issue opens the form: {hh} {h1!r} {back!r} topics={tops}')
                lay = pg.evaluate(LAYOUT)
                ok(not lay['desc'] and lay['go'] == 'Add a description (can wait)' and (phone or (lay['save'] <= hgt and lay['lines'] == 1)) and lay['radio'] and max(abs(x) for x in lay['radio']) <= 0.5,
                   f"{tag} the form on arrival: Save as draft ends at {lay['save']} of {hgt}, intro lines {lay['lines']}, description folded {not lay['desc']}, topic buttons off centre {lay['radio']}")
                check(pg, errs, bad, tag, '#/issues/new', phone); shoot('new')

                pg.click('#issNewSave'); pg.wait_for_timeout(200)
                e1, e2, f = pg.evaluate(TXT, '#issNewNameErr'), pg.evaluate(TXT, '#issNewCatErr'), pg.evaluate(FOCUS)
                ok(e1 == 'Give the issue a name.' and e2 == 'Choose a topic.' and f == 'issNewName' and pg.evaluate("() => document.querySelector('#issNewName').getAttribute('aria-invalid')") == 'true',
                   f'{tag} an empty form says what is missing and puts the cursor in the name: {e1!r} {e2!r} focus={f}')
                check(pg, errs, bad, tag, '#/issues/new with its problems said', phone); shoot('new-errors')

                if phone:   # checker I-1: the round button is 18px, but each topic chip is its label, so the whole 44px chip takes the tap
                    chips = pg.evaluate("() => [...document.querySelectorAll('#issNewTopic label.iss-topic')].map(l => Math.round(l.getBoundingClientRect().height))")
                    picked = []
                    for i, edge in [(2, 'top'), (4, 'bottom')]:   # a tap 3px inside the chip's top or bottom edge, well away from the round button
                        chip = pg.locator(f'#issNewTopic label.iss-topic >> nth={i}'); bb = chip.bounding_box()
                        chip.click(position={'x': bb['width'] / 2, 'y': 3 if edge == 'top' else bb['height'] - 3})
                        picked.append(pg.evaluate("i => [(document.querySelector('#issNewTopic input:checked') || {}).value || '', document.querySelectorAll('#issNewTopic input[name=issCat]')[i].value]", i))
                    ok(len(chips) == 6 and min(chips) >= 44 and all(a == b for a, b in picked),
                       f'{tag} each topic chip is a 44px target: a tap at its top or bottom edge picks it: heights={chips} picked={picked}')
                pg.fill('#issNewName', CLASH[0]); pg.click('#issNewTopic label.iss-topic >> nth=1'); pg.click('#issNewSave'); pg.wait_for_timeout(200)
                e1 = pg.evaluate(TXT, '#issNewNameErr') or ''; use = pg.evaluate("() => document.querySelector('#issNewUse')?.getAttribute('href') || null")
                ok(e1.startswith(f'There is already an issue called “{CLASH[0]}”') and use == f'#/issue/{CLASH[1]}' and pg.evaluate("() => location.hash") == '#/issues/new',
                   f'{tag} a name already used is refused, with Use that one: {e1[:90]!r} {use}')

                pg.focus('#issNewName'); before = pg.evaluate('() => location.hash'); pg.keyboard.press('Escape'); he = wait_hash(pg, before)
                hb = nav_click(pg, '#issNewGo')
                kept = pg.evaluate("() => [document.querySelector('#issNewName').value, (document.querySelector('#issNewTopic input:checked') || {}).value || '']")
                ok(he == '#/issues' and hb == '#/issues/new' and kept[0] == CLASH[0] and kept[1], f'{tag} Escape leaves the form and the words are kept: {he} then {kept}')

                # ---- Save as draft, Undo, Save again
                pg.fill('#issNewName', name); pg.click('#issNewDescGo'); pg.wait_for_timeout(100)
                ok(pg.evaluate(FOCUS) == 'issNewDesc' and not pg.evaluate("() => !!document.querySelector('#issNewDescGo')") and pg.evaluate(TXT, '#issNewDescF label') == 'Description Can wait',
                   f"{tag} Add a description (can wait) opens the field with the cursor in it: focus={pg.evaluate(FOCUS)} {pg.evaluate(TXT, '#issNewDescF label')!r}")
                pg.fill('#issNewDesc', desc)
                hs = nav_click(pg, '#issNewSave'); t = toast_text(pg)
                did = hs.split('/issue/')[-1] if '/issue/' in hs else ''
                want = 'Saved as a draft.' if admin else 'Saved as a draft. Nate has been told.'
                ok(hs.startswith('#/issue/demo-') and t.startswith(want) and pg.evaluate(TXT, 'main h1') == name and pg.evaluate(VIS, '.iss-draft') and pg.evaluate(TXT, '#issCount') == '1 of 4 done',
                   f'{tag} Save as draft opens the draft: {hs} {t!r} count={pg.evaluate(TXT, "#issCount")!r}')
                before = pg.evaluate('() => location.hash'); pg.click('#toastUndo'); hu = wait_hash(pg, before)
                ok(hu == '#/issues/new' and pg.evaluate("() => document.querySelector('#issNewName').value") == name and pg.evaluate("() => document.querySelector('#issNewDesc').value") == desc
                   and toast_text(pg).startswith('Took the draft away. Your words are back in the form.') and pg.evaluate(ISS, [did, 'archived_at']) not in (None, 'missing'),
                   f'{tag} Undo takes the draft away and the words are back: {hu} {toast_text(pg)!r}')
                hs = nav_click(pg, '#issNewSave')
                did = hs.split('/issue/')[-1] if '/issue/' in hs else ''
                ok(hs.startswith('#/issue/demo-') and pg.evaluate(TXT, 'main h1') == name, f'{tag} saved again after Undo (the name is free again): {hs}')
                check(pg, errs, bad, tag, '#/issue/<new draft>', phone); shoot('draft')

                # ---- Home's Finish step opens the draft, and the address becomes the draft's own
                pg.evaluate(GO, f'#/do/fi-{did}')
                try: pg.wait_for_function('h => location.hash === h', arg=f'#/issue/{did}', timeout=5000)
                except Exception: pass
                pg.wait_for_timeout(150)
                ok(pg.evaluate('() => location.hash') == f'#/issue/{did}' and pg.evaluate(TXT, 'main h1') == name, f'{tag} #/do/fi-<id> opens the draft: {pg.evaluate("() => location.hash")}')

                # ---- the checklist: each line saves as it is left
                pg.fill('#issD-goal', 'Every school has a safe route by 2028.'); pg.keyboard.press('Tab'); pg.wait_for_timeout(250)
                ok(pg.evaluate(DONE, 'goal') and pg.evaluate(TXT, '#issCount') == '2 of 4 done' and pg.evaluate(VIS, '#issDSaved-goal') and pg.evaluate(ISS, [did, 'goal']) == 'Every school has a safe route by 2028.',
                   f'{tag} the goal saves as it is left: {pg.evaluate(TXT, "#issCount")!r}')
                pts = ['Crossing guards near every school.', 'Sidewalks that connect.', 'Slower streets by schools.']
                for i, x in enumerate(pts): pg.fill(f'#issD-tp-{i}', x)
                mid = pg.evaluate(DONE, 'tp')
                pg.keyboard.press('Tab'); pg.wait_for_timeout(250)
                ok(not mid and pg.evaluate(DONE, 'tp') and pg.evaluate(TXT, '#issCount') == '3 of 4 done' and pg.evaluate(ISS, [did, 'talking_points']) == pts,
                   f'{tag} three talking points save when the list is left, not between them: {pg.evaluate(TXT, "#issCount")!r}')
                pg.click('#issDBillGo'); pg.wait_for_selector('#issPutIn'); f = pg.evaluate(FOCUS)
                pg.fill('#issPutIn', 'SB 11'); pg.wait_for_timeout(200); pg.click('#issPutRes [data-put]'); pg.wait_for_timeout(300)
                t = toast_text(pg); cl = pg.evaluate(TXT, '#issClose') or ''
                ok(f == 'issPutIn' and t.startswith(f'Put SB 11 on {name}.') and pg.evaluate(DONE, 'bill') and pg.evaluate(TXT, '#issCount') == '4 of 4 done' and pg.evaluate("() => !!document.querySelector('#issClose.ok')"),
                   f'{tag} a bill is put on from the checklist; all four are done: {t!r} {cl!r}')
                pub = pg.evaluate("() => { const a = document.querySelector('#issPublishGo'); return a ? [a.innerText.trim(), a.getAttribute('href'), a.classList.contains('filled')] : null; }")
                if admin:
                    ok(pub == ['Open in public mode to publish', f'#/public/issue/{did}', True], f'{tag} the admin has the one filled Open in public mode to publish: {pub}')
                    pg.evaluate(GO, f'#/do/pi-{did}')
                    try: pg.wait_for_function('h => location.hash === h', arg=f'#/issue/{did}', timeout=5000)
                    except Exception: pass
                    ok(pg.evaluate('() => location.hash') == f'#/issue/{did}', f'{tag} the Publish step #/do/pi-<id> opens the draft: {pg.evaluate("() => location.hash")}')
                else:
                    ok(pub is None and 'Nate' in cl, f'{tag} a ready draft waits for Nate, with no publish button: {cl!r}')
                check(pg, errs, bad, tag, '#/issue/<ready draft>', phone); shoot('draft-ready')

                # ---- Issues lists it under Drafts; Back from the draft returns to Issues
                pg.evaluate(GO, '#/issues')
                dr = pg.evaluate(DRAFTS)
                ok([f'#/issue/{did}', name] in [[a, b.split(' Draft')[0]] for a, b in dr], f'{tag} Issues lists the draft under Drafts: {dr[:3]}')
                check(pg, errs, bad, tag, '#/issues with a draft', phone); shoot('list-drafts')
                hd = nav_click(pg, f'#issList .iss-g[data-g=drafts] a[href="#/issue/{did}"]')
                back = pg.evaluate(TXT, '.backbar .back') or ''
                hb = nav_click(pg, '.backbar .back')
                ok(hd == f'#/issue/{did}' and back == 'Back to Issues' and hb == '#/issues', f'{tag} the draft opens from the list and Back returns: {back!r} {hb}')

                # ---- someone else's draft: read only, unless I am an admin
                if not admin:
                    other = pg.evaluate(ISS, [JM_RISK if who == 'KR' else KR_ISSUE, 'owner_id'])
                    rid = pg.evaluate(MAKE_OTHER, [other, 'A draft someone else leads'])
                    pg.evaluate(GO, f'#/issue/{rid}')
                    ro = pg.evaluate("""() => ({ fields: document.querySelectorAll('#issCheck textarea, #issCheck input').length, rm: !!document.querySelector('#issDRemove'),
                      lead: !!document.querySelector('#issLeadGo'), bill: !!document.querySelector('#issDBillGo'), intro: (document.querySelector('#issCheck .iss-ck-intro') || {}).innerText || '' })""")
                    ok(ro['fields'] == 0 and not ro['rm'] and not ro['lead'] and ro['bill'] and 'leads this draft and fills these in. You can read them here.' in ro['intro'],
                       f'{tag} someone else\'s draft is read only: {ro}')
                    check(pg, errs, bad, tag, '#/issue/<someone else\'s draft>', phone)
                    if who == 'JS' and big: snap('draft-readonly')

                # ---- Remove this draft, and Undo
                pg.evaluate(GO, f'#/issue/{did}')
                hr = nav_click(pg, '#issDRemove'); t = toast_text(pg)
                gone = not any(a == f'#/issue/{did}' for a, _ in pg.evaluate(DRAFTS))
                ok(hr == '#/issues' and t.startswith(f'Removed the draft {name}.') and gone and pg.evaluate(ISS, [did, 'archived_at']) not in (None, 'missing'),
                   f'{tag} Remove this draft goes back to Issues: {t!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(300)
                back_in = any(a == f'#/issue/{did}' for a, _ in pg.evaluate(DRAFTS))
                ok(toast_text(pg) == f'Put back the draft {name}.' and back_in and pg.evaluate(ISS, [did, 'archived_at']) is None, f'{tag} Undo puts the draft back: {toast_text(pg)!r}')
                check(pg, errs, bad, tag, '#/issues after Undo', phone)
            except Exception as e:
                ok(False, f'{tag} the flow stopped: {str(e)[:300]} at {pg.evaluate("() => location.hash")}')
            ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
