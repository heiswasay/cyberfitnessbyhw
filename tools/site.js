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
})();
