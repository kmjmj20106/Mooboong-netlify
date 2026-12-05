'use strict';

// Decorations live outside the app so navigation does not restart the snowfall.
(() => {
  const scene = document.createElement('div');
  scene.className = 'winter-scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `
    <div class="winter-snow">${Array.from({length: 28}, (_, index) => {
      const left = (index * 37) % 100;
      const duration = 12 + index % 9;
      return `<span style="--left:${left}%;--fall:${duration}s;--delay:-${index * 1.7}s;--size:${3 + index % 4}px"></span>`;
    }).join('')}</div>
    <div class="winter-flight"><span class="winter-reindeer">🦌</span><span class="winter-reindeer">🦌</span><span class="winter-reins"></span><span class="winter-santa">🎅🛷</span><span class="winter-flight-stars">✧ · ✦</span></div>
    <div class="winter-tree"><span class="winter-tree-star">★</span><i></i><i></i><i></i><span class="winter-tree-lights">●<br>●　●<br>●　●　●</span><span class="winter-gifts">🎁 🎁</span></div>
    <div class="winter-rudolph">🦌<span></span></div>`;
  document.body.append(scene);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'winter-toggle';
  let enabled = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const saved = localStorage.getItem('mooboong-winter-motion');
    if (saved !== null) enabled = saved === 'true';
  } catch {}

  function updateMotion() {
    document.body.classList.toggle('winter-still', !enabled);
    toggle.textContent = enabled ? '❄ 겨울 효과 끄기' : '❄ 겨울 효과 켜기';
    toggle.setAttribute('aria-pressed', String(enabled));
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem('mooboong-winter-motion', String(enabled)); } catch {}
    updateMotion();
  });
  document.body.append(toggle);
  updateMotion();
})();
