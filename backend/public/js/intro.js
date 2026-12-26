(() => {
  const intro = document.querySelector('#intro');
  if (!intro.showModal || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  const video = intro.querySelector('video');
  const enter = intro.querySelector('.enter');
  const skip = intro.querySelector('.skip');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  video.onended = video.onerror = finish;
  enter.onclick = () => {
    if (reduced) return finish();
    enter.disabled = true;
    skip.focus({preventScroll:true});
    intro.classList.add('playing');
    timeout = setTimeout(finish, 12000);
    video.play().catch(finish);
  };
  intro.showModal();
  if (!reduced) {
    for (let i=0;i<42;i++) {
      const spark = document.createElement('i');
      spark.style.cssText = 'left:'+Math.random()*100+'%;top:'+Math.random()*110+'%;animation-delay:-'+Math.random()*4+'s';
      intro.querySelector('.embers').append(spark);
    }
    video.preload = 'auto';
    video.src = 'langsir.mp4';
  }
})();
