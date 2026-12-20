/* ==========================================================================
   RIVER — 리버(RIVER) 공식 홈페이지 v2
   헤더 상태 · 모바일 드로어 · 웹 폰트/네이티브 메일 링크 전환 (의존성 없음)
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;

  root.classList.remove('no-js');
  root.classList.add('js');

  /* 라이브 웹(riverkr.co.kr 또는 로컬 미리보기)에서만 웹 폰트와 mailto: 를 씁니다.
     Pickle 미니앱 화면은 네트워크·mailto: 를 열지 않으므로 앱 내장 폰트와 prompt: 링크를 씁니다. */
  var IS_WEB_HOST = (function () {
    var host = location.hostname || '';
    return /(^|\.)riverkr\.co\.kr$/.test(host) || host === 'localhost' || host === '127.0.0.1';
  })();

  function loadWebFonts() {
    if (!IS_WEB_HOST) return;
    [
      'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
      'https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400..700&family=Hahmlet:wght@400;500;600;700&display=swap'
    ].forEach(function (href) {
      var link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      doc.head.appendChild(link);
    });
  }

  function useNativeSchemes() {
    if (!IS_WEB_HOST) return;
    var links = doc.querySelectorAll('[data-href-web]');
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute('href', links[i].getAttribute('data-href-web'));
    }
  }

  /* ---------------------------------------------------------------- header */
  var header = doc.getElementById('siteHeader');
  function onScroll() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle('scrolled', y > 24);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------------------------------------------------------- drawer */
  var drawer = doc.getElementById('mobileDrawer');
  var toggle = doc.getElementById('navToggle');
  var closeBtn = doc.getElementById('drawerClose');
  var lastFocused = null;

  function openDrawer() {
    if (!drawer || !toggle) return;
    lastFocused = doc.activeElement;
    drawer.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', '메뉴 닫기');
    doc.body.style.overflow = 'hidden';
    var first = drawer.querySelector('a, button');
    if (first) first.focus({ preventScroll: true });
  }

  function closeDrawer(restoreFocus) {
    if (!drawer || !toggle) return;
    drawer.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', '메뉴 열기');
    doc.body.style.overflow = '';
    if (restoreFocus && lastFocused && lastFocused.focus) {
      lastFocused.focus({ preventScroll: true });
    }
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      if (drawer && drawer.classList.contains('open')) closeDrawer(true);
      else openDrawer();
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', function () { closeDrawer(true); });
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) closeDrawer(true);
      var link = e.target.closest ? e.target.closest('a') : null;
      if (link) closeDrawer(false);
    });
  }
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer && drawer.classList.contains('open')) closeDrawer(true);
    if (e.key === 'Tab' && drawer && drawer.classList.contains('open')) {
      var nodes = drawer.querySelectorAll('a[href], button');
      if (!nodes.length) return;
      var first = nodes[0];
      var last = nodes[nodes.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  loadWebFonts();
  useNativeSchemes();
})();
