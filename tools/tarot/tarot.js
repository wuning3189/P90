// 塔罗诗签：从 22 张大阿卡纳中随机抽一张（含正逆位），再调用今日诗词接口取一句诗词。
// 诗词接口见 assets/js/jinrishici.js（与今日诗词共用，Token 存入 localStorage 的同一个 key）。
(function () {
  var DECK_SIZE = 5;
  var $ = function (id) { return document.getElementById(id); };

  // [名称, 符号, 正位关键词, 逆位关键词]
  var CARDS = [
    ['愚者', '🌱', '新的开始、自由、冒险', '鲁莽、犹豫、迷茫'],
    ['魔术师', '🪄', '创造力、行动、资源', '操纵、拖延、能力未发挥'],
    ['女祭司', '🌙', '直觉、静观、内在智慧', '压抑、隐瞒、忽视直觉'],
    ['皇后', '🌹', '丰盛、滋养、感性', '依赖、停滞、过度放纵'],
    ['皇帝', '👑', '秩序、责任、稳固', '专断、僵化、失控'],
    ['教皇', '📜', '传统、指引、信念', '教条、叛逆、打破常规'],
    ['恋人', '💞', '选择、联结、和谐', '失衡、犹豫不决、关系紧张'],
    ['战车', '🏇', '决心、胜利、掌控', '失控、受阻、方向不明'],
    ['力量', '🦁', '勇气、耐心、柔韧', '自我怀疑、软弱、情绪失控'],
    ['隐者', '🏮', '独处、反思、寻找答案', '孤立、逃避、固执己见'],
    ['命运之轮', '☸️', '转机、循环、机遇', '低谷、阻力、错失时机'],
    ['正义', '⚖️', '公平、因果、清醒判断', '偏见、不公、逃避责任'],
    ['倒吊人', '🙃', '换个角度、等待、奉献', '徒劳、拖延、不愿放手'],
    ['死神', '🍂', '结束、蜕变、重生', '抗拒改变、停滞、难以告别'],
    ['节制', '🍵', '平衡、调和、适度', '失衡、过度、缺乏耐心'],
    ['恶魔', '⛓️', '欲望、束缚、执念', '挣脱、觉醒、重获自由'],
    ['高塔', '⚡', '突变、崩塌、觉醒', '延迟的危机、抗拒变化、余波'],
    ['星星', '⭐', '希望、治愈、灵感', '失望、信心不足、迷失方向'],
    ['月亮', '🌕', '不安、潜意识、迷雾', '迷雾散去、真相浮现、释然'],
    ['太阳', '☀️', '喜悦、成功、活力', '短暂阴霾、过度乐观、延迟的喜悦'],
    ['审判', '📯', '觉醒、召唤、重新评估', '自责、拒绝反思、错过召唤'],
    ['世界', '🌍', '圆满、完成、整合', '未竟之事、差最后一步、停滞']
  ];

  var current = null; // { card, reversed, poem }
  var busy = false;

  // ---- 诗词接口：共用 assets/js/jinrishici.js ----
  var loadSentence = Jinrishici.loadSentence;
  var infoText = Jinrishici.infoText;

  // ---- 牌面 ----
  function randInt(n) {
    if (window.crypto && crypto.getRandomValues) {
      var a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }

  function drawCards() {
    var idx = [];
    while (idx.length < DECK_SIZE) {
      var i = randInt(CARDS.length);
      if (idx.indexOf(i) < 0) idx.push(i);
    }
    return idx.map(function (i) { return { card: CARDS[i], index: i, reversed: randInt(2) === 1 }; });
  }

  function div(cls, text) {
    var d = document.createElement('div');
    d.className = cls;
    if (text !== undefined) d.textContent = text;
    return d;
  }

  function buildDeck() {
    var deck = $('deck');
    deck.replaceChildren();
    drawCards().forEach(function (item, n) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tarot-card';
      btn.setAttribute('aria-label', '第 ' + (n + 1) + ' 张牌，点击翻开');

      btn.style.setProperty('--i', n);
      var back = div('tarot-face tarot-back');
      back.appendChild(document.createElement('span')).textContent = '✦';
      var front = div('tarot-face tarot-front' + (item.reversed ? ' reversed' : ''));
      front.append(div('tarot-num', roman(item.index)), div('tarot-sym', item.card[1]),
        document.createElement('b'));
      front.lastChild.textContent = item.card[0] + (item.reversed ? '（逆位）' : '');
      btn.append(back, front);
      btn.addEventListener('click', function () { pick(btn, item); });
      deck.appendChild(btn);
    });
  }

  function roman(i) {
    var r = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
    return r[i];
  }

  function pick(btn, item) {
    if (busy) return;
    busy = true;
    Array.prototype.forEach.call($('deck').children, function (b) {
      b.disabled = true;
      if (b !== btn) b.classList.add('dim');
    });
    btn.classList.add('flipped');

    current = { card: item.card, reversed: item.reversed, poem: null };
    $('cardName').textContent = item.card[0] + (item.reversed ? '（逆位）' : '（正位）');
    $('cardKeyword').textContent = item.reversed ? item.card[3] : item.card[2];
    $('sentence').textContent = '正在为你寻找一句诗词……';
    $('info').textContent = '';
    $('msg').textContent = '';
    $('tip').textContent = '';
    $('result').hidden = false;
    $('againBtn').disabled = true;

    loadSentence().then(function (j) {
      current.poem = j.data;
      var s = $('sentence');
      s.textContent = j.data.content;
      s.classList.remove('reveal');
      void s.offsetWidth;
      s.classList.add('reveal');
      $('info').textContent = infoText(j.data);
    }).catch(function (e) {
      $('sentence').textContent = '暂时没能取到诗词';
      $('msg').textContent = '加载失败：' + (e.name === 'AbortError' ? '请求超时' : e.message) + '。请检查网络后重新抽牌。';
    }).then(function () {
      busy = false;
      $('againBtn').disabled = false;
    });
  }

  $('againBtn').addEventListener('click', function () {
    if (busy) return;
    $('result').hidden = true;
    current = null;
    buildDeck();
  });

  $('copyBtn').addEventListener('click', function () {
    if (!current || !current.poem) return;
    var text = current.card[0] + (current.reversed ? '（逆位）' : '（正位）') + '\n' +
      current.poem.content + '\n—— ' + infoText(current.poem);
    copyTextQuiet(text).then(function (ok) {
      if (ok) $('tip').textContent = '已复制 ✓'; else $('msg').textContent = '复制失败，请手动复制';
    });
  });

  buildDeck();
})();
