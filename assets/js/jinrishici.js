// 今日诗词接口（poem 与 tarot 共用）。
// 接口须由浏览器直接调用（服务端调用会导致 IP 定位与推荐失效），因此不经过 server.js。
// 与官方浏览器 SDK 相同：GET /one.json，Token 放在查询参数里，存入 localStorage。
// 不能用自定义请求头 X-User-Token：会触发 CORS 预检，而接口对预检返回 403。
(function () {
  var API = 'https://v2.jinrishici.com';
  var TOKEN_KEY = 'jinrishici-token';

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

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
  }

  function loadSentence() {
    var url = API + '/one.json?client=browser-sdk/1.2';
    var token = getToken();
    return fetchJson(token ? url + '&X-User-Token=' + encodeURIComponent(token) : url).then(function (j) {
      if (!token && j.token) { try { localStorage.setItem(TOKEN_KEY, j.token); } catch (e) { } }
      return j;
    }).catch(function (e) {
      // Token 失效时清除，下次请求会重新获取
      if (/token/i.test(e.message)) { try { localStorage.removeItem(TOKEN_KEY); } catch (_) { } }
      throw e;
    });
  }

  function infoText(d) {
    var o = d.origin || {};
    return '【' + (o.dynasty || '佚') + '】' + (o.author || '佚名') + '《' + (o.title || '无题') + '》';
  }

  window.Jinrishici = { API: API, getToken: getToken, fetchJson: fetchJson, loadSentence: loadSentence, infoText: infoText };
})();
