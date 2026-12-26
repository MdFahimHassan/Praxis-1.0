/* Pause looping animations in any block that is out of view. CSS animations stop through [data-offscreen] (global.css);
   SVG <animateMotion> ignores CSS, so it is paused through the SVG itself. They resume just before the block scrolls back in. */
const io = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      target.toggleAttribute('data-offscreen', !isIntersecting);
      target.querySelectorAll('svg').forEach((svg) => (isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations()));
    }
  },
  { rootMargin: '200px' },
);
document.querySelectorAll('section, footer, .scene').forEach((el) => io.observe(el));