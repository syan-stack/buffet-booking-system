(() => {
  const intro = document.querySelector('#intro');
  if (!intro.showModal || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  const video = intro.querySelector('video');
  const enter = intro.querySelector('.enter');
  const skip = intro.querySelector('.skip');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width:768px) and (hover:hover), (min-width:1024px)').matches;
  if (wide) {
    intro.classList.add('wide');
    for (const side of ['right','left']) {
      const panel = document.createElement('div');
      panel.className = 'drape ' + side;
      intro.prepend(panel);
    }
  }
  let timeout;
  function finish() {
    if (intro.classList.contains('leaving')) return;
    clearTimeout(timeout);
    video.pause();
    intro.classList.add('leaving');
    setTimeout(() => {
      intro.close();
      intro.remove();
    }, reduced ? 0 : 500);
  }
  skip.onclick = finish;
  intro.oncancel = event => { event.preventDefault(); finish(); };
  function fallback() {
    if (!enter.disabled || intro.classList.contains('leaving') || intro.classList.contains('fallback')) return;
    clearTimeout(timeout);
    video.pause();
    intro.classList.add('fallback');
    for (const side of ['left','right']) {
      const panel = document.createElement('div');
      panel.className = 'panel ' + side;
      intro.prepend(panel);
    }
    timeout = setTimeout(finish,2000);
  }
  video.onstalled = () => {
    if (enter.disabled && !intro.classList.contains('fallback') && video.readyState < 3) {
      clearTimeout(timeout);
      timeout = setTimeout(fallback, 3500);
    }
  };
  video.onended = finish;
  video.onerror = fallback;
  video.onplaying = () => {
    clearTimeout(timeout);
    timeout = setTimeout(finish,10000);
  };
  enter.onclick = () => {
    if (reduced) return finish();
    enter.disabled = true;
    skip.focus({preventScroll:true});
    intro.classList.add('playing');
    if (wide) {
      timeout = setTimeout(finish,4500);
      return;
    }
    timeout = setTimeout(fallback, 4000);
    video.muted = true;
    video.playsInline = true;
    try {
      video.play()?.catch(fallback);
    } catch { fallback(); }
  };
  intro.showModal();
  if (!reduced) {
    for (let i=0;i<42;i++) {
      const spark = document.createElement('i');
      spark.style.cssText = 'left:'+Math.random()*100+'%;top:'+Math.random()*110+'%;animation-delay:-'+Math.random()*4+'s';
      intro.querySelector('.embers').append(spark);
    }
    if (wide) return;
    video.preload = 'auto';
    video.src = 'langsir.mp4';
  }
})();
