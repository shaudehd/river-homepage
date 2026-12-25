/*
 * CHAIN BLAST — Main state machine + input + animation timeline (v0.5)
 * Modes: title -> play -> over(inf) | clear(chapter) | fail(chapter)
 * v0.2: drag predictive preview, first-game interactive finger tutorial,
 * STAGE goal bar + celebration, always-on rule badges + help popup.
 * v0.3: coin wallet + flying coin pop, skin shop (4 themes, live re-skin),
 * achievement badges + toasts, date-seeded daily missions with [받기] claim.
 * v0.4: 12-chapter campaign (default PLAY), MOVES budget + objective chips,
 * CHAPTER CLEAR! ★★★ / OUT OF MOVES screens, chapter map, ice layer,
 * expanding grid (locked sky rows unlock with EXPANDED! +2 ROWS!),
 * 3 booster items (hammer / bomb / shuffle) with coin purchase popup,
 * infinite mode kept as a small title button.
 * v0.5: clear treasure chest (3-pick-1: open button -> 3 gold chests ->
 * lid burst reveal with odds), WIN STREAK badge + streak>=2 free BONUS BOMB
 * drop + streak>=3 +25% coins, CLUTCH CLEAR badge, MOVES<=4 heartbeat
 * tension (border + critical moves pulse + tickUrgent + chip), combo burst
 * chords and 0.09s hitstop + board zoom pulse on combo>=3 / chain>=2.
 * v0.6 (release prep): 7-day check-in rewards (KST date, 1/day, 7-day cycle)
 * with a compact title button + red dot and modal, date-seeded DAILY CHALLENGE
 * entry card on the chapter map (+120 coins first clear, challenge streak,
 * practice replays), 30-chapter map, privacy/terms links + 2-step
 * "모든 데이터 초기화" (data deletion) in the help panel.
 */
(function () {
  'use strict';

  var Core = window.ChainBlastCore;
  var Audio = window.ChainBlastAudio;
  var RendererNS = window.ChainBlastRenderer;

  var BEST_KEY = 'chain-blast:best';
  var TUTORIAL_KEY = 'chain-blast:tutorial-done';
  var PROFILE_KEY = 'chain-blast:profile';
  var SEASON_URL = 'data/seasons/s01-neon-tokyo.json';
  var CHAPTERS_URL = 'data/chapters.json';

  var canvas, appEl, scoreEl, bestEl, comboBadge, feverFill, feverTurnsEl, muteBtn;
  var stageRow, stageLabel, stageFill, stageTargetEl;
  var chapterRow, chapterLabel, chapterTitleEl, movesLabelEl, movesCountEl, chapterObjs;
  var boosterBar, boosterHintEl;
  var titleScreen, playBtn, playSubEl, titleBestEl, gameOverScreen, finalScoreEl, finalBestEl, newBestEl, reviveBtn, retryBtn;
  var finalStageEl, finalStagePctEl, titleHelpBtn, infiniteBtn;
  var chapterClearScreen, clearChapterEl, clearNameEl, clearStarsEl, clearScoreEl, clearCoinsEl, clearItemsEl, nextChapterBtn, clearRetryBtn, clearMapBtn;
  var chapterFailScreen, failTitleEl, failSubEl, failScoreEl, failObjsEl, continueBtn, failRetryBtn, failMapBtn;
  var chapterScreen, chapterGrid, chapterProgressEl, chapterCloseBtn;
  var buyScreen, buyIcoEl, buyTitleEl, buyDescEl, buyWalletEl, buyOkBtn, buyCancelBtn;
  var helpBtn, helpScreen, helpCloseBtn, helpTutorialBtn;
  var coinChip, coinCountEl, titleCoinEl, skinBtn, achBtn, missionBtn, chapterBtn, titleSkinBtn, titleAchBtn, titleMissionBtn, titleChapterBtn;
  var skinScreen, skinList, skinCloseBtn, skinCoinCountEl;
  var achScreen, achList, achCountEl, achTotalEl, achCloseBtn;
  var missionScreen, missionList, missionDateEl, missionCloseBtn;
  var toastLayer, coinLayer;
  // v0.5 elements
  var streakBadgeEl, tensionChipEl, clearStreakBadgeEl, clearStreakBonusEl, clearClutchBadgeEl;
  var chestPanelEl, chestOpenBtn, chestRowEl, chestResultEl, chestOddsEl;
  // v0.6 elements
  var clearKickerEl, checkinBtn, titleCheckinBtn, mapCheckinBtn;
  var checkinScreen, checkinGrid, checkinTotalEl, checkinNoteEl, checkinClaimBtn, checkinCloseBtn;
  var dailyChallengeCard, dailyChallengeDateEl, dailyChallengeInfoEl, dailyChallengeBadgeEl;
  var resetDataBtn, resetConfirm, resetConfirmYes, resetConfirmNo;
  // v0.6.1: one short toast the first time a 3x3 bomb appears in the tray in a run
  var bombToastShown = false;

  var renderer = null;
  var season = null;
  var state = null;
  var profile = null;
  var activeModal = null; // 'skin' | 'ach' | 'mission' | 'chapter' | 'buy' | null
  var missionNotified = {};
  var coinBumpTimer = 0;
  var best = 0;
  var isNewBest = false;
  var tutorialDone = false;
  var forceTutorial = false;
  var helpOpen = false;
  var tutorial = { active: false, startAt: 0, targetRow: 7, targetCol: 7, slotIndex: 0, nudgeAt: -1 };
  var tutorialPreview = null;
  var pendingTutorialClear = false;
  var stageFlashTimer = 0;

  var mode = 'title'; // 'title' | 'play' | 'over' | 'clear' | 'fail'
  var viewBoard = null;
  var viewIce = null;
  var backdropBoard = null;
  var backdropTray = [null, null, null];

  // v0.4 interaction state
  var armedBooster = null;      // 'hammer' | 'bomb' | null
  var boosterHover = null;      // {r, c} under the mouse while armed
  var buyItemId = null;         // booster id shown in the buy popup
  var expandAnim = null;        // { rows: [..], startAt, dur }
  var lastClearInfo = null;     // { chapterId, stars, nextId }
  var pendingClear = null;      // { res, at }
  var pendingFail = null;       // { res, at }

  // v0.5 state
  var pendingFailReset = false; // fail screen shown, waiting: continue keeps the streak, retry/map resets it
  var chest = { ready: false, revealed: false, done: false, rewards: [], picked: -1, clearCoins: 0, result: null };
  var zoomFx = { startAt: -1, dur: 0.34, amt: 0.04 };
  var tensionChipShown = false;
  var lastSfx = { tickUrgentAt: -1, comboBurstAt: -1, chestOpenAt: -1, jackpotAt: -1, streakDropAt: -1, hitstopAt: -1 };
  var chestForce = null;       // debug hook: force the next 3 chest rewards (not used by gameplay)
  var lastScene = null;        // last rendered scene snapshot (debug hook)

  var clock = 0;
  var lastTs = 0;
  var timeScale = 1;
  var hitstopUntil = 0;

  var resolving = false;
  var anim = null;
  var pendingGameOverAt = 0;

  var selectedSlot = null;
  var pointer = null;
  var drag = null;
  var ghost = null;

  var shake = { time: 0, dur: 0, mag: 0 };
  var flash = { alpha: 0, color: '#ffffff', decay: 3 };

  /* ------------------------------------------------------------------ */
  /* Storage                                                             */
  /* ------------------------------------------------------------------ */

  function loadBest() {
    try {
      var v = parseInt(window.localStorage.getItem(BEST_KEY), 10);
      return isFinite(v) && v > 0 ? v : 0;
    } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { window.localStorage.setItem(BEST_KEY, String(v)); } catch (e) {}
  }

  function loadTutorialDone() {
    try { return window.localStorage.getItem(TUTORIAL_KEY) === '1'; }
    catch (e) { return false; }
  }
  function saveTutorialDone() {
    try { window.localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) {}
  }
  function readForceTutorial() {
    try {
      var q = String(window.location.search || '');
      return /[?&]tutorial=1(?:&|$)/.test(q);
    } catch (e) { return false; }
  }

  function formatScore(n) {
    try { return Number(n || 0).toLocaleString('en-US'); }
    catch (e) { return String(n || 0); }
  }

  /* ------------------------------------------------------------------ */
  /* v0.3/v0.4: persistent profile (coins · skins · badges · daily ·
   * items · chapter records)                                             */
  /* ------------------------------------------------------------------ */

  function loadProfile() {
    try {
      var raw = window.localStorage.getItem(PROFILE_KEY);
      if (raw) return Core.normalizeProfile(JSON.parse(raw), Core.localDateKey());
    } catch (e) {}
    return Core.createProfile(Core.localDateKey());
  }

  function saveProfile() {
    try { window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) {}
  }

  function ensureDaily() {
    var today = Core.localDateKey();
    if (!profile.daily || profile.daily.date !== today) {
      profile.daily = Core.createDaily(today);
      missionNotified = {};
      saveProfile();
      return true;
    }
    profile.daily = Core.normalizeDaily(profile.daily, today);
    return false;
  }

  function currentTheme() {
    var skin = Core.getSkin(profile && profile.activeSkin);
    return (skin && skin.theme) || (season && season.theme) || {};
  }

  function applySkinTheme() {
    var th = currentTheme();
    if (renderer) renderer.setTheme(th);
    var st = document.documentElement.style;
    if (th.background) st.setProperty('--bg', th.background);
    if (th.backgroundGlow) st.setProperty('--bg-glow', th.backgroundGlow);
    if (th.backgroundBottom) st.setProperty('--bg-2', th.backgroundBottom);
    if (th.accent) st.setProperty('--accent', th.accent);
    if (th.fever) st.setProperty('--fever', th.fever);
    if (th.danger) st.setProperty('--danger', th.danger);
    if (th.text) st.setProperty('--text', th.text);
    if (th.textDim) st.setProperty('--dim', th.textDim);
    if (th.palette && th.palette[1]) st.setProperty('--magenta', th.palette[1].base);
    document.body.setAttribute('data-skin', (profile && profile.activeSkin) || 'neon-tokyo');
  }

  /* ------------------------------------------------------------------ */
  /* Season + chapters loading (embedded first, live JSON override http) */
  /* ------------------------------------------------------------------ */

  function loadSeason() {
    var embedded = null;
    var list = window.CHAIN_BLAST_SEASONS;
    if (list && list.id) embedded = list;
    if (!embedded && Array.isArray(window.CHAIN_BLAST_SEASONS) && window.CHAIN_BLAST_SEASONS.length) embedded = window.CHAIN_BLAST_SEASONS[0];
    if (embedded) season = embedded;
    if (typeof fetch !== 'function') return Promise.resolve(season);
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return Promise.resolve(season);
    return fetch(SEASON_URL, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('season fetch ' + r.status); return r.json(); })
      .then(function (json) {
        if (json && json.theme && json.rules) {
          season = json;
          if (renderer) renderer.setSeason(season);
        }
        return season;
      })
      .catch(function () { return season; });
  }

  function loadChapters() {
    if (typeof fetch !== 'function') return Promise.resolve(Core.CHAPTERS.length);
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return Promise.resolve(Core.CHAPTERS.length);
    return fetch(CHAPTERS_URL, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('chapters fetch ' + r.status); return r.json(); })
      .then(function (json) {
        if (json && Array.isArray(json.chapters) && json.chapters.length) Core.setChapters(json.chapters);
        return Core.CHAPTERS.length;
      })
      .catch(function () { return Core.CHAPTERS.length; });
  }

  /* ------------------------------------------------------------------ */
  /* v0.5: WIN STREAK · CLUTCH · treasure chest helpers                  */
  /* ------------------------------------------------------------------ */

  function updateStreakHud() {
    if (!streakBadgeEl) return;
    var info = Core.streakInfo(profile && profile.streak);
    if (info.active) {
      streakBadgeEl.textContent = info.label;
      streakBadgeEl.classList.remove('hidden');
      streakBadgeEl.classList.toggle('hot', info.streak >= 2);
    } else {
      streakBadgeEl.classList.add('hidden');
      streakBadgeEl.textContent = '';
    }
  }

  function resetPendingFailStreak() {
    if (!pendingFailReset) return;
    pendingFailReset = false;
    if (profile && profile.streak) {
      Core.resetStreak(profile);
      saveProfile();
      updateRewardHud();
    }
    updateStreakHud();
  }

  function resetChest() {
    chest = { ready: false, revealed: false, done: false, rewards: [], picked: -1, clearCoins: 0, result: null };
    if (chestOpenBtn) chestOpenBtn.classList.remove('hidden');
    if (chestRowEl) {
      chestRowEl.classList.add('hidden');
      var btns = chestRowEl.querySelectorAll('.chest-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.remove('open', 'revealed', 'sealed', 'jackpot');
        btns[i].disabled = false;
        var b = btns[i].querySelector('.chest-reward b');
        var e = btns[i].querySelector('.chest-reward em');
        if (b) b.textContent = '';
        if (e) e.textContent = '';
      }
    }
    if (chestResultEl) { chestResultEl.classList.add('hidden'); chestResultEl.classList.remove('jackpot', 'other-win'); chestResultEl.textContent = ''; }
  }

  function renderChestOdds() {
    if (!chestOddsEl) return;
    var pool = Core.chestPool();
    var parts = [];
    for (var i = 0; i < pool.length; i++) parts.push('<span class="odd">' + pool[i].icon + ' ' + pool[i].short + ' ' + pool[i].pct + '%</span>');
    chestOddsEl.innerHTML = '<span class="odd lead">공정 난수 확률</span> · ' + parts.join(' · ');
  }

  function fairRng() {
    var seed = 0;
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        var a = new Uint32Array(1);
        window.crypto.getRandomValues(a);
        seed = a[0] >>> 0;
        var b = new Uint32Array(1);
        window.crypto.getRandomValues(b);
        seed = (seed ^ Math.imul((b[0] >>> 0), 2654435761)) >>> 0;
      }
    } catch (e) { seed = 0; }
    if (!seed) seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    return Core.mulberry32(seed);
  }

  function openChestPanel() {
    if (mode !== 'clear' || chest.revealed) return;
    Audio.unlock();
    chest.revealed = true;
    if (chestForce && chestForce.length) {
      chest.rewards = [];
      for (var fi = 0; fi < 3; fi++) {
        var rw = Core.findChestReward(chestForce[fi % chestForce.length]) || Core.rollChestReward(fairRng());
        chest.rewards.push({
          id: rw.id, icon: rw.icon, label: rw.label, short: rw.short, kind: rw.kind, item: rw.item || null,
          amount: rw.amount, weight: rw.weight, rarity: rw.rarity, tag: rw.tag,
          pct: Math.round((rw.weight / Core.CHEST_TOTAL_WEIGHT) * 1000) / 10
        });
      }
      chestForce = null; // one-shot debug override
    } else {
      chest.rewards = Core.rollChests(fairRng(), 3);
    }
    if (chestOpenBtn) chestOpenBtn.classList.add('hidden');
    if (chestRowEl) {
      chestRowEl.classList.remove('hidden');
      var btns = chestRowEl.querySelectorAll('.chest-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.add('sealed');
        btns[i].disabled = false;
      }
    }
    Audio.ui();
    Audio.vibrate(12);
  }

  function chestRewardText(rw) {
    if (!rw) return '';
    if (rw.kind === 'double') return '\ucf54\uc778 2\ubc30';
    return rw.short || rw.label;
  }

  function pickChest(index) {
    if (mode !== 'clear' || !chest.revealed || chest.done) return;
    if (index < 0 || index > 2) return;
    chest.done = true;
    chest.picked = index;
    var reward = chest.rewards[index];
    var applied = Core.applyChestReward(profile, reward, { clearCoins: chest.clearCoins });
    chest.result = applied;
    saveProfile();
    updateRewardHud();

    var btns = chestRowEl ? chestRowEl.querySelectorAll('.chest-btn') : [];
    for (var i = 0; i < btns.length; i++) {
      var rw = chest.rewards[i];
      var b = btns[i].querySelector('.chest-reward b');
      var e = btns[i].querySelector('.chest-reward em');
      if (b) b.textContent = rw.icon;
      if (e) e.textContent = chestRewardText(rw);
      btns[i].disabled = true;
      btns[i].classList.remove('sealed');
      if (i === index) {
        btns[i].classList.add('open');
        if (rw.id === 'jackpot') btns[i].classList.add('jackpot');
      } else {
        btns[i].classList.add('revealed');
        if (rw.id === 'jackpot') btns[i].classList.add('jackpot');
      }
    }

    if (chestResultEl) {
      chestResultEl.classList.remove('hidden', 'jackpot', 'other-win');
      if (applied.jackpot) {
        chestResultEl.classList.add('jackpot');
        chestResultEl.textContent = '\ud83c\udfc6 JACKPOT! +200 \ucf54\uc778! \ud83c\udfc6';
      } else if (applied.doubled) {
        chestResultEl.textContent = '\u2728 \ucf54\uc778 2\ubc30! +' + applied.coins + ' \ucf54\uc778 \ucd94\uac00!';
      } else if (applied.kind === 'item') {
        var id = applied.id;
        var nm = id === 'hammer' ? '\ud574\uba38' : (id === 'shuffle' ? '\uc154\ud50c' : '\ud3ed\ud0c4');
        chestResultEl.textContent = reward.icon + ' \ubb34\ub8cc ' + nm + ' \u00d71 \ud68d\ub4dd!';
      } else {
        chestResultEl.textContent = reward.icon + ' +' + applied.coins + ' \ucf54\uc778 \ud68d\ub4dd!';
      }
      // 앗으로 바로 보여주는 시선 유도: 선택한 상자가 아니었던 상자에 JACKPOT이 있으면 한 마디더
      var better = null;
      for (var k = 0; k < chest.rewards.length; k++) {
        if (k === index) continue;
        var other = chest.rewards[k];
        if (other.id === 'jackpot' && reward.id !== 'jackpot') better = other;
      }
      if (better) {
        window.setTimeout(function () {
          if (mode !== 'clear' || !chestResultEl) return;
          chestResultEl.classList.add('other-win');
          chestResultEl.textContent = '\uc544, \uc606 \uc0c1\uc790\uc5d0 ' + better.icon + ' ' + better.short + '\uc774 \uc788\uc5c8\ub124! \ub2e4\uc74c \ud310\uc5d0 \ub610 \ubf51\uc790!';
        }, 1400);
      }
    }

    // audio + haptics + flying coins
    Audio.chestOpen();
    lastSfx.chestOpenAt = clock;
    Audio.vibrate([0, 25, 35, 45]);
    if (applied.jackpot) {
      lastSfx.jackpotAt = clock;
      window.setTimeout(function () { if (mode === 'clear') Audio.jackpot(); }, 260);
      Audio.vibrate([0, 30, 40, 30, 40, 90]);
      flash.color = '#ffd43b';
      flash.alpha = Math.max(flash.alpha, 0.4);
      flash.decay = 2.6;
    } else if (applied.coins > 0) {
      window.setTimeout(function () { if (mode === 'clear') Audio.coinBig(); }, 220);
    } else if (applied.kind === 'item') {
      window.setTimeout(function () { if (mode === 'clear') Audio.buy(); }, 200);
    }
    if (chestRowEl && btns[index]) {
      var rr = btns[index].getBoundingClientRect();
      if (rr.width) flyCoinsAt(rr.left + rr.width / 2, rr.top + rr.height * 0.45, applied.jackpot ? 8 : Math.min(6, Math.max(2, Math.round((applied.coins || 20) / 40))));
    }
  }

  /* ------------------------------------------------------------------ */
  /* v0.6: 7-day check-in · daily challenge · data reset                 */
  /* ------------------------------------------------------------------ */

  function todayKey() { return Core.kstDateKey(); }

  function checkinRewardShort(rw) {
    if (rw.kind === 'coins') return '+' + rw.amount;
    if (rw.kind === 'item') return (rw.item === 'hammer' ? '해머' : (rw.item === 'bomb' ? '폭탄' : '셔플')) + '×' + rw.amount;
    return rw.coins + '💰 + 🔄×' + (rw.items && rw.items.shuffle ? rw.items.shuffle : 1);
  }

  function renderCheckin() {
    if (!checkinGrid || !profile) return;
    var dk = todayKey();
    var st = Core.checkinStatus(profile, dk);
    var list = Core.checkinRewards();
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var cls = '';
      var badge = '';
      if (st.claimedToday) {
        if (r.day <= st.day) { cls = ' done'; if (r.day === st.day) { cls += ' today'; badge = '✓'; } }
      } else if (r.day < st.nextDay) {
        cls = ' done'; badge = '✓';
      } else if (r.day === st.nextDay) {
        cls = ' current'; badge = r.jackpot ? '★' : '오늘';
      }
      html += '<div class="ci-card day' + r.day + cls + (r.jackpot ? ' jackpot' : '') + '" data-day="' + r.day + '">' +
        '<span class="ci-no">DAY ' + r.day + (r.jackpot ? ' 🏆' : '') + '</span>' +
        '<span class="ci-ico">' + r.icon + '</span>' +
        '<span class="ci-reward">' + checkinRewardShort(r) + '</span>' +
        '<span class="ci-state">' + badge + '</span>' +
        '</div>';
    }
    checkinGrid.innerHTML = html;
    if (checkinTotalEl) checkinTotalEl.textContent = String(st.total);
    if (checkinClaimBtn) {
      if (st.canClaim) {
        var rw = list[st.nextDay - 1];
        checkinClaimBtn.disabled = false;
        checkinClaimBtn.classList.remove('locked');
        checkinClaimBtn.textContent = 'DAY ' + st.nextDay + ' 출석 체크! (' + rw.label + ')';
      } else {
        checkinClaimBtn.disabled = true;
        checkinClaimBtn.classList.add('locked');
        checkinClaimBtn.textContent = '오늘 출석 완료 ✓ 내일 또 오세요!';
      }
    }
    if (checkinNoteEl) {
      checkinNoteEl.textContent = st.claimedToday
        ? ('오늘 DAY ' + st.day + ' 수령 완료 · 누적 ' + st.total + '일 · 내일 ' + (st.day >= 7 ? 'DAY 1' : 'DAY ' + (st.day + 1)) + ' 보상이 기다려요!')
        : (st.cycleReset ? '7일 완주! 다음 사이클 DAY 1 보상(+30 코인)부터 다시 시작합니다.' : ('오늘 수령 가능: DAY ' + st.nextDay + ' · ' + list[st.nextDay - 1].label + ' · 누적 ' + st.total + '일'));
    }
  }

  function updateCheckinDots() {
    if (!profile) return;
    var ready = Core.checkinStatus(profile, todayKey()).canClaim;
    setDot(checkinBtn, ready);
    setDot(titleCheckinBtn, ready);
    setDot(mapCheckinBtn, ready);
  }

  function claimCheckinToday() {
    if (!profile) return;
    var dk = todayKey();
    var res = Core.claimCheckin(profile, dk);
    if (!res.ok) {
      if (res.reason === 'already_claimed') Audio.error();
      renderCheckin();
      return;
    }
    saveProfile();
    if (res.jackpot) {
      Audio.jackpot();
      Audio.vibrate([0, 30, 40, 30, 40, 90]);
      flash.color = '#ffd43b';
      flash.alpha = Math.max(flash.alpha, 0.4);
      flash.decay = 2.6;
    } else if (res.coins > 0) {
      Audio.coinBig();
      Audio.vibrate(25);
    } else {
      Audio.buy();
      Audio.vibrate(25);
    }
    showToast(res.reward.icon, 'DAY ' + res.day + ' 출석 완료!', res.reward.label + ' · 누적 ' + res.total + '일', 'checkin');
    if (checkinClaimBtn) {
      var r = checkinClaimBtn.getBoundingClientRect();
      if (r.width) flyCoinsAt(r.left + r.width / 2, r.top + r.height / 2, res.jackpot ? 8 : 4);
    }
    renderCheckin();
    updateRewardHud();
    if (state && mode === 'play') updateHud();
  }

  function renderDailyChallengeCard() {
    if (!dailyChallengeCard || !profile) return;
    var key = todayKey();
    var def = Core.dailyChallenge(key);
    var st = Core.challengeStatus(profile, key);
    if (dailyChallengeDateEl) dailyChallengeDateEl.textContent = key;
    if (dailyChallengeInfoEl) {
      var objs = [];
      for (var i = 0; i < def.objectives.length; i++) objs.push(Core.objectiveLabel(def.objectives[i]));
      var txt = def.board + '×' + def.board + ' · ' + def.moves + ' MOVES · ' + objs.join(' + ') + ' · 첫 클리어 +' + st.reward + '💰';
      if (st.streak > 0) txt += ' · 🔥 연속 ' + st.streak + '일';
      dailyChallengeInfoEl.textContent = txt;
    }
    if (dailyChallengeBadgeEl) {
      if (st.clearedToday) {
        dailyChallengeBadgeEl.textContent = '오늘 클리어 ✓';
        dailyChallengeBadgeEl.classList.add('done');
      } else {
        dailyChallengeBadgeEl.textContent = '도전 ▶';
        dailyChallengeBadgeEl.classList.remove('done');
      }
    }
    dailyChallengeCard.classList.toggle('cleared', !!st.clearedToday);
  }

  function startChallenge(dateKey) {
    closeModal();
    startGame({ challenge: dateKey || todayKey() });
  }

  function hideResetConfirm() {
    if (resetConfirm) resetConfirm.classList.add('hidden');
  }

  function resetAllData() {
    // v0.6 data deletion (Play / Apple requirement): clears every game storage key
    try {
      window.localStorage.removeItem(PROFILE_KEY);
      window.localStorage.removeItem(BEST_KEY);
      window.localStorage.removeItem(TUTORIAL_KEY);
    } catch (e) {}
    profile = Core.createProfile(todayKey());
    best = 0;
    isNewBest = false;
    tutorialDone = false;
    missionNotified = {};
    saveProfile();
    hideResetConfirm();
    closeModal();
    state = null;
    showTitle();
    updateRewardHud();
    updateTitlePlay();
    showToast('🗑️', '모든 데이터 초기화 완료', '진행도·코인·아이템·출석·챌린지 기록이 모두 삭제되었습니다', 'warn');
  }

  /* ------------------------------------------------------------------ */
  /* HUD                                                                 */
  /* ------------------------------------------------------------------ */

  function canPlaceState(piece, r, c) {
    if (!state) return false;
    return Core.canPlace(state.board, piece, r, c, state.ice || null, state.lockedRows || 0);
  }

  function renderObjectiveChips(container, st) {
    if (!container || !st || !st.chapter) return;
    var objs = Core.chapterObjectives(st);
    var pal = currentTheme().palette || [];
    var html = '';
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      var swatch = '';
      if (o.type === 'color' && pal[o.color - 1]) {
        swatch = '<i class="obj-swatch" style="background:' + pal[o.color - 1].base + '"></i>';
      }
      var txt;
      if (o.type === 'score') txt = formatScore(o.value) + '/' + formatScore(o.target);
      else if (o.type === 'color') txt = (Core.COLOR_NAMES[o.color] || '') + ' ' + o.value + '/' + o.target;
      else txt = o.value + '/' + o.target;
      html += '<span class="obj-chip' + (o.done ? ' done' : '') + '" data-obj="' + o.type + '">' +
        swatch + '<i class="obj-ico">' + o.icon + '</i>' +
        '<b class="obj-txt">' + txt + '</b>' +
        '<em class="obj-bar"><i style="width:' + o.pct.toFixed(0) + '%"></i></em>' +
        '<span class="obj-check">✓</span></span>';
    }
    container.innerHTML = html;
  }

  function updateBoosterBar() {
    if (!boosterBar) return;
    var btns = boosterBar.querySelectorAll('.booster-btn');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var id = btn.getAttribute('data-item');
      var def = Core.findBooster(id);
      var count = profile ? Core.itemCount(profile, id) : 0;
      var cntEl = btn.querySelector('.b-count');
      if (cntEl) cntEl.textContent = count > 0 ? ('×' + count) : (def ? def.price + '💰' : '0');
      btn.classList.toggle('empty', count <= 0);
      btn.classList.toggle('armed', armedBooster === id);
      var canUse = mode === 'play' && !resolving && !!state && !state.gameOver;
      btn.classList.toggle('off', !canUse);
    }
    if (boosterHintEl) {
      if (armedBooster && mode === 'play') {
        boosterHintEl.classList.remove('hidden');
        boosterHintEl.textContent = armedBooster === 'hammer'
          ? '🔨 파괴할 칸을 탭하세요 · 다시 누르면 취소'
          : '💣 폭발시킬 칸을 탭하세요 · 다시 누르면 취소';
      } else {
        boosterHintEl.classList.add('hidden');
        boosterHintEl.textContent = '';
      }
    }
  }

  function showTensionChip(show) {
    if (!tensionChipEl) return;
    if (show) {
      if (canvas) {
        var r = canvas.getBoundingClientRect();
        tensionChipEl.style.top = Math.max(8, r.top + 10) + 'px';
        tensionChipEl.style.left = (r.left + r.width / 2) + 'px';
      }
      tensionChipEl.classList.remove('hidden');
    } else {
      tensionChipEl.classList.add('hidden');
    }
    tensionChipShown = !!show;
  }

  function updateHud() {
    var rules = (season && season.rules) || Core.DEFAULT_RULES;
    var inChapter = !!(state && state.mode === 'chapter');
    var showChapter = inChapter && mode !== 'title';

    scoreEl.textContent = formatScore(state && mode !== 'title' ? state.score : 0);
    bestEl.textContent = formatScore(best);
    if (titleBestEl) titleBestEl.textContent = formatScore(best);

    var step = (state && mode !== 'title') ? state.comboStep : 0;
    var mult = Core.comboMultiplierFor(step, rules);
    comboBadge.textContent = 'COMBO \u00d7' + mult;
    comboBadge.classList.toggle('hot', step >= 2);
    comboBadge.classList.toggle('max', step >= 5);

    var feverActive = !!(state && state.feverTurns > 0 && mode === 'play');
    var gauge = (state && mode !== 'title') ? state.feverGauge : 0;
    feverFill.style.width = (feverActive ? 100 : Math.max(0, Math.min(100, gauge))) + '%';
    feverFill.classList.toggle('active', feverActive);
    feverTurnsEl.textContent = feverActive ? ('\u00d7' + rules.feverMultiplier + ' \u00b7 ' + state.feverTurns + 'T') : '';
    appEl.classList.toggle('fever', feverActive);

    if (showChapter) {
      chapterRow.classList.remove('hidden');
      stageRow.classList.add('hidden');
      var ch = state.chapter;
      chapterLabel.textContent = 'CH.' + ch.id;
      chapterTitleEl.textContent = ch.name;
      movesCountEl.textContent = String(state.moves);
      movesLabelEl.classList.toggle('low', state.moves <= 5);
      // v0.5: MOVES <= 4 heartbeat tension + 딱 조금만 더! chip (75%+ objective)
      var lowMoves = mode === 'play' && !resolving && state.moves <= 4 && state.moves > 0 && !state.gameOver;
      movesLabelEl.classList.toggle('critical', lowMoves);
      var nearDone = false;
      if (lowMoves) {
        var objsNow = Core.chapterObjectives(state);
        for (var oi = 0; oi < objsNow.length; oi++) if (!objsNow[oi].done && objsNow[oi].pct >= 75) nearDone = true;
      }
      showTensionChip(nearDone);
      renderObjectiveChips(chapterObjs, state);
    } else if (!inChapter && mode !== 'title') {
      chapterRow.classList.add('hidden');
      stageRow.classList.remove('hidden');
      showTensionChip(false);
      var sp = Core.stageProgress(state, rules);
      stageLabel.textContent = 'STAGE ' + sp.stage;
      stageFill.style.width = sp.pct.toFixed(1) + '%';
      stageTargetEl.textContent = formatScore(Math.min(sp.score, sp.target)) + ' / ' + formatScore(sp.target);
    } else {
      chapterRow.classList.add('hidden');
      stageRow.classList.add('hidden');
      showTensionChip(false);
    }

    updateStreakHud();
    updateRewardHud();
    updateBoosterBar();
  }

  function updateMuteButton() {
    var muted = Audio.isMuted();
    muteBtn.classList.toggle('muted', muted);
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  /* ------------------------------------------------------------------ */
  /* Screens                                                             */
  /* ------------------------------------------------------------------ */

  function buildBackdrop() {
    var rng = Core.mulberry32(20261225);
    var b = Core.emptyBoard();
    var cols = [1, 2, 3, 4];
    var target = 24;
    var guard = 0;
    while (target > 0 && guard < 400) {
      guard++;
      var r = Math.floor(rng() * 8), c = Math.floor(rng() * 8);
      if (b[r][c] !== 0) continue;
      var col = cols[Math.floor(rng() * 4)];
      b[r][c] = col;
      var lines = Core.detectFullLines(b);
      if (lines.rows.length || lines.cols.length) { b[r][c] = 0; continue; }
      target--;
    }
    backdropBoard = b;
    backdropTray = [Core.makePiece('sq2', 1), Core.makePiece('h3', 2), Core.makePiece('l3a', 4)];
  }

  function updateTitlePlay() {
    if (!profile || !playSubEl) return;
    var nextId = Core.nextChapterToPlay(profile);
    var ch = Core.getChapter(nextId);
    if (!ch) return;
    var cleared = Core.totalChaptersCleared(profile);
    var txt = 'CH.' + ch.id + ' · ' + ch.name + ' · ' + ch.board + '\u00d7' + ch.board;
    if (cleared >= Core.CHAPTERS.length) txt += ' · 전체 클리어!';
    playSubEl.textContent = txt;
  }

  function showTitle() {
    mode = 'title';
    resolving = false;
    anim = null;
    pendingGameOverAt = 0;
    pendingClear = null;
    pendingFail = null;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    expandAnim = null;
    tutorial.active = false;
    tutorialPreview = null;
    viewBoard = backdropBoard;
    viewIce = null;
    if (renderer) renderer.setBoardSize(8);
    titleScreen.classList.remove('hidden');
    gameOverScreen.classList.add('hidden');
    chapterClearScreen.classList.add('hidden');
    chapterFailScreen.classList.add('hidden');
    closeHelp();
    closeModal();
    resetPendingFailStreak();
    resetChest();
    updateTitlePlay();
    updateHud();
  }

  // v0.6.1: 3x3 BONUS/MEGA BOMB clarity — one short toast when a bomb first shows
  // up in the tray during a run (streak drop at chapter start, or a FEVER grant).
  function trayHasBomb() {
    if (!state || !state.tray) return false;
    for (var i = 0; i < state.tray.length; i++) {
      if (state.tray[i] && state.tray[i].bomb) return true;
    }
    return false;
  }

  function announceBombTray() {
    if (bombToastShown || !trayHasBomb()) return;
    bombToastShown = true;
    showToast('\ud83d\udca5', '\ubcf4\ub108\uc2a4 3\u00d73 \ud3ed\ud0c4!', '\uc544\ubb34 \uacf3\uc5d0 \ub193\uc73c\uba74 9\uce78 \ud3ed\ubc1c!', 'bomb');
  }

  function celebrateStreakDrop() {
    // v0.5 streak >= 2: the free gold 3x3 BONUS BOMB just landed in tray slot 2.
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    var L = renderer.layout;
    var cx = L.boardX + L.boardSize / 2;
    var cy = L.boardY + L.boardSize * 0.42;
    var s = state.streak;
    var info = Core.streakInfo(s);
    Audio.streakDrop();
    lastSfx.streakDropAt = clock;
    Audio.vibrate([0, 30, 40, 70]);
    flash.color = gold;
    flash.alpha = Math.max(flash.alpha, 0.28);
    flash.decay = 2.6;
    addShake(6, 0.24);
    zoomFx.startAt = clock; zoomFx.dur = 0.4; zoomFx.amt = 0.05;
    renderer.ringAt(cx, cy, { from: L.cell * 0.5, to: L.boardSize * 0.8, life: 0.55, color: gold, width: 5 });
    renderer.popupAt(cx, cy - L.cell * 0.6, 'STREAK \u00d7' + s + '!', { color: gold, size: 34, life: 1.2, rise: 18 });
    renderer.popupAt(cx, cy + L.cell * 0.25, 'FREE BOMB!', { color: '#ffffff', size: 26, life: 1.25, rise: 16, delay: 0.12 });
    var slot = L.tray.slots[2];
    if (slot) {
      for (var i = 0; i < 8; i++) {
        renderer.burstAt(slot.x + slot.w / 2 + (Math.random() - 0.5) * slot.w * 0.6, slot.y + slot.h * 0.4, i % 2 ? gold : '#fff6bf', 8, { speed: 180, size: L.tray.cell * 0.16, life: 0.8, up: 60, spread: L.tray.cell * 0.4 });
      }
    }
    showToast('\ud83d\udd25', info.label + ' \ubc84\ud504!', 'STREAK \u00d7' + s + '! FREE BOMB! \u00b7 \ubb34\ub8cc BONUS BOMB(3\u00d73) \uc9c0\uae09' + (info.coinBonusPct ? ' \u00b7 \ud074\ub9ac\uc5b4 \ucf54\uc778 +' + info.coinBonusPct + '%' : ''), 'item');
  }

  function startGame(opts) {
    opts = opts || {};
    var challengeDef = null;
    if (opts.challenge) {
      var ckey = typeof opts.challenge === 'string' ? opts.challenge : todayKey();
      challengeDef = Core.dailyChallenge(ckey);
    }
    var infinite = !challengeDef && !!opts.infinite;
    var chapterId = null;
    if (!infinite && !challengeDef) {
      if (opts.chapter != null) chapterId = Number(opts.chapter);
      else chapterId = Core.nextChapterToPlay(profile);
      if (!Core.getChapter(chapterId)) chapterId = 1;
    }
    resetPendingFailStreak();
    renderer.clearFx();
    if (challengeDef) {
      // v0.6 daily challenge: date-seeded board/pieces, no streak bomb
      state = Core.createState({ rules: season.rules, best: best, chapter: challengeDef, seed: challengeDef.seed, streak: 0 });
    } else {
      state = Core.createState({ rules: season.rules, best: best, chapter: infinite ? undefined : chapterId, streak: (profile && profile.streak) || 0 });
    }
    renderer.setBoardSize(state.board.length);
    best = Math.max(best, 0);
    isNewBest = false;
    mode = 'play';
    resolving = false;
    anim = null;
    pendingGameOverAt = 0;
    pendingClear = null;
    pendingFail = null;
    selectedSlot = null;
    pointer = null;
    drag = null;
    ghost = null;
    armedBooster = null;
    boosterHover = null;
    expandAnim = null;
    lastClearInfo = null;
    hitstopUntil = 0;
    shake.time = shake.dur = shake.mag = 0;
    flash.alpha = 0;

    // ---- v0.2 tutorial: first play of CH.1 (or ?tutorial=1 / "다시 보기") ----
    var wantTutorial = challengeDef ? false
      : (infinite ? !!forceTutorial : (chapterId === 1 && (!!opts.tutorial || forceTutorial || !tutorialDone)));
    tutorial.active = false;
    tutorialPreview = null;
    pendingTutorialClear = false;
    bombToastShown = false;
    if (wantTutorial) {
      Core.applyTutorialSetup(state);
      tutorial.active = true;
      tutorial.startAt = clock;
      tutorial.targetRow = Core.TUTORIAL_MOVE.row;
      tutorial.targetCol = Core.TUTORIAL_MOVE.col;
      tutorial.slotIndex = Core.TUTORIAL_MOVE.slot;
      tutorial.nudgeAt = -1;
      tutorialPreview = Core.previewPlacement(state, state.tray[tutorial.slotIndex], tutorial.targetRow, tutorial.targetCol);
    }

    viewBoard = state.board;
    viewIce = state.ice ? Core.cloneLayer(state.ice) : null;
    titleScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    chapterClearScreen.classList.add('hidden');
    chapterFailScreen.classList.add('hidden');
    closeHelp();
    resetChest();
    updateHud();
    // v0.5 streak >= 2: short FREE BOMB drop celebration right after the chapter starts
    if (!infinite && !tutorial.active && state.streakBomb) celebrateStreakDrop();
    // v0.6.1: if a 3x3 bomb is in the tray (streak BONUS BOMB), show the one-line rule toast
    announceBombTray();
    window.__cb && (window.__cb.lastStartAt = Date.now());
  }

  function showGameOver() {
    mode = 'over';
    resolving = false;
    anim = null;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    finalScoreEl.textContent = formatScore(state.score);
    finalBestEl.textContent = formatScore(best);
    var sp = Core.stageProgress(state, (season && season.rules) || Core.DEFAULT_RULES);
    if (finalStageEl) finalStageEl.textContent = String(sp.stage);
    if (finalStagePctEl) finalStagePctEl.textContent = Math.round(sp.pct) + '%';
    newBestEl.classList.toggle('hidden', !isNewBest);
    reviveBtn.classList.toggle('hidden', state.reviveUsed);
    reviveBtn.disabled = state.reviveUsed;
    gameOverScreen.classList.remove('hidden');
    Audio.gameOver();
    Audio.vibrate([0, 30, 60, 30]);
  }

  function doRevive() {
    if (!state || mode !== 'over' || state.reviveUsed) return;
    var res = Core.revive(state);
    if (!res.valid) return;
    renderer.clearFx();
    mode = 'play';
    resolving = false;
    anim = null;
    pendingGameOverAt = 0;
    selectedSlot = null;
    drag = null;
    ghost = null;
    viewBoard = state.board;
    gameOverScreen.classList.add('hidden');
    var L = renderer.layout;
    for (var i = 0; i < res.cleared.length; i++) {
      var cell = res.cleared[i];
      var pt = renderer.cellCenter(cell.r, cell.c);
      renderer.burstAt(pt.x, pt.y, renderer.cellColorHex(cell.color), 10, { speed: 170, size: L.cell * 0.11 });
    }
    var center = renderer.cellCenter(res.area.row + 1, res.area.col + 1);
    renderer.ringAt(center.x, center.y, { from: L.cell * 0.5, to: L.cell * 3.4, life: 0.5, color: currentTheme().fever || '#ffd43b', width: 5 });
    renderer.popupAt(center.x, center.y - L.cell, 'REVIVE!', { color: currentTheme().fever || '#ffd43b', size: 34, life: 0.9 });
    Audio.revive();
    Audio.vibrate([0, 20, 40, 20]);
    updateHud();
  }

  /* ------------------------------------------------------------------ */
  /* v0.4 chapter screens: CLEAR / OUT OF MOVES                          */
  /* ------------------------------------------------------------------ */

  function showChapterClear(res) {
    mode = 'clear';
    resolving = false;
    anim = null;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    expandAnim = null;
    viewBoard = state.board;
    viewIce = state.ice ? Core.cloneLayer(state.ice) : null;

    var ch = state.chapter;
    var isChallenge = !!state.challenge;   // v0.6 daily challenge
    var stars = res.stars || Core.chapterStars(ch, state.moves);
    var record;
    if (isChallenge) {
      // v0.6 daily challenge: first clear of the day pays +120 + challenge streak; replays are practice
      record = Core.finishDailyChallenge(profile, state.challengeDate, { stars: stars, movesLeft: state.moves, score: state.score });
      lastClearInfo = { challenge: true, date: state.challengeDate, chapterId: 0, stars: stars, nextId: 0, record: record };
    } else {
      // v0.5: finishChapterClear bumps WIN STREAK and adds streak (+25% at 3+) / CLUTCH (+20) coins
      record = Core.finishChapterClear(profile, ch.id, { stars: stars, movesLeft: state.moves, score: state.score });
      lastClearInfo = { chapterId: ch.id, stars: stars, nextId: Core.getChapter(ch.id + 1) ? ch.id + 1 : 0, record: record };
    }
    saveProfile();

    if (clearKickerEl) clearKickerEl.textContent = isChallenge ? 'CHALLENGE CLEAR!' : 'CHAPTER CLEAR!';
    clearChapterEl.textContent = isChallenge ? ('오늘의 챌린지 · ' + state.challengeDate) : ('CH.' + ch.id);
    clearNameEl.textContent = (isChallenge ? 'DAILY CHALLENGE' : ch.name) + ' · ' + ch.board + '\u00d7' + ch.board;
    clearScoreEl.textContent = formatScore(state.score);
    clearStarsEl.innerHTML = '';
    for (var s = 1; s <= 3; s++) {
      var sp = document.createElement('span');
      sp.className = s <= stars ? 'on' : '';
      sp.textContent = '★';
      clearStarsEl.appendChild(sp);
    }
    if (isChallenge) {
      clearCoinsEl.textContent = record.first ? ('+' + record.coins + ' 💰') : '연습 모드 · 추가 보상 없음';
    } else {
      clearCoinsEl.textContent = '+' + record.coins + ' 💰' + (record.first ? '' : ' (재도전 50%)');
    }
    var itemTxt = [];
    if (!isChallenge && record.items) {
      for (var iid in record.items) {
        if (!Object.prototype.hasOwnProperty.call(record.items, iid)) continue;
        var bd = Core.findBooster(iid);
        itemTxt.push((bd ? bd.icon + ' ' + bd.name : iid) + ' +' + record.items[iid]);
      }
    }
    if (itemTxt.length) {
      clearItemsEl.textContent = '첫 클리어 보상: ' + itemTxt.join('  ');
      clearItemsEl.classList.remove('hidden');
    } else {
      clearItemsEl.classList.add('hidden');
      clearItemsEl.textContent = '';
    }
    if (isChallenge) {
      nextChapterBtn.classList.add('hidden');
      clearRetryBtn.textContent = '다시 도전 (연습)';
    } else {
      nextChapterBtn.classList.toggle('hidden', !lastClearInfo.nextId);
      if (lastClearInfo.nextId) nextChapterBtn.textContent = '다음 챕터 CH.' + lastClearInfo.nextId + ' ▶';
      clearRetryBtn.textContent = '다시 도전';
    }

    // v0.5 WIN STREAK / streak bonus / CLUTCH CLEAR badges (chapter) · v0.6 challenge streak (daily challenge)
    if (clearStreakBadgeEl) {
      if (isChallenge) {
        if (record.streak >= 1) {
          clearStreakBadgeEl.textContent = '🔥 챌린지 ' + record.streak + '일 연속!';
          clearStreakBadgeEl.classList.remove('hidden');
        } else {
          clearStreakBadgeEl.classList.add('hidden');
          clearStreakBadgeEl.textContent = '';
        }
      } else if (record.streak >= 1) {
        clearStreakBadgeEl.textContent = '🔥 ' + record.streak + '연승';
        clearStreakBadgeEl.classList.remove('hidden');
      } else {
        clearStreakBadgeEl.classList.add('hidden');
        clearStreakBadgeEl.textContent = '';
      }
    }
    if (clearStreakBonusEl) {
      if (isChallenge) {
        if (record.first) {
          clearStreakBonusEl.textContent = '🏆 오늘의 첫 클리어 +' + record.coins + ' 💰';
          clearStreakBonusEl.classList.remove('hidden');
        } else {
          clearStreakBonusEl.classList.add('hidden');
          clearStreakBonusEl.textContent = '';
        }
      } else if (record.coinBonusPct > 0 && record.streakBonusCoins > 0) {
        clearStreakBonusEl.textContent = '🔥 연승 보너스 +' + record.coinBonusPct + '% (+' + record.streakBonusCoins + ' 💰)';
        clearStreakBonusEl.classList.remove('hidden');
      } else {
        clearStreakBonusEl.classList.add('hidden');
        clearStreakBonusEl.textContent = '';
      }
    }
    if (clearClutchBadgeEl) {
      if (!isChallenge && record.clutch) {
        clearClutchBadgeEl.textContent = '💓 CLUTCH CLEAR! +' + record.clutchCoins + ' 💰';
        clearClutchBadgeEl.classList.remove('hidden');
      } else {
        clearClutchBadgeEl.classList.add('hidden');
        clearClutchBadgeEl.textContent = '';
      }
    }

    // v0.5 🎁 treasure chest 3-pick-1 (campaign chapters only — no chest for the daily challenge)
    resetChest();
    if (isChallenge) {
      if (chestPanelEl) chestPanelEl.classList.add('hidden');
    } else {
      if (chestPanelEl) chestPanelEl.classList.remove('hidden');
      chest.clearCoins = record.coins || 0;
      renderChestOdds();
    }

    chapterClearScreen.classList.remove('hidden');

    Audio.chapterClear();
    Audio.vibrate([0, 40, 40, 40, 40, 80]);
    for (var k = 0; k < stars; k++) {
      (function (idx) {
        window.setTimeout(function () { Audio.star(idx); }, 280 + idx * 170);
      })(k);
    }
    if (record.coins > 0) {
      window.setTimeout(function () {
        if (!clearCoinsEl) return;
        var r = clearCoinsEl.getBoundingClientRect();
        if (r.width) flyCoinsAt(r.left + r.width / 2, r.top + r.height / 2, Math.min(6, Math.max(2, Math.round(record.coins / 12))));
      }, 140);
    }

    updateRewardHud();
    updateHud();
    updateTitlePlay();
  }

  function showChapterFail(res) {
    mode = 'fail';
    pendingFailReset = !state.challenge; // streak breaks UNLESS saved with +5수 계속하기 (daily challenge never touches it)
    resolving = false;
    anim = null;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    expandAnim = null;
    var blocked = state.failReason === 'blocked';
    failTitleEl.textContent = blocked ? 'BOARD FULL!' : 'OUT OF MOVES';
    failSubEl.textContent = blocked
      ? '보드가 가득 찼어요! +5수로 한 번 더!'
      : (state.challenge ? '아깝다! 오늘의 챌린지에는 다시 도전할 수 있어요!' : '아깝다! 한 수만 더 가면 됐는데!');
    failScoreEl.textContent = formatScore(state.score);
    renderObjectiveChips(failObjsEl, state);
    continueBtn.classList.toggle('hidden', !!state.continueUsed);
    continueBtn.disabled = !!state.continueUsed;
    chapterFailScreen.classList.remove('hidden');
    Audio.fail();
    Audio.vibrate([0, 40, 60, 40]);
    updateHud();
  }

  function doContinue() {
    if (!state || mode !== 'fail' || state.continueUsed) return;
    var res = Core.continueChapter(state);
    if (!res.valid) return;
    pendingFailReset = false; // v0.5: saved by +5수 계속하기 -> WIN STREAK survives
    renderer.clearFx();
    mode = 'play';
    resolving = false;
    anim = null;
    pendingClear = null;
    pendingFail = null;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    viewBoard = state.board;
    viewIce = state.ice ? Core.cloneLayer(state.ice) : null;
    chapterFailScreen.classList.add('hidden');
    var L = renderer.layout;
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    var cx = L.boardX + L.boardSize / 2, cy = L.boardY + L.boardSize * 0.42;
    for (var i = 0; i < res.cleared.length; i++) {
      var cell = res.cleared[i];
      var pt = renderer.cellCenter(cell.r, cell.c);
      renderer.burstAt(pt.x, pt.y, renderer.cellColorHex(cell.color), 10, { speed: 170, size: L.cell * 0.11 });
    }
    renderer.ringAt(cx, cy, { from: L.cell * 0.5, to: L.boardSize * 0.7, life: 0.5, color: gold, width: 5 });
    renderer.popupAt(cx, cy - L.cell * 0.5, '+5 MOVES!', { color: gold, size: 34, life: 1.1, rise: 20 });
    Audio.revive();
    Audio.vibrate([0, 20, 40, 20]);
    showToast('⏱️', '+5수 계속하기!', '남은 MOVES ' + state.moves + ' · 목표 진행은 그대로', 'item');
    updateHud();
  }

  function goNextChapter() {
    if (!lastClearInfo) return;
    if (lastClearInfo.nextId) startGame({ chapter: lastClearInfo.nextId });
    else openModal('chapter');
  }

  /* ------------------------------------------------------------------ */
  /* v0.2: help popup                                                    */
  /* ------------------------------------------------------------------ */

  function openHelp() {
    if (!helpScreen) return;
    helpOpen = true;
    hideResetConfirm();
    selectedSlot = null;
    ghost = null;
    drag = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    helpScreen.classList.remove('hidden');
    updateBoosterBar();
  }

  function closeHelp() {
    helpOpen = false;
    if (helpScreen) helpScreen.classList.add('hidden');
  }

  /* ------------------------------------------------------------------ */
  /* v0.3: coins · toasts · achievements · daily missions · skin shop     */
  /* ------------------------------------------------------------------ */

  function setDot(el, on) {
    if (el) el.classList.toggle('has-dot', !!on);
  }

  function updateRewardHud() {
    if (!profile) return;
    var txt = formatScore(profile.coins || 0);
    if (coinCountEl) coinCountEl.textContent = txt;
    if (titleCoinEl) titleCoinEl.textContent = txt;
    if (skinCoinCountEl) skinCoinCountEl.textContent = txt;
    if (buyWalletEl && activeModal === 'buy') buyWalletEl.textContent = txt;
    ensureDailyQuiet();
    var claimable = false;
    var defs = Core.dailyMissions(profile.daily.date);
    for (var i = 0; i < defs.length; i++) {
      if (Core.missionState(defs[i], profile.daily).claimable) claimable = true;
    }
    setDot(missionBtn, claimable);
    setDot(titleMissionBtn, claimable);
    var newAch = !!(profile.newAchievements && profile.newAchievements.length > 0);
    setDot(achBtn, newAch);
    setDot(titleAchBtn, newAch);
    setDot(skinBtn, false);
    setDot(titleSkinBtn, false);
    updateCheckinDots();
  }

  function ensureDailyQuiet() {
    if (!profile) return false;
    var today = Core.localDateKey();
    if (!profile.daily || profile.daily.date !== today) {
      profile.daily = Core.createDaily(today);
      missionNotified = {};
      return true;
    }
    return false;
  }

  function pulseCoinBadge() {
    if (!coinChip) return;
    coinChip.classList.remove('bump');
    void coinChip.offsetWidth;
    coinChip.classList.add('bump');
    if (coinBumpTimer) window.clearTimeout(coinBumpTimer);
    coinBumpTimer = window.setTimeout(function () {
      coinChip.classList.remove('bump');
      coinBumpTimer = 0;
    }, 460);
  }

  function coinTargetPoint() {
    var el = coinChip || coinCountEl;
    if (!el) return { x: window.innerWidth / 2, y: 24 };
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function spawnFlyingCoin(startX, startY, delay) {
    var tgt = coinTargetPoint();
    var el = document.createElement('span');
    el.className = 'coin-fly';
    var jy0 = (Math.random() - 0.5) * 26;
    el.style.left = (startX + (Math.random() - 0.5) * 26) + 'px';
    el.style.top = (startY + jy0) + 'px';
    coinLayer.appendChild(el);
    var dx = tgt.x - startX;
    var dy = tgt.y - startY;
    var frames;
    if (el.animate) {
      frames = [
        { transform: 'translate(-50%,-50%) scale(0.7) rotate(0deg)', opacity: 0.9 },
        { transform: 'translate(calc(-50% + ' + (dx * 0.38).toFixed(1) + 'px), calc(-50% + ' + (dy * 0.15 - 34).toFixed(1) + 'px)) scale(1.2) rotate(160deg)', opacity: 1, offset: 0.45 },
        { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px)) scale(0.5) rotate(320deg)', opacity: 0.85 }
      ];
      var anim = el.animate(frames, { duration: 520, delay: delay || 0, easing: 'cubic-bezier(.3,.1,.25,1)', fill: 'forwards' });
      anim.onfinish = function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        pulseCoinBadge();
      };
    } else {
      window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 520 + (delay || 0));
    }
  }

  function flyCoinsAt(startX, startY, count) {
    if (!coinLayer) return;
    count = Math.max(1, Math.min(8, count || 3));
    for (var i = 0; i < count; i++) spawnFlyingCoin(startX, startY, i * 50);
  }

  function flyCoinsFromBoard(px, py, count) {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    flyCoinsAt(rect.left + px, rect.top + py, count);
  }

  function addCoins(n) {
    if (!profile || !n) return;
    Core.addCoins(profile, n);
    saveProfile();
    updateRewardHud();
  }

  function showToast(icon, title, detail, kind) {
    if (!toastLayer) return;
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast-' + kind : '');
    var ic = document.createElement('span');
    ic.className = 'toast-ico';
    ic.textContent = icon || '';
    var body = document.createElement('span');
    body.className = 'toast-body';
    var b = document.createElement('b');
    b.textContent = title || '';
    var small = document.createElement('small');
    small.textContent = detail || '';
    body.appendChild(b);
    body.appendChild(small);
    el.appendChild(ic);
    el.appendChild(body);
    toastLayer.appendChild(el);
    while (toastLayer.children.length > 3) toastLayer.removeChild(toastLayer.firstChild);
    window.setTimeout(function () { el.classList.add('out'); }, 2300);
    window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2700);
  }

  function grantAchievements(list) {
    if (!list || !list.length) return;
    var L = renderer && renderer.layout;
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (profile.achievements[a.id]) continue;
      profile.achievements[a.id] = true;
      if (profile.newAchievements.indexOf(a.id) < 0) profile.newAchievements.push(a.id);
      Core.addCoins(profile, a.reward);
      showToast(a.icon, '업적 달성! ' + a.name, '+' + a.reward + ' 코인', 'ach');
      if (L) flyCoinsFromBoard(L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.42, 4);
    }
    Audio.achievement();
    saveProfile();
    updateRewardHud();
  }

  function handleProgressRewards(res) {
    if (!res || !profile) return;
    ensureDailyQuiet();
    if (!profile.stats) profile.stats = Core.createStats();
    Core.applyResultToStats(profile.stats, res);
    Core.applyResultToDaily(profile.daily, res, state ? state.score : res.totalScore);
    var defs = Core.dailyMissions(profile.daily.date);
    for (var m = 0; m < defs.length; m++) {
      var ms = Core.missionState(defs[m], profile.daily);
      if (ms.done && !ms.claimed && !missionNotified[defs[m].id]) {
        missionNotified[defs[m].id] = true;
        showToast('🎯', '미션 달성!', defs[m].title + ' · [받기]에서 코인 받기', 'mission');
      }
    }
    var unlocked = Core.checkAchievements(profile.stats, profile.achievements);
    grantAchievements(unlocked);
    saveProfile();
    updateRewardHud();
    if (activeModal === 'ach') renderAchievements();
    if (activeModal === 'mission') renderMissions();
  }

  /* --------------------------- modals ---------------------------------- */

  function closeModal() {
    activeModal = null;
    buyItemId = null;
    if (skinScreen) skinScreen.classList.add('hidden');
    if (achScreen) achScreen.classList.add('hidden');
    if (missionScreen) missionScreen.classList.add('hidden');
    if (chapterScreen) chapterScreen.classList.add('hidden');
    if (buyScreen) buyScreen.classList.add('hidden');
    if (checkinScreen) checkinScreen.classList.add('hidden');
  }

  function hideAllModals() {
    if (skinScreen) skinScreen.classList.add('hidden');
    if (achScreen) achScreen.classList.add('hidden');
    if (missionScreen) missionScreen.classList.add('hidden');
    if (chapterScreen) chapterScreen.classList.add('hidden');
    if (buyScreen) buyScreen.classList.add('hidden');
    if (checkinScreen) checkinScreen.classList.add('hidden');
  }

  function openModal(name) {
    if (!profile) return;
    if (activeModal === name) { closeModal(); return; }
    closeHelp();
    selectedSlot = null;
    ghost = null;
    drag = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    activeModal = name;
    hideAllModals();
    if (name === 'skin' && skinScreen) {
      skinScreen.classList.remove('hidden');
      renderSkins();
    } else if (name === 'ach' && achScreen) {
      achScreen.classList.remove('hidden');
      renderAchievements();
      if (profile.newAchievements && profile.newAchievements.length) {
        profile.newAchievements = [];
        saveProfile();
      }
    } else if (name === 'mission' && missionScreen) {
      ensureDailyQuiet();
      missionScreen.classList.remove('hidden');
      renderMissions();
    } else if (name === 'chapter' && chapterScreen) {
      chapterScreen.classList.remove('hidden');
      renderChapterMap();
    } else if (name === 'checkin' && checkinScreen) {
      checkinScreen.classList.remove('hidden');
      renderCheckin();
    }
    updateRewardHud();
    updateBoosterBar();
  }

  function renderChapterMap() {
    if (!chapterGrid) return;
    renderDailyChallengeCard();
    var html = '';
    var clearedCount = 0;
    for (var i = 0; i < Core.CHAPTERS.length; i++) {
      var ch = Core.CHAPTERS[i];
      var rec = Core.chapterClearedInfo(profile, ch.id);
      var unlocked = Core.isChapterUnlocked(profile, ch.id);
      var isNext = unlocked && !rec;
      if (rec) clearedCount++;
      var starsHtml = '';
      for (var s = 1; s <= 3; s++) starsHtml += '<span class="cc-star' + (rec && rec.stars >= s ? ' on' : '') + '">★</span>';
      var tier = String(ch.tier || 'EASY').toLowerCase();
      var tags = '<span class="cc-tier">' + ch.tier + '</span>';
      if (ch.lockedTopRows) tags += '<span class="cc-sky">▲' + ch.lockedTopRows + '행</span>';
      if (ch.ice && ch.ice.length) tags += '<span class="cc-ice">🧊' + ch.ice.length + '</span>';
      html += '<button class="chapter-card' + (rec ? ' cleared' : '') + (isNext ? ' next' : '') + (unlocked ? '' : ' locked') + ' tier-' + tier + '" type="button" data-chapter="' + ch.id + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' +
        '<div class="cc-top"><span class="cc-no">CH.' + ch.id + '</span><span class="cc-size">' + ch.board + '×' + ch.board + '</span></div>' +
        '<div class="cc-name">' + (unlocked ? ch.name : '🔒 잠김') + '</div>' +
        '<div class="cc-tags">' + tags + '</div>' +
        '<div class="cc-stars">' + starsHtml + '</div>' +
        '</button>';
    }
    chapterGrid.innerHTML = html;
    if (chapterProgressEl) chapterProgressEl.textContent = clearedCount + ' / ' + Core.CHAPTERS.length;
  }

  function renderSkins() {
    if (!skinList) return;
    var html = '';
    for (var i = 0; i < Core.SKINS.length; i++) {
      var sk = Core.SKINS[i];
      var owned = Core.isSkinOwned(profile, sk.id);
      var active = profile.activeSkin === sk.id;
      var afford = (profile.coins || 0) >= sk.price;
      var th = sk.theme;
      var sw = '';
      for (var p = 0; p < 4; p++) {
        var c = th.palette[p];
        sw += '<i style="background:linear-gradient(135deg,' + c.light + ',' + c.base + ' 55%,' + c.dark + ')"></i>';
      }
      var act;
      if (active) act = '<button class="btn skin-act equipped" type="button" disabled>장착 중</button>';
      else if (owned) act = '<button class="btn btn-primary skin-act" type="button" data-act="equip" data-skin="' + sk.id + '">장착</button>';
      else act = '<button class="btn btn-gold skin-act' + (afford ? '' : ' locked') + '" type="button" data-act="buy" data-skin="' + sk.id + '">' + sk.price + ' 💰</button>';
      html += '<div class="skin-card' + (active ? ' active' : '') + '" data-skin="' + sk.id + '">' +
        '<div class="skin-swatch" style="background:' + th.background + '">' + sw + '</div>' +
        '<div class="skin-info"><div class="skin-name">' + sk.name + ' <span class="skin-badge">' + sk.badge + '</span></div>' +
        '<div class="skin-desc">' + sk.desc + '</div></div>' + act + '</div>';
    }
    skinList.innerHTML = html;
  }

  function renderAchievements() {
    if (!achList) return;
    var html = '';
    var unlockedCount = 0;
    for (var i = 0; i < Core.ACHIEVEMENTS.length; i++) {
      var a = Core.ACHIEVEMENTS[i];
      var pr = Core.achievementProgress(a, profile.stats);
      var un = !!profile.achievements[a.id];
      if (un) unlockedCount++;
      html += '<div class="ach-row' + (un ? ' unlocked' : '') + '" data-ach="' + a.id + '">' +
        '<div class="ach-badge">' + a.icon + '</div>' +
        '<div class="ach-info"><div class="ach-name">' + a.name + '</div>' +
        '<div class="ach-desc">' + a.desc + '</div>' +
        '<div class="mini-track"><i style="width:' + (un ? 100 : pr.pct).toFixed(0) + '%"></i></div>' +
        '<div class="ach-prog">' + (un ? '달성!' : ('진행 ' + Core.formatInt(pr.value) + ' / ' + Core.formatInt(pr.goal))) + '</div></div>' +
        '<div class="ach-reward">+' + a.reward + ' 💰<small>' + (un ? '지급 완료' : '보상') + '</small></div></div>';
    }
    achList.innerHTML = html;
    if (achCountEl) achCountEl.textContent = String(unlockedCount);
    if (achTotalEl) achTotalEl.textContent = String(Core.ACHIEVEMENTS.length);
  }

  function renderMissions() {
    if (!missionList) return;
    ensureDailyQuiet();
    var defs = Core.dailyMissions(profile.daily.date);
    if (missionDateEl) missionDateEl.textContent = profile.daily.date;
    var html = '';
    for (var i = 0; i < defs.length; i++) {
      var m = defs[i];
      var ms = Core.missionState(m, profile.daily);
      var act;
      if (ms.claimed) act = '<span class="m-claimed">받음 ✓</span>';
      else if (ms.claimable) act = '<button class="btn btn-gold mission-act" type="button" data-claim="' + m.type + '">받기 +' + m.reward + '💰</button>';
      else act = '<button class="btn btn-ghost mission-act wait" type="button" disabled>진행 중</button>';
      html += '<div class="mission-row' + (ms.claimable ? ' claimable' : (ms.claimed ? ' claimed' : '')) + '" data-mission="' + m.type + '">' +
        '<div class="mission-ico">' + m.icon + '</div>' +
        '<div class="mission-info"><div class="mission-title">' + m.title + '</div>' +
        '<div class="mini-track"><i style="width:' + ms.pct.toFixed(0) + '%"></i></div>' +
        '<div class="mission-prog-text">' + Core.formatInt(ms.value) + ' / ' + Core.formatInt(ms.goal) + ' ' + m.unit + (ms.claimable ? ' · 달성!' : '') + '</div></div>' +
        act + '</div>';
    }
    missionList.innerHTML = html;
  }

  function onSkinAction(id) {
    if (!profile) return;
    var res = Core.purchaseSkin(profile, id);
    if (res.ok) {
      if (res.reason === 'purchased') {
        Audio.buy();
        showToast('🎨', '스킨 구매 완료!', res.skin.name + ' 장착 · -' + res.spent + ' 코인', 'skin');
      } else {
        Audio.ui();
        showToast('🎨', '스킨 장착', res.skin.name, 'skin');
      }
      saveProfile();
      applySkinTheme();
      var unlocked = Core.checkAchievements(profile.stats, profile.achievements);
      grantAchievements(unlocked);
      renderSkins();
      updateRewardHud();
      if (state && mode === 'play') updateHud();
    } else if (res.reason === 'insufficient') {
      Audio.error();
      showToast('💰', '코인이 부족해요', '필요 ' + res.skin.price + ' · 보유 ' + (profile.coins || 0) + ' · ' + res.missing + '개 부족', 'warn');
    }
  }

  function claimMission(type) {
    if (!profile) return;
    ensureDailyQuiet();
    var defs = Core.dailyMissions(profile.daily.date);
    var m = null;
    for (var i = 0; i < defs.length; i++) if (defs[i].type === type) m = defs[i];
    if (!m) return;
    var ms = Core.missionState(m, profile.daily);
    if (!ms.claimable) return;
    profile.daily.claimed[type] = true;
    profile.stats.missionsClaimed = (profile.stats.missionsClaimed || 0) + 1;
    Core.addCoins(profile, m.reward);
    saveProfile();
    Audio.coin();
    showToast('🎯', '미션 보상 수령!', m.title + ' · +' + m.reward + ' 코인', 'mission');
    var btn = document.querySelector('.mission-act[data-claim="' + type + '"]');
    if (btn) {
      var r = btn.getBoundingClientRect();
      flyCoinsAt(r.left + r.width / 2, r.top + r.height / 2, 5);
    } else {
      pulseCoinBadge();
    }
    var unlocked = Core.checkAchievements(profile.stats, profile.achievements);
    grantAchievements(unlocked);
    renderMissions();
    updateRewardHud();
  }

  /* ------------------------------------------------------------------ */
  /* v0.4 boosters: hammer · bomb · shuffle                              */
  /* ------------------------------------------------------------------ */

  function openBuyPopup(id) {
    var def = Core.findBooster(id);
    if (!def) return;
    buyItemId = id;
    closeHelp();
    selectedSlot = null;
    ghost = null;
    drag = null;
    pointer = null;
    armedBooster = null;
    boosterHover = null;
    activeModal = 'buy';
    hideAllModals();
    buyIcoEl.textContent = def.icon;
    buyTitleEl.textContent = def.name + ' 아이템이 없어요';
    buyDescEl.textContent = def.desc + ' · ' + def.price + ' 코인으로 1개 구매할까요?';
    buyWalletEl.textContent = formatScore(profile.coins || 0);
    buyOkBtn.textContent = '구매 ' + def.price + ' 💰';
    buyOkBtn.classList.toggle('locked', (profile.coins || 0) < def.price);
    buyScreen.classList.remove('hidden');
    Audio.ui();
    updateBoosterBar();
  }

  function closeBuyPopup() {
    if (activeModal === 'buy') activeModal = null;
    if (buyScreen) buyScreen.classList.add('hidden');
    buyItemId = null;
    updateBoosterBar();
  }

  function confirmBuy() {
    if (!buyItemId || !profile) return;
    var id = buyItemId;
    var res = Core.buyBooster(profile, id);
    if (!res.ok) {
      Audio.error();
      if (res.reason === 'insufficient') {
        showToast('💰', '코인이 부족해요', '필요 ' + res.booster.price + ' · 보유 ' + (profile.coins || 0) + ' · ' + res.missing + '개 부족', 'warn');
      }
      return;
    }
    saveProfile();
    Audio.buy();
    showToast(res.booster.icon, res.booster.name + ' 구매 완료!', '-' + res.spent + ' 코인 · 보유 ×' + res.count, 'item');
    closeBuyPopup();
    updateRewardHud();
    updateHud();
    onBoosterPress(id); // immediately arm (hammer/bomb) or apply (shuffle)
  }

  function onBoosterPress(id) {
    if (mode !== 'play' || resolving || !state || state.gameOver) return;
    if (tutorial.active) return;
    Audio.unlock();
    var def = Core.findBooster(id);
    if (!def) return;
    var count = Core.itemCount(profile, id);
    if (count <= 0) { openBuyPopup(id); return; }
    if (id === 'shuffle') { applyShuffleBooster(); return; }
    if (armedBooster === id) {
      armedBooster = null;
      boosterHover = null;
      Audio.ui();
      updateBoosterBar();
      return;
    }
    armedBooster = id;
    boosterHover = null;
    selectedSlot = null;
    ghost = null;
    drag = null;
    pointer = null;
    Audio.ui();
    updateBoosterBar();
  }

  function applyShuffleBooster() {
    var res = Core.shuffleTray(state);
    if (!res.valid) { Audio.error(); return; }
    var used = Core.consumeItem(profile, 'shuffle');
    if (!used.ok) { Audio.error(); return; }
    saveProfile();
    Audio.shuffle();
    Audio.vibrate(15);
    showToast('🔄', '셔플!', '트레이 3개를 새 블록으로 교체했어요', 'item');
    updateRewardHud();
    updateHud();
  }

  function applyArmedBooster(r, c) {
    if (!armedBooster || mode !== 'play' || resolving || !state || state.gameOver) return false;
    var id = armedBooster;
    var res = id === 'hammer' ? Core.useHammer(state, r, c) : Core.useBomb(state, r, c);
    if (!res.valid) {
      Audio.error();
      addShake(2, 0.08);
      return false;
    }
    Core.consumeItem(profile, id);
    saveProfile();
    armedBooster = null;
    boosterHover = null;
    viewBoard = state.board;
    viewIce = state.ice ? Core.cloneLayer(state.ice) : null;
    var L = renderer.layout;
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    if (id === 'hammer') {
      var pt = renderer.cellCenter(r, c);
      if (res.clearedCell) {
        var hex = renderer.cellColorHex(res.clearedCell.color);
        renderer.burstAt(pt.x, pt.y, hex, 16, { speed: 220, size: L.cell * 0.12, life: 0.6 });
        renderer.ringAt(pt.x, pt.y, { from: L.cell * 0.2, to: L.cell * 1.4, life: 0.36, color: '#ffffff', width: 3 });
        renderer.popupAt(pt.x, pt.y - L.cell * 0.3, '+' + res.scoreGained, { color: '#ffffff', size: 24, life: 0.8 });
      }
      if (res.iceHit) {
        renderer.burstAt(pt.x, pt.y, '#bfeaff', 18, { speed: 240, size: L.cell * 0.12, life: 0.65 });
        renderer.ringAt(pt.x, pt.y, { from: L.cell * 0.2, to: L.cell * 1.5, life: 0.4, color: '#9fe6ff', width: 3 });
        renderer.popupAt(pt.x, pt.y - L.cell * 0.3, 'ICE BREAK!', { color: '#bfeaff', size: 18, life: 0.85 });
      }
      Audio.hammer();
      if (res.iceHit) Audio.iceCrack();
      Audio.vibrate(30);
      addShake(6, 0.16);
      hitstopUntil = Math.max(hitstopUntil, clock + 0.04);
    } else {
      var area = res.area;
      var acx = L.boardX + (area.col + area.cols / 2) * L.cell;
      var acy = L.boardY + (area.row + area.rows / 2) * L.cell;
      Audio.bomb();
      Audio.vibrate(60);
      addShake(10, 0.28);
      hitstopUntil = Math.max(hitstopUntil, clock + 0.07);
      flash.color = gold;
      flash.alpha = Math.max(flash.alpha, 0.4);
      flash.decay = 3;
      renderer.ringAt(acx, acy, { from: L.cell * 0.4, to: L.cell * 2.6, life: 0.48, color: gold, width: 6 });
      for (var rr = area.row; rr < area.row + area.rows; rr++) {
        for (var cc = area.col; cc < area.col + area.cols; cc++) {
          var cp = renderer.cellCenter(rr, cc);
          var col2 = 0;
          for (var q = 0; q < res.cells.length; q++) if (res.cells[q].r === rr && res.cells[q].c === cc) col2 = res.cells[q].color;
          var chx = col2 ? renderer.cellColorHex(col2) : gold;
          renderer.burstAt(cp.x, cp.y, chx, 8, { speed: 200, size: L.cell * 0.11, life: 0.55 });
        }
      }
      for (var ih = 0; ih < (res.iceHits || []).length; ih++) {
        var h = res.iceHits[ih];
        var ip = renderer.cellCenter(h.r, h.c);
        renderer.burstAt(ip.x, ip.y, '#bfeaff', h.broken ? 14 : 8, { speed: 200, size: L.cell * 0.1, life: 0.55 });
        if (h.broken) renderer.popupAt(ip.x, ip.y - L.cell * 0.4, 'ICE BREAK!', { color: '#bfeaff', size: 15, life: 0.8, rise: 18 });
      }
      if (res.iceHits && res.iceHits.length) Audio.iceCrack();
      if (res.scoreGained > 0) renderer.popupAt(acx, acy, '+' + res.scoreGained, { color: gold, size: 28, life: 0.85 });
    }
    if (res.autoShuffled) showToast('🔄', '트레이 자동 셔플', '막혀서 새 블록으로 교체했어요', 'item');
    updateRewardHud();
    updateHud();
    if (res.chapterComplete) pendingClear = { res: res, at: clock + 0.55 };
    else if (res.chapterFailed) pendingFail = { res: res, at: clock + 0.45 };
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* v0.2/v0.4: stage + expansion celebrations                           */
  /* ------------------------------------------------------------------ */

  function flashStageRow() {
    if (!stageRow) return;
    stageRow.classList.remove('cleared');
    void stageRow.offsetWidth;
    stageRow.classList.add('cleared');
    if (stageFlashTimer) window.clearTimeout(stageFlashTimer);
    stageFlashTimer = window.setTimeout(function () {
      stageRow.classList.remove('cleared');
      stageFlashTimer = 0;
    }, 1400);
  }

  function celebrateStage(res) {
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    var L = renderer.layout;
    var pal = th.palette || [];
    var cx = L.boardX + L.boardSize / 2;
    var cy = L.boardY + L.boardSize * 0.42;
    Audio.stageClear();
    Audio.vibrate([0, 30, 40, 70]);
    flash.color = gold;
    flash.alpha = Math.max(flash.alpha, 0.30);
    flash.decay = 2.4;
    addShake(6, 0.22);
    hitstopUntil = Math.max(hitstopUntil, clock + 0.05);
    renderer.ringAt(cx, cy, { from: L.cell * 0.6, to: L.boardSize * 0.82, life: 0.55, color: gold, width: 5 });
    for (var i = 0; i < 16; i++) {
      var col = i % 2 === 0 ? gold : ((pal[i % (pal.length || 1)] || {}).base || '#ffffff');
      var bx = L.boardX + Math.random() * L.boardSize;
      var by = L.boardY + Math.random() * L.boardSize * 0.75;
      renderer.burstAt(bx, by, col, 12, { speed: 260, size: L.cell * 0.13, life: 0.85, up: 90, spread: L.cell * 0.6 });
    }
    var list = res.stagesCleared || [];
    for (var s = 0; s < list.length; s++) {
      var sc = list[s];
      renderer.popupAt(cx, cy - L.cell * 1.2, 'STAGE ' + (sc.stage + 1) + ' CLEAR!', {
        color: gold, size: 34, life: 1.35, rise: 18, delay: s * 0.16
      });
      renderer.popupAt(cx, cy - L.cell * 0.35, 'BONUS +' + formatScore(sc.bonus), {
        color: '#ffffff', size: 24, life: 1.2, rise: 22, delay: 0.1 + s * 0.16
      });
    }
    if (list.length) {
      var nextStage = state.stage;
      renderer.popupAt(cx, cy + L.cell * 0.7, 'STAGE ' + nextStage + ' START!', {
        color: th.accent || '#00e5ff', size: 22, life: 1.25, rise: 14, delay: 0.32
      });
    }
    if (res.stageCoins > 0) {
      addCoins(res.stageCoins);
      flyCoinsFromBoard(cx, cy, Math.min(8, 4 + list.length * 2));
      Audio.coinBig();
      renderer.popupAt(cx, cy + L.cell * 1.5, 'COIN +' + res.stageCoins, {
        color: gold, size: 22, life: 1.2, rise: 16, delay: 0.2
      });
    }
    flashStageRow();
    updateHud();
  }

  function celebrateExpansion(res) {
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    var L = renderer.layout;
    var exps = res.expansions || [];
    if (!exps.length) return;
    var rows = [];
    for (var e = 0; e < exps.length; e++) {
      for (var k = 0; k < exps[e].unlockedRows.length; k++) rows.push(exps[e].unlockedRows[k]);
    }
    expandAnim = { rows: rows, startAt: clock, dur: 1.05 };
    if (anim) anim.displayLockedRows = res.lockedRows;
    var totalRows = rows.length;
    Audio.expand();
    Audio.vibrate([0, 25, 35, 60, 35, 70]);
    flash.color = gold;
    flash.alpha = Math.max(flash.alpha, 0.34);
    flash.decay = 2.3;
    addShake(7, 0.26);
    hitstopUntil = Math.max(hitstopUntil, clock + 0.06);
    var cx = L.boardX + L.boardSize / 2;
    var cy = L.boardY + L.boardSize * 0.4;
    renderer.ringAt(cx, L.boardY + (res.lockedRows + totalRows * 0.5) * L.cell, { from: L.cell * 0.5, to: L.boardSize * 0.72, life: 0.6, color: gold, width: 5 });
    renderer.popupAt(cx, cy - L.cell * 0.4, 'EXPANDED! +' + totalRows + ' ROWS!', { color: gold, size: Math.min(32, Math.max(22, L.cell * 0.9)), life: 1.35, rise: 20 });
    if (res.expandCoins > 0) {
      addCoins(res.expandCoins);
      flyCoinsFromBoard(cx, cy, 5);
      Audio.coinBig();
      renderer.popupAt(cx, cy + L.cell * 0.75, 'COIN +' + res.expandCoins, { color: '#ffffff', size: 20, life: 1.15, rise: 18, delay: 0.24 });
    }
    for (var p = 0; p < rows.length; p++) {
      var rowY = L.boardY + (rows[p] + 0.5) * L.cell;
      for (var n2 = 0; n2 < 6; n2++) {
        renderer.burstAt(L.boardX + Math.random() * L.boardSize, rowY, n2 % 2 ? gold : '#fff6bf', 10, { speed: 240, size: L.cell * 0.12, life: 0.9, up: 120, spread: L.cell * 0.6 });
      }
    }
    updateHud();
  }

  function completeTutorial() {
    tutorial.active = false;
    tutorialPreview = null;
    tutorialDone = true;
    saveTutorialDone();
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    var acc = th.accent || '#00e5ff';
    var pal = th.palette || [];
    var L = renderer.layout;
    var cx = L.boardX + L.boardSize / 2;
    var cy = L.boardY + L.boardSize * 0.42;
    Audio.awesome();
    Audio.vibrate([0, 25, 35, 35, 35, 45]);
    flash.color = gold;
    flash.alpha = Math.max(flash.alpha, 0.22);
    flash.decay = 2.8;
    addShake(4, 0.18);
    renderer.ringAt(cx, cy, { from: L.cell * 0.5, to: L.boardSize * 0.8, life: 0.55, color: gold, width: 5 });
    renderer.popupAt(cx, cy - L.cell * 0.5, 'AWESOME! CHAIN!', {
      color: gold, size: 40, life: 1.7, rise: 18
    });
    renderer.popupAt(cx, cy + L.cell * 0.55, '이제 자유롭게 플레이!', {
      color: acc, size: 20, life: 1.7, rise: 12, delay: 0.22
    });
    for (var i = 0; i < 14; i++) {
      var pc = pal[i % (pal.length || 1)] || { base: gold };
      renderer.burstAt(L.boardX + Math.random() * L.boardSize, L.boardY + Math.random() * L.boardSize * 0.6,
        i % 3 === 0 ? gold : pc.base, 14, { speed: 280, size: L.cell * 0.13, life: 0.95, up: 110, spread: L.cell * 0.8 });
    }
    updateHud();
  }

  /* ------------------------------------------------------------------ */
  /* Placement + resolution animation                                    */
  /* ------------------------------------------------------------------ */

  function findTapAnchor(piece, r, c) {
    var wantR = r - Math.floor(piece.h / 2);
    var wantC = c - Math.floor(piece.w / 2);
    var bestAnchor = null;
    var bestDist = Infinity;
    function consider(ar, ac) {
      if (!canPlaceState(piece, ar, ac)) return;
      var d = Math.abs(ar - wantR) + Math.abs(ac - wantC);
      if (d < bestDist) { bestDist = d; bestAnchor = { row: ar, col: ac }; }
    }
    consider(wantR, wantC);
    consider(r, c);
    for (var i = 0; i < piece.cells.length; i++) {
      consider(r - piece.cells[i][0], c - piece.cells[i][1]);
    }
    return bestAnchor;
  }

  function attemptPlace(slotIndex, row, col) {
    if (mode !== 'play' || resolving || !state || state.gameOver) return false;
    if (armedBooster) return false;
    if (slotIndex < 0 || slotIndex > 2) return false;
    var piece = state.tray[slotIndex];
    if (!piece) return false;
    if (!canPlaceState(piece, row, col)) return false;

    // v0.2 tutorial: only the guided line-clearing move is accepted
    if (tutorial.active) {
      var tpv = Core.previewPlacement(state, piece, row, col);
      if (!tpv || tpv.linesCleared < 1) {
        Audio.error();
        addShake(2, 0.1);
        tutorial.nudgeAt = clock;
        var tgt = renderer.cellCenter(tutorial.targetRow, tutorial.targetCol);
        var Ln = renderer.layout;
        var npx = Math.max(Ln.boardX + Ln.cell * 2.4, Math.min(Ln.boardX + Ln.boardSize - Ln.cell * 2.4, tgt.x));
        var npy = Math.max(Ln.boardY + Ln.cell * 1.9, tgt.y - Ln.cell * 0.8);
        renderer.popupAt(npx, npy, '여기에 놓아보세요!', {
          color: currentTheme().fever || '#ffd43b', size: 20, life: 0.95, rise: 10
        });
        return false;
      }
    }

    var res = Core.placeBlock(state, slotIndex, row, col);
    if (!res.valid) return false;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    startResolution(res);
    return true;
  }

  function addShake(mag, dur) {
    var remaining = shake.time < shake.dur ? shake.mag * (1 - shake.time / shake.dur) : 0;
    if (mag >= remaining) { shake.time = 0; shake.dur = dur; shake.mag = mag; }
  }

  function startResolution(res) {
    resolving = true;
    viewBoard = Core.cloneBoard(res.preClearBoard);
    viewIce = res.preIce ? Core.cloneLayer(res.preIce) : (state.ice ? Core.cloneLayer(state.ice) : null);
    var scoreBefore = res.scoreBefore != null ? res.scoreBefore : (res.totalScore - res.scoreGained);
    anim = {
      waves: res.waves, index: -1, nextAt: clock, endAt: 0, result: res,
      displayScore: scoreBefore, stageCelebrated: false, expandCelebrated: false,
      displayLockedRows: res.lockedRowsBefore != null ? res.lockedRowsBefore : (state.lockedRows || 0)
    };
    pendingTutorialClear = !!(tutorial.active && res.linesCleared > 0);
    Audio.tick();
    Audio.vibrate(10);

    // v0.5: MOVES <= 4 -> soft heartbeat tension tick on every spent move
    if (state.mode === 'chapter' && state.moves > 0 && state.moves <= 4) {
      Audio.tickUrgent();
      lastSfx.tickUrgentAt = clock;
    }
    // v0.5: COMBO >= 3 or 2+ ENERGY CHAIN -> 0.09s hitstop + micro board zoom pulse
    if (res.comboStep >= 3 || res.chainDepth >= 2) {
      hitstopUntil = Math.max(hitstopUntil, clock + 0.09);
      lastSfx.hitstopAt = clock;
      zoomFx.startAt = clock;
      zoomFx.dur = 0.34;
      zoomFx.amt = (res.comboStep >= 4 || res.chainDepth >= 3) ? 0.05 : 0.035;
    }

    if (res.feverActivated) {
      var th = currentTheme();
      var L = renderer.layout;
      var cx = L.boardX + L.boardSize / 2, cy = L.boardY + L.boardSize / 2;
      Audio.fever();
      Audio.vibrate([0, 40, 40, 40]);
      flash.color = th.fever || '#ffd43b';
      flash.alpha = 0.55;
      flash.decay = 2.2;
      addShake(9, 0.25);
      hitstopUntil = Math.max(hitstopUntil, clock + 0.09);
      renderer.ringAt(cx, cy, { from: 12, to: L.boardSize * 0.72, life: 0.5, color: th.fever || '#ffd43b', width: 6 });
      renderer.popupAt(cx, cy - L.cell * 0.4, 'FEVER!', { color: th.fever || '#ffd43b', size: 46, life: 0.95, rise: 24 });
    }
    updateHud();
  }

  function detonateWave(a, k) {
    var wave = a.waves[k];
    var res = a.result;
    var L = renderer.layout;
    var th = currentTheme();
    var gold = th.fever || '#ffd43b';
    var sumX = 0, sumY = 0, n = 0;

    for (var i = 0; i < wave.cells.length; i++) {
      var cell = wave.cells[i];
      var colIdx = viewBoard[cell.r][cell.c];
      var hex;
      if (wave.kind === 'bomb') hex = gold;
      else hex = renderer.cellColorHex(colIdx || ((res.piece && res.piece.color) || 1));
      viewBoard[cell.r][cell.c] = 0;
      var pt = renderer.cellCenter(cell.r, cell.c);
      sumX += pt.x; sumY += pt.y; n++;
      var count = wave.depth === 0 ? 10 : Math.min(16, 9 + wave.depth * 2);
      renderer.burstAt(pt.x, pt.y, hex, count, {
        speed: 150 + wave.depth * 28,
        size: L.cell * 0.11,
        life: 0.5 + wave.depth * 0.03
      });
      renderer.ringAt(pt.x, pt.y, {
        from: L.cell * 0.15,
        to: L.cell * (0.72 + wave.depth * 0.13),
        life: 0.3 + wave.depth * 0.03,
        color: hex,
        width: 2.5
      });
    }

    // v0.4 ice: this wave cracks / breaks adjacent ice cells
    if (wave.iceHits && wave.iceHits.length) {
      var brokenN = 0, brokenX = 0, brokenY = 0, firstBreak = null;
      var crackedN = 0, crackedX = 0, crackedY = 0, firstCrack = null;
      for (var ih = 0; ih < wave.iceHits.length; ih++) {
        var hit = wave.iceHits[ih];
        if (viewIce) viewIce[hit.r][hit.c] = hit.to;
        var ip = renderer.cellCenter(hit.r, hit.c);
        renderer.burstAt(ip.x, ip.y, '#bfeaff', hit.broken ? 16 : 8, { speed: 200, size: L.cell * 0.105, life: 0.55 });
        renderer.ringAt(ip.x, ip.y, { from: L.cell * 0.2, to: L.cell * (hit.broken ? 1.2 : 0.85), life: 0.34, color: '#9fe6ff', width: 2.5 });
        if (hit.broken) {
          brokenN++;
          brokenX += ip.x; brokenY += ip.y;
          if (!firstBreak) firstBreak = ip;
        } else {
          crackedN++;
          crackedX += ip.x; crackedY += ip.y;
          if (!firstCrack) firstCrack = ip;
        }
      }
      // one consolidated label per wave so multi-ice hits never jumble together
      if (brokenN === 1 && firstBreak) renderer.popupAt(firstBreak.x, firstBreak.y - L.cell * 0.45, 'ICE BREAK!', { color: '#bfeaff', size: 15, life: 0.8, rise: 18 });
      else if (brokenN > 1) renderer.popupAt(brokenX / brokenN, brokenY / brokenN - L.cell * 0.5, 'ICE BREAK \u00d7' + brokenN, { color: '#bfeaff', size: 17, life: 0.9, rise: 18 });
      if (crackedN === 1 && firstCrack) renderer.popupAt(firstCrack.x, firstCrack.y - L.cell * 0.35, 'CRACK!', { color: '#bfeaff', size: 13, life: 0.6, rise: 14 });
      else if (crackedN > 1) renderer.popupAt(crackedX / crackedN, crackedY / crackedN - L.cell * 0.4, 'CRACK \u00d7' + crackedN, { color: '#bfeaff', size: 14, life: 0.7, rise: 14 });
      Audio.iceCrack();
    }

    if (!n) return;
    var cx = sumX / n, cy = sumY / n;

    a.displayScore += wave.points;
    scoreEl.textContent = formatScore(a.displayScore);

    if (wave.coins > 0) {
      addCoins(wave.coins);
      flyCoinsFromBoard(cx, cy, Math.min(6, Math.max(2, Math.round(wave.coins / 2))));
      Audio.coin();
      renderer.popupAt(cx, cy + L.cell * 0.78, '+' + wave.coins + ' COIN', {
        color: gold, size: 17, life: 0.8, rise: 24
      });
    }

    if (wave.depth === 0) {
      if (wave.kind === 'bomb') {
        Audio.bomb();
        Audio.vibrate(60);
        addShake(10, 0.28);
        hitstopUntil = Math.max(hitstopUntil, clock + 0.07);
        flash.color = gold;
        flash.alpha = Math.max(flash.alpha, 0.4);
        flash.decay = 3;
        renderer.ringAt(cx, cy, { from: L.cell * 0.4, to: L.cell * 3.1, life: 0.48, color: gold, width: 6 });
        for (var e = 0; e < 3; e++) {
          renderer.burstAt(cx, cy, gold, 14, { speed: 300, size: L.cell * 0.13, life: 0.65, spread: L.cell });
        }
        renderer.popupAt(cx, cy, '+' + wave.points, { color: gold, size: 32, life: 0.85 });
      } else {
        Audio.comboBurst(res.comboStep);
        lastSfx.comboBurstAt = clock;
        Audio.vibrate(res.comboStep >= 3 ? [0, 16, 26, 24] : (res.linesCleared >= 2 ? 35 : 20));
        addShake(res.linesCleared >= 2 ? 6 : 2.5, res.linesCleared >= 2 ? 0.16 : 0.09);
        hitstopUntil = Math.max(hitstopUntil, clock + (res.linesCleared >= 2 ? 0.05 : 0.025));
        renderer.popupAt(cx, cy - L.cell * 0.15, '+' + wave.points, { color: '#ffffff', size: 30, life: 0.8 });
        if (res.linesCleared >= 2) {
          renderer.popupAt(cx, cy - L.cell * 1.15, res.linesCleared + ' LINES!', { color: th.accent || '#00e5ff', size: 26, life: 0.85, delay: 0.02 });
        }
      }
    } else {
      Audio.chain(wave.depth);
      Audio.vibrate(wave.depth >= 2 ? [0, 18, 24, 34] : 35);
      addShake(4 + wave.depth, 0.14);
      hitstopUntil = Math.max(hitstopUntil, clock + 0.04);
      renderer.popupAt(cx, cy, 'CHAIN \u00d7' + wave.depth + '  +' + wave.points, { color: gold, size: 21, life: 0.85 });
    }

    if (wave.depth === 0 && res.comboStep >= 2) {
      renderer.popupAt(L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.26, 'COMBO \u00d7' + res.comboMultiplier, {
        color: th.accent || '#00e5ff', size: 34, life: 0.9, rise: 16
      });
    }
  }

  function processAnimation() {
    var a = anim;
    if (!a) return;
    var interval = ((season.rules && season.rules.chainIntervalMs) || 90) / 1000;
    while (a.index + 1 < a.waves.length && clock >= a.nextAt) {
      a.index++;
      detonateWave(a, a.index);
      a.nextAt = clock + interval;
      if (a.index === a.waves.length - 1) {
        if (a.result.stageCleared && !a.stageCelebrated) {
          a.stageCelebrated = true;
          celebrateStage(a.result);
        }
        if (a.result.expansions && a.result.expansions.length && !a.expandCelebrated) {
          a.expandCelebrated = true;
          celebrateExpansion(a.result);
        }
      }
    }
    if (a.index >= a.waves.length - 1) {
      if (!a.endAt) a.endAt = a.nextAt + interval;
      if (clock >= a.endAt) finishResolution();
    }
  }

  function finishResolution() {
    var res = anim.result;
    resolving = false;
    anim = null;
    viewBoard = state.board;
    viewIce = state.ice ? Core.cloneLayer(state.ice) : null;
    if (state.score > best) {
      best = state.score;
      isNewBest = true;
      saveBest(best);
    }
    updateHud();
    handleProgressRewards(res);
    if (pendingTutorialClear) {
      pendingTutorialClear = false;
      completeTutorial();
    }
    if (res.autoShuffled) showToast('🔄', '트레이 자동 셔플', '막혀서 새 블록으로 교체했어요', 'item');
    if (res.bombGranted) announceBombTray(); // v0.6.1: FEVER MEGA BOMB first appearance
    if (state.mode === 'chapter') {
      if (res.chapterComplete) { showChapterClear(res); return; }
      if (res.chapterFailed) { showChapterFail(res); return; }
    } else if (res.gameOver) {
      pendingGameOverAt = clock + 0.55;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Pointer input: drag & drop + tap-select placement + booster taps   */
  /* ------------------------------------------------------------------ */

  function getPos(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function liftFor(pointerType) {
    var cell = renderer.layout ? renderer.layout.cell : 40;
    if (pointerType === 'touch' || pointerType === 'pen') return cell * 1.15;
    return cell * 0.15;
  }

  function hoverGhost(piece, row, col, valid) {
    return {
      piece: piece, row: row, col: col, valid: valid,
      preview: valid ? Core.previewPlacement(state, piece, row, col) : null
    };
  }

  function computeDragGhost(piece, topX, topY) {
    var cell = renderer.layout.cell;
    var col = Math.round((topX - renderer.layout.boardX) / cell);
    var row = Math.round((topY - renderer.layout.boardY) / cell);
    if (ghost && ghost.piece === piece && ghost.row === row && ghost.col === col) return;
    var valid = canPlaceState(piece, row, col);
    ghost = {
      piece: piece, row: row, col: col, valid: valid,
      preview: valid ? Core.previewPlacement(state, piece, row, col) : null
    };
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    Audio.unlock();
    if (mode !== 'play' || resolving || !state || state.gameOver) return;
    var p = getPos(e);
    if (armedBooster) {
      e.preventDefault();
      var cellB = renderer.cellAt(p.x, p.y);
      if (cellB) applyArmedBooster(cellB.r, cellB.c);
      return;
    }
    var slot = renderer.slotAt(p.x, p.y);
    if (slot >= 0) {
      e.preventDefault();
      if (state.tray[slot]) {
        pointer = {
          kind: 'tray', slotIndex: slot, pointerId: e.pointerId,
          startX: p.x, startY: p.y, moved: false, pointerType: e.pointerType || 'mouse'
        };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      } else {
        selectedSlot = null;
        ghost = null;
      }
      return;
    }
    if (selectedSlot != null && state.tray[selectedSlot]) {
      var cell = renderer.cellAt(p.x, p.y);
      if (cell) {
        e.preventDefault();
        var piece = state.tray[selectedSlot];
        var anchor = findTapAnchor(piece, cell.r, cell.c);
        if (anchor) {
          attemptPlace(selectedSlot, anchor.row, anchor.col);
        } else {
          Audio.error();
          addShake(2, 0.08);
        }
      }
    }
  }

  function onPointerMove(e) {
    var p = getPos(e);
    if (armedBooster) {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        boosterHover = renderer.cellAt(p.x, p.y);
      }
      return;
    }
    if (!pointer || e.pointerId !== pointer.pointerId) {
      if (e.pointerType === 'mouse' && mode === 'play' && !resolving && selectedSlot != null && state && state.tray[selectedSlot]) {
        var cellHover = renderer.cellAt(p.x, p.y);
        var pieceSel = state.tray[selectedSlot];
        if (cellHover) {
          var anchor = findTapAnchor(pieceSel, cellHover.r, cellHover.c);
          if (anchor) ghost = hoverGhost(pieceSel, anchor.row, anchor.col, true);
          else ghost = hoverGhost(pieceSel, cellHover.r - Math.floor(pieceSel.h / 2), cellHover.c - Math.floor(pieceSel.w / 2), false);
        } else {
          ghost = null;
        }
      }
      return;
    }
    if (pointer.kind !== 'tray') return;
    var dx = p.x - pointer.startX, dy = p.y - pointer.startY;
    if (!pointer.moved && Math.sqrt(dx * dx + dy * dy) > 8) pointer.moved = true;
    if (!pointer.moved) return;
    var piece = state.tray[pointer.slotIndex];
    if (!piece) { pointer = null; drag = null; ghost = null; return; }
    var cellPx = renderer.layout.cell;
    var lift = liftFor(pointer.pointerType);
    var topX = p.x - (piece.w * cellPx) / 2;
    var topY = p.y - lift - (piece.h * cellPx) / 2;
    drag = { piece: piece, topX: topX, topY: topY, slotIndex: pointer.slotIndex };
    computeDragGhost(piece, topX, topY);
  }

  function onPointerUp(e) {
    if (!pointer || e.pointerId !== pointer.pointerId) return;
    var p = getPos(e);
    if (pointer.kind === 'tray') {
      if (pointer.moved) {
        var piece = state.tray[pointer.slotIndex];
        var ok = false;
        if (piece && ghost) {
          ok = attemptPlace(pointer.slotIndex, ghost.row, ghost.col);
        }
        if (!ok) {
          Audio.error();
          drag = null;
          ghost = null;
          pointer = null;
        }
      } else {
        if (selectedSlot === pointer.slotIndex) selectedSlot = null;
        else { selectedSlot = pointer.slotIndex; Audio.ui(); }
        ghost = null;
        pointer = null;
        if (selectedSlot != null && e.pointerType === 'mouse') {
          var cell = renderer.cellAt(p.x, p.y);
          if (cell) {
            var ps = state.tray[selectedSlot];
            var an = findTapAnchor(ps, cell.r, cell.c);
            ghost = an ? hoverGhost(ps, an.row, an.col, true)
              : hoverGhost(ps, cell.r - Math.floor(ps.h / 2), cell.c - Math.floor(ps.w / 2), false);
          }
        }
      }
    }
  }

  function onPointerCancel(e) {
    if (pointer && e.pointerId === pointer.pointerId) {
      pointer = null;
      drag = null;
      ghost = null;
    }
  }

  function onPointerLeave(e) {
    if (e.pointerType === 'mouse' && !pointer) { ghost = null; boosterHover = null; }
  }

  /* ------------------------------------------------------------------ */
  /* Frame loop                                                          */
  /* ------------------------------------------------------------------ */

  function sceneNow() {
    var feverActive = !!(state && state.feverTurns > 0 && mode === 'play');
    var tray = state && mode !== 'title' ? state.tray : backdropTray;
    var livePreview = (mode === 'play' && ghost && ghost.valid && ghost.preview) ? ghost.preview : null;
    var softPreview = null;
    if (!livePreview && mode === 'play' && tutorial.active && tutorialPreview && !drag) softPreview = tutorialPreview;
    var playing = !!state && mode !== 'title';
    var lockedRows = 0;
    if (playing) {
      lockedRows = (resolving && anim && anim.displayLockedRows != null) ? anim.displayLockedRows : (state.lockedRows || 0);
    }
    var expand = null;
    if (expandAnim && mode === 'play') {
      var k = (clock - expandAnim.startAt) / expandAnim.dur;
      if (k >= 1) expandAnim = null;
      else expand = { rows: expandAnim.rows, k: Math.max(0, k) };
    }
    var iceLayer = null;
    if (playing) {
      iceLayer = (resolving && viewIce) ? viewIce : (state.ice || null);
    }
    // v0.5: MOVES <= 4 heartbeat tension border (alive, chapter mode)
    var tension = { active: false, level: 0 };
    if (state && mode === 'play' && state.mode === 'chapter' && state.moves > 0 && state.moves <= 4 && !state.gameOver) {
      tension.active = true;
      tension.level = state.moves <= 1 ? 1 : 0;
    }
    // v0.5: micro board zoom pulse
    var zoom = 1;
    if (zoomFx.startAt >= 0) {
      var zk = (clock - zoomFx.startAt) / zoomFx.dur;
      if (zk >= 1) zoomFx.startAt = -1;
      else if (zk >= 0) zoom = 1 + Math.sin(zk * Math.PI) * zoomFx.amt;
    }
    return {
      time: clock,
      mode: mode,
      board: viewBoard,
      tray: tray,
      ice: iceLayer,
      lockedRows: lockedRows,
      expand: expand,
      tension: tension,
      zoom: zoom,
      booster: (mode === 'play' && !resolving && armedBooster) ? { id: armedBooster, hover: boosterHover } : null,
      selectedSlot: selectedSlot,
      draggingSlot: drag ? drag.slotIndex : -1,
      drag: drag ? { piece: drag.piece, topX: drag.topX, topY: drag.topY } : null,
      ghost: ghost,
      preview: livePreview || softPreview,
      previewSoft: !livePreview && !!softPreview,
      tutorial: (mode === 'play' && tutorial.active) ? {
        active: true,
        targetRow: tutorial.targetRow,
        targetCol: tutorial.targetCol,
        slotIndex: tutorial.slotIndex,
        startAt: tutorial.startAt,
        nudgeAt: tutorial.nudgeAt
      } : null,
      shake: { power: shake.time < shake.dur ? shake.mag * (1 - shake.time / shake.dur) : 0 },
      flash: { alpha: flash.alpha, color: flash.color },
      fever: { active: feverActive }
    };
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    var paused = helpOpen || activeModal !== null;
    var dt = paused ? 0 : rawDt * timeScale;
    clock += dt;

    var frozen = paused || clock < hitstopUntil;
    if (!frozen) {
      renderer.updateFx(dt);
      if (resolving) processAnimation();
    }
    if (!paused) {
      if (shake.time < shake.dur) shake.time += dt;
      if (flash.alpha > 0) flash.alpha = Math.max(0, flash.alpha - flash.decay * dt);
      if (expandAnim && clock - expandAnim.startAt > expandAnim.dur) expandAnim = null;
      if (pendingGameOverAt && clock >= pendingGameOverAt) {
        pendingGameOverAt = 0;
        showGameOver();
      }
      if (pendingClear && clock >= pendingClear.at) {
        var pc = pendingClear;
        pendingClear = null;
        showChapterClear(pc.res);
      }
      if (pendingFail && clock >= pendingFail.at) {
        var pf = pendingFail;
        pendingFail = null;
        showChapterFail(pf.res);
      }
    }
    var sc = sceneNow();
    lastScene = sc;
    renderer.draw(sc);
    window.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function bindUI() {
    playBtn.addEventListener('click', function () { Audio.ui(); startGame({ chapter: Core.nextChapterToPlay(profile) }); });
    if (infiniteBtn) infiniteBtn.addEventListener('click', function () { Audio.ui(); startGame({ infinite: true }); });
    retryBtn.addEventListener('click', function () { Audio.ui(); startGame({ infinite: true }); });
    reviveBtn.addEventListener('click', function () { Audio.ui(); doRevive(); });
    muteBtn.addEventListener('click', function () {
      Audio.unlock();
      Audio.toggleMute();
      updateMuteButton();
      if (!Audio.isMuted()) Audio.ui();
    });

    if (helpBtn) helpBtn.addEventListener('click', function () { Audio.ui(); openHelp(); });
    if (titleHelpBtn) titleHelpBtn.addEventListener('click', function () { Audio.ui(); openHelp(); });
    if (helpCloseBtn) helpCloseBtn.addEventListener('click', function () { Audio.ui(); closeHelp(); });
    if (helpTutorialBtn) helpTutorialBtn.addEventListener('click', function () {
      Audio.ui();
      closeHelp();
      startGame({ chapter: 1, tutorial: true });
    });
    if (helpScreen) helpScreen.addEventListener('click', function (e) {
      if (e.target === helpScreen) closeHelp();
    });

    // chapter clear / fail screens
    if (nextChapterBtn) nextChapterBtn.addEventListener('click', function () { Audio.ui(); goNextChapter(); });
    if (clearRetryBtn) clearRetryBtn.addEventListener('click', function () {
      Audio.ui();
      if (!lastClearInfo) return;
      if (lastClearInfo.challenge) startGame({ challenge: lastClearInfo.date });
      else startGame({ chapter: lastClearInfo.chapterId });
    });
    if (clearMapBtn) clearMapBtn.addEventListener('click', function () { Audio.ui(); openModal('chapter'); });
    if (continueBtn) continueBtn.addEventListener('click', function () { Audio.ui(); doContinue(); });
    if (failRetryBtn) failRetryBtn.addEventListener('click', function () {
      Audio.ui();
      if (state && state.challenge) startGame({ challenge: state.challengeDate });
      else if (state && state.chapter) startGame({ chapter: state.chapter.id });
    });
    if (failMapBtn) failMapBtn.addEventListener('click', function () { Audio.ui(); openModal('chapter'); });

    // v0.6: check-in · daily challenge · data reset
    if (checkinBtn) checkinBtn.addEventListener('click', function () { Audio.unlock(); Audio.ui(); openModal('checkin'); });
    if (titleCheckinBtn) titleCheckinBtn.addEventListener('click', function () { Audio.unlock(); Audio.ui(); openModal('checkin'); });
    if (mapCheckinBtn) mapCheckinBtn.addEventListener('click', function () { Audio.unlock(); Audio.ui(); openModal('checkin'); });
    if (checkinClaimBtn) checkinClaimBtn.addEventListener('click', function () { Audio.unlock(); claimCheckinToday(); });
    if (checkinCloseBtn) checkinCloseBtn.addEventListener('click', function () { Audio.ui(); closeModal(); });
    if (checkinScreen) checkinScreen.addEventListener('click', function (e) { if (e.target === checkinScreen) closeModal(); });
    if (dailyChallengeCard) dailyChallengeCard.addEventListener('click', function () { Audio.unlock(); Audio.ui(); startChallenge(todayKey()); });
    if (resetDataBtn) resetDataBtn.addEventListener('click', function () { Audio.ui(); if (resetConfirm) resetConfirm.classList.remove('hidden'); });
    if (resetConfirmNo) resetConfirmNo.addEventListener('click', function () { Audio.ui(); hideResetConfirm(); });
    if (resetConfirmYes) resetConfirmYes.addEventListener('click', function () { Audio.unlock(); Audio.error(); resetAllData(); });

    // v0.3/v0.4 tool buttons
    function bindTool(btn, name) {
      if (!btn) return;
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.ui();
        openModal(name);
      });
    }
    bindTool(skinBtn, 'skin');
    bindTool(titleSkinBtn, 'skin');
    bindTool(achBtn, 'ach');
    bindTool(titleAchBtn, 'ach');
    bindTool(missionBtn, 'mission');
    bindTool(titleMissionBtn, 'mission');
    bindTool(chapterBtn, 'chapter');
    bindTool(titleChapterBtn, 'chapter');
    if (skinCloseBtn) skinCloseBtn.addEventListener('click', function () { Audio.ui(); closeModal(); });
    if (achCloseBtn) achCloseBtn.addEventListener('click', function () { Audio.ui(); closeModal(); });
    if (missionCloseBtn) missionCloseBtn.addEventListener('click', function () { Audio.ui(); closeModal(); });
    if (chapterCloseBtn) chapterCloseBtn.addEventListener('click', function () { Audio.ui(); closeModal(); });
    if (skinScreen) skinScreen.addEventListener('click', function (e) { if (e.target === skinScreen) closeModal(); });
    if (achScreen) achScreen.addEventListener('click', function (e) { if (e.target === achScreen) closeModal(); });
    if (missionScreen) missionScreen.addEventListener('click', function (e) { if (e.target === missionScreen) closeModal(); });
    if (chapterScreen) chapterScreen.addEventListener('click', function (e) { if (e.target === chapterScreen) closeModal(); });
    if (buyScreen) buyScreen.addEventListener('click', function (e) { if (e.target === buyScreen) closeBuyPopup(); });
    if (buyCancelBtn) buyCancelBtn.addEventListener('click', function () { Audio.ui(); closeBuyPopup(); });
    if (buyOkBtn) buyOkBtn.addEventListener('click', function () { Audio.unlock(); confirmBuy(); });
    if (skinList) skinList.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      Audio.unlock();
      onSkinAction(btn.getAttribute('data-skin'));
    });
    if (missionList) missionList.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-claim]') : null;
      if (!btn) return;
      Audio.unlock();
      claimMission(btn.getAttribute('data-claim'));
    });
    if (chapterGrid) chapterGrid.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-chapter]') : null;
      if (!btn) return;
      var cid = Number(btn.getAttribute('data-chapter'));
      Audio.unlock();
      if (!Core.isChapterUnlocked(profile, cid)) {
        Audio.error();
        showToast('🔒', '잠긴 챕터', '이전 챕터를 먼저 클리어하세요', 'warn');
        return;
      }
      Audio.ui();
      closeModal();
      startGame({ chapter: cid });
    });

    // v0.4/v0.5 booster bar + treasure chest
    if (boosterBar) boosterBar.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.booster-btn') : null;
      if (!btn) return;
      Audio.unlock();
      onBoosterPress(btn.getAttribute('data-item'));
    });
    if (chestOpenBtn) chestOpenBtn.addEventListener('click', function () { openChestPanel(); });
    if (chestRowEl) chestRowEl.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.chest-btn') : null;
      if (!btn) return;
      Audio.unlock();
      pickChest(Number(btn.getAttribute('data-chest')));
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('resize', function () {
      renderer.resize();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () { renderer.resize(); });
    }
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (activeModal !== null) { if (activeModal === 'buy') closeBuyPopup(); else closeModal(); return; }
        if (helpOpen) { closeHelp(); return; }
        if (armedBooster) { armedBooster = null; boosterHover = null; updateBoosterBar(); return; }
        selectedSlot = null; ghost = null; drag = null; pointer = null;
      }
    });
  }

  function init() {
    canvas = document.getElementById('game');
    appEl = document.getElementById('app');
    scoreEl = document.getElementById('score');
    bestEl = document.getElementById('best');
    comboBadge = document.getElementById('comboBadge');
    feverFill = document.getElementById('feverFill');
    feverTurnsEl = document.getElementById('feverTurns');
    muteBtn = document.getElementById('muteBtn');
    titleScreen = document.getElementById('titleScreen');
    playBtn = document.getElementById('playBtn');
    playSubEl = document.getElementById('playSub');
    titleBestEl = document.getElementById('titleBest');
    infiniteBtn = document.getElementById('infiniteBtn');
    gameOverScreen = document.getElementById('gameOverScreen');
    finalScoreEl = document.getElementById('finalScore');
    finalBestEl = document.getElementById('finalBest');
    newBestEl = document.getElementById('newBest');
    reviveBtn = document.getElementById('reviveBtn');
    retryBtn = document.getElementById('retryBtn');
    stageRow = document.getElementById('stageRow');
    stageLabel = document.getElementById('stageLabel');
    stageFill = document.getElementById('stageFill');
    stageTargetEl = document.getElementById('stageTarget');
    chapterRow = document.getElementById('chapterRow');
    chapterLabel = document.getElementById('chapterLabel');
    chapterTitleEl = document.getElementById('chapterTitle');
    movesLabelEl = document.getElementById('movesLabel');
    movesCountEl = document.getElementById('movesCount');
    chapterObjs = document.getElementById('chapterObjs');
    boosterBar = document.getElementById('boosterBar');
    boosterHintEl = document.getElementById('boosterHint');
    finalStageEl = document.getElementById('finalStage');
    finalStagePctEl = document.getElementById('finalStagePct');
    helpBtn = document.getElementById('helpBtn');
    titleHelpBtn = document.getElementById('titleHelpBtn');
    helpScreen = document.getElementById('helpScreen');
    helpCloseBtn = document.getElementById('helpCloseBtn');
    helpTutorialBtn = document.getElementById('helpTutorialBtn');
    coinChip = document.getElementById('coinChip');
    coinCountEl = document.getElementById('coinCount');
    titleCoinEl = document.getElementById('titleCoinCount');
    skinBtn = document.getElementById('skinBtn');
    achBtn = document.getElementById('achBtn');
    missionBtn = document.getElementById('missionBtn');
    chapterBtn = document.getElementById('chapterBtn');
    titleSkinBtn = document.getElementById('titleSkinBtn');
    titleAchBtn = document.getElementById('titleAchBtn');
    titleMissionBtn = document.getElementById('titleMissionBtn');
    titleChapterBtn = document.getElementById('titleChapterBtn');
    skinScreen = document.getElementById('skinScreen');
    skinList = document.getElementById('skinList');
    skinCloseBtn = document.getElementById('skinCloseBtn');
    skinCoinCountEl = document.getElementById('skinCoinCount');
    achScreen = document.getElementById('achScreen');
    achList = document.getElementById('achList');
    achCountEl = document.getElementById('achCount');
    achTotalEl = document.getElementById('achTotal');
    achCloseBtn = document.getElementById('achCloseBtn');
    missionScreen = document.getElementById('missionScreen');
    missionList = document.getElementById('missionList');
    missionDateEl = document.getElementById('missionDate');
    missionCloseBtn = document.getElementById('missionCloseBtn');
    chapterScreen = document.getElementById('chapterScreen');
    chapterGrid = document.getElementById('chapterGrid');
    chapterProgressEl = document.getElementById('chapterProgress');
    chapterCloseBtn = document.getElementById('chapterCloseBtn');
    chapterClearScreen = document.getElementById('chapterClearScreen');
    clearChapterEl = document.getElementById('clearChapter');
    clearNameEl = document.getElementById('clearName');
    clearStarsEl = document.getElementById('clearStars');
    clearScoreEl = document.getElementById('clearScore');
    clearCoinsEl = document.getElementById('clearCoins');
    clearItemsEl = document.getElementById('clearItems');
    nextChapterBtn = document.getElementById('nextChapterBtn');
    clearRetryBtn = document.getElementById('clearRetryBtn');
    clearMapBtn = document.getElementById('clearMapBtn');
    chapterFailScreen = document.getElementById('chapterFailScreen');
    failTitleEl = document.getElementById('failTitle');
    failSubEl = document.getElementById('failSub');
    failScoreEl = document.getElementById('failScore');
    failObjsEl = document.getElementById('failObjs');
    continueBtn = document.getElementById('continueBtn');
    failRetryBtn = document.getElementById('failRetryBtn');
    failMapBtn = document.getElementById('failMapBtn');
    buyScreen = document.getElementById('boosterBuyScreen');
    buyIcoEl = document.getElementById('buyIco');
    buyTitleEl = document.getElementById('buyTitle');
    buyDescEl = document.getElementById('buyDesc');
    buyWalletEl = document.getElementById('buyWallet');
    buyOkBtn = document.getElementById('buyOkBtn');
    buyCancelBtn = document.getElementById('buyCancelBtn');
    toastLayer = document.getElementById('toastLayer');
    coinLayer = document.getElementById('coinLayer');
    streakBadgeEl = document.getElementById('streakBadge');
    tensionChipEl = document.getElementById('tensionChip');
    clearStreakBadgeEl = document.getElementById('clearStreakBadge');
    clearStreakBonusEl = document.getElementById('clearStreakBonus');
    clearClutchBadgeEl = document.getElementById('clearClutchBadge');
    chestPanelEl = document.getElementById('chestPanel');
    chestOpenBtn = document.getElementById('chestOpenBtn');
    chestRowEl = document.getElementById('chestRow');
    chestResultEl = document.getElementById('chestResult');
    chestOddsEl = document.getElementById('chestOdds');
    renderChestOdds();
    // v0.6 elements
    clearKickerEl = document.getElementById('clearKicker');
    checkinBtn = document.getElementById('checkinBtn');
    titleCheckinBtn = document.getElementById('titleCheckinBtn');
    mapCheckinBtn = document.getElementById('mapCheckinBtn');
    checkinScreen = document.getElementById('checkinScreen');
    checkinGrid = document.getElementById('checkinGrid');
    checkinTotalEl = document.getElementById('checkinTotal');
    checkinNoteEl = document.getElementById('checkinNote');
    checkinClaimBtn = document.getElementById('checkinClaimBtn');
    checkinCloseBtn = document.getElementById('checkinCloseBtn');
    dailyChallengeCard = document.getElementById('dailyChallengeCard');
    dailyChallengeDateEl = document.getElementById('dailyChallengeDate');
    dailyChallengeInfoEl = document.getElementById('dailyChallengeInfo');
    dailyChallengeBadgeEl = document.getElementById('dailyChallengeBadge');
    resetDataBtn = document.getElementById('resetDataBtn');
    resetConfirm = document.getElementById('resetConfirm');
    resetConfirmYes = document.getElementById('resetConfirmYes');
    resetConfirmNo = document.getElementById('resetConfirmNo');

    tutorialDone = loadTutorialDone();
    forceTutorial = readForceTutorial();
    best = loadBest();
    profile = loadProfile();
    ensureDaily();
    buildBackdrop();
    renderer = RendererNS.createRenderer(canvas, season);
    applySkinTheme();
    renderer.resize();
    bindUI();
    updateMuteButton();
    showTitle();

    // Debug/E2E hook (not used by gameplay logic)
    window.__cb = {
      get state() { return state; },
      get mode() { return mode; },
      get resolving() { return resolving; },
      get selectedSlot() { return selectedSlot; },
      get ghost() { return ghost; },
      get preview() { return ghost && ghost.valid ? ghost.preview : null; },
      get tutorial() { return tutorial; },
      get tutorialPreview() { return tutorialPreview; },
      get tutorialDone() { return tutorialDone; },
      get helpOpen() { return helpOpen; },
      get activeModal() { return activeModal; },
      get profile() { return profile; },
      get best() { return best; },
      get clock() { return clock; },
      get armedBooster() { return armedBooster; },
      get boosterHover() { return boosterHover; },
      get expandAnim() { return expandAnim; },
      get lastClearInfo() { return lastClearInfo; },
      get viewIce() { return viewIce; },
      get chest() { return chest; },
      get streak() { return profile ? profile.streak : 0; },
      get lastSfx() { return lastSfx; },
      get zoomFx() { return zoomFx; },
      get pendingFailReset() { return pendingFailReset; },
      get tensionChipShown() { return tensionChipShown; },
      get scene() { return lastScene; },
      // v0.6 hooks
      get checkin() { return profile ? profile.checkin : null; },
      get dailyChallengeRecord() { return profile ? profile.dailyChallenge : null; },
      get lastClearIsChallenge() { return !!(lastClearInfo && lastClearInfo.challenge); },
      todayKey: todayKey,
      openCheckin: function () { openModal('checkin'); },
      claimCheckin: claimCheckinToday,
      renderCheckin: renderCheckin,
      startChallenge: function (key) { startChallenge(key || todayKey()); },
      resetAllData: resetAllData,
      forceChest: function (ids) { chestForce = Array.isArray(ids) ? ids.slice() : null; },
      openChestPanel: openChestPanel,
      pickChest: pickChest,
      setStreak: function (n) { if (profile) { profile.streak = Math.max(0, Math.floor(Number(n) || 0)); if (profile.streak > (profile.bestStreak || 0)) profile.bestStreak = profile.streak; saveProfile(); updateStreakHud(); updateRewardHud(); } },
      startGame: startGame,
      startChapter: function (n) { startGame({ chapter: n }); },
      startInfinite: function () { startGame({ infinite: true }); },
      startTutorial: function () { startGame({ chapter: 1, tutorial: true }); },
      openHelp: openHelp,
      closeHelp: closeHelp,
      openModal: openModal,
      closeModal: closeModal,
      onSkinAction: onSkinAction,
      claimMission: claimMission,
      booster: onBoosterPress,
      useBoosterAt: applyArmedBooster,
      useShuffle: applyShuffleBooster,
      confirmBuy: confirmBuy,
      cancelBuy: closeBuyPopup,
      openBuyPopup: openBuyPopup,
      continueChapter: doContinue,
      nextChapter: goNextChapter,
      setCoins: function (v) { profile.coins = Math.max(0, Math.floor(Number(v) || 0)); saveProfile(); updateRewardHud(); if (activeModal === 'skin') renderSkins(); },
      addCoins: function (n) { addCoins(n); },
      giveItem: function (id, n) { Core.addItem(profile, id, n); saveProfile(); updateRewardHud(); updateHud(); },
      setItem: function (id, n) { if (profile.items) profile.items[id] = Math.max(0, Math.floor(Number(n) || 0)); saveProfile(); updateRewardHud(); updateHud(); },
      setMoves: function (n) { if (state) { state.moves = Math.max(0, Math.floor(Number(n) || 0)); updateHud(); } },
      setScore: function (v) { if (state) { state.score = Math.max(0, Math.floor(Number(v) || 0)); updateHud(); } },
      setProgress: function (patch) {
        if (state && state.chapterStats && patch) {
          for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) state.chapterStats[k] = patch[k];
          updateHud();
        }
      },
      setChapters: function (list) { Core.setChapters(list); },
      setChapterCleared: function (id, stars, opts) {
        var rec = Core.applyChapterClear(profile, id, { stars: stars || 3, movesLeft: (opts && opts.movesLeft) || 5, score: (opts && opts.score) || 2000 });
        saveProfile(); updateRewardHud(); updateHud(); updateTitlePlay();
        return rec;
      },
      finishChapterClear: function (id, info) {
        var rec = Core.finishChapterClear(profile, id || (state && state.chapter && state.chapter.id) || 1, info || { stars: 3, movesLeft: (state && state.moves) || 3, score: (state && state.score) || 1000 });
        saveProfile(); updateRewardHud(); updateHud(); updateTitlePlay();
        return rec;
      },
      setDaily: function (p) {
        ensureDaily();
        if (p) for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) profile.daily.progress[k] = p[k];
        saveProfile(); updateRewardHud();
        if (activeModal === 'mission') renderMissions();
      },
      saveProfile: saveProfile,
      attemptPlace: attemptPlace,
      placeAt: function (slot, r, c) { return attemptPlace(slot, r, c); },
      revive: doRevive,
      setTimeScale: function (v) { timeScale = v; },
      setBoard: function (rows) {
        state.board = Core.boardFromRows(rows);
        viewBoard = state.board;
      },
      setIce: function (cells, hp) {
        var n = state.board.length;
        state.ice = Core.iceFromCells(n, cells || [], hp || Core.ICE_HP);
        viewIce = Core.cloneLayer(state.ice);
      },
      givePiece: function (slot, shapeId, color, bomb) {
        state.tray[slot] = bomb ? Core.makeBombPiece() : Core.makePiece(shapeId, color);
      },
      clearTray: function () { state.tray[0] = null; state.tray[1] = null; state.tray[2] = null; },
      setStage: function (score, stage, floor) {
        state.score = score;
        state.stage = stage || 1;
        state.stageFloor = floor || 0;
      },
      refresh: function () { viewBoard = state.board; viewIce = state.ice ? Core.cloneLayer(state.ice) : null; updateHud(); },
      selectSlot: function (i) { selectedSlot = (i == null || i < 0) ? null : i; ghost = null; },
      screenPos: function (kind, a, b) {
        var L = renderer.layout;
        if (kind === 'cell') return renderer.cellCenter(a, b);
        if (kind === 'slot') { var s = L.tray.slots[a]; return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }
        return { x: 0, y: 0 };
      },
      bounds: function () { return canvas.getBoundingClientRect(); },
      core: Core,
      renderer: renderer,
      audio: Audio
    };

    window.requestAnimationFrame(frame);
  }

  function boot() {
    var p1 = loadSeason();
    var p2 = loadChapters();
    Promise.all([p1, p2]).then(function () {
      try { init(); }
      catch (err) {
        document.body.insertAdjacentHTML('beforeend',
          '<pre style="position:fixed;left:8px;bottom:8px;color:#ff6b8a;font-size:11px;z-index:99;">' +
          String(err && err.stack || err) + '</pre>');
        throw err;
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
