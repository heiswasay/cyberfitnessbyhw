/* Cyber Fitness — sends website forms to WhatsApp.
   The number is picked from the visitor's country where the form asks for it. */
(function () {
  'use strict';
  var NUMBERS = { uk: '447436491467', uae: '971568385499', pk: '923390022620' };

  function pickNumber(text) {
    var t = (text || '').toLowerCase();
    if (t.indexOf('united kingdom') !== -1 || t === 'uk' || t.indexOf('europe') !== -1) return NUMBERS.uk;
    if (t.indexOf('uae') !== -1 || t.indexOf('emirates') !== -1 || t.indexOf('saudi') !== -1 || t.indexOf('ksa') !== -1) return NUMBERS.uae;
    return NUMBERS.pk;
  }

  function clean(t) { return t.replace(/\(optional\)/i, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim(); }

  function labelFor(el) {
    if (el.id) {
      var l = document.querySelector('label[for="' + el.id + '"]');
      if (l) return clean(l.textContent);
    }
    var wrap = el.closest('label');
    if (wrap) {
      var c = wrap.cloneNode(true);
      Array.prototype.forEach.call(c.querySelectorAll('input, select, textarea, option'), function (n) { n.remove(); });
      var t = clean(c.textContent);
      if (t) return t;
    }
    return el.getAttribute('aria-label') || el.name || el.placeholder || 'Field';
  }

  function collect(container, title) {
    var lines = [title];
    var country = '';
    var fields = container.querySelectorAll('input, select, textarea');
    Array.prototype.forEach.call(fields, function (el) {
      if (el.type === 'submit' || el.type === 'button' || el.type === 'password' || el.type === 'hidden') return;
      if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) return;
      var value = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value;
      if (!value || (el.type === 'checkbox' && value === 'on')) value = el.type === 'checkbox' ? 'Yes' : value;
      if (!value) return;
      var name = el.type === 'radio'
        ? ((el.closest('fieldset') && el.closest('fieldset').querySelector('legend')) || { textContent: 'Choice' }).textContent.trim()
        : labelFor(el);
      if (el.type === 'radio') value = labelFor(el);
      if (/country|location/i.test(name)) country = value;
      lines.push(name + ': ' + value);
    });
    return { text: lines.join('\n'), number: pickNumber(country) };
  }

  function send(container, title) {
    var msg = collect(container, title);
    window.open('https://wa.me/' + msg.number + '?text=' + encodeURIComponent(msg.text), '_blank', 'noopener');
  }

  window.cfSend = send;

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (form.closest && form.closest('.cf-nl')) return;
    e.preventDefault();
    var title = form.getAttribute('aria-label') || 'Website enquiry';
    send(form, 'Cyber Fitness website — ' + title);
    var btn = form.querySelector('[type="submit"]');
    if (btn) { btn.textContent = 'Opening WhatsApp…'; setTimeout(function () { btn.textContent = 'Sent — check WhatsApp'; }, 1200); }
  });

  /* ── Local currency: GBP for UK visitors, USD everywhere else ── */
  var GBP_RATE = 0.8; // £ price = US$ price × 0.8 (keeps every "save" figure consistent)
  var cur = 'USD';
  function toGBP(n) {
    var v = parseFloat(n) * GBP_RATE;
    return n.indexOf('.') !== -1 ? v.toFixed(2) : String(Math.round(v));
  }
  function convert(root) {
    if (cur !== 'GBP' || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) if (/\$\d|\bUSD\b/.test(n.nodeValue)) list.push(n);
    list.forEach(function (t) {
      t.nodeValue = t.nodeValue.replace(/\$(\d+(?:\.\d+)?)/g, function (m, d) { return '£' + toGBP(d); }).replace(/\bUSD\b/g, 'GBP');
    });
  }
  function applyCurrency(c) {
    if (c !== 'GBP' || cur === 'GBP') return;
    cur = 'GBP';
    document.documentElement.setAttribute('data-currency', 'GBP');
    var root = document.getElementById('root') || document.body;
    convert(root);
    try { new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') convert(m.target.parentNode); m.addedNodes && m.addedNodes.forEach(function (x) { convert(x.nodeType === 3 ? x.parentNode : x); }); }); }).observe(root, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  }
  window.cfCurrency = function () { return cur; };
  function detect() {
    if (navigator.webdriver) return;
    var q = (location.search.match(/[?&]currency=(gbp|usd)/i) || [])[1];
    if (q) { if (q.toUpperCase() === 'GBP') applyCurrency('GBP'); return; }
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var cached = null;
    try { cached = sessionStorage.getItem('cf-country'); } catch (e) {}
    function use(cc) { if ((cc || '').toUpperCase() === 'GB') applyCurrency('GBP'); }
    if (cached) return use(cached);
    if (/^Europe\/(London|Belfast)$|^Europe\/(Jersey|Guernsey|Isle_of_Man)$/.test(tz)) use('GB');
    fetch('/api/geo', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.country) return;
      try { sessionStorage.setItem('cf-country', j.country); } catch (e) {}
      use(j.country);
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', detect); else setTimeout(detect, 0);

  /* ── Sound on/off button for videos marked data-sound-toggle ── */
  function soundButtons() {
    document.querySelectorAll('video[data-sound-toggle]').forEach(function (v) {
      if (v.dataset.soundReady) return; v.dataset.soundReady = '1';
      var box = v.parentNode; if (!box) return;
      var b = document.createElement('button'); b.type = 'button';
      b.setAttribute('style', 'position:absolute;right:12px;top:58px;display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border:0;border-radius:999px;background:rgba(28,10,27,0.72);color:#fff;font:800 13px Aileron,sans-serif;cursor:pointer;');
      function label() { b.textContent = v.muted ? '🔇 Tap for sound' : '🔊 Sound on'; b.setAttribute('aria-pressed', String(!v.muted)); }
      b.addEventListener('click', function () { v.muted = !v.muted; if (!v.muted) { v.play && v.play().catch(function () {}); } label(); });
      label(); box.appendChild(b);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', soundButtons); else setTimeout(soundButtons, 0);

  /* ── Newsletter pop-up: asks new visitors for their email (updates & discounts) ── */
  function newsletter() {
    if (navigator.webdriver) return;
    if (/^\/(signup|book|contact)(\/|$)/.test(location.pathname)) return;
    var KEY = 'cf-newsletter', now = Date.now(), st = null;
    try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (st && (st.done || (st.closed && now - st.closed < 7 * 864e5))) return;
    function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
    var shown = false, timer;
    var css = document.createElement('style');
    css.textContent =
      '.cf-nl{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(28,10,27,.55);opacity:0;transition:opacity .25s}' +
      '.cf-nl.is-open{opacity:1}' +
      '.cf-nl__card{position:relative;width:100%;max-width:460px;box-sizing:border-box;padding:40px 32px 28px;border-radius:28px;background:#480E43;color:#fff;font-family:Aileron,sans-serif;box-shadow:0 30px 80px rgba(28,10,27,.45);transform:translateY(16px);transition:transform .3s;clip-path:polygon(0 0,calc(100% - 40px) 0,100% 40px,100% 100%,0 100%)}' +
      '.cf-nl.is-open .cf-nl__card{transform:none}' +
      '.cf-nl__x{position:absolute;top:14px;right:46px;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-size:20px;line-height:36px;cursor:pointer}' +
      '.cf-nl__eb{display:inline-block;padding:5px 10px;background:#FBE836;color:#480E43;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}' +
      '.cf-nl h2{margin:16px 0 10px;font-family:Archivo,sans-serif;font-style:italic;font-stretch:125%;font-weight:800;font-size:30px;line-height:1.05;text-transform:uppercase;letter-spacing:-.01em}' +
      '.cf-nl h2 span{color:#FBE836}' +
      '.cf-nl p{margin:0;font-size:16px;line-height:1.55;color:#E8D6E6}' +
      '.cf-nl form{display:flex;flex-direction:column;gap:10px;margin-top:22px}' +
      '.cf-nl input[type=email]{min-height:52px;padding:0 18px;border-radius:999px;border:1.5px solid #8A4A85;background:#fff;color:#1C0A1B;font:600 16px Aileron,sans-serif;box-sizing:border-box;width:100%}' +
      '.cf-nl input[type=email]:focus{outline:3px solid #FBE836;outline-offset:2px}' +
      '.cf-nl button[type=submit]{min-height:52px;border:0;border-radius:999px;background:#ED3159;color:#fff;font:800 16px Aileron,sans-serif;cursor:pointer}' +
      '.cf-nl button[type=submit][disabled]{opacity:.6;cursor:wait}' +
      '.cf-nl__hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
      '.cf-nl__small{margin-top:12px!important;font-size:12.5px!important;color:#B9A5B7!important}' +
      '.cf-nl__no{margin-top:6px;background:none;border:0;color:#D9C9D7;font:600 14px Aileron,sans-serif;text-decoration:underline;cursor:pointer;align-self:center}' +
      '.cf-nl__err{min-height:18px;font-size:13px!important;color:#FBE836!important}' +
      '@media (max-width:640px){.cf-nl{align-items:flex-end;padding:0}.cf-nl__card{max-width:none;border-radius:28px 28px 0 0;padding:34px 22px 24px;clip-path:none}.cf-nl__x{right:14px}.cf-nl h2{font-size:26px}}' +
      '@media (prefers-reduced-motion:reduce){.cf-nl,.cf-nl__card{transition:none}}';
    function open() {
      if (shown) return; shown = true;
      window.removeEventListener('scroll', onScroll); clearTimeout(timer);
      document.head.appendChild(css);
      var last = document.activeElement;
      var w = document.createElement('div');
      w.className = 'cf-nl';
      w.innerHTML =
        '<div class="cf-nl__card" role="dialog" aria-modal="true" aria-labelledby="cf-nl-t">' +
        '<button type="button" class="cf-nl__x" aria-label="Close">×</button>' +
        '<div class="cf-nl__body"><span class="cf-nl__eb">Members-only perks</span>' +
        '<h2 id="cf-nl-t">Get updates &amp; <span>exclusive discounts</span></h2>' +
        '<p>Be the first to hear about new classes, challenges and special offers from Cyber Fitness.</p>' +
        '<form novalidate><label for="cf-nl-e" class="cf-nl__hp">Email address</label>' +
        '<input id="cf-nl-e" type="email" name="email" autocomplete="email" inputmode="email" placeholder="Your email address" required aria-label="Your email address">' +
        '<input class="cf-nl__hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<p class="cf-nl__err" role="alert"></p>' +
        '<button type="submit">Send me offers</button>' +
        '<button type="button" class="cf-nl__no">No thanks</button></form>' +
        '<p class="cf-nl__small">No spam. Unsubscribe any time.</p></div></div>';
      document.body.appendChild(w);
      var card = w.firstChild, f = w.querySelector('form'), e = w.querySelector('#cf-nl-e'), err = w.querySelector('.cf-nl__err');
      requestAnimationFrame(function () { w.classList.add('is-open'); setTimeout(function () { try { e.focus({ preventScroll: true }); } catch (x) {} }, 250); });
      function close(done) {
        save(done ? { done: 1 } : { closed: Date.now() });
        w.classList.remove('is-open'); document.removeEventListener('keydown', onKey);
        setTimeout(function () { w.remove(); }, 260);
        if (last && last.focus) try { last.focus({ preventScroll: true }); } catch (x) {}
      }
      function onKey(ev) {
        if (ev.key === 'Escape') close(false);
        if (ev.key === 'Tab') {
          var fs = card.querySelectorAll('button,input:not(.cf-nl__hp)'); if (!fs.length) return;
          var a = fs[0], z = fs[fs.length - 1];
          if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); z.focus(); }
          else if (!ev.shiftKey && document.activeElement === z) { ev.preventDefault(); a.focus(); }
        }
      }
      document.addEventListener('keydown', onKey);
      w.addEventListener('click', function (ev) { if (ev.target === w) close(false); });
      w.querySelector('.cf-nl__x').addEventListener('click', function () { close(false); });
      w.querySelector('.cf-nl__no').addEventListener('click', function () { close(false); });
      f.addEventListener('submit', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var v = (e.value || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { err.textContent = 'Please enter a valid email address.'; e.focus(); return; }
        err.textContent = '';
        var b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Saving…';
        fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: v, website: f.website.value, page: location.pathname }) })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function () {
            save({ done: 1 });
            w.querySelector('.cf-nl__body').innerHTML =
              '<span class="cf-nl__eb">You’re in</span><h2 id="cf-nl-t">Thank you! <span>Watch your inbox.</span></h2>' +
              '<p>We’ll send you class updates and member-only discounts. Ready to start now?</p>' +
              '<form><a href="/signup" style="display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:999px;background:#ED3159;color:#fff;font-weight:800;text-decoration:none">Join Cyber Fitness now</a>' +
              '<button type="button" class="cf-nl__no">Close</button></form>';
            w.querySelector('.cf-nl__no').addEventListener('click', function () { close(true); });
          })
          .catch(function () { b.disabled = false; b.textContent = 'Send me offers'; err.textContent = 'Something went wrong. Please try again.'; });
      }, true);
    }
    function onScroll() {
      var h = document.documentElement.scrollHeight - innerHeight;
      if (h > 0 && scrollY / h > 0.35) open();
    }
    timer = setTimeout(open, 12000);
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', newsletter); else setTimeout(newsletter, 0);
})();
