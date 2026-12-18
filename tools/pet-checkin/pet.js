(function () {
  var KEY = 'petCheckin.v1';
  var REWARDS = [5, 6, 7, 8, 9, 10, 15];
  var ORB_DEFS = [
    { n: '节能功能', x: .35, y: .5 }, { n: '高级功能', x: 1.2, y: .1 },
    { n: '', x: 2.0, y: .35 }, { n: '模式控制', x: 2.7, y: -.05 }, { n: '分享', x: 3.3, y: .55 }
  ];
  var SAYS = ['每天都来喂我，心情会变好哦', '好吃！谢谢你～', '摸摸我，亲密值会增加哦', '今天也要元气满满！'];

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function dayDiff(a, b) {
    var p = function (s) { var t = s.split('-'); return Date.UTC(t[0], t[1] - 1, t[2]); };
    return Math.round((p(b) - p(a)) / 864e5);
  }
  function load() {
    var s = { energy: 0, intimacy: 50, streak: 0, last: '', orbDay: '', orbs: [], feedDay: '' };
    try { Object.assign(s, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
    // 中断一天以上则连续签到重置
    if (s.last && dayDiff(s.last, today()) > 1) s.streak = 0;
    return s;
  }
  var st = load();
  function save() { localStorage.setItem(KEY, JSON.stringify(st)); }
  var $ = function (id) { return document.getElementById(id); };

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 1500);
  }
  function addEnergy(n) {
    st.energy += n; save(); render();
    var g = $('gainTip'); g.textContent = '+' + n; g.classList.add('pop');
    setTimeout(function () { g.classList.remove('pop'); }, 300);
  }
  function signed() { return st.last === today(); }

  function renderDays() {
    var box = $('days'); box.innerHTML = '';
    var done = signed() ? st.streak : st.streak; // 已完成天数
    var cur = signed() ? st.streak - 1 : st.streak; // 今天对应的下标
    cur = cur % 7; done = signed() ? cur + 1 : cur;
    REWARDS.forEach(function (r, i) {
      var d = document.createElement('div');
      d.className = 'day' + (i < done ? ' done' : '') + (i === cur && !signed() ? ' today' : '');
      d.innerHTML = '<div class="cap"><span>+' + r + '</span><i>🌱</i></div><div class="lbl">' +
        (i < done ? '✓' : '第' + (i + 1) + '天') + '</div>';
      box.appendChild(d);
    });
    var s = $('signStatus');
    s.textContent = signed() ? '已签到' : '签到';
    s.className = 'sign-status' + (signed() ? '' : ' todo');
  }
  function renderOrbs() {
    var box = $('orbs'); box.innerHTML = '';
    var w = box.clientWidth / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 100);
    ORB_DEFS.forEach(function (o, i) {
      if (st.orbs.indexOf(i) > -1) return;
      var e = document.createElement('div');
      e.className = 'orb'; e.textContent = 5;
      e.style.left = (o.x / 3.9 * w) + 'rem'; e.style.top = o.y + 'rem';
      e.style.animationDelay = (i * .4) + 's';
      if (o.n) e.innerHTML += '<em>' + o.n + '</em>';
      e.onclick = function () {
        st.orbs.push(i); e.classList.add('got'); addEnergy(5);
        toast('收集能量 +5');
      };
      box.appendChild(e);
    });
  }
  function render() {
    $('energy').textContent = st.energy;
    $('intimacyVal').textContent = st.intimacy;
    renderDays();
  }

  function sign() {
    if (signed()) return toast('今天已经签到啦');
    st.streak += 1; st.last = today();
    var r = REWARDS[(st.streak - 1) % 7];
    addEnergy(r); toast('签到成功，能量 +' + r);
  }
  $('signStatus').onclick = sign;

  function happy(msg) {
    var p = $('pet'); p.classList.remove('happy'); void p.offsetWidth; p.classList.add('happy');
    $('bubble').textContent = msg || SAYS[Math.floor(Math.random() * SAYS.length)];
  }
  $('feedBtn').onclick = function () {
    if (st.feedDay === today()) { happy('我已经吃饱啦，明天再来吧'); return; }
    st.feedDay = today(); st.intimacy += 5; save(); happy('好吃！谢谢你～'); addEnergy(2); toast('喂食成功，亲密值 +5');
  };
  $('pet').onclick = function () { happy(); };
  $('collectBtn').onclick = function () {
    renderOrbs.collectAll && renderOrbs.collectAll();
    var left = ORB_DEFS.map(function (_, i) { return i; }).filter(function (i) { return st.orbs.indexOf(i) < 0; });
    if (!left.length) return toast('今天的能量已收集完');
    st.orbs = st.orbs.concat(left); addEnergy(left.length * 5); renderOrbs(); toast('一键收集 +' + left.length * 5);
  };
  Array.prototype.forEach.call(document.querySelectorAll('.side-btn'), function (b) {
    b.onclick = function () { toast(b.getAttribute('data-tip')); };
  });

  // 每天重置能量球
  if (st.orbDay !== today()) { st.orbDay = today(); st.orbs = []; save(); }
  render(); renderOrbs();
  window.addEventListener('resize', renderOrbs);
})();
