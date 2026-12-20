/* keep运动 app.js —— 从 index.html 内嵌 <script> 拆出的可编辑副本（共 2 段，按原顺序合并）。
   注意：index.html 仍使用内嵌版本，直接打开即可用；改这里不会自动影响 index.html。
   若要让修改生效：把改好的内容贴回 index.html 对应的 <script>...</script> 之间，
   或把 index.html 里的内嵌脚本替换为 <script src="app.js"></script>（注意段间顺序）。
   演示数据标注在 index.html 各页 .demo-foot / .pill-demo 处，本次导出未作任何改动。 */

/* ===== index.html 内嵌 <script> 第 1 段 ===== */
/* 加载看门狗：主脚本因网络中断或浏览器太旧没跑起来时，给出明确提示，
   而不是让登录按钮点了没反应。主脚本正常启动后会设置 __rtReady。 */
(function () {
  var err = document.getElementById("login-err");
  if (typeof BigInt !== "function") {
    if (err) err.textContent = "当前浏览器版本太旧，无法验证登录码，请用 Safari 或 Chrome 打开这个链接。";
    return;
  }
  setTimeout(function () {
    if (!window.__rtReady && err && !err.textContent) {
      err.textContent = "页面还没加载完整，请检查网络后刷新，或换 Safari / Chrome 打开。";
    }
  }, 8000);
})();

/* ===== index.html 内嵌 <script> 第 2 段 ===== */
"use strict";
/* =====================================================================
   RunTrack 登录码验证（与 RunTrack 管理共用同一签名方案，两个软件互通）
   登录码格式：RT2.<到期时间毫秒的36进制>.<6位随机串>.<签名base64url>
   被签内容："v2|<到期时间毫秒>|<6位随机串>"，Ed25519 签名。
   本地用管理员的两把公钥验签（手机管理端、电脑管理端各一把，
   任一把通过即可登录），并检查到期时间，不依赖服务器。
   全页零外部请求：无接口、无数据库、无 CDN 脚本、无网络字体（系统字体），
   图片与图标都是同目录下的本地文件。唯一需要网络的是打开页面本身
   （托管域名）；页面打开后，登录验证完全在本机完成，断网也能登录。
   ===================================================================== */
/* 两把验证公钥：手机管理端与电脑管理端各一把，任一把验签通过即可登录 */
var PUBLIC_KEYS_B64 = [
  "QvWi1IkH_LkrEkaH2BNg7d8Eox1PJjLs_8PWRlJFmzg", /* 手机管理端 */
  "ZWbz8_wlf5M4PcbY8KYjA5KzFd7HfMPNz6Q3tMQQTC0"  /* 电脑管理端 */
];
var LS_CODE = "rt.first.code"; /* 旧版自动登录码，启动时迁移为一次性会话 */
var LS_USED = "rt.first.usedCodes"; /* 本机已使用的登录码登记（只存哈希） */
var LS_SESSION = "rt.first.session"; /* 本机已绑定的登录会话 */
var SESSION_LIMIT_MS = 30 * 60 * 1000; /* 与管理端同步：登录码生成后 30 分钟内首次登录，首次登录成功后可用 30 分钟、到时自动退出；界面不显示时长 */
var LS_PROFILE = "rt.first.profile"; /* 本机保存的头像（压缩后的小图）与名字 */

/* ---------- SHA-512 + Ed25519 签名/验签（RFC 8032，纯 JS） ---------- */
/* SHA-512 (BigInt) + Ed25519 sign/verify, RFC 8032. Bytes are plain arrays. */
var SHA512_K = [0x428a2f98d728ae22n,0x7137449123ef65cdn,0xb5c0fbcfec4d3b2fn,0xe9b5dba58189dbbcn,0x3956c25bf348b538n,0x59f111f1b605d019n,0x923f82a4af194f9bn,0xab1c5ed5da6d8118n,0xd807aa98a3030242n,0x12835b0145706fben,0x243185be4ee4b28cn,0x550c7dc3d5ffb4e2n,0x72be5d74f27b896fn,0x80deb1fe3b1696b1n,0x9bdc06a725c71235n,0xc19bf174cf692694n,0xe49b69c19ef14ad2n,0xefbe4786384f25e3n,0x0fc19dc68b8cd5b5n,0x240ca1cc77ac9c65n,0x2de92c6f592b0275n,0x4a7484aa6ea6e483n,0x5cb0a9dcbd41fbd4n,0x76f988da831153b5n,0x983e5152ee66dfabn,0xa831c66d2db43210n,0xb00327c898fb213fn,0xbf597fc7beef0ee4n,0xc6e00bf33da88fc2n,0xd5a79147930aa725n,0x06ca6351e003826fn,0x142929670a0e6e70n,0x27b70a8546d22ffcn,0x2e1b21385c26c926n,0x4d2c6dfc5ac42aedn,0x53380d139d95b3dfn,0x650a73548baf63den,0x766a0abb3c77b2a8n,0x81c2c92e47edaee6n,0x92722c851482353bn,0xa2bfe8a14cf10364n,0xa81a664bbc423001n,0xc24b8b70d0f89791n,0xc76c51a30654be30n,0xd192e819d6ef5218n,0xd69906245565a910n,0xf40e35855771202an,0x106aa07032bbd1b8n,0x19a4c116b8d2d0c8n,0x1e376c085141ab53n,0x2748774cdf8eeb99n,0x34b0bcb5e19b48a8n,0x391c0cb3c5c95a63n,0x4ed8aa4ae3418acbn,0x5b9cca4f7763e373n,0x682e6ff3d6b2b8a3n,0x748f82ee5defb2fcn,0x78a5636f43172f60n,0x84c87814a1f0ab72n,0x8cc702081a6439ecn,0x90befffa23631e28n,0xa4506cebde82bde9n,0xbef9a3f7b2c67915n,0xc67178f2e372532bn,0xca273eceea26619cn,0xd186b8c721c0c207n,0xeada7dd6cde0eb1en,0xf57d4f7fee6ed178n,0x06f067aa72176fban,0x0a637dc5a2c898a6n,0x113f9804bef90daen,0x1b710b35131c471bn,0x28db77f523047d84n,0x32caab7b40c72493n,0x3c9ebe0a15c9bebcn,0x431d67c49c100d4cn,0x4cc5d4becb3e42b6n,0x597f299cfc657e2an,0x5fcb6fab3ad6faecn,0x6c44198c4a475817n];
var M64 = (1n << 64n) - 1n;
function sha512Bytes(input) {
  var H = [0x6a09e667f3bcc908n,0xbb67ae8584caa73bn,0x3c6ef372fe94f82bn,0xa54ff53a5f1d36f1n,
           0x510e527fade682d1n,0x9b05688c2b3e6c1fn,0x1f83d9abfb41bd6bn,0x5be0cd19137e2179n];
  var bytes = input.slice();
  var bitLen = BigInt(bytes.length) * 8n;
  bytes.push(0x80);
  while (bytes.length % 128 !== 112) bytes.push(0);
  for (var i = 15; i >= 0; i--) bytes.push(Number((bitLen >> BigInt(i * 8)) & 255n));
  function rotr(x, n) { n = BigInt(n); return ((x >> n) | (x << (64n - n))) & M64; }
  var w = new Array(80);
  for (var block = 0; block < bytes.length; block += 128) {
    var t, j;
    for (t = 0; t < 16; t++) {
      var v = 0n;
      for (j = 0; j < 8; j++) v = (v << 8n) | BigInt(bytes[block + t * 8 + j]);
      w[t] = v;
    }
    for (t = 16; t < 80; t++) {
      var s0 = rotr(w[t-15], 1) ^ rotr(w[t-15], 8) ^ (w[t-15] >> 7n);
      var s1 = rotr(w[t-2], 19) ^ rotr(w[t-2], 61) ^ (w[t-2] >> 6n);
      w[t] = (w[t-16] + s0 + w[t-7] + s1) & M64;
    }
    var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for (t = 0; t < 80; t++) {
      var S1 = rotr(e,14) ^ rotr(e,18) ^ rotr(e,41);
      var ch = (e & f) ^ ((~e & M64) & g);
      var temp1 = (h + S1 + ch + SHA512_K[t] + w[t]) & M64;
      var S0 = rotr(a,28) ^ rotr(a,34) ^ rotr(a,39);
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var temp2 = (S0 + maj) & M64;
      h=g; g=f; f=e; e=(d+temp1)&M64; d=c; c=b; b=a; a=(temp1+temp2)&M64;
    }
    H[0]=(H[0]+a)&M64; H[1]=(H[1]+b)&M64; H[2]=(H[2]+c)&M64; H[3]=(H[3]+d)&M64;
    H[4]=(H[4]+e)&M64; H[5]=(H[5]+f)&M64; H[6]=(H[6]+g)&M64; H[7]=(H[7]+h)&M64;
  }
  var out = [];
  for (var k = 0; k < 8; k++)
    for (var s = 7; s >= 0; s--) out.push(Number((H[k] >> BigInt(s * 8)) & 255n));
  return out;
}

/* ---------- Ed25519 ---------- */
var ED_Q = (1n << 255n) - 19n;
var ED_L = (1n << 252n) + 27742317777372353535851937790883648493n;
function edMod(x) { x %= ED_Q; return x < 0n ? x + ED_Q : x; }
function edPow(x, e) {
  var r = 1n; x = edMod(x);
  while (e > 0n) { if (e & 1n) r = (r * x) % ED_Q; x = (x * x) % ED_Q; e >>= 1n; }
  return r;
}
function edInv(x) { return edPow(x, ED_Q - 2n); }
var ED_D = edMod(-121665n * edInv(121666n));
var ED_I = edPow(2n, (ED_Q - 1n) / 4n);
function edXrecover(y) {
  var xx = edMod((y * y - 1n) * edInv(ED_D * y * y + 1n));
  var x = edPow(xx, (ED_Q + 3n) / 8n);
  if (edMod(x * x - xx) !== 0n) x = edMod(x * ED_I);
  if (x & 1n) x = ED_Q - x;
  return x;
}
var ED_BY = edMod(4n * edInv(5n));
var ED_B = [edXrecover(ED_BY), ED_BY];
function edAdd(P, Q) {
  var x1=P[0], y1=P[1], x2=Q[0], y2=Q[1];
  var t = ED_D * x1 * x2 * y1 * y2;
  var den1 = 1n + t, den2 = 1n - t;
  var inv = edInv(den1 * den2);
  var x3 = edMod((x1 * y2 + x2 * y1) * den2 * inv);
  var y3 = edMod((y1 * y2 + x1 * x2) * den1 * inv);
  return [x3, y3];
}
function edScalarmult(P, e) {
  if (e === 0n) return [0n, 1n];
  var Q = edScalarmult(P, e >> 1n);
  Q = edAdd(Q, Q);
  if (e & 1n) Q = edAdd(Q, P);
  return Q;
}
function edEncodeInt(y) {
  var out = [];
  for (var i = 0; i < 32; i++) { out.push(Number(y & 255n)); y >>= 8n; }
  return out;
}
function edEncodePoint(P) {
  var out = edEncodeInt(P[1]);
  if (P[0] & 1n) out[31] |= 0x80;
  return out;
}
function edDecodePoint(s) {
  var y = 0n;
  for (var i = 31; i >= 0; i--) y = (y << 8n) | BigInt(s[i] & (i === 31 ? 0x7f : 0xff));
  var x = edXrecover(y);
  if ((x & 1n) !== BigInt((s[31] >> 7) & 1)) x = ED_Q - x;
  return [x, y];
}
function edIntLE(bytes) {
  var v = 0n;
  for (var i = bytes.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[i]);
  return v;
}
function edClamp(h) {
  var a = h.slice(0, 32);
  a[0] &= 248; a[31] &= 63; a[31] |= 64;
  return edIntLE(a);
}
function edPublicKey(seed) {           /* seed: 32 bytes -> 32 bytes */
  var h = sha512Bytes(seed);
  return edEncodePoint(edScalarmult(ED_B, edClamp(h)));
}
function edSign(seed, msg, pk) {       /* -> 64-byte signature */
  var h = sha512Bytes(seed);
  var a = edClamp(h);
  pk = pk || edEncodePoint(edScalarmult(ED_B, a));
  var r = edIntLE(sha512Bytes(h.slice(32).concat(msg)));
  var R = edEncodePoint(edScalarmult(ED_B, r));
  var k = edIntLE(sha512Bytes(R.concat(pk).concat(msg)));
  var S = (r + k * a) % ED_L;
  return R.concat(edEncodeInt(S));
}
function edVerify(pk, msg, sig) {
  try {
    if (pk.length !== 32 || sig.length !== 64) return false;
    var R = edDecodePoint(sig.slice(0, 32));
    var A = edDecodePoint(pk);
    var S = edIntLE(sig.slice(32));
    if (S >= ED_L) return false;
    var k = edIntLE(sha512Bytes(sig.slice(0, 32).concat(pk).concat(msg)));
    var left = edScalarmult(ED_B, S);
    var right = edAdd(R, edScalarmult(A, k));
    return left[0] === right[0] && left[1] === right[1];
  } catch (e) { return false; }
}

function utf8(str) {
  var enc = new TextEncoder().encode(str), arr = [];
  for (var i = 0; i < enc.length; i++) arr.push(enc[i]);
  return arr;
}
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function b64urlDecode(str) {
  str = String(str).trim().replace(/\s+/g, "");
  if (!/^[A-Za-z0-9\-_]+$/.test(str)) return null;
  var out = [], acc = 0, bits = 0;
  for (var i = 0; i < str.length; i++) {
    var v = B64.indexOf(str[i]);
    if (v < 0) return null;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); }
  }
  return out;
}



function $(id) { return document.getElementById(id); }

/* 返回 {ok:true, expiresAt} 或 {ok:false, reason:"format"|"expired"|"invalid", detail}
   reason 含义（登录失败时直接显示给用户看）：
   - "format"  格式错误：不是完整的 RT2 登录码（复制缺段、签名长度不对等）
   - "invalid" 签名验证不通过：格式完整但签名对不上本页公钥，
               最常见原因是管理端私钥与本页公钥不匹配
               （管理端换域名/换浏览器/重新设置会生成新私钥），
               其次是登录码内容被改动
   - "expired" 已过期：签名正确，但已超过登录码的到期时间
               （管理端生成后 30 分钟内必须首次登录；首次登录成功后本机可用 30 分钟，
               从登录时刻起算，不受登录码到期时间截断，刷新不延长） */
function verifyCode(raw) {
  var text = String(raw || "")
    .replace(/[。．]/g, ".")          /* 全角句号转半角 */
    .replace(/[　\s]+/g, "");        /* 去掉空格/换行/全角空格 */
  /* 粘贴内容里混有说明文字时，自动提取其中的登录码 */
  var found = text.match(/RT2\.[0-9a-zA-Z]+\.[a-z0-9]{6}\.[A-Za-z0-9\-_]+/);
  var code = found ? found[0] : text;
  var parts = code.split(".");
  if (parts.length !== 4 || parts[0] !== "RT2") {
    return { ok: false, reason: "format", detail: "不是以 RT2. 开头的四段登录码" };
  }
  if (!/^[0-9a-z]+$/i.test(parts[1])) {
    return { ok: false, reason: "format", detail: "到期时间段有非法字符" };
  }
  var expiresAt = parseInt(parts[1], 36);
  var nonce = parts[2];
  if (!isFinite(expiresAt) || expiresAt <= 0 || !/^[a-z0-9]{6}$/.test(nonce)) {
    return { ok: false, reason: "format", detail: "随机串不是 6 位小写字母数字" };
  }
  var sig = b64urlDecode(parts[3]);
  if (!sig || sig.length !== 64) {
    return { ok: false, reason: "format", detail: "签名长度不对，登录码可能没复制完整" };
  }
  /* 手机、电脑两把公钥任一把验签通过即可 */
  var msg = utf8("v2|" + expiresAt + "|" + nonce);
  var sigOk = PUBLIC_KEYS_B64.some(function (keyB64) {
    var pk = b64urlDecode(keyB64);
    return !!pk && pk.length === 32 && edVerify(pk, msg, sig);
  });
  if (!sigOk) {
    return { ok: false, reason: "invalid", expiresAt: expiresAt };
  }
  if (Date.now() >= expiresAt) return { ok: false, reason: "expired", expiresAt: expiresAt, code: code };
  return { ok: true, expiresAt: expiresAt, code: code };
}

function fmtDateTime(ts) {
  var d = new Date(ts);
  function p(n) { return (n < 10 ? "0" : "") + n; }
  return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + p(d.getHours()) + ":" + p(d.getMinutes());
}

/* 登录码只能使用一次：登录成功立刻登记为已用并绑定本机会话；
   退出登录只清会话、不清已用登记，同一登录码在本机不能再登录。
   注：登记存在本机浏览器里，没有服务器时无法得知其他手机是否用过同一码。 */
function codeHash(code) {
  return sha512Bytes(utf8("used|" + code)).map(function (b) {
    return (b < 16 ? "0" : "") + b.toString(16);
  }).join("");
}
function readUsedCodes() {
  try {
    var list = JSON.parse(localStorage.getItem(LS_USED) || "[]");
    if (!Array.isArray(list)) return [];
    var now = Date.now();
    return list.filter(function (item) {
      return item && typeof item.h === "string" && item.exp > now;
    });
  } catch (e) { return []; }
}
function isCodeUsed(code) {
  var h = codeHash(code);
  return readUsedCodes().some(function (item) { return item.h === h; });
}
function consumeCode(code, codeExpiresAt, sessionExpiresAt, loginAt) {
  var h = codeHash(code);
  var list = readUsedCodes().filter(function (item) { return item.h !== h; });
  list.push({ h: h, exp: Math.max(codeExpiresAt, sessionExpiresAt) });
  try {
    localStorage.setItem(LS_USED, JSON.stringify(list.slice(-50)));
    localStorage.setItem(LS_SESSION, JSON.stringify({
      code: code, expiresAt: sessionExpiresAt, loginAt: loginAt || Date.now()
    }));
    localStorage.removeItem(LS_CODE);
  } catch (e) {}
}
function clearSession() {
  try {
    localStorage.removeItem(LS_SESSION);
    localStorage.removeItem(LS_CODE);
  } catch (e) {}
}

var sessionExpiresAt = 0;
var expiryTimer = null;

function showLogin(message) {
  sessionExpiresAt = 0;
  if (expiryTimer) { clearInterval(expiryTimer); expiryTimer = null; }
  $("screen-app").classList.add("hidden");
  $("tabbar").classList.add("hidden");
  $("sheet-overlay").classList.add("hidden");
  $("cat-overlay").classList.add("hidden");
  $("name-overlay").classList.add("hidden");
  $("screen-login").classList.remove("hidden");
  $("login-err").textContent = message || "";
  var btn = $("btn-login");
  btn.disabled = false; btn.textContent = "登录";
}

var adsLoaded = false;
function loadAds() {
  /* 广告图等登录成功后再加载，不和登录页抢网络 */
  if (adsLoaded) return;
  adsLoaded = true;
  var imgs = document.querySelectorAll("img[data-src]");
  for (var i = 0; i < imgs.length; i++) {
    imgs[i].src = imgs[i].getAttribute("data-src");
    imgs[i].removeAttribute("data-src");
  }
}

function enterApp(expiresAt) {
  loadAds();
  sessionExpiresAt = expiresAt;
  $("screen-login").classList.add("hidden");
  $("screen-app").classList.remove("hidden");
  $("tabbar").classList.remove("hidden");
  $("login-err").textContent = "";
  updateToday();
  renderProfile();
  if (!demo) { demo = generateDemo(); }
  renderDemo();
  if (expiryTimer) clearInterval(expiryTimer);
  expiryTimer = setInterval(function () {
    if (Date.now() >= sessionExpiresAt) {
      clearSession();
      $("login-code").value = "";
      showLogin("登录已失效，已自动退出，请向管理员索取新的登录码。");
    }
  }, 1000);
  window.scrollTo(0, 0);
}

function updateToday() {
  var d = new Date();
  var week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
  $("today-label").textContent =
    "今日 · " + d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + week;
}

/* ---------- 登录 ---------- */
/* 密钥指纹：与管理端共用同一算法——公钥原始字节做 SHA-256，
   取前 8 位大写十六进制，格式 XXXX-XXXX（如 FA85-0D78）。
   管理端对其公钥用同一算法显示指纹，两边逐字相同即配套。 */
var SHA256_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
];
function sha256Bytes(input) {
  var h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  var msg = input.slice();
  var bitLen = input.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  /* 64 位大端长度（本页输入很短，高 32 位为 0） */
  msg.push(0, 0, 0, 0,
    (bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  var w = new Array(64);
  for (var block = 0; block < msg.length; block += 64) {
    var t;
    for (t = 0; t < 16; t++) {
      var j = block + t * 4;
      w[t] = ((msg[j] << 24) | (msg[j + 1] << 16) | (msg[j + 2] << 8) | msg[j + 3]) >>> 0;
    }
    for (t = 16; t < 64; t++) {
      var s0 = (rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)) >>> 0;
      var s1 = (rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)) >>> 0;
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (t = 0; t < 64; t++) {
      var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      var ch = ((e & f) ^ (~e & g)) >>> 0;
      var temp1 = (hh + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
      var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      var temp2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }
  var out = [];
  for (var i = 0; i < 8; i++) {
    out.push((h[i] >>> 24) & 255, (h[i] >>> 16) & 255, (h[i] >>> 8) & 255, h[i] & 255);
  }
  return out;
}
function keyFingerprint(keyB64) {
  var pk = b64urlDecode(keyB64);
  if (!pk || pk.length !== 32) return "—";
  var hash = sha256Bytes(pk), hex = "";
  for (var i = 0; i < 4; i++) {
    hex += (hash[i] < 16 ? "0" : "") + hash[i].toString(16).toUpperCase();
  }
  return hex.slice(0, 4) + "-" + hex.slice(4, 8);
}
/* 显示本页两把验证公钥的指纹（设置页 + 登录页），方便与管理端对比是否配套 */
(function () {
  var fpPhone = keyFingerprint(PUBLIC_KEYS_B64[0]);
  var fpComputer = keyFingerprint(PUBLIC_KEYS_B64[1]);
  if ($("fp-phone")) $("fp-phone").textContent = fpPhone;
  if ($("fp-computer")) $("fp-computer").textContent = fpComputer;
  var note = $("pubkey-note");
  if (note) {
    note.textContent = "本页密钥指纹（两把，手机和电脑管理端生成的登录码都能通过）：手机 " +
      fpPhone + "；电脑 " + fpComputer +
      "。管理端设置页显示的指纹与其中任意一把逐字相同，两边就配套。" +
      "本页验证公钥：手机 " + PUBLIC_KEYS_B64[0] + "；电脑 " + PUBLIC_KEYS_B64[1];
    note.style.wordBreak = "break-all";
  }
})();

$("form-login").addEventListener("submit", function (ev) {
  ev.preventDefault();
  var raw = $("login-code").value;
  if (!raw.trim()) { $("login-err").textContent = "请先粘贴登录码。"; return; }
  var btn = $("btn-login");
  btn.disabled = true; btn.textContent = "验证中…";
  $("login-err").textContent = "";
  setTimeout(function () {
    var res;
    try {
      res = verifyCode(raw);
    } catch (e) {
      btn.disabled = false; btn.textContent = "登录";
      $("login-err").textContent = "验证失败，请换 Safari 或 Chrome 打开这个链接再试。";
      return;
    }
    if (res.ok && isCodeUsed(res.code)) {
      btn.disabled = false; btn.textContent = "登录";
      $("login-err").textContent =
        "登录失败：这个登录码已经在本机使用过了，不能在本机再次登录，请向管理员索取新的登录码。";
    } else if (res.ok) {
      var loginAt = Date.now();
      /* 登录码到期时间只限制首次登录；登录成功后完整可用 30 分钟 */
      var sessionExpiry = loginAt + SESSION_LIMIT_MS;
      consumeCode(res.code, res.expiresAt, sessionExpiry, loginAt);
      $("login-code").value = "";
      enterApp(sessionExpiry);
    } else {
      btn.disabled = false; btn.textContent = "登录";
      $("login-err").textContent =
        res.reason === "expired" ?
          "登录失败：登录码已过期（到期时间 " + fmtDateTime(res.expiresAt) +
          "，生成后 30 分钟内必须首次登录，首次登录成功后可使用 30 分钟）。请向管理员索取新的登录码；也请确认手机时间是自动设置。" :
        res.reason === "invalid" ?
          "登录失败：签名验证不通过。登录码格式完整，但签名和本页两把公钥（手机、电脑）都对不上——" +
          "最常见原因是生成这个码的管理端私钥与本页两把公钥都不匹配（管理端换了域名、换了浏览器或重新设置过，都会生成新私钥），" +
          "也可能是登录码内容被改动。请核对页面下方显示的两把密钥指纹与管理端设置页的指纹是否有任意一把逐字相同，" +
          "都不一致就用手机或电脑上原来设置过的管理端重新生成登录码。" :
        "登录失败：登录码格式错误" + (res.detail ? "（" + res.detail + "）" : "") +
          "。请确认粘贴的是完整的登录码，不要漏掉开头或结尾。";
    }
  }, 30);
});

$("btn-paste").addEventListener("click", function () {
  var ta = $("login-code");
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(function (text) {
      if (text && text.trim()) {
        ta.value = text.trim();
        $("login-err").textContent = "";
      } else {
        ta.focus();
        $("login-err").textContent = "剪贴板是空的，请先复制登录码。";
      }
    }).catch(function () {
      ta.focus();
      $("login-err").textContent = "无法读取剪贴板，请长按输入框手动粘贴。";
    });
  } else {
    ta.focus();
    $("login-err").textContent = "请长按输入框手动粘贴登录码。";
  }
});

$("btn-logout").addEventListener("click", function () {
  clearSession();
  $("login-code").value = "";
  showLogin("");
});

/* ---------- 我的：头像上传与改名字（保存在本机浏览器，下次打开仍显示） ---------- */
var profile = { name: "keep运动", avatar: "" };
function loadProfile() {
  try {
    var saved = JSON.parse(localStorage.getItem(LS_PROFILE) || "null");
    if (saved && typeof saved === "object") {
      if (typeof saved.name === "string" && saved.name.trim()) profile.name = saved.name.trim().slice(0, 20);
      if (typeof saved.avatar === "string" && saved.avatar.indexOf("data:image/") === 0) {
        profile.avatar = saved.avatar;
      }
    }
  } catch (e) {}
}
function saveProfile() {
  try {
    localStorage.setItem(LS_PROFILE, JSON.stringify(profile));
    return true;
  } catch (e) { return false; }
}
function renderProfile() {
  document.querySelectorAll("[data-user-name]").forEach(function (el) {
    el.textContent = profile.name;
  });
  var img = $("avatar-img"), initial = $("avatar-initial");
  if (profile.avatar) {
    img.src = profile.avatar;
    img.classList.remove("hidden");
    initial.classList.add("hidden");
  } else {
    img.removeAttribute("src");
    img.classList.add("hidden");
    initial.classList.remove("hidden");
    initial.textContent = profile.name.charAt(0) || "跑";
  }
  $("btn-avatar").setAttribute("aria-label", "更换" + profile.name + "的头像");
  $("btn-name").setAttribute("aria-label", "修改名字，当前名字：" + profile.name);
}
function profileNote(text, isError) {
  var note = $("profile-note");
  note.textContent = text || "";
  note.classList.toggle("err-note", !!isError);
}

/* 点头像：从相册选或拍照（不写 capture，手机会自己给出两个选项） */
$("btn-avatar").addEventListener("click", function () {
  $("avatar-file").click();
});
$("avatar-file").addEventListener("change", function () {
  var file = this.files && this.files[0];
  this.value = ""; /* 清空，选同一张照片也能再次触发 */
  if (!file) return;
  if (file.type && file.type.indexOf("image/") !== 0) {
    profileNote("请选择一张图片作为头像。", true);
    return;
  }
  if (file.size > 30 * 1024 * 1024) {
    profileNote("这张照片太大了，请换一张小一点的。", true);
    return;
  }
  profileNote("正在处理照片…", false);
  compressAvatar(file).then(function (dataUrl) {
    var previous = profile.avatar;
    profile.avatar = dataUrl;
    if (!saveProfile()) {
      profile.avatar = previous;
      renderProfile();
      profileNote("头像没能保存下来，本机存储空间可能不足，请清理后再试。", true);
      return;
    }
    renderProfile();
    profileNote("头像已更新，下次打开仍然显示。", false);
  }).catch(function () {
    profileNote("这张照片读不出来，请换一张再试。", true);
  });
});

/* 中心裁剪成正方形（显示时圆形），缩到 256×256 并压成 JPEG，避免页面变卡 */
function compressAvatar(file) {
  return loadAvatarBitmap(file).then(function (bmp) {
    var size = 256;
    var side = Math.min(bmp.width, bmp.height);
    if (!side) throw new Error("empty image");
    var sx = (bmp.width - side) / 2, sy = (bmp.height - side) / 2;
    var canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; /* 透明底图片转 JPEG 时不发黑 */
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(bmp.source, sx, sy, side, side, 0, 0, size, size);
    if (bmp.close) bmp.close();
    return canvas.toDataURL("image/jpeg", 0.82);
  });
}
function loadAvatarBitmap(file) {
  if (window.createImageBitmap) {
    return createImageBitmap(file, { imageOrientation: "from-image" })
      .then(function (bmp) {
        return { source: bmp, width: bmp.width, height: bmp.height,
                 close: function () { if (bmp.close) bmp.close(); } };
      })
      .catch(function () { return loadAvatarImage(file); });
  }
  return loadAvatarImage(file);
}
function loadAvatarImage(file) {
  return new Promise(function (resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight,
                close: function () { URL.revokeObjectURL(url); } });
    };
    img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("load failed")); };
    img.src = url;
  });
}

/* 点名字：打开修改框，保存后全站名字同步更新并保存在本机 */
function openNameSheet() {
  $("name-input").value = profile.name;
  $("name-err").textContent = "";
  $("name-overlay").classList.remove("hidden");
  setTimeout(function () {
    var input = $("name-input");
    input.focus();
    input.select();
  }, 60);
}
function closeNameSheet() { $("name-overlay").classList.add("hidden"); }
$("btn-name").addEventListener("click", openNameSheet);
$("name-close").addEventListener("click", closeNameSheet);
$("btn-name-cancel").addEventListener("click", closeNameSheet);
$("name-overlay").addEventListener("click", function (ev) {
  if (ev.target === this) closeNameSheet();
});
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Escape" && !$("name-overlay").classList.contains("hidden")) closeNameSheet();
});
$("form-name").addEventListener("submit", function (ev) {
  ev.preventDefault();
  var name = $("name-input").value.trim().replace(/\s+/g, " ").slice(0, 20);
  if (!name) {
    $("name-err").textContent = "名字不能为空，请输入名字。";
    $("name-input").focus();
    return;
  }
  var previous = profile.name;
  profile.name = name;
  if (!saveProfile()) {
    profile.name = previous;
    $("name-err").textContent = "名字没能保存下来，本机存储空间可能不足，请清理后再试。";
    return;
  }
  renderProfile();
  closeNameSheet();
  profileNote("名字已改为「" + name + "」，下次打开仍然显示。", false);
});
loadProfile();
renderProfile();

/* ---------- 底部导航 ---------- */
var tabBtns = document.querySelectorAll("#tabbar button[data-tab]");
tabBtns.forEach(function (btn) {
  btn.addEventListener("click", function () {
    var tab = btn.getAttribute("data-tab");
    tabBtns.forEach(function (b) {
      b.setAttribute("aria-current", b === btn ? "true" : "false");
    });
    ["home", "records", "analysis", "mine"].forEach(function (key) {
      $("page-" + key).classList.toggle("hidden", key !== tab);
    });
    if (tab === "home") updateToday();
    window.scrollTo(0, 0);
  });
});

/* ---------- 随机演示跑步数据（第一版的样子，区域带“演示数据”标注） ---------- */
/* 设置（我的页最下面）：页面风格/布局、图表类型、公里数。默认每日至少 5 公里、每周休息 2 天 */
var settings = {
  theme: "system", layout: "comfortable", chart: "pie",
  dailyKm: 5, weeklyKm: 25, monthlyKm: 100, restDays: 2
};
var CHART_NAMES = {
  pie: "饼状图", donut: "环形图", bar: "柱状图", hbar: "条形图",
  line: "折线图", area: "面积图", radar: "雷达图", rose: "玫瑰图"
};
var RUN_TYPES = [
  { name: "轻松跑", color: "#30d158", weight: 35, factor: [1, 1.15], pace: [360, 420], hr: [135, 152] },
  { name: "节奏跑", color: "#ff5a00", weight: 25, factor: [1.05, 1.25], pace: [320, 360], hr: [152, 168] },
  { name: "长距离跑", color: "#0a84ff", weight: 15, factor: [1.2, 1.45], pace: [350, 410], hr: [140, 158] },
  { name: "间歇跑", color: "#ff375f", weight: 10, factor: [1, 1.1], pace: [300, 340], hr: [160, 178] },
  { name: "恢复跑", color: "#bf5af2", weight: 15, factor: [1, 1.08], pace: [390, 450], hr: [125, 142] }
];
function rand(min, max) { return min + Math.random() * (max - min); }
function pickType() {
  var total = RUN_TYPES.reduce(function (a, t) { return a + t.weight; }, 0);
  var r = Math.random() * total;
  for (var i = 0; i < RUN_TYPES.length; i++) {
    r -= RUN_TYPES[i].weight;
    if (r <= 0) return RUN_TYPES[i];
  }
  return RUN_TYPES[0];
}
function mondayStart(ts) {
  var d = new Date(ts);
  var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.getTime();
}
/* 近 365 天演示数据：每个自然周休息 settings.restDays 天（默认 2 天），
   跑步日至少 settings.dailyKm 公里（默认 5 公里），公里数不冲太高；今天一定是跑步日 */
function generateDemo() {
  var now = new Date(), dayMs = 86400000;
  var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var dates = [];
  for (var i = 364; i >= 0; i--) dates.push(todayStart - i * dayMs);
  var restSet = {}, seenWeek = {};
  dates.forEach(function (ts) {
    var ws = mondayStart(ts);
    if (seenWeek[ws]) return;
    seenWeek[ws] = true;
    var weekdays = [0, 1, 2, 3, 4, 5, 6];
    for (var k = weekdays.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var tmp = weekdays[k]; weekdays[k] = weekdays[j]; weekdays[j] = tmp;
    }
    var picked = [];
    weekdays.forEach(function (wd) {
      if (picked.length >= settings.restDays) return;
      if (ws + wd * dayMs === todayStart) return;
      if (picked.some(function (x) { return Math.abs(x - wd) === 1; })) return;
      picked.push(wd);
    });
    weekdays.forEach(function (wd) {
      if (picked.length >= settings.restDays) return;
      if (ws + wd * dayMs === todayStart) return;
      if (picked.indexOf(wd) < 0) picked.push(wd);
    });
    picked.forEach(function (wd) { restSet[ws + wd * dayMs] = true; });
  });
  var runs = [];
  dates.forEach(function (ts) {
    if (restSet[ts]) return;
    var type = pickType();
    var km = Math.max(settings.dailyKm,
      Math.round(settings.dailyKm * rand(type.factor[0], type.factor[1]) * 100) / 100);
    var pace = rand(type.pace[0], type.pace[1]);
    runs.push({
      ts: ts,
      type: type.name, color: type.color,
      km: km,
      dur: Math.round(km * pace),
      pace: Math.round(pace),
      cal: Math.round(km * rand(58, 72)),
      hr: Math.round(rand(type.hr[0], type.hr[1])),
      steps: Math.round(rand(165, 185) * (km * pace / 60)),
      seed: Math.floor(Math.random() * 4294967295)
    });
  });
  runs.sort(function (a, b) { return b.ts - a.ts; });
  return { runs: runs, diet: generateDiet() };
}
function generateDiet() {
  var meals = {
    breakfast: Math.round(rand(420, 560)),
    lunch: Math.round(rand(650, 820)),
    dinner: Math.round(rand(580, 760)),
    snack: Math.round(rand(120, 260))
  };
  var dietTotal = meals.breakfast + meals.lunch + meals.dinner + meals.snack;
  var proteinKcal = dietTotal * rand(0.18, 0.22);
  var carbsKcal = dietTotal * rand(0.48, 0.54);
  var diet = {
    meals: meals,
    total: dietTotal,
    target: 2200,
    protein: Math.round(proteinKcal / 4),
    carbs: Math.round(carbsKcal / 4),
    fat: Math.round(Math.max(0, dietTotal - proteinKcal - carbsKcal) / 9),
    water: Math.round(rand(1600, 2400) / 50) * 50
  };
  return diet;
}
var demo = null;

function fmtNum(n) { return Math.round(n).toLocaleString("zh-CN"); }
function fmtPace(sec) {
  if (!sec || !isFinite(sec)) return "--'--\"";
  var m = Math.floor(sec / 60), s = Math.round(sec % 60);
  if (s === 60) { m++; s = 0; }
  return m + "'" + (s < 10 ? "0" : "") + s + "\"";
}
function fmtDur(sec) {
  var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  function p(n) { return (n < 10 ? "0" : "") + n; }
  return h > 0 ? h + ":" + p(m) + ":" + p(s) : m + ":" + p(s);
}
function startOfDay(ts) {
  var d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function fmtRunDate(ts) {
  var d = new Date(ts);
  var diff = Math.round((startOfDay(Date.now()) - startOfDay(ts)) / 86400000);
  var week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
  var base = d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + week;
  if (diff === 0) return "今天 · " + base;
  if (diff === 1) return "昨天 · " + base;
  return base;
}
function runRow(r, idx) {
  return '<button type="button" class="run-row" data-run-idx="' + idx + '" aria-label="查看' +
    fmtRunDate(r.ts) + r.type + '详情"><span class="run-dot" style="background:' + r.color + '"></span>' +
    '<span class="run-main"><span class="rt">' + r.type + '</span>' +
    '<span class="rs" style="display:block">' + fmtRunDate(r.ts) + ' · 时长 ' + fmtDur(r.dur) +
    ' · 配速 ' + fmtPace(r.pace) + '/公里</span></span>' +
    '<span class="run-dist"><span class="rv">' + r.km.toFixed(2) + '</span>' +
    '<span class="ru" style="display:block">公里</span></span></button>';
}
function wireRunRows(container) {
  container.querySelectorAll("[data-run-idx]").forEach(function (el) {
    el.addEventListener("click", function () {
      openDetail(demo.runs[Number(el.getAttribute("data-run-idx"))]);
    });
  });
}

function ringSvg(pct, color) {
  var r = 40, c = 2 * Math.PI * r;
  var filled = Math.min(1, Math.max(0, pct)) * c;
  return '<svg viewBox="0 0 96 96" role="img" aria-label="完成率 ' + Math.round(pct * 100) + '%">' +
    '<circle cx="48" cy="48" r="' + r + '" fill="none" stroke="var(--card2)" stroke-width="10"/>' +
    '<circle cx="48" cy="48" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" ' +
    'stroke-linecap="round" stroke-dasharray="' + filled.toFixed(1) + ' ' + c.toFixed(1) + '" ' +
    'transform="rotate(-90 48 48)"/>' +
    '<text x="48" y="54" text-anchor="middle" font-size="19" font-weight="700" fill="var(--text)">' +
    Math.round(pct * 100) + '%</text></svg>';
}

function renderDemo() {
  if (!demo) return;
  var runs = demo.runs, now = Date.now(), dayMs = 86400000;
  var todayStart = startOfDay(now);
  var today = runs.filter(function (r) { return startOfDay(r.ts) === todayStart; })[0] ||
    { km: 0, steps: 0, dur: 0, pace: 0, cal: 0 };
  $("demo-today-km").textContent = today.km.toFixed(2);
  $("demo-today-steps").textContent = fmtNum(today.steps);
  $("demo-today-sub").textContent = today.km > 0
    ? "时长 " + fmtDur(today.dur) + " · 配速 " + fmtPace(today.pace) +
      "/公里 · 卡路里 " + today.cal + " 千卡"
    : "今日还没有跑步记录";
  var weekStart = mondayStart(todayStart);
  var week = runs.filter(function (r) { return startOfDay(r.ts) >= weekStart; });
  var weekKm = week.reduce(function (a, r) { return a + r.km; }, 0);
  $("demo-week-km").textContent = weekKm.toFixed(1);
  $("demo-week-count").textContent = week.length;
  var elapsedThisWeek = Math.round((todayStart - weekStart) / dayMs) + 1;
  $("demo-rest").textContent = Math.max(0, elapsedThisWeek - week.length);
  var totalKm = runs.reduce(function (a, r) { return a + r.km; }, 0);
  var totalDur = runs.reduce(function (a, r) { return a + r.dur; }, 0);
  var totalSteps = runs.reduce(function (a, r) { return a + r.steps; }, 0);
  $("demo-total-km").textContent = totalKm.toFixed(1);
  $("demo-avg-km").textContent = (totalKm / Math.max(1, runs.length)).toFixed(2);
  $("demo-avg-steps").textContent = fmtNum(totalSteps / 365);
  $("demo-avg-pace").textContent = fmtPace(totalDur / totalKm);

  var nowDate = new Date();
  var monthKm = runs.filter(function (r) {
    var d = new Date(r.ts);
    return d.getFullYear() === nowDate.getFullYear() && d.getMonth() === nowDate.getMonth();
  }).reduce(function (a, r) { return a + r.km; }, 0);
  function goalText(v) { return (Math.round(v * 10) / 10).toString(); }
  $("goal-rings").innerHTML =
    '<div class="ring-item">' + ringSvg(today.km / settings.dailyKm, "#30d158") +
      '<p class="rl">今日目标</p><p class="rv2">' + today.km.toFixed(1) + ' / ' + goalText(settings.dailyKm) + ' 公里</p></div>' +
    '<div class="ring-item">' + ringSvg(weekKm / settings.weeklyKm, "#ff5a00") +
      '<p class="rl">每周目标</p><p class="rv2">' + weekKm.toFixed(1) + ' / ' + goalText(settings.weeklyKm) + ' 公里</p></div>' +
    '<div class="ring-item">' + ringSvg(monthKm / settings.monthlyKm, "#0a84ff") +
      '<p class="rl">每月目标</p><p class="rv2">' + monthKm.toFixed(1) + ' / ' + goalText(settings.monthlyKm) + ' 公里</p></div>';

  if (!demo.diet) demo.diet = generateDiet();
  {
    var diet = demo.diet;
    $("diet-total").textContent = fmtNum(diet.total);
    $("diet-note").textContent = "今日摄入 · 目标 " + fmtNum(diet.target) + " 千卡 · " +
      (diet.total > diet.target
        ? "已超出 " + fmtNum(diet.total - diet.target) + " 千卡"
        : "还差 " + fmtNum(diet.target - diet.total) + " 千卡");
    $("diet-bar-fill").style.width = Math.min(100, diet.total / diet.target * 100).toFixed(1) + "%";
    $("diet-protein").textContent = diet.protein;
    $("diet-carbs").textContent = diet.carbs;
    $("diet-fat").textContent = diet.fat;
    $("diet-water").textContent = fmtNum(diet.water);
    $("diet-breakfast").textContent = fmtNum(diet.meals.breakfast);
    $("diet-lunch").textContent = fmtNum(diet.meals.lunch);
    $("diet-dinner").textContent = fmtNum(diet.meals.dinner);
    $("diet-snack").textContent = fmtNum(diet.meals.snack);
  }

  $("demo-recent").innerHTML = runs.length ? runs.slice(0, 3).map(function (r) {
    return runRow(r, runs.indexOf(r));
  }).join("") : '<p class="empty-note">还没有跑步记录，可在「我的 · 管理」里重新生成演示数据</p>';
  wireRunRows($("demo-recent"));
  renderRecords(currentRecordRange, true);
  renderAnalysis(currentAnalysisRange);
  renderTypeChart();
  renderFood();
  renderHistoryMgmt();
}


/* ---------- 饮食记录（记录页）：米饭/面条/沙拉/蔬菜，+1，按日期保存在本机 ---------- */
var FOOD_CATS = [
  { key: "rice", name: "米饭" }, { key: "noodle", name: "面条" },
  { key: "salad", name: "沙拉" }, { key: "veg", name: "蔬菜" }
];
var LS_DIET_LOG = "rt.first.dietLog";       /* {dates:{日期:{manual:{},random:{}}}} */
var LS_DIET_RANDOM = "rt.first.dietRandomOn";
function foodDateKey(ts) {
  var d = new Date(ts);
  function p(n) { return (n < 10 ? "0" : "") + n; }
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
function fmtFoodDate(key) {
  var parts = key.split("-");
  var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  var week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
  var today = foodDateKey(Date.now());
  var yesterday = foodDateKey(Date.now() - 86400000);
  var base = Number(parts[0]) + "年" + Number(parts[1]) + "月" + Number(parts[2]) + "日 " + week;
  if (key === today) return "今天 · " + base;
  if (key === yesterday) return "昨天 · " + base;
  return base;
}
function emptyFoodCounts() { return { rice: 0, noodle: 0, salad: 0, veg: 0 }; }
function loadDietLog() {
  try {
    var log = JSON.parse(localStorage.getItem(LS_DIET_LOG) || "null");
    if (log && typeof log === "object" && log.dates && typeof log.dates === "object") return log;
  } catch (e) {}
  return { dates: {}, suppressedRandomDate: "" };
}
function saveDietLog(log) {
  try { localStorage.setItem(LS_DIET_LOG, JSON.stringify(log)); } catch (e) {}
}
function dietRandomOn() {
  try { return localStorage.getItem(LS_DIET_RANDOM) === "1"; } catch (e) { return false; }
}
function dietEntry(log, key, create) {
  var entry = log.dates[key];
  if (!entry && create) {
    entry = { manual: emptyFoodCounts(), random: null };
    log.dates[key] = entry;
  }
  if (entry && !entry.manual) entry.manual = emptyFoodCounts();
  return entry || null;
}
/* 每日随机演示份数：由日期确定，同一天开关来回切换结果不变 */
function randomFoodForDate(key) {
  var seed = 0;
  for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  return {
    rice: Math.floor(rnd() * 4),          /* 0-3 */
    noodle: Math.floor(rnd() * 3),        /* 0-2 */
    salad: Math.floor(rnd() * 3),         /* 0-2 */
    veg: 1 + Math.floor(rnd() * 3)        /* 1-3 */
  };
}
function ensureFoodRandomToday() {
  if (!dietRandomOn()) return;
  var log = loadDietLog(), today = foodDateKey(Date.now());
  if (log.suppressedRandomDate === today) return;
  var entry = dietEntry(log, today, true);
  if (!entry.random) {
    entry.random = randomFoodForDate(today);
    saveDietLog(log);
  }
}
/* 某日显示份数 = 手动 +（随机开关开着时的随机演示份数） */
function foodCountsFor(log, key) {
  var entry = dietEntry(log, key, false);
  var counts = emptyFoodCounts(), manualTotal = 0, randomTotal = 0;
  if (entry) {
    FOOD_CATS.forEach(function (cat) {
      var m = Number(entry.manual[cat.key]) || 0;
      var r = (dietRandomOn() && entry.random) ? (Number(entry.random[cat.key]) || 0) : 0;
      counts[cat.key] = m + r;
      manualTotal += m;
      randomTotal += r;
    });
  }
  return { counts: counts, manualTotal: manualTotal, randomTotal: randomTotal,
           total: manualTotal + randomTotal };
}
function foodDetailText(counts) {
  return FOOD_CATS.map(function (cat) {
    return cat.name + " " + counts[cat.key] + " 份";
  }).join(" · ");
}
function renderFood() {
  ensureFoodRandomToday();
  var log = loadDietLog(), today = foodDateKey(Date.now());
  var todayFood = foodCountsFor(log, today);
  FOOD_CATS.forEach(function (cat) {
    $("food-count-" + cat.key).textContent = todayFood.counts[cat.key];
  });
  $("food-total").textContent = todayFood.total;
  $("food-note").textContent = dietRandomOn()
    ? "每日随机生成已开启：今日含随机演示 " + todayFood.randomTotal + " 份，手动点「+1」另记 " +
      todayFood.manualTotal + " 份。每天自动从 0 开始，按日期保存。"
    : "点「+1」记一份，每天自动从 0 开始，按日期保存。每日随机生成已关闭，只显示手动记录。";
  var keys = Object.keys(log.dates).sort().reverse().filter(function (key) {
    return foodCountsFor(log, key).total > 0;
  });
  $("food-history").innerHTML = keys.length ? keys.map(function (key) {
    var f = foodCountsFor(log, key);
    return '<div class="food-hist-row"><p class="fh-date">' + fmtFoodDate(key) +
      ' · 合计 ' + f.total + ' 份</p><p class="fh-detail">' + foodDetailText(f.counts) +
      (f.randomTotal ? "（含随机演示 " + f.randomTotal + " 份）" : "") + "</p></div>";
  }).join("") : '<p class="empty-note">还没有饮食记录，点上面的「+1」记今日吃了什么</p>';
  var sw = $("switch-food-random");
  sw.setAttribute("aria-checked", dietRandomOn() ? "true" : "false");
  $("food-random-note").textContent = dietRandomOn()
    ? "已开启：每天自动随机生成演示份数，手动「+1」会加在上面。"
    : "已关闭：饮食记录只保留手动点「+1」的数据。";
}
document.querySelectorAll("[data-food]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    var log = loadDietLog(), today = foodDateKey(Date.now());
    var entry = dietEntry(log, today, true);
    var key = btn.getAttribute("data-food");
    entry.manual[key] = (Number(entry.manual[key]) || 0) + 1;
    saveDietLog(log);
    renderFood();
    renderHistoryMgmt();
  });
});
$("switch-food-random").addEventListener("click", function () {
  var next = !dietRandomOn();
  try { localStorage.setItem(LS_DIET_RANDOM, next ? "1" : "0"); } catch (e) {}
  if (next) {
    /* 手动重新开启时，解除今日“已清空不生成”的抑制 */
    var log = loadDietLog();
    if (log.suppressedRandomDate === foodDateKey(Date.now())) {
      log.suppressedRandomDate = "";
      saveDietLog(log);
    }
  }
  renderFood();
  renderHistoryMgmt();
});

/* ---------- 管理：历史记录管理（查看 / 删除 / 一键清空） ---------- */
var histRunShown = 20;
function renderHistoryMgmt() {
  var runs = demo ? demo.runs : [];
  var log = loadDietLog();
  var foodKeys = Object.keys(log.dates).sort().reverse().filter(function (key) {
    return foodCountsFor(log, key).total > 0;
  });
  $("hist-summary").textContent = "跑步记录 " + runs.length + " 条 · 饮食记录 " +
    foodKeys.length + " 天。删除后立即生效；一键清空需点两次确认。";
  var shownRuns = runs.slice(0, histRunShown);
  $("hist-runs").innerHTML = shownRuns.length ? shownRuns.map(function (r, i) {
    return '<div class="hist-row"><div class="hist-main"><p class="ht">' + r.type + " · " +
      r.km.toFixed(2) + ' 公里</p><p class="hs">' + fmtRunDate(r.ts) + " · 时长 " +
      fmtDur(r.dur) + " · 配速 " + fmtPace(r.pace) + '/公里</p></div>' +
      '<button type="button" class="hist-del" data-del-run="' + i + '" aria-label="删除' +
      fmtRunDate(r.ts) + r.type + '记录">删除</button></div>';
  }).join("") : '<p class="empty-note">没有跑步记录</p>';
  $("btn-hist-more").classList.toggle("hidden", runs.length <= histRunShown);
  $("hist-runs").querySelectorAll("[data-del-run]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var idx = Number(btn.getAttribute("data-del-run"));
      var removed = demo.runs.splice(idx, 1)[0];
      selectedType = null;
      renderDemo();
      $("hist-note").textContent = removed
        ? "已删除 " + fmtRunDate(removed.ts) + " 的" + removed.type + "记录。"
        : "";
    });
  });
  $("hist-food").innerHTML = foodKeys.length ? foodKeys.map(function (key) {
    var f = foodCountsFor(log, key);
    return '<div class="hist-row"><div class="hist-main"><p class="ht">' + fmtFoodDate(key) +
      " · 合计 " + f.total + ' 份</p><p class="hs">' + foodDetailText(f.counts) +
      (f.randomTotal ? "（含随机演示 " + f.randomTotal + " 份）" : "") + '</p></div>' +
      '<button type="button" class="hist-del" data-del-food="' + key + '" aria-label="删除' +
      fmtFoodDate(key) + '饮食记录">删除</button></div>';
  }).join("") : '<p class="empty-note">没有饮食记录</p>';
  $("hist-food").querySelectorAll("[data-del-food]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-del-food");
      var log2 = loadDietLog();
      delete log2.dates[key];
      if (key === foodDateKey(Date.now())) log2.suppressedRandomDate = key;
      saveDietLog(log2);
      renderFood();
      renderHistoryMgmt();
      $("hist-note").textContent = "已删除 " + fmtFoodDate(key) + " 的饮食记录。";
    });
  });
}
$("btn-hist-more").addEventListener("click", function () {
  histRunShown += 30;
  renderHistoryMgmt();
});
function wireClearButton(id, label, action) {
  var btn = $(id), armed = false, timer = null;
  btn.addEventListener("click", function () {
    if (!armed) {
      armed = true;
      btn.classList.add("armed");
      btn.textContent = "确认" + label + "？再点一次";
      timer = setTimeout(function () {
        armed = false;
        btn.classList.remove("armed");
        btn.textContent = label;
      }, 4000);
      return;
    }
    clearTimeout(timer);
    armed = false;
    btn.classList.remove("armed");
    btn.textContent = label;
    action();
  });
}
function clearAllFood() {
  var log = loadDietLog();
  log.dates = {};
  log.suppressedRandomDate = foodDateKey(Date.now());
  saveDietLog(log);
}
wireClearButton("btn-clear-runs", "一键清空跑步记录", function () {
  if (demo) demo.runs = [];
  selectedType = null;
  renderDemo();
  $("hist-note").textContent = "跑步记录已清空。想恢复演示数据，点下面的「随机生成演示数据」。";
});
wireClearButton("btn-clear-food", "一键清空饮食记录", function () {
  clearAllFood();
  renderFood();
  renderHistoryMgmt();
  $("hist-note").textContent = "饮食记录已清空，今日从 0 份重新开始。";
});
wireClearButton("btn-clear-all", "一键清空全部历史记录", function () {
  if (demo) demo.runs = [];
  selectedType = null;
  clearAllFood();
  renderDemo();
  $("hist-note").textContent = "全部历史记录已清空。";
});

/* ---------- 记录 ---------- */
var currentRecordRange = "all";
var recordShown = 30;
function filteredRuns(range) {
  var todayStart = startOfDay(Date.now()), dayMs = 86400000;
  return demo.runs.filter(function (r) {
    if (range === "week") return todayStart - startOfDay(r.ts) < 7 * dayMs;
    if (range === "month") return todayStart - startOfDay(r.ts) < 30 * dayMs;
    return true;
  });
}
function renderRecords(range, keepShown) {
  currentRecordRange = range;
  if (!keepShown) recordShown = 30;
  if (!demo) return;
  var list = filteredRuns(range);
  var shown = list.slice(0, recordShown);
  $("records-list").innerHTML = shown.length ? shown.map(function (r) {
    return runRow(r, demo.runs.indexOf(r));
  }).join("") : '<p style="text-align:center;color:var(--dim);padding:22px 0;margin:0">该时间段没有跑步记录</p>';
  wireRunRows($("records-list"));
  $("btn-more").classList.toggle("hidden", list.length <= recordShown);
}
$("btn-more").addEventListener("click", function () {
  recordShown += 30;
  renderRecords(currentRecordRange, true);
});

/* ---------- 分析：柱状图 ---------- */
var currentAnalysisRange = "week";
function renderAnalysis(range) {
  currentAnalysisRange = range;
  if (!demo) return;
  var buckets, daysBack;
  if (range === "day") { buckets = 14; daysBack = 14; }
  else if (range === "week") { buckets = 7; daysBack = 7; }
  else if (range === "month") { buckets = 10; daysBack = 30; }
  else if (range === "half") { buckets = 12; daysBack = 182; }
  else { buckets = 12; daysBack = 365; }
  var todayStart = startOfDay(Date.now());
  var start = todayStart - (daysBack - 1) * 86400000;
  var span = daysBack * 86400000;
  var sums = new Array(buckets).fill(0);
  var inRange = demo.runs.filter(function (r) { return startOfDay(r.ts) >= start; });
  inRange.forEach(function (r) {
    var idx = Math.min(buckets - 1, Math.floor((startOfDay(r.ts) - start) / span * buckets));
    sums[idx] += r.km;
  });
  var max = Math.max.apply(null, sums.concat([1]));
  $("analysis-bars").innerHTML = sums.map(function (v) {
    return '<div class="cb" style="height:' + Math.max(2, Math.round(v / max * 100)) + '%" title="' +
      v.toFixed(1) + ' 公里"></div>';
  }).join("");
  var labels = sums.map(function (_, i) {
    var d = new Date(start + span * (i + 0.5) / buckets);
    if (range === "week") return ["周日","周一","周二","周三","周四","周五","周六"][d.getDay()].slice(1);
    if (range === "day" || range === "month") return (d.getMonth() + 1) + "/" + d.getDate();
    return (d.getMonth() + 1) + "月";
  });
  $("analysis-labels").innerHTML = labels.map(function (l) { return "<span>" + l + "</span>"; }).join("");
  var totalKm = inRange.reduce(function (a, r) { return a + r.km; }, 0);
  var totalDur = inRange.reduce(function (a, r) { return a + r.dur; }, 0);
  $("an-total-km").textContent = totalKm.toFixed(1);
  $("an-avg-pace").textContent = totalKm > 0 ? fmtPace(totalDur / totalKm) : "--";
  $("an-avg-hr").textContent = inRange.length ?
    Math.round(inRange.reduce(function (a, r) { return a + r.hr; }, 0) / inRange.length) : "--";
  $("analysis-range-label").textContent =
    range === "day" ? "最近 14 天" : range === "week" ? "最近一周" :
    range === "month" ? "最近一个月" : range === "half" ? "最近 6 个月" : "最近一年";
}

/* ---------- 分析：跑步类型占比（八种图，设置里选；点一类看近30天每天多少） ---------- */
var selectedType = null;
function renderTypeChart() {
  if (!demo) return;
  var slices = RUN_TYPES.map(function (t) {
    var km = demo.runs.filter(function (r) { return r.type === t.name; })
      .reduce(function (a, r) { return a + r.km; }, 0);
    return { label: t.name, color: t.color, value: km };
  }).filter(function (x) { return x.value > 0; });
  if (!slices.length) {
    $("chart-type-name").textContent = CHART_NAMES[settings.chart] || "饼状图";
    $("type-chart-wrap").className = "type-stack";
    $("pie-legend").className = "pie-legend legend-grid";
    $("type-chart").innerHTML = '<p class="empty-note">还没有跑步记录</p>';
    $("pie-legend").innerHTML = "";
    return;
  }
  var total = slices.reduce(function (a, x) { return a + x.value; }, 0) || 1;
  var max = Math.max.apply(null, slices.map(function (x) { return x.value; }).concat([1]));
  var chart = settings.chart;
  var round = chart === "pie" || chart === "donut" || chart === "rose";
  $("chart-type-name").textContent = CHART_NAMES[chart] || "饼状图";
  $("type-chart-wrap").className = round ? "pie-wrap" : "type-stack";
  $("pie-legend").className = round ? "pie-legend" : "pie-legend legend-grid";
  function dim(x) { return selectedType && selectedType !== x.label ? 0.35 : 1; }
  function pct(x) { return Math.round(x.value / total * 100); }
  var html = "";
  if (round) {
    var cx = 90, cy = 90, angle = -Math.PI / 2;
    function polar(r, a) {
      return (cx + r * Math.cos(a)).toFixed(2) + " " + (cy + r * Math.sin(a)).toFixed(2);
    }
    function sector(r0, r1, a0, a1) {
      var large = (a1 - a0) > Math.PI ? 1 : 0;
      if (r0 === 0) {
        return "M " + cx + " " + cy + " L " + polar(r1, a0) +
          " A " + r1 + " " + r1 + " 0 " + large + " 1 " + polar(r1, a1) + " Z";
      }
      return "M " + polar(r1, a0) + " A " + r1 + " " + r1 + " 0 " + large + " 1 " + polar(r1, a1) +
        " L " + polar(r0, a1) + " A " + r0 + " " + r0 + " 0 " + large + " 0 " + polar(r0, a0) + " Z";
    }
    html = '<svg viewBox="0 0 180 180" role="img" aria-label="跑步类型占比' + CHART_NAMES[chart] + '">' +
      slices.map(function (x) {
        var a0, a1, d;
        if (chart === "rose") {
          var step = Math.PI * 2 / slices.length;
          a0 = angle; a1 = angle + step; angle = a1;
          d = sector(16, 34 + 44 * Math.sqrt(x.value / max), a0 + 0.02, a1 - 0.02);
        } else {
          a0 = angle; angle += x.value / total * Math.PI * 2; a1 = angle;
          d = sector(chart === "donut" ? 46 : 0, 78, a0, a1);
        }
        return '<path d="' + d + '" fill="' + x.color + '" opacity="' + dim(x) +
          '" data-cat="' + x.label + '" style="stroke:var(--card);stroke-width:2;cursor:pointer">' +
          "<title>" + x.label + " " + pct(x) + "%，点按看每天多少</title></path>";
      }).join("") + "</svg>";
  } else if (chart === "bar") {
    html = '<div class="vbars">' + slices.map(function (x) {
      return '<button type="button" class="vbar-col" data-cat="' + x.label +
        '" aria-label="查看' + x.label + '近30天每天距离"><span class="vv">' + pct(x) + '%</span>' +
        '<span class="vtrack"><span class="vfill" style="height:' +
        Math.max(4, Math.round(x.value / max * 100)) + "%;background:" + x.color +
        ";opacity:" + dim(x) + '"></span></span><span class="vn">' + x.label + "</span></button>";
    }).join("") + "</div>";
  } else if (chart === "hbar") {
    html = slices.map(function (x) {
      return '<button type="button" class="hbar-row" data-cat="' + x.label +
        '" aria-label="查看' + x.label + '近30天每天距离"><span class="hn">' + x.label + "</span>" +
        '<span class="htrack"><span class="hfill" style="width:' +
        Math.max(3, Math.round(x.value / max * 100)) + "%;background:" + x.color +
        ";opacity:" + dim(x) + '"></span></span><span class="hp">' + pct(x) + "%</span></button>";
    }).join("");
  } else if (chart === "line" || chart === "area") {
    var pts = slices.map(function (x, i) {
      return { x: 36 + i * 67, y: 150 - x.value / max * 118, s: x };
    });
    var line = pts.map(function (pt) { return pt.x + "," + pt.y.toFixed(1); }).join(" ");
    html = '<svg viewBox="0 0 340 186" role="img" aria-label="跑步类型占比' + CHART_NAMES[chart] + '">' +
      '<line x1="20" y1="150" x2="324" y2="150" style="stroke:var(--line)" stroke-width="1"/>' +
      (chart === "area"
        ? '<polygon points="' + line + ' 304,150 36,150" fill="var(--primary)" opacity="0.16"/>'
        : "") +
      '<polyline points="' + line + '" fill="none" stroke="var(--primary)" stroke-width="3" ' +
      'stroke-linejoin="round" stroke-linecap="round"/>' +
      pts.map(function (pt) {
        return '<text x="' + pt.x + '" y="' + (pt.y - 14).toFixed(1) +
          '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">' +
          pct(pt.s) + "%</text>" +
          '<circle cx="' + pt.x + '" cy="' + pt.y.toFixed(1) + '" r="6" fill="' + pt.s.color +
          '" opacity="' + dim(pt.s) + '"/>' +
          '<circle cx="' + pt.x + '" cy="' + pt.y.toFixed(1) + '" r="18" fill="transparent" data-cat="' +
          pt.s.label + '"><title>' + pt.s.label + " " + pct(pt.s) + "%，点按看每天多少</title></circle>" +
          '<text x="' + pt.x + '" y="172" text-anchor="middle" font-size="11.5" fill="var(--dim)">' +
          pt.s.label + "</text>";
      }).join("") + "</svg>";
  } else { /* radar */
    var rcx = 170, rcy = 92, R = 62;
    function rpt(i, r) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / slices.length;
      return [rcx + r * Math.cos(a), rcy + r * Math.sin(a)];
    }
    function poly(ratio) {
      return slices.map(function (x, i) {
        var pt = rpt(i, R * ratio(x));
        return pt[0].toFixed(1) + "," + pt[1].toFixed(1);
      }).join(" ");
    }
    html = '<svg viewBox="0 0 340 190" role="img" aria-label="跑步类型占比雷达图">' +
      [1, 0.66, 0.33].map(function (f) {
        return '<polygon points="' + poly(function () { return f; }) +
          '" fill="none" style="stroke:var(--line)" stroke-width="1"/>';
      }).join("") +
      slices.map(function (x, i) {
        var pt = rpt(i, R);
        return '<line x1="' + rcx + '" y1="' + rcy + '" x2="' + pt[0].toFixed(1) +
          '" y2="' + pt[1].toFixed(1) + '" style="stroke:var(--line)" stroke-width="1"/>';
      }).join("") +
      '<polygon points="' + poly(function (x) { return x.value / max; }) +
      '" fill="var(--primary)" opacity="0.22" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round"/>' +
      slices.map(function (x, i) {
        var pt = rpt(i, R * x.value / max), lab = rpt(i, R + 20);
        return '<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="5" fill="' +
          x.color + '" opacity="' + dim(x) + '"/>' +
          '<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) +
          '" r="18" fill="transparent" data-cat="' + x.label + '"><title>' + x.label + " " +
          pct(x) + "%，点按看每天多少</title></circle>" +
          '<text x="' + lab[0].toFixed(1) + '" y="' + (lab[1] + 4).toFixed(1) +
          '" text-anchor="middle" font-size="11.5" fill="var(--dim)">' + x.label + " " + pct(x) + "%</text>";
      }).join("") + "</svg>";
  }
  $("type-chart").innerHTML = html;
  $("pie-legend").innerHTML = slices.map(function (x) {
    return '<li><button type="button" data-cat="' + x.label + '" aria-pressed="' +
      (selectedType === x.label ? "true" : "false") + '" aria-label="查看' + x.label +
      '近30天每天距离">' +
      '<span class="pie-dot" style="background:' + x.color + '"></span>' +
      '<span class="pl-wrap"><span class="pl">' + x.label + '</span>' +
      '<span class="pv">' + x.value.toFixed(0) + ' 公里</span></span>' +
      '<span class="pp">' + pct(x) + '%</span></button></li>';
  }).join("");
  $("type-chart-wrap").querySelectorAll("[data-cat]").forEach(function (el) {
    el.addEventListener("click", function () {
      openCategory(el.getAttribute("data-cat"));
    });
  });
}

/* 点一类：近 30 天每天跑了多少，一页看完，点任意一天看那天详情 */
var catState = null;
function openCategory(name) {
  if (!demo) return;
  selectedType = name;
  renderTypeChart();
  var info = RUN_TYPES.filter(function (t) { return t.name === name; })[0] || RUN_TYPES[0];
  var todayStart = startOfDay(Date.now()), dayMs = 86400000, days = [];
  for (var i = 29; i >= 0; i--) {
    var ts = todayStart - i * dayMs;
    var run = demo.runs.filter(function (r) { return startOfDay(r.ts) === ts; })[0] || null;
    days.push({ ts: ts, run: run, typeRun: run && run.type === name ? run : null });
  }
  var typeDays = days.filter(function (d) { return d.typeRun; });
  var sum = typeDays.reduce(function (a, d) { return a + d.typeRun.km; }, 0);
  catState = {
    name: name, color: info.color, days: days,
    selected: typeDays.length ? typeDays[typeDays.length - 1].ts : todayStart
  };
  $("cat-title").textContent = name + " · 近30天";
  $("cat-sub").textContent = typeDays.length
    ? "共 " + typeDays.length + " 次 · 合计 " + sum.toFixed(1) + " 公里 · 点任意一天看详情"
    : "近30天没有" + name + " · 点任意一天看详情";
  renderCatGrid();
  $("cat-overlay").classList.remove("hidden");
}
function renderCatGrid() {
  if (!catState) return;
  var first = new Date(catState.days[0].ts);
  var blanks = (first.getDay() + 6) % 7, html = "";
  for (var b = 0; b < blanks; b++) html += "<span></span>";
  html += catState.days.map(function (d) {
    var date = new Date(d.ts);
    var label = date.getDate() === 1 || d === catState.days[0]
      ? (date.getMonth() + 1) + "/" + date.getDate() : String(date.getDate());
    var km = d.typeRun ? d.typeRun.km.toFixed(1) : (d.run ? "—" : "休");
    return '<button type="button" class="cat-cell" data-cat-day="' + d.ts + '" aria-pressed="' +
      (catState.selected === d.ts ? "true" : "false") + '" aria-label="' + fmtRunDate(d.ts) +
      (d.typeRun ? catState.name + d.typeRun.km.toFixed(2) + "公里" : "没有" + catState.name) + '"' +
      (d.typeRun ? ' style="background:' + catState.color + '26"' : "") +
      '><span class="cd">' + label + '</span><span class="ck' + (d.typeRun ? "" : " none") +
      '">' + km + "</span></button>";
  }).join("");
  $("cat-grid").innerHTML = html;
  $("cat-grid").querySelectorAll("[data-cat-day]").forEach(function (el) {
    el.addEventListener("click", function () {
      catState.selected = Number(el.getAttribute("data-cat-day"));
      renderCatGrid();
    });
  });
  var sel = catState.days.filter(function (d) { return d.ts === catState.selected; })[0];
  var detail = $("cat-detail");
  if (!sel) { detail.innerHTML = ""; return; }
  if (sel.typeRun) {
    var r = sel.typeRun;
    detail.innerHTML = "<strong>" + fmtRunDate(sel.ts) + "</strong> · " + catState.name + " " +
      r.km.toFixed(2) + " 公里<br>时长 " + fmtDur(r.dur) + " · 配速 " + fmtPace(r.pace) +
      "/公里 · " + fmtNum(r.steps) + " 步" +
      '<button type="button" class="view-rec" id="cat-view-rec">查看这次记录 ›</button>';
    $("cat-view-rec").addEventListener("click", function () {
      $("cat-overlay").classList.add("hidden");
      openDetail(r);
    });
  } else if (sel.run) {
    detail.innerHTML = "<strong>" + fmtRunDate(sel.ts) + "</strong> · 当天跑的是" + sel.run.type +
      " " + sel.run.km.toFixed(2) + " 公里，没有" + catState.name + "。";
  } else {
    detail.innerHTML = "<strong>" + fmtRunDate(sel.ts) + "</strong> · 休息日，没有跑步。";
  }
}
$("cat-close").addEventListener("click", function () {
  $("cat-overlay").classList.add("hidden");
});
$("cat-overlay").addEventListener("click", function (ev) {
  if (ev.target === this) this.classList.add("hidden");
});

function wireSeg(selector, onPick) {
  var btns = document.querySelectorAll(selector);
  btns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      btns.forEach(function (b) {
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      if (onPick) onPick(btn.getAttribute("data-range"));
    });
  });
}
wireSeg("#page-records .chips button", function (range) { renderRecords(range, false); });
wireSeg("#analysis-seg button", renderAnalysis);

/* ---------- 记录详情 ---------- */
function openDetail(r) {
  if (!r) return;
  $("sheet-title").textContent = r.type;
  $("sheet-sub").textContent = fmtRunDate(r.ts);
  $("sheet-km").textContent = r.km.toFixed(2);
  var stats = [
    ["时长", fmtDur(r.dur), ""],
    ["平均配速", fmtPace(r.pace), "/公里"],
    ["步数", fmtNum(r.steps), "步"],
    ["卡路里", fmtNum(r.cal), "千卡"],
    ["平均心率", r.hr, "次/分"],
    ["步频", Math.round(r.steps / (r.dur / 60)), "步/分"]
  ];
  $("sheet-stats").innerHTML = stats.map(function (s) {
    return '<div class="sg"><p class="lbl">' + s[0] + '</p><p class="sv">' + s[1] +
      (s[2] ? '<span class="unit">' + s[2] + '</span>' : '') + '</p></div>';
  }).join("");
  /* 每公里配速：由记录种子确定性生成，平均与平均配速接近 */
  var a = (r.seed || 1) >>> 0;
  function rnd() { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }
  var splits = [], drift = 0, full = Math.floor(r.km);
  for (var i = 1; i <= full; i++) {
    drift += (rnd() - 0.46) * 10;
    splits.push({ km: i, pace: Math.round(r.pace + drift + (rnd() - 0.5) * 14) });
  }
  if (r.km - full > 0.05) splits.push({ km: Math.round(r.km * 10) / 10, pace: Math.round(r.pace + drift) });
  var slowest = Math.max.apply(null, splits.map(function (s) { return s.pace; }).concat([1]));
  $("sheet-splits").innerHTML = splits.map(function (s) {
    return '<div class="split-row"><span class="sk">第 ' + s.km + ' 公里</span>' +
      '<span class="track"><span class="fill" style="width:' +
      Math.round(s.pace / slowest * 100) + '%"></span></span>' +
      '<span class="sp">' + fmtPace(s.pace) + '</span></div>';
  }).join("");
  $("sheet-overlay").classList.remove("hidden");
}
$("sheet-close").addEventListener("click", function () {
  $("sheet-overlay").classList.add("hidden");
});
$("sheet-overlay").addEventListener("click", function (ev) {
  if (ev.target === this) this.classList.add("hidden");
});

/* ---------- 我的：设置入口在退出登录下面，设置内容全部在「管理」里 ---------- */
function setMgmtOpen(open) {
  $("mgmt-panel").classList.toggle("hidden", !open);
  $("btn-mgmt").setAttribute("aria-expanded", open ? "true" : "false");
  $("btn-mgmt").querySelector(".chev").textContent = open ? "⌄" : "›";
  $("btn-settings").setAttribute("aria-expanded", open ? "true" : "false");
  $("btn-settings").querySelector(".chev").textContent = open ? "⌄" : "›";
  if (open) renderHistoryMgmt();
}
$("btn-mgmt").addEventListener("click", function () {
  setMgmtOpen($("mgmt-panel").classList.contains("hidden"));
});
$("btn-settings").addEventListener("click", function () {
  var wasHidden = $("mgmt-panel").classList.contains("hidden");
  setMgmtOpen(true);
  setTimeout(function () {
    $("mgmt-settings-anchor").scrollIntoView({ behavior: "smooth", block: "start" });
  }, wasHidden ? 60 : 0);
});

function fmtSet(v) { return (Math.round(v * 10) / 10).toString(); }
function renderSettings() {
  document.documentElement.setAttribute("data-theme", settings.theme);
  document.documentElement.setAttribute("data-layout", settings.layout);
  [["data-theme-option", settings.theme], ["data-layout-option", settings.layout],
   ["data-chart-option", settings.chart]].forEach(function (pair) {
    document.querySelectorAll("[" + pair[0] + "]").forEach(function (btn) {
      btn.setAttribute("aria-pressed",
        btn.getAttribute(pair[0]) === pair[1] ? "true" : "false");
    });
  });
  $("set-daily-val").textContent = fmtSet(settings.dailyKm) + " 公里";
  $("set-rest-val").textContent = settings.restDays + " 天";
  $("set-weekly-val").textContent = fmtSet(settings.weeklyKm) + " 公里";
  $("set-monthly-val").textContent = fmtSet(settings.monthlyKm) + " 公里";
  $("chart-type-name").textContent = CHART_NAMES[settings.chart] || "饼状图";
  $("mgmt-hint").textContent = "按设置随机生成：每天至少 " + fmtSet(settings.dailyKm) +
    " 公里，每周休息 " + settings.restDays + " 天，每周目标 " + fmtSet(settings.weeklyKm) +
    " 公里、每月目标 " + fmtSet(settings.monthlyKm) + " 公里。";
}
function wireOptions(attr, key) {
  document.querySelectorAll("[" + attr + "]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      settings[key] = btn.getAttribute(attr);
      renderSettings();
      if (key === "chart" && demo) renderTypeChart();
    });
  });
}
wireOptions("data-theme-option", "theme");
wireOptions("data-layout-option", "layout");
wireOptions("data-chart-option", "chart");

var KM_LIMITS = { dailyKm: [3, 12], restDays: [0, 4], weeklyKm: [10, 80], monthlyKm: [40, 320] };
document.querySelectorAll("[data-km]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    var key = btn.getAttribute("data-km");
    var next = settings[key] + Number(btn.getAttribute("data-delta"));
    next = Math.min(KM_LIMITS[key][1], Math.max(KM_LIMITS[key][0], next));
    settings[key] = key === "dailyKm" ? Math.round(next * 2) / 2 : Math.round(next);
    if (key === "dailyKm" || key === "restDays") {
      settings.weeklyKm = Math.round(settings.dailyKm * (7 - settings.restDays) * 10) / 10;
      settings.monthlyKm = Math.round(settings.weeklyKm * 4);
    } else if (key === "weeklyKm") {
      settings.monthlyKm = Math.round(settings.weeklyKm * 4);
    }
    renderSettings();
    $("settings-note").textContent =
      "公里数已改好，点「按这个公里数重新生成」后，首页、记录和分析会按新公里数更新。";
  });
});
function regenerate(noteEl, noteText) {
  demo = generateDemo();
  selectedType = null;
  renderDemo();
  $(noteEl).textContent = noteText;
}
$("btn-apply-km").addEventListener("click", function () {
  regenerate("settings-note", "已按每日至少 " + fmtSet(settings.dailyKm) + " 公里、每周休息 " +
    settings.restDays + " 天重新生成，首页、记录和分析已更新。");
});
$("btn-regen").addEventListener("click", function () {
  regenerate("regen-note", "已重新生成，首页、记录、分析里的演示数据和「我的」页饮食数据已更新。");
});
renderSettings();
renderFood();

/* ---------- 启动：恢复未过期的登录 ---------- */
(function init() {
  updateToday();
  var saved = null, savedLoginAt = 0, savedSessionExpiry = 0;
  try {
    var session = JSON.parse(localStorage.getItem(LS_SESSION) || "null");
    if (session && session.code) {
      saved = session.code;
      savedLoginAt = Number(session.loginAt) || 0;
      savedSessionExpiry = Number(session.expiresAt) || 0;
    }
    if (!saved) saved = localStorage.getItem(LS_CODE);
  } catch (e) {}
  if (saved) {
    var res;
    try { res = verifyCode(saved); } catch (e) { res = { ok: false, reason: "invalid" }; }
    /* 已绑定的本机会话直接恢复：从首次登录时刻起 30 分钟失效，刷新不延长；
       登录码本身到期（生成后 30 分钟）不提前结束已登录的会话，
       只要签名正确且会话未满 30 分钟就继续恢复。
       旧版没有登录时刻的会话，按存下的会话到期时间恢复，没有则从现在起最多再用 30 分钟。
       旧版存下的码在此登记为已用。 */
    var hasSession = !!(savedLoginAt || savedSessionExpiry);
    if (res.ok || (res.reason === "expired" && hasSession)) {
      var loginAt = savedLoginAt || Date.now();
      var sessionExpiry = savedLoginAt ? loginAt + SESSION_LIMIT_MS
        : (savedSessionExpiry || loginAt + SESSION_LIMIT_MS);
      if (sessionExpiry <= Date.now()) {
        clearSession();
        showLogin("登录已失效，已自动退出，请向管理员索取新的登录码。");
        return;
      }
      consumeCode(res.code, res.expiresAt, sessionExpiry, loginAt);
      enterApp(sessionExpiry);
      return;
    }
    clearSession();
    if (res.reason === "expired") {
      showLogin("登录已过期，请向管理员索取新的登录码。");
      return;
    }
  }
  showLogin("");
})();

window.__rtReady = true;

if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("assets/sw.js").catch(function () {});
  });
}
