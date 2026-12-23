/**
 * Wedding photos: chronological masonry, in-grid video autoplay, lightbox.
 */
(function () {
  'use strict';

  var grids = document.querySelectorAll('[data-az-photos-masonry]');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gridVideos = Array.prototype.slice.call(document.querySelectorAll('[data-az-photos-video]'));
  var lightbox = document.querySelector('[data-az-photos-lightbox]');

  function columnCount() {
    if (window.innerWidth < 640) return 1;
    if (window.innerWidth < 992) return 2;
    return 3;
  }

  function collectItems(grid) {
    if (!grid._azItems) {
      grid._azItems = Array.prototype.slice.call(
        grid.querySelectorAll('.az-photos-masonry__item')
      );
    }
    return grid._azItems;
  }

  function itemHeight(item, colWidth) {
    var media = item.querySelector('img, video');
    var width = Number(media && media.getAttribute('width')) || 1;
    var height = Number(media && media.getAttribute('height')) || 1;
    return colWidth * (height / width);
  }

  function layoutGrid(grid) {
    var items = collectItems(grid);
    var cols = columnCount();
    var columns = [];
    var heights = [];
    var gap = 11;
    var i;

    grid.innerHTML = '';
    for (i = 0; i < cols; i++) {
      var col = document.createElement('div');
      col.className = 'az-photos-masonry__col';
      grid.appendChild(col);
      columns.push(col);
      heights.push(0);
    }

    var colWidth = columns[0].clientWidth || grid.clientWidth / cols;

    items.forEach(function (item) {
      var shortest = 0;
      for (i = 1; i < heights.length; i++) {
        if (heights[i] < heights[shortest]) shortest = i;
      }
      columns[shortest].appendChild(item);
      heights[shortest] += itemHeight(item, colWidth) + gap;
    });

    grid.classList.add('is-ready');
  }

  function layoutAll() {
    grids.forEach(layoutGrid);
    syncGridVideos();
  }

  function pauseGridVideos() {
    gridVideos.forEach(function (video) {
      video.pause();
    });
  }

  function isLightboxOpen() {
    return lightbox && !lightbox.hidden;
  }

  function playVisibleVideo(video) {
    if (reduceMotion || isLightboxOpen()) return;
    var playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(function () {});
    }
  }

  function syncGridVideos() {
    if (reduceMotion || isLightboxOpen()) {
      pauseGridVideos();
      return;
    }
    gridVideos.forEach(function (video) {
      var rect = video.getBoundingClientRect();
      var visible = rect.bottom > 80 && rect.top < window.innerHeight - 80;
      if (visible) playVisibleVideo(video);
      else video.pause();
    });
  }

  var resizeTimer = 0;
  if (grids.length) {
    layoutAll();
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layoutAll, 120);
    });
  }

  if (!reduceMotion && gridVideos.length && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        if (isLightboxOpen()) return;
        entries.forEach(function (entry) {
          var video = entry.target;
          if (entry.isIntersecting) playVisibleVideo(video);
          else video.pause();
        });
      },
      { threshold: 0.4 }
    );
    gridVideos.forEach(function (video) {
      observer.observe(video);
    });
  }

  var dataEl = document.querySelector('[data-az-photos-data]');
  var items = [];
  try {
    items = dataEl ? JSON.parse(dataEl.textContent || '[]') : [];
  } catch (err) {
    items = [];
  }

  if (!lightbox || !items.length) return;

  var imgEl = lightbox.querySelector('[data-az-lightbox-img]');
  var videoEl = lightbox.querySelector('[data-az-lightbox-video]');
  var current = 0;
  var lastFocus = null;

  function stopLightboxVideo() {
    if (!videoEl) return;
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.removeAttribute('poster');
    videoEl.load();
    videoEl.hidden = true;
  }

  function show(index) {
    current = (index + items.length) % items.length;
    var item = items[current];
    stopLightboxVideo();

    if (item.type === 'video' && videoEl) {
      imgEl.hidden = true;
      imgEl.removeAttribute('src');
      videoEl.hidden = false;
      videoEl.poster = item.poster || '';
      videoEl.src = item.src;
      videoEl.muted = false;
      var playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () {
          videoEl.muted = true;
          videoEl.play().catch(function () {});
        });
      }
      return;
    }

    if (videoEl) videoEl.hidden = true;
    imgEl.hidden = false;
    imgEl.src = item.src;
    imgEl.alt = item.alt;
  }

  function open(index) {
    lastFocus = document.activeElement;
    pauseGridVideos();
    show(index);
    lightbox.hidden = false;
    document.body.classList.add('az-photos-lightbox-open');
    lightbox.querySelector('.az-photos-lightbox__close').focus();
  }

  function close() {
    lightbox.hidden = true;
    document.body.classList.remove('az-photos-lightbox-open');
    imgEl.removeAttribute('src');
    imgEl.hidden = false;
    stopLightboxVideo();
    syncGridVideos();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  document.querySelectorAll('[data-az-photos-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      open(Number(btn.getAttribute('data-az-photos-open')) || 0);
    });
  });

  lightbox.querySelectorAll('[data-az-lightbox-close]').forEach(function (btn) {
    btn.addEventListener('click', close);
  });

  lightbox.querySelector('[data-az-lightbox-prev]').addEventListener('click', function () {
    show(current - 1);
  });

  lightbox.querySelector('[data-az-lightbox-next]').addEventListener('click', function () {
    show(current + 1);
  });

  document.addEventListener('keydown', function (event) {
    if (lightbox.hidden) return;
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
})();
