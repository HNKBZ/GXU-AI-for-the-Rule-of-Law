// 3D 法庭舞台：按需加载场景、处理面板遮挡、画质和音效开关，并让镜头跟随庭审步骤。审判长和评议员界面共用。
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue';

const ORDER = ['plaintiff', 'defendant', 'witness'];
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* 忽略 */ } };

export function useCourtStage({ stage, canvas, panel, people }) {
  const loading = ref(false);
  const flat = ref(false); // 没有 3D，只显示面板
  const quality = ref(read('gfzj.cp3d.quality') === 'high' ? 'high' : 'low');
  const sound = ref(read('gfzj.cp3d.sound') !== 'off');
  const court = shallowRef(null);

  function unmount() {
    court.value?.dispose();
    court.value = null;
  }
  async function mount() {
    if (flat.value) return;
    unmount();
    loading.value = true;
    try {
      const [{ createCourtroom }, { loadCharacters }] = await Promise.all([import('./game3d/courtroom.js'), import('./game3d/characters.js')]);
      const characters = await loadCharacters().catch(error => { console.warn('人物模型加载失败', error); return null; });
      if (!canvas.value) return;
      const world = createCourtroom(canvas.value, { quality: quality.value, characters, people: people() });
      world.resume();
      world.gavel();
      court.value = world;
      layout();
    } catch (error) {
      console.warn('3D 法庭不可用，改用面板模式', error);
      flat.value = true;
    } finally {
      loading.value = false;
    }
  }

  // 面板盖在画面上时，把 3D 主体移到左侧；面板在画面下方时不需要偏移
  function layout() {
    if (!court.value || !panel.value) return;
    const over = getComputedStyle(panel.value).position === 'absolute';
    court.value.setInset(over ? panel.value.offsetWidth + 12 : 0);
  }
  const observer = new ResizeObserver(layout);
  watch(panel, el => {
    observer.disconnect();
    if (el) { observer.observe(el); observer.observe(stage.value); }
  });
  onBeforeUnmount(() => { observer.disconnect(); unmount(); });

  /** 镜头跟着步骤走。heard 是已发言人数，evidence 是证据对象。 */
  function follow({ step, heard = 0, evidence, who, finished, judge }) {
    const w = court.value;
    if (!w) return;
    w.speak(null);
    if (finished) w.shot(judge ? 'bench' : 'wide');
    else if (step === 'open' && heard) { w.shot(ORDER[heard - 1]); w.speak(ORDER[heard - 1]); } else if (step === 'evidence') { w.showEvidence(evidence); w.shot('screen'); } else if (step === 'ask') w.shot(who);
    else if (step === 'rule') w.shot(judge ? 'judge' : 'bench');
    else w.shot(step === 'vote' || step === 'advice' ? 'gallery' : 'wide');
  }

  return {
    loading, flat, quality, sound, court, mount, unmount, follow,
    toggleSound() {
      sound.value = !sound.value;
      write('gfzj.cp3d.sound', sound.value ? 'on' : 'off');
      court.value?.setSound(sound.value);
    },
    toggleQuality() {
      quality.value = quality.value === 'high' ? 'low' : 'high';
      write('gfzj.cp3d.quality', quality.value);
      court.value?.setQuality(quality.value);
    },
  };
}
