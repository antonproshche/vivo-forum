'use strict';

(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = document.querySelector('.image-viewer');
  const stage = viewer.querySelector('.viewer-stage');
  const fullImage = stage.querySelector('img');
  const zoom = viewer.querySelector('.viewer-zoom');
  const wrap = (index, length) => (index % length + length) % length;
  let collection = [];
  let selected = 0;

  function setZoom(on) {
    stage.classList.toggle('is-zoomed', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? 'Уменьшить' : 'Увеличить';
  }

  function showImage(index) {
    selected = wrap(index, collection.length);
    const link = collection[selected];
    setZoom(false);
    fullImage.src = link.href;
    fullImage.alt = link.firstElementChild.alt;
    viewer.querySelector('.viewer-count').textContent = (selected + 1) + ' / ' + collection.length;
  }

  viewer.querySelector('.viewer-close').onclick = () => viewer.close();
  viewer.querySelector('.previous').onclick = () => showImage(selected - 1);
  viewer.querySelector('.next').onclick = () => showImage(selected + 1);
  zoom.onclick = () => setZoom(!stage.classList.contains('is-zoomed'));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showImage(selected + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === stage) viewer.close();
  });
  viewer.addEventListener('close', () => fullImage.removeAttribute('src'));

  function createButton(className, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    return button;
  }

  function initGallery(gallery) {
    const viewport = gallery.querySelector('.gallery-window');
    const track = gallery.querySelector('.gallery-track');
    const slides = Array.from(track.children);
    const length = slides.length;
    const controls = document.createElement('div');
    controls.className = 'gallery-controls';
    const previous = createButton('round-control previous', 'Предыдущее изображение');
    const next = createButton('round-control next', 'Следующее изображение');
    const pagination = document.createElement('div');
    pagination.className = 'gallery-pagination';
    const status = document.createElement('span');
    status.className = 'visually-hidden';
    status.setAttribute('aria-live', 'polite');

    let index = 0;
    let animation;
    const dots = slides.map((slide, i) => {
      const dot = createButton('gallery-dot', 'Показать изображение ' + (i + 1));
      dot.onclick = () => {
        const forward = wrap(i - index, length);
        move(forward > length / 2 ? forward - length : forward);
      };
      pagination.append(dot);
      slide.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        collection = slides;
        showImage(i);
        viewer.showModal();
      });
      return dot;
    });

    controls.append(previous, pagination, next, status);
    gallery.append(controls);
    gallery.classList.add('is-ready');

    function update() {
      const visible = Number(getComputedStyle(gallery).getPropertyValue('--columns'));
      slides.forEach((slide, i) => {
        slide.inert = wrap(i - index, length) >= visible;
        dots[i].setAttribute('aria-current', i === index ? 'true' : 'false');
      });
      status.textContent = 'Изображение ' + (index + 1) + ' из ' + length;
    }

    // Rotate real links at the seam so each original has one focus target.
    function move(step) {
      if (!step) return;
      if (animation) animation.finish();
      const stride = track.children[1].offsetLeft - track.children[0].offsetLeft;
      const focusSlide = track.contains(document.activeElement);
      const reorder = () => {
        if (step > 0) {
          for (let i = 0; i < step; i++) track.append(track.firstElementChild);
        } else {
          for (let i = 0; i > step; i--) track.prepend(track.lastElementChild);
        }
      };
      index = wrap(index + step, length);
      if (step < 0) reorder();
      const finish = () => {
        if (step > 0) reorder();
        update();
        if (focusSlide) slides[index].focus({preventScroll: true});
      };
      if (reducedMotion.matches) {
        finish();
        return;
      }
      const offset = -step * stride;
      const frames = step > 0 ? [0, offset] : [-offset, 0];
      const effect = track.animate(frames.map(x => ({transform: 'translateX(' + x + 'px)'})),
        {duration: 320, easing: 'ease-out'});
      // Commit the rotation synchronously if another input arrives mid-slide.
      animation = {finish() {
        effect.onfinish = null;
        effect.cancel();
        animation = null;
        finish();
      }};
      effect.onfinish = animation.finish;
    }

    previous.onclick = () => move(-1);
    next.onclick = () => move(1);
    gallery.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    let start;
    viewport.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive: true});
    viewport.addEventListener('touchcancel', () => { start = null; });
    viewport.addEventListener('touchend', event => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (event.cancelable) event.preventDefault();
        move(dx < 0 ? 1 : -1);
      }
    }, {passive: false});
    new ResizeObserver(update).observe(viewport);
    update();
  }

  document.querySelectorAll('.gallery').forEach(initGallery);
  const video = document.querySelector('.forum-video');
  video.querySelector('.video-poster').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const iframe = video.querySelector('template').content.firstElementChild.cloneNode(true);
    video.replaceChildren(iframe);
    iframe.focus();
  });
})();
