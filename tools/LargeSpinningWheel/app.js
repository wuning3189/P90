(() => {
  'use strict';

  const STORE_KEY = 'lucky-wheel-prizes-v1';
  const HISTORY_KEY = 'lucky-wheel-history-v1';
  const MIN_PRIZES = 2;
  const MAX_PRIZES = 16;
  const SPIN_MS = 6000;

  const DEFAULT_PRIZES = [
    { icon: '📱', name: 'iPhone 16', prob: 2, color: '#ff4d4f' },
    { icon: '🧧', name: '100元红包', prob: 8, color: '#fff1b8' },
    { icon: '🎧', name: '蓝牙耳机', prob: 5, color: '#ff7a45' },
    { icon: '🙏', name: '谢谢参与', prob: 35, color: '#ffe7ba' },
    { icon: '🎫', name: '10元优惠券', prob: 20, color: '#f5222d' },
    { icon: '🎁', name: '精美礼品', prob: 10, color: '#fff1b8' },
    { icon: '🔄', name: '再来一次', prob: 15, color: '#fa8c16' },
    { icon: '⭐', name: '50积分', prob: 5, color: '#ffe7ba' },
  ];
  const PALETTE = ['#ff4d4f', '#fff1b8', '#ff7a45', '#ffe7ba', '#f5222d', '#ffd666', '#fa8c16', '#fffbe6'];

  // ---------- DOM ----------
  const $ = (s) => document.querySelector(s);
  const wheelWrap = $('#wheelWrap');
  const canvas = $('#wheel');
  const ctx = canvas.getContext('2d');
  const rim = $('#rim');
  const goBtn = $('#goBtn');
  const prizeListEl = $('#prizeList');
  const historyEl = $('#history');
  const configModal = $('#configModal');
  const resultModal = $('#resultModal');
  const configRows = $('#configRows');
  const configTotal = $('#configTotal');

  // ---------- 状态 ----------
  let prizes = load(STORE_KEY, DEFAULT_PRIZES);
  let history = load(HISTORY_KEY, []);
  let draft = [];
  let rotation = 0;
  let spinning = false;

  function load(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(v) && (key !== STORE_KEY || v.length >= MIN_PRIZES)) return v;
    } catch (_) { /* ignore */ }
    return structuredClone(fallback);
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* ignore */ }
  }

  // ---------- 工具 ----------
  function random() {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] / 4294967296;
  }
  function round2(n) { return Math.round(n * 100) / 100; }
  function sumProb(list) { return round2(list.reduce((s, p) => s + (Number(p.prob) || 0), 0)); }
  function isDark(hex) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 170;
  }
  function shade(hex, amt) {
    const h = hex.replace('#', '');
    const c = [0, 2, 4].map((i) => Math.max(0, Math.min(255, parseInt(h.substr(i, 2), 16) + amt)));
    return `rgb(${c.join(',')})`;
  }
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- 灯泡 ----------
  function buildBulbs() {
    rim.innerHTML = '';
    const count = 24;
    const size = wheelWrap.clientWidth;
    const rimW = size * 0.06;
    const r = size / 2 - rimW / 2;
    for (let i = 0; i < count; i++) {
      const b = document.createElement('i');
      b.className = 'bulb' + (i % 2 ? ' odd' : '');
      const a = (i / count) * Math.PI * 2;
      b.style.transform = `translate(${Math.sin(a) * r}px, ${-Math.cos(a) * r}px)`;
      rim.appendChild(b);
    }
  }

  // ---------- 绘制转盘 ----------
  function drawWheel() {
    const dpr = window.devicePixelRatio || 1;
    const size = canvas.clientWidth;
    if (!size) return;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const R = size / 2;
    const n = prizes.length;
    const seg = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(R, R);

    // 扇区（从正上方开始顺时针）
    for (let i = 0; i < n; i++) {
      const p = prizes[i];
      const start = -Math.PI / 2 + i * seg;
      const grad = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
      grad.addColorStop(0, shade(p.color, 40));
      grad.addColorStop(0.75, p.color);
      grad.addColorStop(1, shade(p.color, -35));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, start, start + seg);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // 分隔线
    ctx.strokeStyle = 'rgba(212, 160, 23, .9)';
    ctx.lineWidth = Math.max(1.5, R * 0.008);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * seg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      ctx.stroke();
    }

    // 文字与图标
    const fontBase = Math.min(R * 0.085, (R * seg) * 0.28);
    for (let i = 0; i < n; i++) {
      const p = prizes[i];
      ctx.save();
      ctx.rotate(i * seg + seg / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const color = isDark(p.color) ? '#fffbe6' : '#a8071a';
      ctx.fillStyle = color;
      ctx.font = `900 ${fontBase}px "PingFang SC","Microsoft YaHei",sans-serif`;
      ctx.shadowColor = isDark(p.color) ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.6)';
      ctx.shadowBlur = 2;
      ctx.shadowOffsetY = 1;

      const lines = splitName(p.name || '', n);
      lines.forEach((line, k) => ctx.fillText(line, 0, -R * 0.82 + k * fontBase * 1.15));

      if (p.icon) {
        ctx.shadowColor = 'rgba(0,0,0,.25)';
        ctx.shadowBlur = 4;
        ctx.font = `${fontBase * 1.7}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
        ctx.fillText(p.icon, 0, -R * 0.82 + lines.length * fontBase * 1.15 + fontBase * 0.9);
      }
      ctx.restore();
    }

    // 内圈装饰
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 160, 23, .55)';
    ctx.lineWidth = R * 0.012;
    ctx.stroke();

    // 外沿暗影
    const edge = ctx.createRadialGradient(0, 0, R * 0.88, 0, 0, R);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,.28)');
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fillStyle = edge;
    ctx.fill();

    ctx.restore();
  }

  function splitName(name, n) {
    const max = n > 10 ? 4 : 5;
    const chars = Array.from(name);
    if (chars.length <= max) return [name];
    const first = chars.slice(0, Math.ceil(chars.length / 2));
    let second = chars.slice(first.length);
    if (second.length > max) second = second.slice(0, max - 1).concat('…');
    return [first.slice(0, max).join(''), second.join('')];
  }

  // ---------- 列表 ----------
  function renderPrizeList() {
    const total = sumProb(prizes) || 1;
    prizeListEl.innerHTML = '';
    prizes.forEach((p) => {
      const li = document.createElement('li');
      const pct = (p.prob / total) * 100;
      li.innerHTML = '<span class="dot"></span><span class="name"></span><span class="bar"><i></i></span><span class="pct"></span>';
      li.querySelector('.dot').style.background = p.color;
      li.querySelector('.name').textContent = `${p.icon || ''} ${p.name}`;
      li.querySelector('.bar i').style.width = Math.min(100, pct) + '%';
      li.querySelector('.pct').textContent = round2(pct) + '%';
      prizeListEl.appendChild(li);
    });
  }

  function renderHistory() {
    historyEl.innerHTML = '';
    if (!history.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = '暂无记录，快来试试手气吧';
      historyEl.appendChild(li);
      return;
    }
    history.forEach((h) => {
      const li = document.createElement('li');
      const s = document.createElement('span');
      s.textContent = `${h.icon || ''} ${h.name}`;
      const t = document.createElement('time');
      t.textContent = h.time;
      li.append(s, t);
      historyEl.appendChild(li);
    });
  }

  // ---------- 抽奖 ----------
  function pickIndex() {
    const total = sumProb(prizes);
    let r = random() * total;
    for (let i = 0; i < prizes.length; i++) {
      r -= Number(prizes[i].prob) || 0;
      if (r < 0) return i;
    }
    return prizes.length - 1;
  }

  const isMiss = (p) => /谢谢|未中|再接再厉/.test(p.name);
  const isAgain = (p) => /再来|再抽/.test(p.name);
  const isRare = (p) => !isMiss(p) && !isAgain(p) && sumProb(prizes) > 0 && (p.prob / sumProb(prizes)) * 100 <= 5;
  const drawBtns = document.querySelectorAll('[data-draw]');
  const tray = $('#drawTray');
  const traySlots = $('#traySlots');
  let skipFlag = false;

  function setBusy(b) {
    spinning = b;
    goBtn.disabled = b;
    drawBtns.forEach((x) => { x.disabled = b; });
    wheelWrap.classList.toggle('spinning', b);
  }

  // 让转盘停在第 idx 个奖项上；ms=0 时直接跳过去
  function rotateTo(idx, ms, turns) {
    const seg = 360 / prizes.length;
    const jitter = (random() - 0.5) * seg * 0.7;          // 不总停在正中间
    const target = (360 - (idx * seg + seg / 2 + jitter)) % 360;
    const current = ((rotation % 360) + 360) % 360;
    const delta = (target - current + 360) % 360;
    rotation += 360 * turns + delta;
    canvas.style.transition = ms ? `transform ${ms}ms cubic-bezier(.15, .7, .1, 1)` : 'none';
    canvas.style.transform = `rotate(${rotation}deg)`;
    return new Promise((res) => setTimeout(res, ms ? ms + 80 : 0));
  }

  function addHistory(list) {
    const now = new Date();
    const pad = (x) => String(x).padStart(2, '0');
    const time = `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    const tag = list.length > 1 ? `[${list.length}连] ` : '';
    list.slice().reverse().forEach((p) => history.unshift({ icon: p.icon, name: tag + p.name, time }));
    history = history.slice(0, 50);
    save(HISTORY_KEY, history);
    renderHistory();
  }

  function canDraw() {
    if (spinning) return false;
    if (sumProb(prizes) <= 0) { toast('所有奖项概率都为 0，请先配置'); return false; }
    return true;
  }

  function spin() {
    if (!canDraw()) return;
    tray.classList.remove('show');
    setBusy(true);
    const idx = pickIndex();
    rotateTo(idx, SPIN_MS, 8).then(() => finish(prizes[idx]));
  }

  // ---------- 连抽 ----------
  async function multiDraw(n) {
    if (!canDraw()) return;
    setBusy(true);
    skipFlag = false;
    const picks = Array.from({ length: n }, pickIndex);

    traySlots.innerHTML = '';
    traySlots.style.setProperty('--cols', n > 5 ? 5 : n);
    $('#trayTitle').textContent = `${n} 连抽进行中…`;
    picks.forEach(() => {
      const s = document.createElement('div');
      s.className = 'slot';
      s.textContent = '?';
      traySlots.appendChild(s);
    });
    tray.classList.add('show');
    $('#skipBtn').hidden = false;

    for (let i = 0; i < n; i++) {
      if (!skipFlag) await rotateTo(picks[i], i === 0 ? 2600 : 1100, i === 0 ? 5 : 2);
      fillSlot(traySlots.children[i], prizes[picks[i]]);
    }
    if (skipFlag) await rotateTo(picks[n - 1], 0, 0);

    $('#skipBtn').hidden = true;
    $('#trayTitle').textContent = `${n} 连抽结果`;
    setBusy(false);
    const list = picks.map((i) => prizes[i]);
    addHistory(list);
    showMulti(list);
  }

  function fillSlot(slot, p) {
    slot.textContent = p.icon || '🎁';
    slot.title = p.name;
    slot.className = 'slot filled' + (isMiss(p) ? ' miss' : '') + (isRare(p) ? ' rare' : '');
  }

  function showMulti(list) {
    const grid = $('#multiGrid');
    grid.innerHTML = '';
    grid.style.setProperty('--cols', list.length > 5 ? 5 : list.length);
    list.forEach((p, i) => {
      const c = document.createElement('div');
      c.className = 'm-card' + (isMiss(p) ? ' miss' : '') + (isRare(p) ? ' rare' : '');
      c.style.animationDelay = `${i * 70}ms`;
      const ic = document.createElement('div'); ic.className = 'm-icon'; ic.textContent = p.icon || '🎁';
      const nm = document.createElement('div'); nm.className = 'm-name'; nm.textContent = p.name;
      c.append(ic, nm);
      if (isRare(p)) { const b = document.createElement('span'); b.className = 'm-badge'; b.textContent = '稀有'; c.appendChild(b); }
      grid.appendChild(c);
    });

    const wins = list.filter((p) => !isMiss(p));
    const rares = list.filter(isRare);
    $('#multiRibbon').textContent = `${list.length} 连抽结果`;
    $('#multiSummary').innerHTML = '';
    const sum = $('#multiSummary');
    sum.append(`共中奖 `, Object.assign(document.createElement('b'), { textContent: wins.length }), ` 次`);
    if (rares.length) sum.append(' · 稀有 ', Object.assign(document.createElement('b'), { textContent: rares.length }), ' 个');
    $('#multiAgain').textContent = `再来 ${list.length} 连`;
    $('#multiAgain').dataset.n = list.length;
    openModal($('#multiModal'));
    if (wins.length) confetti();
  }

  drawBtns.forEach((b) => b.addEventListener('click', () => {
    const n = Number(b.dataset.draw);
    if (n === 1) spin(); else multiDraw(n);
  }));
  $('#skipBtn').addEventListener('click', () => { skipFlag = true; });
  $('#multiAgain').addEventListener('click', (e) => {
    closeModal($('#multiModal'));
    const n = Number(e.currentTarget.dataset.n);
    setTimeout(() => multiDraw(n), 300);
  });

  function finish(prize) {
    setBusy(false);
    addHistory([prize]);

    const miss = isMiss(prize);
    const again = isAgain(prize);
    $('#resultBox').classList.toggle('miss', miss);
    $('#resultRibbon').textContent = miss ? '再接再厉' : again ? '好运加倍' : '恭喜中奖';
    $('#resultIcon').textContent = prize.icon || (miss ? '🍀' : '🎁');
    $('#resultTitle').textContent = miss ? '差一点点就中了' : again ? '获得一次额外机会' : '恭喜你获得';
    $('#resultName').textContent = prize.name;
    $('#resultNote').textContent = miss ? '好运正在路上，再试一次吧' : '已记入中奖记录';
    $('#againBtn').textContent = miss || again ? '马上再抽' : '再抽一次';
    $('#okBtn').textContent = miss ? '知道了' : '开心收下';
    // 每次打开都重播入场动画
    ['#resultIcon', '.result-ticket'].forEach((s) => {
      const el = $(s);
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });
    openModal(resultModal);
    $('#okBtn').focus();
    if (!miss) confetti();
  }

  $('#againBtn').addEventListener('click', () => {
    closeModal(resultModal);
    setTimeout(spin, 300);
  });

  // ---------- 弹窗 ----------
  function openModal(m) { m.classList.add('show'); m.setAttribute('aria-hidden', 'false'); }
  function closeModal(m) { m.classList.remove('show'); m.setAttribute('aria-hidden', 'true'); }
  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-close]')) closeModal(m);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.modal.show').forEach(closeModal);
  });

  // ---------- 配置界面 ----------
  function openConfig() {
    if (spinning) { toast('转盘转动中，请稍候'); return; }
    draft = structuredClone(prizes);
    renderConfig();
    openModal(configModal);
  }

  function renderConfig() {
    configRows.innerHTML = '';
    draft.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'config-row';
      row.innerHTML = `
        <input class="icon" data-k="icon" maxlength="4" placeholder="🎁" />
        <input data-k="name" maxlength="12" placeholder="奖项名称" />
        <input data-k="prob" type="number" min="0" max="100" step="0.01" inputmode="decimal" />
        <input data-k="color" type="color" />
        <button class="del" title="删除">🗑</button>`;
      row.querySelector('[data-k=icon]').value = p.icon || '';
      row.querySelector('[data-k=name]').value = p.name;
      row.querySelector('[data-k=prob]').value = p.prob;
      row.querySelector('[data-k=color]').value = p.color;
      row.querySelectorAll('input').forEach((inp) => {
        inp.addEventListener('input', () => {
          const k = inp.dataset.k;
          draft[i][k] = k === 'prob' ? (inp.value === '' ? 0 : Number(inp.value)) : inp.value;
          if (k === 'prob') inp.classList.toggle('invalid', !(draft[i].prob >= 0 && draft[i].prob <= 100));
          if (k === 'name') inp.classList.toggle('invalid', !inp.value.trim());
          updateTotal();
        });
      });
      const del = row.querySelector('.del');
      del.disabled = draft.length <= MIN_PRIZES;
      del.addEventListener('click', () => { draft.splice(i, 1); renderConfig(); });
      configRows.appendChild(row);
    });
    $('#addPrize').disabled = draft.length >= MAX_PRIZES;
    updateTotal();
  }

  function updateTotal() {
    const total = sumProb(draft);
    const ok = Math.abs(total - 100) < 0.01;
    configTotal.className = 'config-total ' + (ok ? 'ok' : 'bad');
    configTotal.innerHTML = `<span>概率合计：<b>${total}%</b></span><span class="track"><i style="width:${Math.min(100, total)}%"></i></span><span>${ok ? '✔ 可以保存' : (total > 100 ? `超出 ${round2(total - 100)}%` : `还差 ${round2(100 - total)}%`)}</span>`;
  }

  $('#addPrize').addEventListener('click', () => {
    if (draft.length >= MAX_PRIZES) return;
    draft.push({ icon: '🎁', name: `奖项${draft.length + 1}`, prob: 0, color: PALETTE[draft.length % PALETTE.length] });
    renderConfig();
    configRows.lastElementChild.querySelector('[data-k=name]').focus();
  });

  $('#equalProb').addEventListener('click', () => {
    const n = draft.length;
    const each = Math.floor((100 / n) * 100) / 100;
    draft.forEach((p, i) => { p.prob = i === n - 1 ? round2(100 - each * (n - 1)) : each; });
    renderConfig();
  });

  $('#normalizeProb').addEventListener('click', () => {
    const total = sumProb(draft);
    if (total <= 0) { toast('请先填写至少一个大于 0 的概率'); return; }
    let acc = 0;
    draft.forEach((p, i) => {
      if (i === draft.length - 1) p.prob = round2(100 - acc);
      else { p.prob = round2((p.prob / total) * 100); acc += p.prob; }
    });
    renderConfig();
  });

  $('#resetPrize').addEventListener('click', () => { draft = structuredClone(DEFAULT_PRIZES); renderConfig(); });

  $('#saveConfig').addEventListener('click', () => {
    if (draft.some((p) => !String(p.name).trim())) { toast('奖项名称不能为空'); return; }
    if (draft.some((p) => !(p.prob >= 0 && p.prob <= 100))) { toast('概率需在 0–100 之间'); return; }
    if (Math.abs(sumProb(draft) - 100) >= 0.01) { toast('概率合计必须为 100%'); return; }
    prizes = draft.map((p) => ({ icon: String(p.icon || '').trim(), name: String(p.name).trim(), prob: round2(Number(p.prob)), color: p.color }));
    save(STORE_KEY, prizes);
    // 重置角度，避免新配置下指针位置错乱
    canvas.style.transition = 'none';
    rotation = 0;
    canvas.style.transform = 'rotate(0deg)';
    drawWheel();
    renderPrizeList();
    closeModal(configModal);
    toast('配置已保存');
  });

  // ---------- 彩带 ----------
  const cf = $('#confetti');
  const cctx = cf.getContext('2d');
  function confetti() {
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth, H = window.innerHeight;
    cf.width = W * dpr; cf.height = H * dpr;
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#ffd666', '#ff4d4f', '#fff1b8', '#ff7a45', '#95de64', '#69c0ff', '#ffadd2'];
    const parts = Array.from({ length: Math.min(220, Math.floor(W / 5)) }, () => ({
      x: W / 2 + (random() - 0.5) * W * 0.3,
      y: H * 0.45,
      vx: (random() - 0.5) * 16,
      vy: -random() * 16 - 6,
      w: 6 + random() * 6, h: 8 + random() * 8,
      r: random() * Math.PI, vr: (random() - 0.5) * 0.3,
      c: colors[Math.floor(random() * colors.length)],
    }));
    const start = performance.now();
    (function frame(t) {
      cctx.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        p.vy += 0.35; p.vx *= 0.99;
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate(p.r);
        cctx.fillStyle = p.c;
        cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
        cctx.restore();
      });
      if (t - start < 3500) requestAnimationFrame(frame);
      else cctx.clearRect(0, 0, W, H);
    })(start);
  }

  // ---------- 事件 ----------
  goBtn.addEventListener('click', spin);
  $('#openConfig').addEventListener('click', openConfig);
  $('#clearHistory').addEventListener('click', () => {
    history = [];
    save(HISTORY_KEY, history);
    renderHistory();
  });

  let resizeTimer;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { buildBulbs(); drawWheel(); }, 80);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  // ---------- 初始化 ----------
  buildBulbs();
  drawWheel();
  renderPrizeList();
  renderHistory();
  // 等字体/emoji 就绪后重绘一次
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawWheel);
})();
