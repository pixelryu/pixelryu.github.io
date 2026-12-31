/* PixelRyu — featured.js（トップだけ・依存なし）
   大きな枠に、全部のゲームを順番に出す（2026-12-31 ユーザー指示: 最新作＋ランダム）。
   - 最初は最新作（一覧の先頭のカード）。HTML に書いてある1枚をそのまま使う。
   - 2枚目からは、ほかの全作品。開くたびに順番を混ぜる。1周する間に、全部のゲームが1回ずつ出る。
   - 題・リンク・配信バッジは、下の一覧のカード（.game-card）から写す。公開状況をここに書かない。
   - 一言と絵は tools/gen_featured.py が作る（i18n の feat_*・assets/featured/）。
   - 止まる時: 止めるボタン・マウスが上にある・キーボードで中を選んでいる・別のタブ・画面の外。
     「視差効果を減らす」の設定の人には、自動では動かさない（ボタンでは動く）。 */
(function () {
  'use strict';
  var INTERVAL = 6000, MOVE = 650;
  var root = document.querySelector('.pr-feat');
  if (!root) return;
  /* i18n はページの <script> の const。同じページの後のスクリプトから見える。 */
  var dicts = (typeof i18n === 'object' && i18n) || null;
  var cards = document.querySelectorAll('.game-list .game-card');
  var track = root.querySelector('.pr-feat-track'), view = root.querySelector('.pr-feat-view');
  if (!dicts || !dicts.en || !track || !cards.length) return;

  function el(tag, cls, key) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (key) e.setAttribute('data-i18n', key);
    return e;
  }

  function build(card) {
    var link = card.querySelector('.game-name-row a[href]');
    var icon = card.querySelector('.game-icon');
    var badges = card.querySelector('.store-badges');
    if (!link || !icon || !badges) return null;
    var href = link.getAttribute('href');
    var m = href.match(/([a-z0-9-]+)\/(?:[a-z]{2}\/)?$/);
    var slug = m && m[1], key = slug && 'feat_' + slug.replace(/-/g, '_');
    if (!key || !(key in dicts.en)) return null;

    var s = el('article', 'pr-featured');
    s.setAttribute('data-game', slug);

    var art = el('div', 'pr-featured-art'), a = el('a', 'pr-feat-art-link'), img = el('img');
    a.href = href; a.tabIndex = -1; a.setAttribute('aria-hidden', 'true');
    /* 言語別ページでも合うように、アイコンの場所からサイトの根元を求める */
    var base = icon.src.replace(/[^\/]+\/icon-96\.webp.*$/, '') + 'assets/featured/' + slug;
    img.alt = ''; img.width = 768; img.height = 512; img.decoding = 'async'; img.draggable = false;
    img.setAttribute('data-src', base + '-768.webp');
    img.setAttribute('data-srcset', base + '-480.webp 480w, ' + base + '-768.webp 768w, ' + base + '-1200.webp 1200w');
    img.sizes = '(max-width: 760px) calc(100vw - 36px), (max-width: 1168px) 56vw, 620px';
    a.appendChild(img); art.appendChild(a);

    var body = el('div', 'pr-featured-body');
    var label = el('span', 'pr-badge-new', 'featured_label');
    var h = el('h3'), t = link.cloneNode(true);
    h.appendChild(t);
    var line = el('p', 'pr-poetic', key);
    var b = badges.cloneNode(true);
    b.className = 'store-badges';
    var soonIos = !!badges.querySelector('.soon-cell .appstore-badge');
    var avail = el('p', 'pr-feat-avail', soonIos ? 'feat_avail_ios_soon' : 'featured_avail');
    [label, h, line, b, avail].forEach(function (n) { body.appendChild(n); });
    s.appendChild(art); s.appendChild(body);
    return s;
  }

  var first = track.querySelector('.pr-featured'), slides = [];
  if (!first) return;
  for (var i = 0; i < cards.length; i++) {
    var s = build(cards[i]);
    if (s && s.getAttribute('data-game') !== first.getAttribute('data-game')) slides.push(s);
  }
  if (!slides.length) return;
  for (var j = slides.length - 1; j > 0; j--) {        /* Fisher–Yates */
    var r = Math.floor(Math.random() * (j + 1)), tmp = slides[j]; slides[j] = slides[r]; slides[r] = tmp;
  }

  function loadArt(slide) {
    var im = slide && slide.querySelector('img[data-src]');
    if (!im) return;
    im.srcset = im.getAttribute('data-srcset'); im.src = im.getAttribute('data-src');
    im.removeAttribute('data-src'); im.removeAttribute('data-srcset');
  }
  /* いつも先頭の子が「今の1枚」。送り終わったら先頭を末尾へ回すので、終わりが無い。 */
  function settle(cur) {
    var c = track.children;
    for (var k = 0; k < c.length; k++) {
      var on = k === (cur || 0);
      c[k].inert = !on;
      if (on) c[k].removeAttribute('aria-hidden'); else c[k].setAttribute('aria-hidden', 'true');
    }
    loadArt(c[0]); loadArt(c[1]); loadArt(c[c.length - 1]);
  }

  /* 隠れている枚へフォーカスが移ると、ブラウザが枠の中を横に動かす。いつも元の位置に戻す。 */
  view.addEventListener('scroll', function () { if (view.scrollLeft) view.scrollLeft = 0; });

  slides.forEach(function (n) { track.appendChild(n); });
  var dict = dicts[document.documentElement.lang] || dicts.en;
  root.querySelectorAll('[data-i18n]').forEach(function (n) {
    var k = n.getAttribute('data-i18n'), at = n.getAttribute('data-i18n-attr');
    if (!(k in dict)) return;
    if (at) n.setAttribute(at, dict[k]); else n.textContent = dict[k];
  });
  settle();
  root.classList.add('is-ready');

  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var paused = mq.matches, hover = false, focus = false, seen = true, moving = false, timer = 0;

  function go(dir) {
    if (moving || track.children.length < 2) return;
    moving = true; clearTimeout(timer);
    var end = function () {
      if (!moving) return;
      track.classList.remove('is-moving');
      if (dir > 0) track.appendChild(track.firstElementChild);
      track.style.transform = '';
      moving = false; settle(); plan();
    };
    if (dir < 0) {
      track.insertBefore(track.lastElementChild, track.firstElementChild);
      track.style.transform = 'translateX(-100%)';
    }
    settle(dir > 0 ? 1 : 0);          /* 送り始めから、入ってくる1枚だけを操作できるようにする */
    if (mq.matches) { end(); return; }
    void track.offsetWidth;
    track.classList.add('is-moving');
    track.style.transform = dir > 0 ? 'translateX(-100%)' : 'translateX(0)';
    setTimeout(end, MOVE + 40);
  }
  function plan() {
    clearTimeout(timer);
    if (paused || hover || focus || !seen || document.hidden || moving) return;
    timer = setTimeout(function () { go(1); }, INTERVAL);
  }

  var btn = root.querySelector('[data-act="toggle"]');
  function sync() {
    root.classList.toggle('is-paused', paused);
    var k = paused ? 'feat_play' : 'feat_pause';
    btn.setAttribute('data-i18n', k);
    btn.setAttribute('aria-label', (dicts[document.documentElement.lang] || dicts.en)[k]);
  }
  root.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'toggle') { paused = !paused; sync(); plan(); planHero(); }
    else go(act === 'next' ? 1 : -1);
  });
  /* 指で触った後に「マウスが上にある」が残らないよう、マウスの時だけ見る */
  root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; plan(); } });
  root.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; plan(); } });
  /* キーボードで選んだ時だけ止める（ボタンを押した後のフォーカスで止まりっぱなしにしない） */
  root.addEventListener('focusin', function (e) {
    var kb = true;
    try { kb = e.target.matches(':focus-visible'); } catch (x) {}
    focus = kb; plan();
  });
  root.addEventListener('focusout', function () { focus = false; plan(); });
  document.addEventListener('visibilitychange', plan);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; plan(); }, { threshold: 0.25 }).observe(root);
  }
  if (mq.addEventListener) mq.addEventListener('change', function () { if (mq.matches) { paused = true; sync(); plan(); planHero(); } });

  /* 横になぞって送る（縦のスクロールは邪魔しない） */
  var x0 = null, y0 = 0;
  track.addEventListener('touchstart', function (e) {
    x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; clearTimeout(timer);
  }, { passive: true });
  track.addEventListener('touchend', function (e) {
    if (x0 !== null) {
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    }
    x0 = null; plan();
  }, { passive: true });
  track.addEventListener('touchcancel', function () { x0 = null; plan(); }, { passive: true });

  /* ---- 見出しの横の3枚 ----
     中央は最新作のまま。左右を交互に裏返して、ほかの作品に替える。
     出す順は、HTML の小さな script が混ぜた山（prDeck）の上から。山が一巡するまで同じ作品は出ない。
     止まる条件は大きな枠と同じ（止めるボタンは共通）。 */
  var hero = document.querySelector('.pr-hero-art'), planHero = function () {};
  (function () {
    var cs = hero && hero.querySelectorAll('.pr-hero-card');
    if (!cs || cs.length !== 3 || !hero.prDeck || !hero.prSet) return;
    var FLIP = 3500, TURN = 800, side = 0, busy = false, hv = false, fc = false, on = true, held = false, ht = 0, tm = 0;
    /* 今、絵と行き先を替えてはいけないか（選ぼうとしている・押している・見えていない・止めてある） */
    function hold() { return paused || mq.matches || hv || fc || held || !on || document.hidden; }
    planHero = function () {
      clearTimeout(tm);
      if (busy || hold()) return;
      tm = setTimeout(flip, FLIP);
    };
    function flip() {
      var card = cs[side ? 2 : 0], other = cs[side ? 0 : 2], box = card.querySelector('.pr-hero-flip');
      var old = box.querySelector('.pr-hero-face'), neu = old.cloneNode(), g = hero.prDeck.shift();
      hero.prDeck.push(g);
      if (g[0] === other.getAttribute('data-game') || g[0] === card.getAttribute('data-game')) { planHero(); return; }
      busy = true;
      neu.removeAttribute('fetchpriority');
      var swap = hero.prSet(card, g, neu);
      /* 絵が読めてから回す（白い面を見せない）。読めなければ、この回は何もしない。 */
      (neu.decode ? neu.decode() : Promise.resolve()).then(function () {
        if (hold()) { busy = false; planHero(); return; }
        box.className = 'pr-hero-flip is-out';
        box.style.transform = 'rotateY(90deg)';
        setTimeout(function () {              /* 真横を向いて見えない時に、絵・行き先・名前を一度に替える */
          if (!hold()) {                      /* 回っている間に触られたら、替えずに元の面へ戻す */
            side = 1 - side;
            box.replaceChild(neu, old); swap();
            var d = dicts[document.documentElement.lang] || dicts.en;
            if (d[g[1]]) card.setAttribute('aria-label', d[g[1]]);
            box.className = 'pr-hero-flip';
            box.style.transform = 'rotateY(-90deg)';
            void box.offsetWidth;
          }
          box.className = 'pr-hero-flip is-in';
          box.style.transform = 'rotateY(0deg)';
          setTimeout(function () {
            box.className = 'pr-hero-flip'; box.style.transform = '';
            busy = false; planHero();
          }, TURN / 2 + 40);
        }, TURN / 2 + 20);
      }, function () { busy = false; planHero(); });
    }
    hero.addEventListener('pointerdown', function () { clearTimeout(ht); held = true; planHero(); });
    ['pointerup', 'pointercancel'].forEach(function (t) {
      document.addEventListener(t, function () {
        if (!held) return;
        clearTimeout(ht); ht = setTimeout(function () { held = false; planHero(); }, 500);   /* click は離した後に来る */
      });
    });
    hero.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hv = true; planHero(); } });
    hero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hv = false; planHero(); } });
    hero.addEventListener('focusin', function (e) {
      var kb = true;
      try { kb = e.target.matches(':focus-visible'); } catch (x) {}
      fc = kb; planHero();
    });
    hero.addEventListener('focusout', function () { fc = false; planHero(); });
    document.addEventListener('visibilitychange', planHero);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { on = es[es.length - 1].isIntersecting; planHero(); }, { threshold: 0.25 }).observe(hero);
    }
  })();

  sync(); plan(); planHero();
})();
