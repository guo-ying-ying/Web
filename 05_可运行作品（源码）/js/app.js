/* 贵族食代 · 交互脚本
   1. 顶栏滚动态  2. 移动端抽屉  3. 滚动渐显  4. 菜单筛选/搜索  5. 门店筛选 */
(function () {
  'use strict';

  /* ---------- 1. sticky header ---------- */
  var head = document.getElementById('siteHead');
  var onScroll = function () {
    if (!head) return;
    if (window.scrollY > 40) head.classList.add('solid');
    else head.classList.remove('solid');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 2. mobile drawer ---------- */
  var toggle = document.getElementById('navToggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      document.body.classList.toggle('nav-open');
    });
  }
  var drawer = document.getElementById('drawer');
  if (drawer) {
    drawer.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { document.body.classList.remove('nav-open'); });
    });
  }

  /* ---------- 3. scroll reveal ---------- */
  var items = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- 4. menu filter + search ---------- */
  var chips = document.querySelectorAll('[data-filter]');
  var cards = document.querySelectorAll('[data-cat]');
  var searchInput = document.getElementById('dishSearch');
  var emptyTip = document.getElementById('emptyTip');
  var activeCat = 'all';

  function applyFilter() {
    var kw = (searchInput ? searchInput.value : '').trim().toLowerCase();
    var shown = 0;
    cards.forEach(function (card) {
      var catOk = activeCat === 'all' || card.getAttribute('data-cat') === activeCat;
      var kwOk = !kw || (card.getAttribute('data-kw') || '').toLowerCase().indexOf(kw) > -1;
      var ok = catOk && kwOk;
      card.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    if (emptyTip) emptyTip.style.display = shown ? 'none' : 'block';
  }

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      chips.forEach(function (x) { x.classList.remove('on'); });
      c.classList.add('on');
      activeCat = c.getAttribute('data-filter');
      applyFilter();
    });
  });
  if (searchInput) searchInput.addEventListener('input', applyFilter);

  /* ---------- 5. store filter ---------- */
  var sChips = document.querySelectorAll('[data-city]');
  var sCards = document.querySelectorAll('[data-store-city]');
  sChips.forEach(function (c) {
    c.addEventListener('click', function () {
      sChips.forEach(function (x) { x.classList.remove('on'); });
      c.classList.add('on');
      var city = c.getAttribute('data-city');
      sCards.forEach(function (card) {
        card.style.display = (city === 'all' || card.getAttribute('data-store-city') === city) ? '' : 'none';
      });
    });
  });
})();
