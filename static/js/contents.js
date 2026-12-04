const contents = document.querySelector('.page-contents');
const toggle = contents.querySelector('.contents-toggle');
const links = [...contents.querySelectorAll('nav a')];
const sections = links.map(link => document.getElementById(link.hash.slice(1)));
const desktop = matchMedia('(min-width: 1200px)');
document.body.classList.add('contents-ready');
sections.forEach(section => {
  section.classList.add('contents-target');
  section.tabIndex = -1;
});

function closeContents() {
  contents.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
}
toggle.addEventListener('click', () => {
  const open = contents.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', String(open));
});
links.forEach(link => link.addEventListener('click', () => closeContents()));
contents.addEventListener('keydown', event => {
  if (event.key === 'Escape' && contents.classList.contains('is-open')) {
    closeContents();
    toggle.focus();
  }
});
document.addEventListener('click', event => {
  if (!contents.contains(event.target)) closeContents();
});

let queued = false;
function updateCurrentSection() {
  queued = false;
  const marker = desktop.matches ? 160 : 130;
  let current = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= marker) current = index;
  });
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) current = links.length - 1;
  links.forEach((link, index) => {
    if (index === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  document.getElementById('contents-current').textContent = links[current].textContent;
}
function scheduleUpdate() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(updateCurrentSection);
  }
}
addEventListener('scroll', scheduleUpdate, {passive: true});
addEventListener('resize', scheduleUpdate);
addEventListener('hashchange', scheduleUpdate);
addEventListener('load', scheduleUpdate);
desktop.addEventListener('change', () => { closeContents(); scheduleUpdate(); });
new ResizeObserver(scheduleUpdate).observe(document.getElementById('page-content'));
updateCurrentSection();
