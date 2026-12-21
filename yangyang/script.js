/* YANGYANG LAND — interactions */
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
  if (toggle) toggle.addEventListener('click', openDrawer);
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) closeDrawer();
      var a = e.target.closest ? e.target.closest('a') : null;
      if (a) closeDrawer();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer && !drawer.hidden) closeDrawer();
  });

  /* ---------- Concept tabs (A / B / C / D) ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.plan-tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.plan-panel'));

  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      var on = p.id === tab.getAttribute('aria-controls');
      if (on) p.removeAttribute('hidden'); else p.setAttribute('hidden', '');
    });
    if (focus) tab.focus();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab, false); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

  /* ---------- Media view switch (16:9 / 9:16) ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.plan-panel'), function (panel) {
    var media = panel.querySelector('.plan-media');
    var frame = panel.querySelector('.plan-frame');
    var source = panel.querySelector('.plan-frame source');
    var img = panel.querySelector('.plan-frame img');
    var chips = Array.prototype.slice.call(panel.querySelectorAll('.media-chip'));
    if (!media || !frame || !img || !chips.length) return;

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var webp = chip.getAttribute('data-webp');
        var jpg = chip.getAttribute('data-jpg');
        var alt = chip.getAttribute('data-alt') || '';
        if (source && webp) source.setAttribute('srcset', webp);
        img.setAttribute('src', jpg || img.getAttribute('src'));
        img.setAttribute('alt', alt);
        media.classList.toggle('is-tall', chip.getAttribute('data-ratio') === 'tall');
      });
    });
  });

  /* ---------- 상세 수지분석표 엑셀(.xlsx) 다운로드 ----------
     웹·미니앱 모두에서 저장/공유 시트가 뜨도록 fetch → blob 다운로드.
     (fetch 실패 시 원래 href 로 이동) */
  Array.prototype.forEach.call(document.querySelectorAll('a[data-xlsx]'), function (a) {
    a.addEventListener('click', function (e) {
      if (!window.fetch || !window.URL || !URL.createObjectURL) return;
      e.preventDefault();
      var name = a.getAttribute('download') || 'yangyang-8665-feasibility.xlsx';
      var href = a.getAttribute('href');
      var MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      function save(blob) {
        var url = URL.createObjectURL(new Blob([blob], { type: MIME }));
        var t = document.createElement('a');
        t.href = url; t.download = name; t.style.display = 'none';
        document.body.appendChild(t);
        t.click();
        setTimeout(function () {
          if (t.parentNode) t.parentNode.removeChild(t);
          try { URL.revokeObjectURL(url); } catch (err) {}
        }, 5000);
      }
      /* 미니앱: 페이지 안에 base64 로 심어 둔 엑셀 원본을 바로 내려받기 */
      if (window.__YY_XLSX_B64) {
        try {
          var bin = atob(window.__YY_XLSX_B64);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          save(bytes);
          return;
        } catch (err) {}
      }
      fetch(href).then(function (r) {
        if (!r.ok) throw new Error('xlsx ' + r.status);
        return r.blob();
      }).then(save).catch(function () { window.location.href = href; });
    });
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
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }
})();
