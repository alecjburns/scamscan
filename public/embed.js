/* ScamScan embed: <div data-scamscan></div><script src="https://getscamscan.com/embed.js" async></script> */
(function () {
  var ORIGIN = "https://getscamscan.com";
  var nodes = document.querySelectorAll("[data-scamscan]");
  var frames = [];
  for (var i = 0; i < nodes.length; i++) {
    if (nodes[i].getAttribute("data-scamscan-ready")) continue;
    nodes[i].setAttribute("data-scamscan-ready", "1");
    var f = document.createElement("iframe");
    f.src = ORIGIN + "/embed";
    f.title = "ScamScan — check a suspicious message";
    f.loading = "lazy";
    f.style.cssText = "width:100%;min-height:560px;border:0;display:block;";
    f.setAttribute("allow", "clipboard-read; clipboard-write");
    nodes[i].appendChild(f);
    frames.push(f);
  }
  window.addEventListener("message", function (e) {
    if (e.origin !== ORIGIN || !e.data || e.data.type !== "scamscan:height") return;
    for (var j = 0; j < frames.length; j++) {
      if (frames[j].contentWindow === e.source) {
        var h = Math.max(400, Math.min(6000, Number(e.data.height) || 0));
        frames[j].style.height = h + "px";
      }
    }
  });
})();
