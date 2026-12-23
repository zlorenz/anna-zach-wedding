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
    var previousHeight = grid.offsetHeight;
    var i;

    if (previousHeight) grid.style.minHeight = previousHeight + 'px';

    items.forEach(function (item) {
      if (item.parentNode) item.parentNode.removeChild(item);
    });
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
    grid.style.minHeight = '';
  }

  function layoutAll() {
    grids.forEach(layoutGrid);
    syncGridVideos();
  }

  function videoItem(video) {
    return video.closest('.az-photos-masonry__item');
  }

  function videoWantsPlay(video) {
    return Boolean(video._azWantPlay) && !reduceMotion && !isLightboxOpen();
  }

  function syncVideoBadge(video) {
    var item = videoItem(video);
    var playing;
    var loading;
    if (!item) return;

    playing = !video.paused && !video.ended && !video._azWaiting;
    loading = Boolean(video._azWaiting) || (videoWantsPlay(video) && video.paused && video.readyState < 3);

    item.classList.toggle('is-playing', playing);
    item.classList.toggle('is-loading', loading);
  }

  function pauseGridVideo(video) {
    video._azWantPlay = false;
    video._azWaiting = false;
    video.pause();
    syncVideoBadge(video);
  }

  function pauseGridVideos() {
    gridVideos.forEach(pauseGridVideo);
  }

  function isLightboxOpen() {
    return lightbox && !lightbox.hidden;
  }

  function playVisibleVideo(video) {
    var playPromise;
    if (reduceMotion || isLightboxOpen()) return;
    video._azWantPlay = true;
    if (video.paused && video.readyState < 3) video._azWaiting = true;
    syncVideoBadge(video);
    playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(function () {
        video._azWantPlay = false;
        video._azWaiting = false;
        syncVideoBadge(video);
      });
    }
  }

  function hideVideoCaptions(video) {
    if (!video || !video.textTracks) return;

    function hideTracks() {
      Array.prototype.forEach.call(video.textTracks, function (track) {
        if (track.kind === 'captions' || track.kind === 'subtitles' || track.kind === 'descriptions') {
          track.mode = 'disabled';
        }
      });
    }

    hideTracks();
    if (typeof video.textTracks.addEventListener === 'function') {
      video.textTracks.addEventListener('addtrack', hideTracks);
      video.textTracks.addEventListener('change', hideTracks);
    }
    video.addEventListener('loadedmetadata', hideTracks);
    video.addEventListener('loadeddata', hideTracks);
  }

  function bindVideoBadge(video) {
    video.addEventListener('waiting', function () {
      if (!videoWantsPlay(video)) return;
      video._azWaiting = true;
      syncVideoBadge(video);
    });
    video.addEventListener('playing', function () {
      video._azWaiting = false;
      syncVideoBadge(video);
    });
    video.addEventListener('canplay', function () {
      if (!video.paused) video._azWaiting = false;
      syncVideoBadge(video);
    });
    video.addEventListener('pause', function () {
      video._azWaiting = false;
      syncVideoBadge(video);
    });
    syncVideoBadge(video);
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
      else pauseGridVideo(video);
    });
  }

  var resizeTimer = 0;
  var lastLayoutWidth = window.innerWidth;
  var lastColumnCount = columnCount();
  if (grids.length) {
    layoutAll();
    window.addEventListener('resize', function () {
      var width = window.innerWidth;
      var cols = columnCount();
      if (width === lastLayoutWidth && cols === lastColumnCount) return;
      lastLayoutWidth = width;
      lastColumnCount = cols;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layoutAll, 120);
    });
  }

  gridVideos.forEach(function (video) {
    hideVideoCaptions(video);
    bindVideoBadge(video);
  });

  if (!reduceMotion && gridVideos.length && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        if (isLightboxOpen()) return;
        entries.forEach(function (entry) {
          var video = entry.target;
          if (entry.isIntersecting) playVisibleVideo(video);
          else pauseGridVideo(video);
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

  if (videoEl) hideVideoCaptions(videoEl);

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
    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true, focusVisible: false });
    }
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
