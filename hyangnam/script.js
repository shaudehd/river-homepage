/* 화성 향남 롯데캐슬 시그니처 — landing interactions (no dependencies) */
(function () {
  'use strict';
  var docEl = document.documentElement;
  docEl.classList.remove('no-js');

  /* ---------- Header scrolled state ---------- */
  var header = document.getElementById('siteHeader');
  function onScroll() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 24);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile drawer ---------- */
  var toggle = document.getElementById('navToggle');
  var drawer = document.getElementById('mobileDrawer');
  var closeBtn = document.getElementById('drawerClose');

  function openDrawer() {
    if (!drawer) return;
    drawer.hidden = false;
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus();
  }
  function closeDrawer() {
    if (!drawer) return;
    drawer.hidden = true;
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
    document.body.style.overflow = '';
  }
  if (toggle) toggle.addEventListener('click', function () {
    if (drawer && !drawer.hidden) closeDrawer(); else openDrawer();
  });
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) closeDrawer();
      var a = e.target.closest ? e.target.closest('a') : null;
      if (a) closeDrawer();
    });
  }

  /* ---------- Escape closes drawer / lightbox ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (drawer && !drawer.hidden) closeDrawer();
      if (lightbox && !lightbox.hidden) closeLightbox();
    }
  });

  /* ---------- Reveal on scroll ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Contract burden calculator ---------- */
  var TYPES = {
    '84': { name: '전용 84㎡ · 84A~84G', total: '4억 6,700만 원', down: '2,335만 원', mid: '2억 8,020만 원', midNote: '6회 분납 · 회당 4,670만 원', bal: '1억 6,345만 원', balcony: '2,430만~2,670만 원' },
    '102': { name: '전용 102㎡', total: '5억 9,500만 원', down: '2,975만 원', mid: '3억 5,700만 원', midNote: '6회 분납 · 회당 5,950만 원', bal: '2억 825만 원', balcony: '3,110만 원' },
    '112': { name: '전용 112㎡', total: '5억 9,700만 원', down: '2,985만 원', mid: '3억 5,820만 원', midNote: '6회 분납 · 회당 5,970만 원', bal: '2억 895만 원', balcony: '3,500만 원' },
    '120': { name: '전용 120㎡', total: '6억 4,700만 원', down: '3,235만 원', mid: '3억 8,820만 원', midNote: '6회 분납 · 회당 6,470만 원', bal: '2억 2,645만 원', balcony: '3,710만 원' }
  };
  var calcTabs = Array.prototype.slice.call(document.querySelectorAll('.calc-tab'));
  var calcEls = {
    type: document.getElementById('calcTypeName'),
    total: document.getElementById('calcTotal'),
    down: document.getElementById('calcDown'),
    mid: document.getElementById('calcMid'),
    midNote: document.getElementById('calcMidNote'),
    bal: document.getElementById('calcBal'),
    balcony: document.getElementById('calcBalcony')
  };
  var priceRows = Array.prototype.slice.call(document.querySelectorAll('.price-table tbody tr'));

  function selectType(type, focus) {
    var data = TYPES[type];
    if (!data) return;
    calcTabs.forEach(function (t) {
      var on = t.getAttribute('data-type') === type;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    if (calcEls.type) calcEls.type.textContent = data.name;
    if (calcEls.total) calcEls.total.textContent = data.total;
    if (calcEls.down) calcEls.down.textContent = data.down;
    if (calcEls.mid) calcEls.mid.textContent = data.mid;
    if (calcEls.midNote) calcEls.midNote.textContent = data.midNote;
    if (calcEls.bal) calcEls.bal.textContent = data.bal;
    if (calcEls.balcony) calcEls.balcony.textContent = data.balcony;
    priceRows.forEach(function (row) {
      row.classList.toggle('is-current', row.getAttribute('data-type-row') === type);
    });
  }

  calcTabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectType(tab.getAttribute('data-type'), false); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = calcTabs[(i + 1) % calcTabs.length];
      else if (e.key === 'ArrowLeft') next = calcTabs[(i - 1 + calcTabs.length) % calcTabs.length];
      else if (e.key === 'Home') next = calcTabs[0];
      else if (e.key === 'End') next = calcTabs[calcTabs.length - 1];
      if (next) { e.preventDefault(); selectType(next.getAttribute('data-type'), true); }
    });
  });

  /* ---------- Gallery lightbox ---------- */
  var lightbox = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var lbTitle = document.getElementById('lbTitle');
  var lbDesc = document.getElementById('lbDesc');
  var lbClose = document.getElementById('lbClose');
  var lastFocus = null;

  function openLightbox(btn) {
    if (!lightbox || !lbImg) return;
    var full = btn.getAttribute('data-full');
    var title = btn.getAttribute('data-title') || '';
    var desc = btn.getAttribute('data-desc') || '';
    var img = btn.querySelector('img');
    lbImg.src = full;
    lbImg.alt = (img && img.alt) ? img.alt : title;
    if (lbTitle) lbTitle.textContent = title;
    if (lbDesc) lbDesc.textContent = desc;
    lastFocus = btn;
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lbClose) lbClose.focus();
  }
  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.g-open'), function (btn) {
    btn.addEventListener('click', function () { openLightbox(btn); });
  });
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }
})();
