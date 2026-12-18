/* 数据层:接口数据 + 归一化。接入真实接口时,替换 MOVIES_LIST 即可(也可在 App 挂载前赋值 window.MOVIESlIST)。 */
(function () {
  const MOVIES_LIST = window.MOVIESlIST || [
    { id: '872307', name: '欢迎来龙餐馆', subTitle: '沈腾蒋奇明以烟火对抗战火', pic: 'https://m.cp12.wasu.tv/052700006B068AE91425BD1320581CF8', uri: 'yunostv_yingshi://yingshi_detail/?id=872307&showType=1', score: '93', category: '电影', showType: '剧情;战争', area: '中国', year: '2026', labelName: 'SVIP' },
    { id: '988963', name: '八仙！', subTitle: '神仙天团集合“瞒天过海”', pic: 'https://m.cp12.wasu.tv/052700006AEAFEAAC7AFFF1457B36F38', uri: 'yunostv_yingshi://yingshi_detail/?id=988963&showType=1', score: '90', category: '电影', showType: '动画;喜剧;奇幻;冒险', area: '中国', year: '2026', labelName: 'SVIP' },
    { id: '987350', name: '蜘蛛侠：崭新之日', subTitle: '蜘蛛侠孤身开启破茧之路', pic: 'https://m.cp12.wasu.tv/052700006AF5793AC7AFFF1369949232', uri: 'yunostv_yingshi://yingshi_detail/?id=987350&showType=1', score: '91', category: '电影', showType: '科幻;动作;冒险', area: '美国;英国;德国;加拿大', year: '2026', labelName: '付费' },
    { id: '972357', name: '四渡', subTitle: '红军四渡赤水绝地反击', pic: 'https://m.cp12.wasu.tv/052700006B002131C54DDA14705C277D', uri: 'yunostv_yingshi://yingshi_detail/?id=972357&showType=1', score: '92', category: '电影', showType: '历史;战争;剧情', area: '中国', year: '2026', labelName: 'SVIP' },
    { id: '969409', name: '什么意思夫妇', subTitle: '离婚冷静期遇上灵魂互换', pic: 'https://m.cp12.wasu.tv/052700006AB3A6F4140C6E14FB5EF6AB', uri: 'yunostv_yingshi://yingshi_detail/?id=969409&showType=1', score: '', category: '电影', showType: '喜剧;家庭', area: '中国', year: '2026', labelName: '预告' },
    { id: '960482', name: '穿普拉达的女王2', subTitle: '经典时尚职场史诗回归', pic: 'https://m.cp12.wasu.tv/052700006AFACBBD1FD841132B336A90', uri: 'yunostv_yingshi://yingshi_detail/?id=960482&showType=1', score: '80', category: '电影', showType: '剧情;喜剧', area: '美国', year: '2026', labelName: '付费' },
    { id: '872609', name: '侦战', subTitle: '双密室奇案探员极限破局', pic: 'https://m.cp12.wasu.tv/052700006B10D082140C6E146A4F8103', uri: 'yunostv_yingshi://yingshi_detail/?id=872609&showType=1', score: '', category: '电影', showType: '犯罪;悬疑;动作;剧情', area: '中国;中国香港', year: '2026', labelName: '预告' },
    { id: '1208912', name: '疍家风云', subTitle: '岭南沙田疍民水上抗敌', pic: 'https://m.cp12.wasu.tv/052700006B054926140C6E13FB203862', uri: 'yunostv_yingshi://yingshi_detail/?id=1208912&showType=1', score: '60', category: '电影', showType: '动画;冒险;历史', area: '中国', year: '2026', labelName: '首播' },
    { id: '1197605', name: '狼蛇行动', subTitle: '顶级特工生死入局正邪相搏', pic: 'https://m.cp12.wasu.tv/052700006AF6BBB1C54DDA14700CF81B', uri: 'yunostv_yingshi://yingshi_detail/?id=1197605&showType=1', score: '64', category: '电影', showType: '动作;犯罪;剧情', area: '中国', year: '2026', labelName: 'SVIP' }
  ];

  const POSTER_COLORS = [['#ff7a9c', '#6a2bd9'], ['#38b6ff', '#1a2f9a'], ['#ffb347', '#c2410c'], ['#5ee6a8', '#0f6b5a'], ['#c084fc', '#4c1d95'], ['#fb7185', '#7f1d1d'], ['#facc15', '#92400e'], ['#67e8f9', '#1e3a8a']];
  const GENRE_EMOJI = { 科幻: '🚀', 动画: '🎞️', 喜剧: '😄', 战争: '🎖️', 历史: '📜', 犯罪: '🕵️', 悬疑: '🔍', 动作: '💥', 剧情: '🎬', 家庭: '🏠', 奇幻: '✨', 冒险: '🧭' };
  const splitList = s => s ? String(s).replace(/\s+/g, '').split(/[;；,，、]/).filter(Boolean) : [];

  // 放进 CSS url("...") 前转义;只允许 http(s)、相对路径、data:image
  function cssUrl(u) {
    u = String(u).replace(/[\u0000-\u001f]/g, '');
    if (!/^(https?:|\/|\.\/|\.\.\/|data:image\/)/i.test(u)) return '';
    return u.replace(/["\\]/g, '\\$&');
  }
  const imgReady = m => !!(m.img && m.img.complete && m.img.naturalWidth);

  // onImgLoad:图片加载完成后的回调(用于让画布重绘)
  function normalize(list, onImgLoad) {
    return (Array.isArray(list) ? list : []).map((d, i) => {
      const genres = splitList(d.showType);
      const m = {
        id: d.id, title: String(d.name || '').trim(), desc: d.subTitle || '', pic: d.pic, uri: d.uri,
        score: d.score ? parseFloat(d.score) / 10 : 0, genres, area: splitList(d.area), year: d.year,
        category: d.category, label: d.labelName, actors: splitList(d.actors), directors: splitList(d.director),
        colors: POSTER_COLORS[i % POSTER_COLORS.length], emoji: GENRE_EMOJI[genres[0]] || '🎬', img: null
      };
      if (d.pic) { const im = new Image(); im.onload = () => onImgLoad && onImgLoad(m); im.src = d.pic; m.img = im; }
      return m;
    });
  }

  window.WheelData = { MOVIES_LIST, normalize, cssUrl, imgReady };
})();
