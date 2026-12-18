/* Vue 3 应用:负责状态、结果卡片、按键/遥控器交互;画布动画交给 WheelEngine。 */
(function () {
  const { createApp, ref, shallowRef, computed, nextTick, onMounted, onBeforeUnmount } = Vue;
  const { MOVIES_LIST, normalize, cssUrl, imgReady } = window.WheelData;

  const DESIGN_W = 1220, DESIGN_H = 2160;
  const HINT_DEFAULT = '点击旋钮开始扭蛋';
  const KEYS = { ok: [13, 23, 66, 160, 32], left: [37, 21], right: [39, 22], up: [38, 19], down: [40, 20], back: [4, 8, 27, 461, 10009] };
  const KEYNAMES = { Enter: 'ok', Select: 'ok', ' ': 'ok', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'back', GoBack: 'back', Backspace: 'back' };
  function keyOf(e) {
    for (const k in KEYS) if (KEYS[k].indexOf(e.keyCode) >= 0) return k;
    return KEYNAMES[e.key] || null;
  }

  createApp({
    setup() {
      const canvasEl = ref(null), knobEl = ref(null), resetEl = ref(null), playBtn = ref(null), againBtn = ref(null);
      const scale = ref(1);
      const hint = ref(HINT_DEFAULT);
      const knobDeg = ref(0);
      const shaking = ref(false), flashing = ref(false);
      const resultVisible = ref(false);
      const shown = shallowRef(null);
      const busy = ref(false);

      let engine = null;
      const movies = normalize(MOVIES_LIST, m => engine && engine.redrawPoster(m));

      /* ---------- 派生数据 ---------- */
      const stageTransform = computed(() => 'translate(-50%,-50%) scale(' + scale.value + ')');
      const grad = computed(() => shown.value ? 'radial-gradient(circle at 50% 30%,' + shown.value.colors[0] + ',' + shown.value.colors[1] + ' 75%)' : '');
      const posterOk = computed(() => !!shown.value && imgReady(shown.value));
      const posterBg = computed(() => {
        const m = shown.value; if (!m) return '';
        return (m.pic && cssUrl(m.pic) ? 'url("' + cssUrl(m.pic) + '") center/cover no-repeat,' : '') + grad.value;
      });
      const subText = computed(() => {
        const m = shown.value; if (!m) return '';
        return [m.year, m.area.join(' / '), m.category, m.label].filter(Boolean).join(' · ');
      });
      const stars = computed(() => {
        const m = shown.value; if (!m || !m.score) return '';
        const n = Math.round(m.score / 2); return '★'.repeat(n) + '☆'.repeat(5 - n);
      });

      /* ---------- 流程 ---------- */
      const focusKnob = () => knobEl.value && knobEl.value.focus({ preventScroll: true });

      function start() {
        if (busy.value) return;
        if (!movies.length) { hint.value = '暂无影片数据'; return; }
        busy.value = true;
        resultVisible.value = false;
        hint.value = '扭蛋中……';
        knobDeg.value += 720;
        shaking.value = true;
        engine.start();
      }
      function onShakeEnd() { shaking.value = false; }
      function onPicked(m) {
        shown.value = m;
        flashing.value = true;
        resultVisible.value = true;
        hint.value = '恭喜抽中:《' + m.title + '》';
        busy.value = false;
        nextTick(() => playBtn.value && playBtn.value.focus());
      }
      function hideResult() {
        resultVisible.value = false;
        playBtn.value && playBtn.value.blur(); againBtn.value && againBtn.value.blur();
      }
      function reset() {
        if (busy.value) return;
        hideResult();
        hint.value = HINT_DEFAULT;
        focusKnob();
      }
      function again() { hideResult(); setTimeout(start, 250); }
      function play() { alert('这里接入播放：' + shown.value.title + '\n' + shown.value.uri); }

      /* ---------- 事件 ---------- */
      function onKeydown(e) {
        const k = keyOf(e); if (!k) return;
        e.preventDefault(); if (e.repeat || busy.value) return;
        const a = document.activeElement, play_ = playBtn.value, again_ = againBtn.value, knob = knobEl.value, rst = resetEl.value;
        if (resultVisible.value) {
          // 卡片显示:立即观看 ⇄ 再抽一次(左右),下到重置,上回卡片按钮
          if (k === 'left') { if (a === again_) play_.focus(); }
          else if (k === 'right') { if (a === play_) again_.focus(); }
          else if (k === 'down') { if (a === play_ || a === again_) rst.focus(); }
          else if (k === 'up') { if (a === rst) play_.focus(); }
          else if (k === 'ok') ([play_, again_, rst].indexOf(a) >= 0 ? a : play_).click();
          else if (k === 'back') reset();
        } else {
          // 扭蛋界面:旋钮 ⇄ 重置(左右),确认键触发当前按钮
          if (k === 'left') knob.focus();
          else if (k === 'right') rst.focus();
          else if (k === 'ok') (a === rst ? rst : knob).click();
        }
      }
      function onDocClick() {
        if (busy.value) return;
        setTimeout(() => {
          const a = document.activeElement;
          if (a === playBtn.value || a === againBtn.value || a === knobEl.value || a === resetEl.value) return;
          if (resultVisible.value) playBtn.value && playBtn.value.focus(); else focusKnob();
        }, 0);
      }
      function onResize() {
        scale.value = Math.min(innerWidth / DESIGN_W, innerHeight / DESIGN_H);
        engine && engine.resize(scale.value);
      }

      onMounted(() => {
        scale.value = Math.min(innerWidth / DESIGN_W, innerHeight / DESIGN_H);
        engine = WheelEngine.create(canvasEl.value, movies, { onShakeEnd, onPicked });
        nextTick(() => engine.resize(scale.value));
        document.addEventListener('keydown', onKeydown);
        document.addEventListener('click', onDocClick);
        addEventListener('resize', onResize);
        focusKnob();
        if (!movies.length) hint.value = '暂无影片数据';
      });
      onBeforeUnmount(() => {
        engine && engine.destroy();
        document.removeEventListener('keydown', onKeydown);
        document.removeEventListener('click', onDocClick);
        removeEventListener('resize', onResize);
      });

      return {
        canvasEl, knobEl, playBtn, againBtn, hint, knobDeg, shaking, flashing, resultVisible, shown,
        stageTransform, grad, posterOk, posterBg, subText, stars, start, again, play, reset, resetEl
      };
    }
  }).mount('#app');
})();
