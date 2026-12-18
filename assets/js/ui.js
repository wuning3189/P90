/* 共用小工具：提示、复制、下载 */
(function () {
  "use strict";
  let node;
  let timer;

  window.toast = function (message, isError) {
    if (!node) {
      node = document.createElement("div");
      node.className = "toast";
      node.setAttribute("role", "status");
      document.body.append(node);
    }
    node.textContent = message;
    node.classList.toggle("err", Boolean(isError));
    node.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => node.classList.remove("show"), 1600);
  };

  // 只复制，不弹提示；返回 Promise<boolean>。页面自带提示位置时使用。
  window.copyTextQuiet = async function (text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.cssText = "position:fixed;opacity:0;left:-9999px";
      document.body.append(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
      area.remove();
      return ok;
    }
  };

  // 复制并用 toast 提示（需要引入 components.css）
  window.copyText = async function (text, label) {
    const ok = await window.copyTextQuiet(text);
    window.toast(ok ? (label || "已复制") : "复制失败，请手动复制", !ok);
    return ok;
  };

  window.downloadText = function (text, fileName, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
})();
