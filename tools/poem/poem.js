// 今日诗词：调用官方接口 v2.jinrishici.com，Token 存入 localStorage。
// 接口须由浏览器直接调用（服务端调用会导致 IP 定位与推荐失效），因此不经过 server.js。
(function () {
  var API = 'https://v2.jinrishici.com';
  var TOKEN_KEY = 'jinrishici-token';
  var $ = function (id) { return document.getElementById(id); };
  var current = null;
  var history = [];

  // 与官方浏览器 SDK 相同：GET /one.json，Token 放在查询参数里。
  // 不能用自定义请求头 X-User-Token：会触发 CORS 预检，而接口对预检返回 403。
  function fetchJson(url) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 10000);
    return fetch(url, { credentials: 'include', signal: ctl.signal, cache: 'no-store' })
      .then(function (r) {
        clearTimeout(timer);
        return r.json().then(function (j) {
          if (!r.ok || j.status !== 'success') throw new Error(j.errMessage || 'HTTP ' + r.status);
          return j;
        });
      }, function (e) { clearTimeout(timer); throw e; });
  }

  function loadSentence() {
    var url = API + '/one.json?client=browser-sdk/1.2';
    var token = localStorage.getItem(TOKEN_KEY);
    return fetchJson(token ? url + '&X-User-Token=' + encodeURIComponent(token) : url).then(function (j) {
      if (!token && j.token) localStorage.setItem(TOKEN_KEY, j.token);
      return j;
    }).catch(function (e) {
      // Token 失效时清除，下次请求会重新获取
      if (/token/i.test(e.message)) localStorage.removeItem(TOKEN_KEY);
      throw e;
    });
  }

  function infoText(d) {
    var o = d.origin || {};
    return '【' + (o.dynasty || '佚') + '】' + (o.author || '佚名') + '《' + (o.title || '无题') + '》';
  }

  function show(d) {
    current = d;
    $('sentence').textContent = d.content;
    $('info').textContent = infoText(d);
    var tags = $('tags');
    tags.replaceChildren();
    (d.matchTags || []).forEach(function (t) {
      var s = document.createElement('span');
      s.textContent = t;
      tags.appendChild(s);
    });
    $('full').hidden = true;
    $('fullBtn').textContent = '查看全诗';
    $('msg').textContent = '';
    $('tip').textContent = '';
  }

  function addHistory(d) {
    if (history.some(function (h) { return h.id === d.id; })) return;
    history.unshift(d);
    history = history.slice(0, 10);
    var ul = $('history');
    ul.replaceChildren();
    history.forEach(function (h) {
      var li = document.createElement('li');
      li.textContent = h.content;
      var sm = document.createElement('small');
      sm.textContent = infoText(h);
      li.appendChild(sm);
      li.addEventListener('click', function () { show(h); });
      ul.appendChild(li);
    });
    $('histCard').hidden = false;
  }

  // 官方 /info 接口：返回地区、天气、标签、北京时间。Token 由 loadSentence 保存后才可用。
  function loadEnv() {
    var token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    fetchJson(API + '/info?X-User-Token=' + encodeURIComponent(token)).then(function (j) {
      var d = j.data || {};
      var w = d.weatherData || {};
      var tags = d.tags || [];
      var season = ['春', '夏', '秋', '冬'].filter(function (s) { return tags.indexOf(s) >= 0; })[0];
      var t = d.beijingTime ? new Date(d.beijingTime.slice(0, 19)) : null;
      var timeText = '-';
      if (t && !isNaN(t)) {
        var p = function (n) { return n < 10 ? '0' + n : '' + n; };
        timeText = t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate()) + ' ' + p(t.getHours()) + ':' + p(t.getMinutes());
        var period = ['凌晨', '上午', '正午', '下午', '晚上'].filter(function (s) { return tags.indexOf(s) >= 0; })[0];
        if (period) timeText += '（' + period + '）';
      }
      var weather = [];
      if (w.weather) weather.push(w.weather);
      if (w.temperature != null) weather.push(w.temperature + '℃');
      if (w.windDirection) weather.push(w.windDirection + (w.windPower != null ? ' ' + w.windPower + ' 级' : ''));
      if (w.humidity != null) weather.push('湿度 ' + w.humidity + '%');
      $('envTime').textContent = timeText;
      $('envSeason').textContent = season || '-';
      $('envWeather').textContent = weather.join(' · ') || '-';
      $('envRegion').textContent = (d.region || '-').replace('|', ' ');
      $('envCard').hidden = false;
    }).catch(function () { /* 环境信息为附加内容，失败时不影响诗词 */ });
  }

  function poemKey(d) {
    var o = (d && d.origin) || {};
    return (o.author || '') + '|' + (o.title || '');
  }

  // 连续请求直到拿到与当前不同的诗（最多 5 次），避免“换一句”仍落在同一首诗里
  function loadOtherPoem(tries) {
    return loadSentence().then(function (j) {
      if (current && poemKey(j.data) === poemKey(current) && tries > 1) return loadOtherPoem(tries - 1);
      return j;
    });
  }

  function next(otherPoem) {
    var btn = $('nextBtn');
    var btn2 = $('nextPoemBtn');
    btn.disabled = true;
    btn2.disabled = true;
    $('msg').textContent = '';
    (otherPoem === true ? loadOtherPoem(5) : loadSentence()).then(function (j) {
      show(j.data);
      addHistory(j.data);
      loadEnv();
    }).catch(function (e) {
      $('msg').textContent = '加载失败：' + (e.name === 'AbortError' ? '请求超时' : e.message) + '。请检查网络后点击“换一句”重试。';
      if (!current) $('sentence').textContent = '暂时没能取到诗词';
    }).then(function () { btn.disabled = false; btn2.disabled = false; });
  }

  function paragraphs(box, lines, cls) {
    box.replaceChildren();
    (lines || []).forEach(function (l) {
      var p = document.createElement('p');
      p.textContent = l;
      if (cls) p.className = cls;
      box.appendChild(p);
    });
  }

  $('nextBtn').addEventListener('click', function () { next(false); });
  $('nextPoemBtn').addEventListener('click', function () { next(true); });

  $('fullBtn').addEventListener('click', function () {
    if (!current) return;
    var box = $('full');
    if (!box.hidden) { box.hidden = true; this.textContent = '查看全诗'; return; }
    var o = current.origin || {};
    $('fullTitle').textContent = infoText(current);
    paragraphs($('fullBody'), o.content);
    var trans = $('fullTrans');
    paragraphs(trans, o.translate, 'trans');
    if (o.translate && o.translate.length) {
      var h = document.createElement('p');
      h.className = 'trans';
      h.textContent = '译文';
      trans.insertBefore(h, trans.firstChild);
    }
    box.hidden = false;
    this.textContent = '收起全诗';
  });

  $('copyBtn').addEventListener('click', function () {
    if (!current) return;
    var text = current.content + '\n—— ' + infoText(current);
    function done() { $('tip').textContent = '已复制 ✓'; }
    function fallback() {
      var a = document.createElement('textarea');
      a.value = text;
      document.body.appendChild(a);
      a.select();
      try { document.execCommand('copy'); done(); } catch (e) { $('msg').textContent = '复制失败，请手动复制'; }
      a.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  });

  next();
})();
