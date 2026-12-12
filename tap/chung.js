/* PHONG TAP CHUNG – ban tap, ten gia.
   Moi dien thoai mo trang tap deu noi vao cung 1 "phong": don, phieu, bao tat dien
   gui tu may nay hien ngay tren may kia. Dong bo qua MQTT (may chu cong cong
   broker.emqx.io, chi chua du lieu gia). Khong lien quan he thong that. */
(function (W) {
  var Q = new URLSearchParams(location.search);
  var PHONG = (Q.get("phong") || "lop1").replace(/[^a-z0-9_-]/gi, "").slice(0, 20) || "lop1";
  var GOC = "bibbvn-tap-x7k2/" + PHONG + "/";
  var KHO = "tapchung_" + PHONG;
  var ST = {};
  try { ST = JSON.parse(localStorage.getItem(KHO)) || {}; } catch (e) {}
  var NGHE = [], ws = null, OK = false, HANG = [], BUF = new Uint8Array(0), PING = null, DA_NHAN = false;
  var TE = new TextEncoder(), TD = new TextDecoder();
  /* 12/12/2026: may chu cong cong khong con giu tin cu -> may vao sau hoi, may dang mo gui lai du lieu */
  var TOI = Math.random().toString(36).slice(2, 10), HEN_TRA = null;

  function luuKho() { try { localStorage.setItem(KHO, JSON.stringify(ST)); } catch (e) {} }
  var henBao = null, khoaBao = {};
  function bao(k) { khoaBao[k] = 1; clearTimeout(henBao); henBao = setTimeout(function () {
    var ks = Object.keys(khoaBao); khoaBao = {};
    NGHE.forEach(function (f) { try { f(ks); } catch (e) { console.error(e); } }); }, 120); }

  /* ---- MQTT 3.1.1 toi gian qua WebSocket ---- */
  function chuoi(s) { var b = TE.encode(s); return [b.length >> 8, b.length & 255].concat(Array.from(b)); }
  function goi(loai, than) { var n = than.length, len = [];
    do { var x = n % 128; n = Math.floor(n / 128); if (n > 0) x |= 128; len.push(x); } while (n > 0);
    return new Uint8Array([loai].concat(len, than)); }
  function guiWs(u) { if (ws && ws.readyState == 1) ws.send(u); }
  function noi() {
    try { ws = new WebSocket("wss://broker.emqx.io:8084/mqtt", ["mqtt"]); } catch (e) { setTimeout(noi, 3000); return; }
    ws.binaryType = "arraybuffer";
    ws.onopen = function () { BUF = new Uint8Array(0);
      guiWs(goi(0x10, chuoi("MQTT").concat([4, 2, 0, 60], chuoi("tap" + Math.random().toString(36).slice(2, 12))))); };
    ws.onmessage = function (e) { var a = new Uint8Array(e.data), c = new Uint8Array(BUF.length + a.length);
      c.set(BUF); c.set(a, BUF.length); BUF = c; doc(); };
    ws.onclose = function () { OK = false; clearInterval(PING); trangThai(); setTimeout(noi, 2000); };
    ws.onerror = function () {};
  }
  function doc() {
    while (BUF.length >= 2) {
      var i = 1, m = 1, n = 0, b;
      do { if (i >= BUF.length) return; b = BUF[i++]; n += (b & 127) * m; m *= 128; } while (b & 128);
      if (BUF.length < i + n) return;
      var t = BUF[0], p = BUF.slice(i, i + n); BUF = BUF.slice(i + n); xuLy(t, p);
    }
  }
  function xuLy(t, p) {
    var k = t >> 4;
    if (k == 2) {
      if (p[1] !== 0) return;
      OK = true; trangThai();
      guiWs(goi(0x82, [0, 1].concat(chuoi(GOC + "#"), [0])));
      PING = setInterval(function () { guiWs(new Uint8Array([0xC0, 0])); }, 25000);
      HANG.splice(0).forEach(function (x) { dang(x[0], x[1]); });
      setTimeout(function () { DA_NHAN = true; bao("*"); }, 900);
      setTimeout(function () { guiWs(goi(0x30, chuoi(GOC + "_hoi").concat(Array.from(TE.encode(JSON.stringify({id: TOI})))))); }, 300);
    } else if (k == 3) {
      var l = (p[0] << 8) | p[1], tp = TD.decode(p.slice(2, 2 + l)), q = (t >> 1) & 3, j = 2 + l + (q ? 2 : 0);
      var body = TD.decode(p.slice(j)), key = tp.slice(GOC.length);
      if (key == "_hoi") { var h; try { h = JSON.parse(body); } catch (e) { return; }
        if (h && h.id != TOI && Object.keys(ST).length && !HEN_TRA)
          HEN_TRA = setTimeout(function () { HEN_TRA = null; Object.keys(ST).forEach(function (k) { dang(k, ST[k]); }); }, 200 + Math.random() * 800);
        return; }
      if (!body) { if (key in ST) { delete ST[key]; luuKho(); bao(key); } return; }
      var v; try { v = JSON.parse(body); } catch (e) { return; }
      if (JSON.stringify(ST[key]) !== body) { ST[key] = v; luuKho(); bao(key); }
    }
  }
  function dang(key, v) {
    var body = v === undefined ? "" : JSON.stringify(v);
    if (!OK) { HANG.push([key, v]); return; }
    guiWs(goi(0x31, chuoi(GOC + key).concat(Array.from(TE.encode(body)))));
  }

  /* ---- o trang thai goc man hinh ---- */
  var O = null;
  function trangThai() {
    if (!document.body) return;
    if (!O) { O = document.createElement("div");
      O.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:99999;font:bold 12px Arial,sans-serif;padding:4px 9px;border-radius:12px;color:#fff;opacity:.9;pointer-events:none";
      document.body.appendChild(O); }
    O.style.background = OK ? "#1E7B34" : "#C77700";
    O.textContent = OK ? "● Phòng tập · 已連線" : "● Đang nối… · 連線中…";
  }
  document.addEventListener("DOMContentLoaded", trangThai);

  W.TAPCHUNG = {
    phong: PHONG,
    ok: function () { return OK; },
    lay: function (k) { return ST[k]; },
    ds: function (tien) { return Object.keys(ST).filter(function (k) { return k.indexOf(tien) === 0 && ST[k] != null; }).map(function (k) { return ST[k]; }); },
    ghi: function (k, v) { ST[k] = v; luuKho(); dang(k, v); bao(k); },
    xoaHet: function () { Object.keys(ST).forEach(function (k) { dang(k, undefined); delete ST[k]; }); luuKho(); bao("*"); },
    nghe: function (f) { NGHE.push(f); }
  };
  noi();
})(window);

/* ================= MAY CHU TAP: DON NGHI + PHIEU CONG ================= */
(function (W) {
  var C = W.TAPCHUNG;
  var HOM_NAY = "2027-01-12";
  var LOAI_VI = {F: "Phép năm", N: "Việc riêng có lương", B: "Ốm", PKL: "Không lương", TS: "Thai sản"};
  var LOAI_ZH = {F: "年假", N: "有薪事假", B: "病假", PKL: "無薪假", TS: "產假"};
  var LD_ZH = {VIEC_RIENG: "私事", OM: "生病", CON_OM: "孩子生病", KHAM_BENH: "看病", KHAM_THAI: "產檢", GIA_DINH: "家裡有事",
    VE_QUE: "回老家", CHAM_CON: "接送／照顧孩子", GIAY_TO: "辦證件", CUOI: "婚禮", TANG: "喪事", NHA_CUA: "修房／搬家", HOC_THI: "上學／考試", KHAC: "其他"};
  var LD_VI = {VIEC_RIENG: "Việc riêng", OM: "Ốm", CON_OM: "Con ốm", KHAM_BENH: "Đi khám / chữa bệnh", KHAM_THAI: "Khám thai", GIA_DINH: "Việc gia đình",
    VE_QUE: "Về quê", CHAM_CON: "Đưa đón / chăm con", GIAY_TO: "Làm giấy tờ", CUOI: "Cưới", TANG: "Tang", NHA_CUA: "Sửa / chuyển nhà", HOC_THI: "Đi học / thi", KHAC: "Lý do khác"};
  var BS_VI = {QUEN: "Quên chấm công", MAY_KHONG_NHAN: "Máy không nhận / máy lỗi", CONG_TAC: "Đi công tác / làm việc bên ngoài", KHAC: "Khác"};
  var TC_VI = {GAP_HANG: "Tổ đang gấp hàng", NHIEU_NGUOI: "Ngày đó nhiều người nghỉ", DOI_NGAY: "Đổi sang ngày khác", THIEU_PHEP: "Không đủ phép"};
  var TT = "Tổ trưởng (tập)", CQ = "主管 Chủ quản (tập)", HW = "黃經理 Harry (tập)";
  var MANG_THAI = {"BIB-TAP-019": "Mang thai tháng 7 – không được tăng ca / 懷孕7個月，不可加班"};

  /* them can bo nguoi nuoc ngoai gia de ca lop cung tap */
  var NNN = [["BIB-TAP-041", "WANG XIAO MING", "王小明"], ["BIB-TAP-042", "CHEN MEI LING", "陳美玲"], ["BIB-TAP-043", "ZHANG ZHI QIANG", "張志強"],
    ["BIB-TAP-044", "LI JIA YING", "李佳穎"], ["BIB-TAP-045", "WU ZONG HAN", "吳宗翰"]];
  function chuanBi() {
    if (!W.DN || W.DN.__tap) return;
    var mau = W.DN["BIB-TAP-001"];
    NNN.forEach(function (x) { var o = JSON.parse(JSON.stringify(mau)); o.ma = x[0]; o.ten = x[1]; o.ten_zh = x[2]; W.DN[x[0]] = o; });
    W.DN["BIB-TAP-001"].ten_zh = "劉小虎";
    for (var k in W.DN) { W.DN[k].don = []; W.DN[k].con = 8; W.DN[k].hom_nay = HOM_NAY; if (W.DN[k].pc) { W.DN[k].pc.phieu = []; W.DN[k].pc.tc = []; } }
    W.DN.__tap = 1;
  }
  function tenZhTo(ma) { var t = (W.DD.totruong.pc.to || []).filter(function (x) { return x[2] == ma; })[0]; return t ? (t[5] || "") : ""; }
  function nguoi(ma) { chuanBi(); return W.DN[ma] || {ma: ma, ten: ma, nhom: "", zh: false}; }
  function moiId() { return Math.floor(Date.now() / 1000) % 100000000 * 100 + Math.floor(Math.random() * 100); }
  function gio() { var d = new Date(); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function dmy(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : ""; }
  function dm(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) : ""; }
  function soNgay(tu, den, buoi) {
    if (buoi && buoi != "CA") return 0.5;
    var a = new Date(tu + "T00:00:00"), b = new Date((den || tu) + "T00:00:00"), n = 0;
    for (var d = a; d <= b; d.setDate(d.getDate() + 1)) if (d.getDay() != 0) n++;
    return n || 1;
  }
  function buoc(ai, ten) { return {ai: ai, ten: ten, tt: "CHO", luc: "", ly_do: ""}; }
  function dangCho(r) { for (var i = 0; i < r.buoc.length; i++) if (r.buoc[i].tt == "CHO") return r.buoc[i]; return null; }
  function maTim(go) {
    chuanBi(); go = String(go || "").toUpperCase().trim();
    for (var k in W.DN) { if (k == "__tap") continue;
      if (k == go || k == "BIB-" + go || k.split("-").pop().replace(/^0+/, "") == go.replace(/^0+/, "")) return k; }
    return null;
  }

  /* ---------- trang nguoi lao dong (DonNghi) ---------- */
  function viewDn(ma) {
    var p = JSON.parse(JSON.stringify(nguoi(ma)));
    p.don = C.ds("don/").filter(function (d) { return d.ma == ma; }).sort(function (a, b) { return b.id - a.id; }).map(function (d) {
      var c = dangCho(d);
      return {sua_duoc: false, sua_loi: "", ngay: [], de_nghi: [], ly_do_huy: "", id: d.id, so: d.so, tu: dmy(d.tu), den: dmy(d.den),
        loai: p.zh ? LOAI_ZH[d.loai] : LOAI_VI[d.loai], so_ngay: d.so_ngay, buoi: d.buoi == "SANG" ? "sáng" : (d.buoi == "CHIEU" ? "chiều" : ""),
        tt: d.tt, bu: false, dx: d.dx, dang_cho: c && d.tt == "CHO_DUYET" ? c.ten : "",
        buoc: d.buoc.map(function (b) { return {ten: b.ten, tt: b.tt, luc: b.luc, ly_do: b.ly_do}; }),
        huy_duoc: d.tt == "CHO_DUYET" && !d.buoc.some(function (b) { return b.tt == "DUYET"; })};
    });
    if (p.pc) {
      p.pc.phieu = C.ds("pc/").filter(function (x) { return x.loai == "BS" && x.ma == ma; }).sort(function (a, b) { return b.id - a.id; }).map(function (x) {
        var c = dangCho(x);
        return {id: x.id, so: x.so, loai: "BS", ngay: dmy(x.ngay), vao: x.vao, ra: x.ra, tre: false, tt: x.tt, truy_linh: false, ghi_chu_hr: "",
          buoc: x.buoc.map(function (b) { return {ten: b.ten, tt: b.tt, luc: b.luc, ly_do: b.ly_do, cho: b === c}; }),
          huy_duoc: x.tt == "CHO_DUYET" && !x.buoc.some(function (b) { return b.tt == "DUYET"; })};
      });
      p.pc.tc = [];
      C.ds("pc/").filter(function (x) { return x.loai == "TC" && x.tt != "HUY"; }).sort(function (a, b) { return b.id - a.id; }).forEach(function (x) {
        x.dong.forEach(function (d) { if (d.ma != ma) return;
          p.pc.tc.push({id: d.id, ngay: dmy(x.ngay), tu: d.tu, den: d.den, gio: d.gio, so: x.so, ly_do: x.ly_do, yk: d.yk,
            duyet: x.tt == "HOAN_TAT" && d.duyet != null && d.duyet !== d.gio ? d.duyet : (x.tt == "TU_CHOI" ? 0 : null),
            ly_do_bo: x.tt == "TU_CHOI" ? "Phiếu không được duyệt" : (d.ly_do_bo || "")}); });
      });
    }
    return p;
  }
  function guiDn(ma, g) {
    if (g.huy) { var d = C.lay("don/" + g.huy); if (d) { d.tt = "HUY"; C.ghi("don/" + d.id, d); } return {ok: true}; }
    if (g.sua) return {ok: true};
    if (g.pc) {
      var v = g.pc;
      if (v.viec == "bs") { taoBs(ma, v, false); return {ok: true}; }
      if (v.viec == "yk") { var x = timDong(v.dong); if (x) { x[1].yk = v.y_kien; C.ghi("pc/" + x[0].id, x[0]); } return {ok: true}; }
      if (v.viec == "huy") { var p = C.lay("pc/" + v.id); if (p) { p.tt = "HUY"; C.ghi("pc/" + p.id, p); } return {ok: true}; }
      return {ok: true};
    }
    var n = nguoi(ma), id = moiId(), sn = soNgay(g.tu, g.den, g.buoi);
    var b = n.zh ? [buoc("HW", HW)] : [buoc("TT", TT), buoc("CQ", CQ)];
    if (!n.zh && sn >= 4) b.push(buoc("HW", HW));
    C.ghi("don/" + id, {id: id, so: "DNP-2027-" + String(id).slice(-4), ma: ma, tu: g.tu, den: g.den || g.tu, buoi: g.buoi || "CA", loai: g.loai || "F",
      ly_do_ma: g.ly_do_ma || "", ly_do: g.ly_do || "", so_ngay: sn, dx: g.tu <= HOM_NAY, luc: gio(), tt: "CHO_DUYET", buoc: b});
    return {ok: true};
  }
  function taoBs(ma, v, ho) {
    var id = moiId(), b = [buoc("TT", TT), buoc("CQ", CQ)];
    if (ho) { b[0].tt = "DUYET"; b[0].luc = gio(); }
    C.ghi("pc/" + id, {id: id, so: "PBS-2027-" + String(id).slice(-4), loai: "BS", ma: ma, ngay: v.ngay, vao: v.vao || "", ra: v.ra || "",
      ly_do_ma: v.ly_do_ma || "QUEN", ly_do: v.ly_do || "", ho: !!ho, luc: gio(), tt: "CHO_DUYET", buoc: b});
  }
  function timDong(dongId) {
    var ds = C.ds("pc/");
    for (var i = 0; i < ds.length; i++) if (ds[i].dong) for (var j = 0; j < ds[i].dong.length; j++) if (ds[i].dong[j].id == dongId) return [ds[i], ds[i].dong[j]];
    return null;
  }

  /* ---------- trang duyet (DuyetDon) ---------- */
  function vaiTro(tok) { return tok == "totruong" ? ["TT"] : ["CQ", "HW"]; }
  function viewDd(tok) {
    var goc = W.DD[tok] || W.DD.chuquan3, p = JSON.parse(JSON.stringify(goc)), vt = vaiTro(tok), zh = !!p.zh;
    p.the = C.ds("don/").filter(function (d) { var c = dangCho(d); return d.tt == "CHO_DUYET" && c && vt.indexOf(c.ai) >= 0; })
      .sort(function (a, b) { return a.id - b.id; }).map(function (d) {
        var n = nguoi(d.ma), c = dangCho(d), tt = d.buoc.filter(function (b) { return b.ai == "TT" && b.tt == "DUYET"; })[0];
        var ld = (zh ? LD_ZH : LD_VI)[d.ly_do_ma] || "", canh = [];
        if (d.loai == "F" && d.so_ngay > 8) canh.push(zh ? "年假不足（剩8天）" : "Không đủ phép (còn 8 ngày)");
        return {id: d.id, ten: n.ten, ma: d.ma, nhom: n.nhom, ten_zh: (n.ten_zh || "") + (c.ai == "HW" ? (n.ten_zh ? " · " : "") + "黃經理審核 · Harry duyệt" : ""),
          tu: dm(d.tu), den: dm(d.den), so_ngay: d.so_ngay, buoi: d.buoi == "SANG" ? (zh ? "上午" : "sáng") : (d.buoi == "CHIEU" ? (zh ? "下午" : "chiều") : ""),
          loai: zh ? LOAI_ZH[d.loai] : LOAI_VI[d.loai], ly_do: (zh && d.ly_do && !n.zh) ? (ld || "見原文") : (ld + (d.ly_do && ld ? " – " : "") + d.ly_do),
          goc: zh && d.ly_do && !n.zh ? d.ly_do : "", con: 8, cu: [], canh: canh, dx: d.dx, bu: false, tt_luc: tt ? tt.luc : ""};
      });
    var P = p.pc || {}; p.pc = P;
    P.hom_nay = HOM_NAY; P.hieu_luc = "2027-01-01"; P.loi = "";
    P.the = C.ds("pc/").filter(function (x) { var c = dangCho(x); return x.tt == "CHO_DUYET" && c && vt.indexOf(c.ai) >= 0; })
      .sort(function (a, b) { return a.id - b.id; }).map(function (x) {
        if (x.loai == "BS") { var n = nguoi(x.ma);
          return {id: x.id, so: x.so, loai: "BS", ngay: dmy(x.ngay), nhom: n.nhom + (x.ho ? " · tổ trưởng lập hộ" : ""), tre: false, dx: false, ly_do: x.ly_do,
            ten: n.ten, ma: x.ma, vao: x.vao, ra: x.ra, may_vao: x.vao ? "" : "07:21", may_ra: x.ra ? "" : "16:02", ly: BS_VI[x.ly_do_ma] || x.ly_do_ma}; }
        return {id: x.id, so: x.so, loai: "TC", ngay: dmy(x.ngay), nhom: "Phòng May – Tổ 5", tre: false, dx: false, ly_do: x.ly_do,
          dong: x.dong.map(function (d) { var tz = tenZhTo(d.ma); return {id: d.id, ma: d.ma, ten: (vt.indexOf("TT") < 0 && tz) || nguoi(d.ma).ten, ten_vi: nguoi(d.ma).ten, ten_zh: tz, tu: d.tu, den: d.den, gio: d.gio, may_ra: "", yk: d.yk,
            ghi_chu: "", canh_bao: MANG_THAI[d.ma] || ""}; })};
      });
    if (tok == "totruong") {
      P.gan_day = C.ds("pc/").filter(function (x) { return x.loai == "TC" && x.tt != "HUY"; }).sort(function (a, b) { return b.id - a.id; }).slice(0, 5).map(function (x) {
        return {so: x.so, ngay: dm(x.ngay), tt: x.tt == "HOAN_TAT" ? "Hoàn tất" : "Đang chờ chủ quản ký",
          dong: x.dong.map(function (d) { return {id: d.id, ten: nguoi(d.ma).ten, gio: d.gio, yk: d.yk}; })};
      });
    } else { delete P.to; }
    p.cho_tt = C.ds("don/").filter(function (d) { var c = dangCho(d); return d.tt == "CHO_DUYET" && c && c.ai == "TT"; }).map(function (d) {
      var n = nguoi(d.ma); return {ten: n.ten, tu: dm(d.tu), den: dm(d.den), so_ngay: d.so_ngay, loai: zh ? LOAI_ZH[d.loai] : LOAI_VI[d.loai], luc: d.luc}; });
    p.cho_tt_pc = C.ds("pc/").filter(function (x) { var c = dangCho(x); return x.tt == "CHO_DUYET" && c && c.ai == "TT"; }).length;
    return p;
  }
  function kyBuoc(r, vt, tuChoi, lyDo) {
    var c = dangCho(r); if (!c || vt.indexOf(c.ai) < 0) return false;
    c.luc = "12/01 " + gio();
    if (tuChoi) { c.tt = "TU_CHOI"; c.ly_do = lyDo; r.tt = "TU_CHOI"; r.buoc.forEach(function (b) { if (b.tt == "CHO") b.tt = "BO"; }); }
    else { c.tt = "DUYET"; if (!dangCho(r)) r.tt = (r.loai == "BS" || r.loai == "TC") ? "HOAN_TAT" : "CHO_NS"; }
    return true;
  }
  function gui(tok, goi) {
    var vt = vaiTro(tok);
    if (goi.ids) {
      goi.ids.forEach(function (id) { var d = C.lay("don/" + id); if (!d) return;
        var ld = goi.tu_choi ? ((TC_VI[goi.ly_do_tc] || "") + (goi.ly_do_them ? (goi.ly_do_tc ? " – " : "") + goi.ly_do_them : "")) : "";
        if (kyBuoc(d, vt, !!goi.tu_choi, ld)) C.ghi("don/" + d.id, d); });
      return {ok: true};
    }
    var v = goi.pc || {};
    if (v.viec == "duyet_nhieu") {
      (v.ds || []).forEach(function (it) { var x = C.lay("pc/" + it.id); if (!x) return;
        (x.dong || []).forEach(function (d) { var s = (it.sua || {})[d.id];
          if (s) { d.duyet = s[1] ? 0 : (s[0] != null ? Number(s[0]) : d.gio); d.ly_do_bo = s[2]; } else if (d.duyet == null) d.duyet = d.gio; });
        if (kyBuoc(x, vt, false, "")) C.ghi("pc/" + x.id, x); });
      return {ok: true};
    }
    if (v.viec == "duyet" || v.viec == "tu_choi") {
      var x = C.lay("pc/" + v.id); if (!x) return {ok: true};
      if (v.viec == "duyet" && x.dong) x.dong.forEach(function (d) { var s = (v.sua || {})[d.id];
        if (s) { d.duyet = s[1] ? 0 : (s[0] != null ? Number(s[0]) : d.gio); d.ly_do_bo = s[2]; } else d.duyet = d.gio; });
      var ld = v.viec == "tu_choi" ? ((TC_VI[v.ly_do_tc] || "") + (v.ly_do_them ? " – " + v.ly_do_them : "")) : "";
      if (kyBuoc(x, vt, v.viec == "tu_choi", ld)) C.ghi("pc/" + x.id, x);
      return {ok: true};
    }
    if (v.viec == "bs_ho") { var to = (W.DD.totruong.pc.to || []).filter(function (t) { return String(t[0]) == String(v.nv); })[0];
      taoBs(to ? to[2] : v.nv, v, true); return {ok: true}; }
    if (v.viec == "lap") {
      var id = moiId(), dsTo = W.DD.totruong.pc.to || [];
      var dong = (v.dong || []).map(function (r, i) { var t = dsTo.filter(function (x) { return String(x[0]) == String(r[0]); })[0];
        var a = (r[1] || "16:00").split(":"), b = (r[2] || "18:00").split(":"), h = Math.round(((+b[0] * 60 + +b[1]) - (+a[0] * 60 + +a[1])) / 30) / 2;
        return {id: id * 100 + i, ma: t ? t[2] : "", tu: r[1], den: r[2], gio: h > 0 ? h : 0, yk: ""}; });
      var b2 = [buoc("TT", TT), buoc("CQ", CQ), buoc("HW", HW)]; b2[0].tt = "DUYET"; b2[0].luc = "12/01 " + gio();
      C.ghi("pc/" + id, {id: id, so: "PTC-2027-" + String(id).slice(-4), loai: "TC", ngay: v.ngay || HOM_NAY, ly_do: v.ly_do, dong: dong, luc: gio(), tt: "CHO_DUYET", buoc: b2});
      return {ok: true};
    }
    if (v.viec == "ho") { var y = timDong(v.dong); if (y) { y[1].yk = "TT_HO"; C.ghi("pc/" + y[0].id, y[0]); } return {ok: true}; }
    return {ok: true};
  }

  /* ---------- don mau cho nguoi huong dan ---------- */
  function taoMau() {
    guiDn("BIB-TAP-015", {tu: "2027-01-14", den: "2027-01-14", buoi: "CA", loai: "F", ly_do_ma: "CON_OM", ly_do: "Con sốt, đưa con đi khám"});
    guiDn("BIB-TAP-020", {tu: "2027-01-12", den: "2027-01-12", buoi: "SANG", loai: "B", ly_do_ma: "OM", ly_do: ""});
    guiDn("BIB-TAP-001", {tu: "2027-01-20", den: "2027-01-22", buoi: "CA", loai: "F", ly_do_ma: "VE_QUE", ly_do: "回台灣探親"});
    var a = C.ds("don/").filter(function (d) { return d.ma == "BIB-TAP-015"; })[0];
    if (a) { kyBuoc(a, ["TT"], false, ""); C.ghi("don/" + a.id, a); }
    taoBs("BIB-TAP-016", {ngay: "2027-01-11", vao: "07:25", ra: "", ly_do_ma: "QUEN"}, false);
    gui("totruong", {pc: {viec: "lap", ngay: HOM_NAY, ly_do: "Gấp hàng đơn PO 2701", dong: [[160, "16:00", "18:00"], [134, "16:00", "18:00"], [138, "16:00", "18:00"], [139, "16:00", "19:00"]]}});
  }

  W.TAPMAY = {
    moDn: function (go) { var k = maTim(go); return k ? {ok: true, du_lieu: viewDn(k)} : {ok: false, loi: "Mã chưa đúng. Bản tập: gõ số từ 1 đến 45."}; },
    guiDn: function (go, g) { var k = maTim(go); return k ? guiDn(k, g || {}) : {ok: false, loi: "Mã chưa đúng"}; },
    mo: function (tok) { return W.DD[tok] ? {ok: true, du_lieu: viewDd(tok)} : {ok: false, loi: "Mã chưa đúng."}; },
    gui: function (tok, g) { return gui(tok, g || {}); },
    taoMau: taoMau, maTim: maTim, nguoi: nguoi
  };
})(window);

/* ================= NOI VAO TRANG: thay google.script.run + tu lam moi ================= */
(function (W) {
  if (!W.DN && !W.DD) return;
  var MOCK = {
    moDn: function (ma) { return TAPMAY.moDn(ma); },
    guiDn: function (ma, cc, g) { return TAPMAY.guiDn(ma, g); },
    mo: function (tok) { return TAPMAY.mo(tok); },
    gui: function (tok, ma, g) { return TAPMAY.gui(tok, g); },
    dichTrung: function (x) { return x; }
  };
  function mk() { var h = null, p, o = {withSuccessHandler: function (f) { h = f; return p; }, withFailureHandler: function () { return p; }};
    return p = new Proxy(o, {get: function (t, k) { if (k in t) return t[k];
      return function () { var a = arguments, r = MOCK[k] ? MOCK[k].apply(null, a) : {ok: true}, f = h; setTimeout(function () { f && f(r); }, 40); }; }}); }
  W.google = {script: {}}; Object.defineProperty(W.google.script, "run", {get: mk});

  var Q = new URLSearchParams(location.search), CHO = false;
  function dangGo() { var a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type != "checkbox" && a.type != "radio"; }
  function khoa(e) { return e.id ? "#" + e.id : (e.name ? e.name + "|" + e.value : (e.className + "|" + e.value)); }
  function giuForm(fn) {
    var snap = {}, an = {};
    document.querySelectorAll("input,select,textarea").forEach(function (e) {
      snap[khoa(e)] = (e.type == "checkbox" || e.type == "radio") ? ["c", e.checked] : ["v", e.value]; });
    document.querySelectorAll("[id]").forEach(function (e) { if (/^p?tc-\d/.test(e.id)) an[e.id] = e.classList.contains("an"); });
    var y = W.scrollY; fn();
    document.querySelectorAll("input,select,textarea").forEach(function (e) { var s = snap[khoa(e)]; if (!s) return;
      if (s[0] == "c") e.checked = s[1]; else if (e.type != "file") e.value = s[1]; });
    for (var id in an) { var e = document.getElementById(id); if (e) e.classList.toggle("an", an[id]); }
    W.scrollTo(0, y);
  }
  var truoc = -1;
  function laDuyet() { return typeof W.TOKEN != "undefined" && !!W.TOKEN; }
  function dem() { var d = W.DL; if (!d) return -1;
    if (laDuyet()) return (d.the || []).length + ((d.pc && d.pc.the) || []).length;
    var n = 0; (d.don || []).forEach(function (x) { n += x.buoc.filter(function (b) { return b.tt != "CHO"; }).length; });
    ((d.pc && d.pc.tc) || []).forEach(function (x) { n += 1 + (x.duyet != null ? 1 : 0); });
    ((d.pc && d.pc.phieu) || []).forEach(function (x) { n += x.buoc.filter(function (b) { return b.tt != "CHO"; }).length; });
    return n; }
  setInterval(function () { if (truoc < 0 && W.DL) truoc = dem(); }, 500);
  function chuong(n, cau) {
    if (truoc >= 0 && n > truoc) {
      var b = document.createElement("div");
      b.style.cssText = "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;background:#C1272D;color:#fff;font:bold 18px Arial,sans-serif;padding:12px 18px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.3)";
      b.textContent = cau; document.body.appendChild(b); setTimeout(function () { b.remove(); }, 3500);
      try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    }
    truoc = n;
  }
  function lamMoi() {
    if (!W.DL) return;
    if (dangGo()) { CHO = true; return; }
    CHO = false;
    if (laDuyet()) {
      var r = TAPMAY.mo(W.TOKEN); if (!r.ok) return;
      giuForm(function () { var old = W.DL; W.DL = r.du_lieu; if (old && old.cong) W.DL.cong = old.cong; W.ve(); });
      chuong(dem(), W.DL.zh ? "🔔 有新單據待審核" : "🔔 Có đơn / phiếu mới chờ duyệt");
    } else if (typeof W.MA != "undefined" && W.MA) {
      var r2 = TAPMAY.moDn(W.MA); if (!r2.ok) return;
      var ly = W.BS && W.BS.ly;
      giuForm(function () { var keep = {}; ["dang_gui"].forEach(function (k) { keep[k] = []; });
        W.DL = Object.assign(r2.du_lieu, keep); W.veDon(); if (W.vePc) W.vePc(); });
      if (ly && W.BS) { W.BS.ly = ly; document.querySelectorAll("#bs-ly .o").forEach(function (b) { b.classList.toggle("chon", b.dataset.v == ly); }); }
      chuong(dem(), W.DL.zh ? "🔔 假單有更新" : "🔔 Đơn / phiếu của bạn có cập nhật");
    }
  }
  TAPCHUNG.nghe(function () { lamMoi(); });
  document.addEventListener("focusout", function () { if (CHO) setTimeout(function () { if (!dangGo()) lamMoi(); }, 400); });

  /* trang duyet: them danh sach "dang cho to truong" cho chu quan thay ngay */
  W.addEventListener("load", function () {
    if (laDuyet() && W.ve) { var veGoc = W.ve;
      W.ve = function () { veGoc.apply(this, arguments);
        var d = W.DL; if (!d || !d.cho_tt || !d.zh) return;
        var ds = document.getElementById("ds"); if (!ds) return;
        var h = '<div style="margin:14px 0 4px;font-weight:bold;color:#555">⏳ 等組長審核 · Chờ tổ trưởng duyệt (' + d.cho_tt.length + ')</div>';
        h += d.cho_tt.map(function (t) { return '<div class="the" style="opacity:.75;background:#f4f4f4">👤 <b>' + t.ten + '</b> · ' + t.tu + (t.den != t.tu ? " → " + t.den : "") +
          ' · ' + t.so_ngay + ' 天 · ' + t.loai + '<br><span class="mo">組長批准後才能審核 · Tổ trưởng duyệt xong mới tới lượt chủ quản</span></div>'; }).join("") ||
          '<p class="mo">—</p>';
        ds.insertAdjacentHTML("beforeend", h); };
    }
    /* ban tap: don toi ngay, khong can dong "dang ghi nhan 5 phut" */
    if (typeof W.themDangGui == "function") W.themDangGui = function () {};
    /* tu dang nhap khi mo tu trang tap */
    var tu = Q.get("vao");
    if (tu) {
      var ma = document.getElementById("ma"), cc = document.getElementById("cccd");
      if (ma) ma.value = laDuyet() ? "1234" : (Q.get("ma") || "8");
      if (cc) cc.value = "0000";
      setTimeout(function () { try { W.vao(); } catch (e) {} }, 300);
    }
  });
})(window);
