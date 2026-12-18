// 全站动效指令：v-reveal 滚动浮现，v-tilt 卡片 3D 倾斜与流光，v-count 数字滚动。
// 用户开启“减少动态效果”时全部退化为静态显示。

const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let revealObserver;
function observer() {
  revealObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('revealed');
      revealObserver.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  return revealObserver;
}

export const reveal = {
  mounted(el, binding) {
    if (reduced) return;
    el.classList.add('reveal');
    if (binding.value) el.style.setProperty('--reveal-delay', binding.value * 80 + 'ms');
    observer().observe(el);
  },
  unmounted(el) { revealObserver?.unobserve(el); },
};

export const tilt = {
  mounted(el, binding) {
    if (reduced || matchMedia('(hover: none)').matches) return;
    const max = binding.value || 8;
    el.classList.add('tilt');
    el._tiltMove = event => {
      const rect = el.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      el.style.setProperty('--rx', ((0.5 - y) * max).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((x - 0.5) * max).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    };
    el._tiltLeave = () => {
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    };
    el.addEventListener('pointermove', el._tiltMove);
    el.addEventListener('pointerleave', el._tiltLeave);
  },
  unmounted(el) {
    el.removeEventListener('pointermove', el._tiltMove);
    el.removeEventListener('pointerleave', el._tiltLeave);
  },
};

// v-count="number"：进入视野后从 0 滚动到目标值，之后数值变化直接平滑过渡。
function animate(el, from, to) {
  cancelAnimationFrame(el._countRaf);
  if (reduced || from === to) { el.textContent = to; return; }
  const start = performance.now();
  const duration = from === 0 ? 1400 : 500;
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    const ease = 1 - (1 - t) ** 4;
    el.textContent = Math.round(from + (to - from) * ease);
    if (t < 1) el._countRaf = requestAnimationFrame(step);
  };
  el._countRaf = requestAnimationFrame(step);
}

export const count = {
  mounted(el, binding) {
    el._countTarget = binding.value;
    el.textContent = reduced ? binding.value : 0;
    if (reduced) return;
    el._countObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el._countShown = true;
      animate(el, 0, el._countTarget);
      el._countObserver.disconnect();
    });
    el._countObserver.observe(el);
  },
  updated(el, binding) {
    if (binding.value === binding.oldValue) return;
    el._countTarget = binding.value;
    if (el._countShown || reduced) animate(el, Number(binding.oldValue) || 0, binding.value);
  },
  unmounted(el) {
    el._countObserver?.disconnect();
    cancelAnimationFrame(el._countRaf);
  },
};

export function installMotion(app) {
  app.directive('reveal', reveal);
  app.directive('tilt', tilt);
  app.directive('count', count);
}
