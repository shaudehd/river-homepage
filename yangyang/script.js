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

  /* ---------- 수지분석표 다운로드 ----------
     정적 파일 직접 링크(<a href="...xlsx" download> / <a href="...pdf" target="_blank">)로 동작합니다.
     카카오톡·당근 인앱 브라우저에서 막히던 fetch → blob → URL.createObjectURL → a.click()
     가로채기 코드는 제거했습니다(인앱 WebView는 blob 다운로드를 처리하지 못함). */

  /* ---------- 실물 드론 브리핑 영상 재생 이벤트 (GA4) ---------- */
  var droneVideo = document.getElementById('yangyangDroneVideo');
  if (droneVideo && typeof window.gtag === 'function') {
    droneVideo.addEventListener('play', function () {
      if (droneVideo.getAttribute('data-tracked')) return;
      droneVideo.setAttribute('data-tracked', '1');
      window.gtag('event', 'drone_video_play', {
        site: 'yangyang', video: 'yangyang-drone-v2', transport_type: 'beacon'
      });
    });
  }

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
