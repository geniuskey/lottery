// Keep the space bar from scrolling a running game out of view.
// Arrow keys, Page Down, the wheel and Tab still reach the introduction.
addEventListener('keydown', event => {
  if (event.key !== ' ' || event.defaultPrevented || event.target !== document.body) return;
  const about = document.querySelector('.about');
  if (about && about.getBoundingClientRect().top >= innerHeight / 2) event.preventDefault();
});

// The start button of a phone layout leaves the screen to the introduction (assets/start-bar.css).
addEventListener('DOMContentLoaded', () => {
  const about = document.querySelector('.about');
  if (about) new IntersectionObserver(([entry]) => document.body.classList.toggle('reading', entry.isIntersecting),
    { rootMargin: '0px 0px -50%' }).observe(about);
});
