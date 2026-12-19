/* حسابات جزاره الإمبراطور - app */
(function () {
  'use strict';

  var KEY = 'hasabat_embrator_v1';
  var DEFAULT_ITEMS = ['كندوز', 'بتلو', 'ضاني', 'مفرومة', 'كفتة', 'سجق', 'كبدة', 'قلب', 'كلاوي',
    'ممبار', 'فراخ', 'بط', 'رقبة', 'موزة', 'ستيك', 'شاورما', 'دهن', 'عظم'];
  var DEFAULT_TYPES = ['عمالة', 'إيجار', 'كهربا', 'مواصلات', 'أكياس', 'ثلج', 'أخرى'];
  var MIN_BY_ITEM = { 'كندوز': 10, 'كبدة': 3, 'قلب': 2, 'كلاوي': 2, 'ممبار': 2, 'بط': 3 };
  var DEFAULT_MIN = 5;
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var MONTH_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------------- state ---------------- */
  function blank() {
    return { sales: [], purchases: [], expenses: [], items: DEFAULT_ITEMS.slice(), types: DEFAULT_TYPES.slice(), min: {}, seq: 1, payments: [] };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return blank();
      s.sales = Array.isArray(s.sales) ? s.sales : [];
      s.purchases = Array.isArray(s.purchases) ? s.purchases : [];
      s.expenses = Array.isArray(s.expenses) ? s.expenses : [];
      s.items = Array.isArray(s.items) && s.items.length ? s.items : DEFAULT_ITEMS.slice();
      s.types = Array.isArray(s.types) && s.types.length ? s.types : DEFAULT_TYPES.slice();
      s.min = (s.min && typeof s.min === 'object') ? s.min : {};
      s.payments = Array.isArray(s.payments) ? s.payments : [];
      s.seq = typeof s.seq === 'number' ? s.seq : 1;
      return s;
    } catch (e) { return blank(); }
  }
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('مش قادر يحفظ، المساحة مليانة'); }
  }
  function uid() { state.seq = (state.seq || 1) + 1; return 'e' + Date.now().toString(36) + state.seq; }

  var META_KEY = 'hasabat_embrator_meta';
  function readMeta() {
    try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function writeMeta(m) {
    try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function daysSince(isoStr) {
    if (!isoStr) return 999;
    var a = new Date(isoStr + 'T00:00:00');
    var b = new Date(today() + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  }

  /* ---------------- helpers ---------------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function dmy(s) { if (!s) return ''; var p = String(s).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : s; }
  function money(n) { return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function qty(n) { return (Math.round((Number(n) || 0) * 1000) / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sum(a, f) { var t = 0; for (var i = 0; i < a.length; i++) t += f(a[i]) || 0; return t; }
  function amount(e, kind) { return kind === 'expenses' ? (e.amount || 0) : (e.total || 0); }
  function listOf(kind) { return state[kind] || []; }
  function allOps() {
    var out = [];
    ['sales', 'purchases', 'expenses'].forEach(function (k) {
      listOf(k).forEach(function (e) { out.push({ kind: k, e: e }); });
    });
    out.sort(function (a, b) {
      if (a.e.date === b.e.date) return String(a.e.id) < String(b.e.id) ? 1 : -1;
      return a.e.date < b.e.date ? 1 : -1;
    });
    return out;
  }
  function periodStart(p) {
    var d = new Date();
    if (p === 'day') return today();
    if (p === 'week') { var w = new Date(d.getTime() - 6 * 86400000); return iso(w); }
    if (p === 'month') return iso(new Date(d.getFullYear(), d.getMonth(), 1));
    if (p === 'year') return iso(new Date(d.getFullYear(), 0, 1));
    return '0000-00-00';
  }
  function periodLabel(p) {
    var d = new Date();
    if (p === 'day') return 'النهارده ' + dmy(today());
    if (p === 'week') return 'آخر ٧ أيام';
    if (p === 'month') return MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    if (p === 'year') return 'سنة ' + d.getFullYear();
    return 'كل الفترات';
  }
  function inPeriod(dateStr, p) {
    if (p === 'all') return true;
    return dateStr >= periodStart(p) && dateStr <= today();
  }
  function totalsFor(p) {
    var s = sum(listOf('sales').filter(function (e) { return inPeriod(e.date, p); }), function (e) { return e.total; });
    var pu = sum(listOf('purchases').filter(function (e) { return inPeriod(e.date, p); }), function (e) { return e.total; });
    var ex = sum(listOf('expenses').filter(function (e) { return inPeriod(e.date, p); }), function (e) { return e.amount; });
    return { sales: s, purch: pu, exp: ex, profit: s - pu - ex };
  }
  function minOf(item) {
    if (Object.prototype.hasOwnProperty.call(state.min, item)) {
      var v = Number(state.min[item]);
      if (isFinite(v) && v >= 0) return v;
    }
    return MIN_BY_ITEM[item] !== undefined ? MIN_BY_ITEM[item] : DEFAULT_MIN;
  }
  function stockOf(item) {
    var bought = sum(listOf('purchases'), function (e) { return e.item === item ? e.qty || 0 : 0; });
    var sold = sum(listOf('sales'), function (e) { return e.item === item ? e.qty || 0 : 0; });
    var min = minOf(item);
    return { bought: bought, sold: sold, left: Math.round((bought - sold) * 1000) / 1000, min: min, low: bought > 0 && bought - sold < min };
  }
  function lowItems() { return state.items.filter(function (i) { return stockOf(i).low; }); }

  function openDebts(side) {
    var list = side === 'out' ? listOf('sales') : listOf('purchases');
    return list.filter(function (e) { return e.pay === 'آجل' && !e.settled; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  function openDebtTotal(side) { return sum(openDebts(side), function (e) { return e.total || 0; }); }
  function nameOf(e, side) { return (side === 'out' ? e.customer : e.supplier) || ''; }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  /* ---------------- navigation ---------------- */
  var VIEWS = ['home', 'ops', 'reports', 'stock', 'more', 'debt', 'statement'];
  var view = 'home';
  function show(v) {
    if (VIEWS.indexOf(v) === -1) v = 'home';
    view = v;
    VIEWS.forEach(function (x) { var el = document.getElementById('view-' + x); if (el) el.hidden = (x !== v); });
    $$('.tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === v); });
    window.scrollTo(0, 0);
    render();
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    var t = today();
    var d = new Date();
    var all = totalsFor('all');
    var day = totalsFor('day');
    $('#date-chip').textContent = 'اليوم ' + dmy(t);
    $('#topbar-sub').textContent = MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    $('#home-balance').textContent = money(all.profit);
    $('#home-sales').textContent = money(all.sales);
    $('#home-purch').textContent = money(all.purch);
    $('#home-exp').textContent = money(all.exp);
    $('#home-today-date').textContent = dmy(t);
    $('#home-today-sales').textContent = money(day.sales);
    $('#home-today-exp').textContent = money(day.exp);
    $('#home-today-profit').textContent = money(day.profit);
    var mon = totalsFor('month');
    $('#home-month-label').textContent = MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    $('#home-month-sales').textContent = money(mon.sales);
    $('#home-month-exp').textContent = money(mon.exp);
    $('#home-month-profit').textContent = money(mon.profit);
    $('#home-bal-credit-out').textContent = money(debtsTotalOut());
    $('#home-bal-credit-in').textContent = money(debtsTotal('in'));
    $('#home-bal-stock').textContent = money(stockValue());
    var cs = cashSummary();
    var cashEl = $('#home-bal-cash');
    cashEl.textContent = money(cs.net);
    cashEl.className = cs.net < 0 ? 'neg' : '';
    $('#home-credit-out').textContent = money(debtsTotalOut());
    $('#home-credit-in').textContent = money(debtsTotal('in'));

    var low = lowItems();
    var card = $('#low-card');
    if (low.length) {
      card.hidden = false;
      $('#home-low-list').innerHTML = low.slice(0, 5).map(function (i) {
        var st = stockOf(i);
        return '<div class="low-item"><b>' + esc(i) + '</b><span>الباقي ' + qty(st.left) + ' · اطلب ' + qty(st.min - st.left) + '</span></div>';
      }).join('');
    } else { card.hidden = true; }

    var ops = allOps().slice(0, 5);
    $('#home-ops').innerHTML = ops.length ? ops.map(opRow).join('') : '<div class="empty">مفيش عمليات لسه. اضغط «بيعة جديدة» وابدأ.</div>';
  }

  /* ---------------- op rows ---------------- */
  var KIND_LABEL = { sales: 'مبيعات', purchases: 'مشتريات', expenses: 'مصاريف' };
  var KIND_ICON = { sales: '↑', purchases: '↓', expenses: '≡' };
  function opRow(item) {
    var k = item.kind, e = item.e;
    var name = k === 'expenses' ? e.type : e.item;
    var sub = dmy(e.date);
    if (k !== 'expenses') sub += ' · ' + qty(e.qty) + ' × ' + money(e.price);
    if (k === 'purchases' && e.supplier) sub += ' · ' + esc(e.supplier);
    var tag = (k !== 'expenses' && e.pay === 'آجل') ? '<span class="tag credit">آجل</span>' : '';
    var cls = k === 'sales' ? 'in' : 'out';
    return '<div class="op" data-id="' + esc(e.id) + '" data-kind="' + k + '">' +
      '<div class="op-ico ' + k + '">' + KIND_ICON[k] + '</div>' +
      '<div class="op-main">' +
        '<div class="op-name">' + esc(name) + tag + '</div>' +
        '<div class="op-sub">' + sub + '</div>' +
      '</div>' +
      '<div class="op-amt ' + cls + '">' + (k === 'sales' ? '+' : '−') + money(amount(e, k)) + '</div>' +
      '<button class="op-del" data-del="' + esc(e.id) + '" data-kind="' + k + '" aria-label="امسح">✕</button>' +
      '</div>';
  }

  /* ---------------- ops view ---------------- */
  var opsType = 'all', opsPeriod = 'all';
  function renderOps() {
    var list = allOps().filter(function (x) {
      if (opsType !== 'all' && x.kind !== opsType) return false;
      return inPeriod(x.e.date, opsPeriod);
    });
    var s = sum(list.filter(function (x) { return x.kind === 'sales'; }), function (x) { return x.e.total; });
    var p = sum(list.filter(function (x) { return x.kind === 'purchases'; }), function (x) { return x.e.total; });
    var e = sum(list.filter(function (x) { return x.kind === 'expenses'; }), function (x) { return x.e.amount; });
    $('#ops-sum').textContent = list.length + ' عملية · مبيعات ' + money(s) + ' · مشتريات ' + money(p) + ' · مصاريف ' + money(e) + ' · المكسب ' + money(s - p - e);
    $('#ops-list').innerHTML = list.length ? list.map(opRow).join('') : '<div class="empty">مفيش عمليات في الفلتر ده.</div>';
  }

  /* ---------------- reports ---------------- */
  var repPeriod = 'month';
  function renderReports() {
    var t = totalsFor(repPeriod);
    $('#rep-label').textContent = periodLabel(repPeriod);
    $('#rep-profit').textContent = money(t.profit);
    $('#rep-sales').textContent = money(t.sales);
    $('#rep-purch').textContent = money(t.purch);
    $('#rep-exp').textContent = money(t.exp);
    var cnt = listOf('sales').concat(listOf('purchases'), listOf('expenses')).filter(function (e) { return inPeriod(e.date, repPeriod); }).length;
    $('#rep-count').textContent = cnt;

    var d = new Date();
    var bars = [];
    for (var i = 11; i >= 0; i--) {
      var dt = new Date(d.getFullYear(), d.getMonth() - i, 1);
      var ym = dt.getFullYear() + '-' + pad(dt.getMonth() + 1);
      var s = sum(listOf('sales').filter(function (e) { return String(e.date).slice(0, 7) === ym; }), function (e) { return e.total; });
      var p = sum(listOf('purchases').filter(function (e) { return String(e.date).slice(0, 7) === ym; }), function (e) { return e.total; });
      var x = sum(listOf('expenses').filter(function (e) { return String(e.date).slice(0, 7) === ym; }), function (e) { return e.amount; });
      bars.push({ label: MONTH_SHORT[dt.getMonth()], v: s - p - x });
    }
    var max = Math.max.apply(null, bars.map(function (b) { return Math.abs(b.v); }).concat([1]));
    $('#rep-bars').innerHTML = bars.map(function (b) {
      var h = Math.max(3, Math.round(Math.abs(b.v) / max * 100));
      return '<div class="bar-wrap"><div class="bar' + (b.v < 0 ? ' neg' : '') + '" style="height:' + h + '%" title="' + money(b.v) + '"></div><span class="bar-label">' + b.label + '</span></div>';
    }).join('');

    var byItem = {};
    listOf('sales').forEach(function (e) { byItem[e.item] = (byItem[e.item] || 0) + (e.total || 0); });
    var top = Object.keys(byItem).map(function (k) { return { name: k, v: byItem[k] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 5);
    var tmax = top.length ? top[0].v : 1;
    $('#rep-top').innerHTML = top.length ? top.map(function (x) {
      return '<div class="top-row"><span class="nm">' + esc(x.name) + '</span><span class="bar-bg"><span class="bar-fill" style="width:' + Math.round(x.v / tmax * 100) + '%"></span></span><span class="val">' + money(x.v) + '</span></div>';
    }).join('') : '<div class="empty">مفيش مبيعات لسه.</div>';

    var debit = debtsTotalOut();
    var credit = debtsTotal('in');
    $('#rep-debit').textContent = money(debit);
    $('#rep-credit').textContent = money(credit);
    $('#rep-drawer-net').textContent = money(debit - credit);
  }

  function reportText() {
    var t = totalsFor(repPeriod);
    var lines = [];
    lines.push('حسابات جزاره الإمبراطور');
    lines.push('الفترة: ' + periodLabel(repPeriod));
    lines.push('تاريخ التقرير: ' + dmy(today()));
    lines.push('');
    lines.push('المبيعات: ' + money(t.sales));
    lines.push('المشتريات: ' + money(t.purch));
    lines.push('المصاريف: ' + money(t.exp));
    lines.push('المكسب: ' + money(t.profit));
    lines.push('');
    lines.push('ليك عند الناس: ' + money(debtsTotalOut()));
    lines.push('عليك للموردين: ' + money(debtsTotal('in')));
    lines.push('');
    lines.push('المخزون:');
    state.items.forEach(function (i) {
      var st = stockOf(i);
      if (!st.bought && !st.sold) return;
      lines.push('  ' + i + ': اتشرى ' + qty(st.bought) + ' · اتباع ' + qty(st.sold) + ' · الباقي ' + qty(st.left) + (st.low ? ' (ناقص)' : ''));
    });
    return lines.join('\n');
  }

  /* ---------------- debt ---------------- */
  function settle(id, side) {
    var kind = side === 'out' ? 'sales' : 'purchases';
    var e = findEntry(kind, id);
    if (!e) return;
    e.settled = true;
    save(); render(); renderDebt();
    toast(side === 'out' ? 'اتحسبت متحصّلة' : 'اتحسبت متدفعة');
  }
  function openDebtView(side) { debtSide = side === 'in' ? 'in' : 'out'; renderDebt(); show('debt'); }

  /* ---------------- stock ---------------- */
  function renderStock() {
    var rows = state.items.map(function (i) { return { item: i, st: stockOf(i) }; });
    rows.sort(function (a, b) {
      var al = a.st.low ? 0 : 1, bl = b.st.low ? 0 : 1;
      if (al !== bl) return al - bl;
      return a.item.localeCompare(b.item, 'ar');
    });
    $('#stock-list').innerHTML = rows.map(function (r) {
      var st = r.st;
      var flag = (st.bought === 0 && st.sold === 0) ? 'لسه مفيش حركة' : (st.low ? 'ناقص · اطلب ' + qty(st.min - st.left) : 'تمام');
      var cls = (st.bought === 0 && st.sold === 0) ? 'none' : (st.low ? 'low' : 'ok');
      return '<div class="stock-row' + (st.low ? ' low' : '') + '">' +
        '<div class="stock-name">' + esc(r.item) + '</div>' +
        '<div class="stock-flag ' + cls + '">' + flag + '</div>' +
        '<div class="stock-nums">اتشرى ' + qty(st.bought) + ' · اتباع ' + qty(st.sold) + ' · الباقي ' + qty(st.left) + '</div>' +
        '<label class="stock-min">أقل حد <input type="number" inputmode="decimal" step="0.5" min="0" value="' + st.min + '" data-min="' + esc(r.item) + '"></label>' +
        '</div>';
    }).join('');
  }

  /* ---------------- more ---------------- */
  function renderMore() {
    $('#more-items-count').textContent = state.items.length + ' صنف';
    $('#more-cats-count').textContent = state.types.length + ' تصنيف';
    $('#more-alerts-count').textContent = lowItems().length + ' ناقص';

    var m = readMeta();
    var last = m.lastBackup || '';
    var el = $('#more-backup-status');
    if (el) el.textContent = last ? 'آخر نسخة ' + dmy(last) : 'لسه مفيش نسخة';

    var box = $('#backup-reminder');
    if (!box) return;
    var d = daysSince(last);
    var hasData = (state.sales.length + state.purchases.length + state.expenses.length) > 0;
    if (!hasData) { box.hidden = true; return; }
    box.hidden = false;
    if (!last) {
      box.className = 'card reminder';
      box.innerHTML = '<h2>خد نسخة احتياطية</h2><p>لسه معملتش ولا نسخة. لو التطبيق اتمسح أو الموبايل اتغير، الشغل كله هيضيع. النسخة ملف بيتحفظ في ملفات الموبايل بتاعتك.</p><button class="btn" id="btn-backup-now">اعمل نسخة دلوقتي</button>';
    } else if (d >= 3) {
      box.className = 'card reminder';
      box.innerHTML = '<h2>بقالك ' + d + ' أيام من غير نسخة</h2><p>آخر نسخة كانت ' + dmy(last) + '. خد نسخة عشان لو حصل حاجة ترجع الشغل.</p><button class="btn" id="btn-backup-now">اعمل نسخة دلوقتي</button>';
    } else {
      box.className = 'card reminder backup-ok';
      box.innerHTML = '<h2>النسخة الأخيرة ' + dmy(last) + '</h2><p>تمام، آخر نسخة قريبة. خد نسخة جديدة في آخر كل أسبوع.</p>';
    }
  }
  function openPanel(which) {
    var box = $('#more-panel');
    box.hidden = false;
    if (which === 'items') {
      box.innerHTML = '<h3 class="panel-title">الأصناف</h3><p class="panel-note">امسح صنف مش بتستخدمه، أو ضيف صنف من زرار + في صفحة المخزون.</p>' +
        state.items.map(function (i) {
          return '<div class="panel-row"><span class="grow">' + esc(i) + '</span><button class="btn btn-danger btn-sm" data-rm-item="' + esc(i) + '">امسح</button></div>';
        }).join('');
    } else if (which === 'cats') {
      box.innerHTML = '<h3 class="panel-title">تصنيفات المصاريف</h3>' +
        state.types.map(function (t) {
          return '<div class="panel-row"><span class="grow">' + esc(t) + '</span><button class="btn btn-danger btn-sm" data-rm-cat="' + esc(t) + '">امسح</button></div>';
        }).join('') +
        '<div class="panel-row"><input id="new-cat" type="text" placeholder="تصنيف جديد" style="flex:1 1 auto;padding:9px 11px;border:1px solid var(--line);border-radius:10px;font:inherit"><button class="btn btn-primary btn-sm" id="add-cat">ضيف</button></div>';
    } else if (which === 'alerts') {
      var low = lowItems();
      box.innerHTML = '<h3 class="panel-title">التنبيهات</h3>' +
        (low.length ? low.map(function (i) {
          var st = stockOf(i);
          return '<div class="panel-row"><span class="grow">' + esc(i) + ' · الباقي ' + qty(st.left) + '</span><span class="tag credit">اطلب ' + qty(st.min - st.left) + '</span></div>';
        }).join('') : '<p class="panel-note">كل الأصناف فوق الحد. تمام.</p>') +
        '<p class="panel-note">غيّر «أقل حد» لكل صنف من صفحة المخزون.</p>';
    } else if (which === 'backup') {
      var lastB = (readMeta().lastBackup) || '';
      box.innerHTML = '<h3 class="panel-title">النسخ الاحتياطي</h3>' +
        '<p class="panel-note">النسخة الاحتياطية ملف بيتحفظ على جهازك إنت: على الآيفون في تطبيق «الملفات» (أو iCloud لو مفعّل)، وعلى الأندرويد في مجلد التنزيلات. الملف اسمه زي hasabat-embrator-' + today() + '.json.</p>' +
        '<p class="panel-note">دي مش مزامنة. مفيش حاجة بتروح لسيرفر، ومفيش حاجة بتنتقل لوحدها بين موبايلين. الملف هو اللي ينقلك من موبايل لموبايل، أو يرجعك لو التطبيق اتمسح أو بياناته اتشالت.</p>' +
        '<p class="panel-note">آخر نسخة: ' + (lastB ? dmy(lastB) : 'لسه مفيش') + '</p>' +
        '<div class="panel-row"><button class="btn btn-primary btn-sm" id="btn-backup">نسخ احتياطي</button>' +
        '<button class="btn btn-ghost btn-sm" id="btn-restore">استعادة من ملف</button>' +
        '<input type="file" id="file-restore" accept="application/json,.json" hidden></div>' +
        '<p class="panel-note" style="margin-top:8px">الاستعادة بتستبدل اللي على الموبايل باللي في الملف، وهنسألك قبل ما نمسح.</p>' +
        '<div class="panel-row"><button class="btn btn-danger btn-sm" id="btn-wipe">مسح كل البيانات</button></div>';
    } else if (which === 'about') {
      box.innerHTML = '<h3 class="panel-title">عن التطبيق</h3>' +
        '<p class="panel-note">حسابات جزاره الإمبراطور. مبيعات ومشتريات ومصاريف ومخزون، والأرقام بتتحسب لوحدها. البيانات محفوظة على الموبايل، والتطبيق شغال من غير نت.</p>' +
        '<p class="panel-note">المكسب = المبيعات ناقص المشتريات ناقص المصاريف. يوم بتشتري فيه بضاعة كتير ممكن يبان مكسبه قليل، وده طبيعي لأن البضاعة لسه في المحل.</p>' +
        '<p class="panel-note">الإصدار ٢.٠</p>';
    }
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------- sheet / form ---------------- */
  var draftType = 'sales';
  function openSheet(kind, entry) {
    var editing = !!entry;
    draftType = kind;
    $('#f-id').value = editing ? entry.id : '';
    $('#sheet-title').textContent = editing ? 'تعديل العملية' : 'أضف عملية جديدة';
    $$('#f-type-seg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-type') === kind); });

    var isExp = kind === 'expenses';
    $('#wrap-item').hidden = isExp;
    $('#wrap-supplier').hidden = kind !== 'purchases';
    $('#wrap-customer').hidden = kind !== 'sales';
    $('#wrap-qty-price').hidden = isExp;
    $('#wrap-amount').hidden = !isExp;
    $('#wrap-exp-type').hidden = !isExp;
    $('#wrap-pay').hidden = isExp;

    $('#f-date').value = editing ? entry.date : today();
    $('#f-item').value = (editing && entry.item) ? entry.item : '';
    $('#f-qty').value = (editing && entry.qty != null) ? entry.qty : '';
    $('#f-price').value = (editing && entry.price != null) ? entry.price : '';
    $('#f-supplier').value = (editing && entry.supplier) ? entry.supplier : '';
    $('#f-customer').value = (editing && entry.customer) ? entry.customer : '';
    $('#f-type-exp').value = (editing && entry.type) ? entry.type : (state.types[0] || 'أخرى');
    $('#f-amount').value = (editing && entry.amount != null) ? entry.amount : '';
    $('#f-pay').value = (editing && entry.pay) ? entry.pay : 'كاش';
    $('#f-note').value = (editing && entry.note) ? entry.note : '';
    $('#form-error').hidden = true;
    updateAmount();

    $('#sheet-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    $('#sheet-backdrop').hidden = true;
    document.body.style.overflow = '';
  }
  function updateAmount() {
    var v;
    if (draftType === 'expenses') { v = Number($('#f-amount').value) || 0; }
    else { v = (Number($('#f-qty').value) || 0) * (Number($('#f-price').value) || 0); }
    $('#f-total').textContent = money(v);
  }
  function formError(m) { var el = $('#form-error'); el.textContent = m; el.hidden = false; }

  function submitForm(ev) {
    ev.preventDefault();
    var kind = draftType;
    var id = $('#f-id').value;
    var date = $('#f-date').value || today();
    var note = $('#f-note').value.trim();
    var rec;
    if (kind === 'expenses') {
      var amt = Number($('#f-amount').value);
      if (!isFinite(amt) || amt <= 0) { formError('اكتب المبلغ.'); return; }
      rec = { id: id || uid(), date: date, type: $('#f-type-exp').value, amount: Math.round(amt * 100) / 100, note: note };
    } else {
      var item = $('#f-item').value.trim();
      var q = Number($('#f-qty').value);
      var p = Number($('#f-price').value);
      if (!item) { formError('اكتب اسم الصنف.'); return; }
      if (!isFinite(q) || q <= 0) { formError('اكتب الكيلو أو العدد.'); return; }
      if (!isFinite(p) || p < 0) { formError('اكتب سعر الكيلو.'); return; }
      rec = { id: id || uid(), date: date, item: item, qty: q, price: p, total: Math.round(q * p * 100) / 100, pay: $('#f-pay').value, note: note };
      if (kind === 'purchases') rec.supplier = $('#f-supplier').value.trim();
      if (kind === 'sales') rec.customer = $('#f-customer').value.trim();
      if (id) { var old = findEntry(kind, id); if (old && old.settled) rec.settled = true; }
      if (state.items.indexOf(item) === -1) state.items.push(item);
    }
    var list = state[kind];
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === rec.id) { idx = i; break; }
    if (idx >= 0) list[idx] = rec; else list.push(rec);
    save();
    closeSheet();
    render();
    toast(idx >= 0 ? 'اتعدل' : 'اتحفظ');
  }

  function findEntry(kind, id) {
    var l = listOf(kind);
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  var pendingDel = '';
  function askDelete(kind, id) {
    var e = findEntry(kind, id);
    if (!e) return;
    if (pendingDel !== id) { pendingDel = id; toast('اضغط ✕ تاني عشان تمسح'); return; }
    state[kind] = listOf(kind).filter(function (x) { return x.id !== id; });
    pendingDel = '';
    save();
    render();
    toast('اتمسح');
  }

  /* ---------------- export ---------------- */
  function csvCell(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
  function csvRow(a) { return a.map(csvCell).join(','); }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
  }
  function exportCSV() {
    var L = [];
    L.push(csvRow(['حسابات جزاره الإمبراطور']));
    L.push(csvRow(['تاريخ التصدير', dmy(today())]));
    L.push('');
    L.push(csvRow(['المبيعات']));
    L.push(csvRow(['التاريخ', 'الصنف', 'الكيلو / العدد', 'سعر الكيلو', 'الإجمالي', 'الدفع', 'ملاحظات']));
    listOf('sales').forEach(function (e) { L.push(csvRow([dmy(e.date), e.item, e.qty, e.price, e.total, e.pay, e.note || ''])); });
    L.push('');
    L.push(csvRow(['المشتريات']));
    L.push(csvRow(['التاريخ', 'المورد', 'الصنف', 'الكيلو / العدد', 'سعر الكيلو', 'الإجمالي', 'الدفع', 'ملاحظات']));
    listOf('purchases').forEach(function (e) { L.push(csvRow([dmy(e.date), e.supplier || '', e.item, e.qty, e.price, e.total, e.pay, e.note || ''])); });
    L.push('');
    L.push(csvRow(['المصاريف']));
    L.push(csvRow(['التاريخ', 'التصنيف', 'المبلغ', 'ملاحظات']));
    listOf('expenses').forEach(function (e) { L.push(csvRow([dmy(e.date), e.type, e.amount, e.note || ''])); });
    L.push('');
    L.push(csvRow(['الديون (آجل على العملاء)']));
    L.push(csvRow(['العميل', 'إجمالي الآجل', 'المدفوع', 'الباقي']));
    buildParties('out').forEach(function (p) { L.push(csvRow([p.name, p.credit, p.paid, p.balance])); });
    L.push(csvRow(['إجمالي اللي ليك', debtsTotal('out')]));
    L.push('');
    L.push(csvRow(['عليك للموردين (آجل)']));
    L.push(csvRow(['المورد', 'إجمالي الآجل', 'المدفوع', 'الباقي']));
    buildParties('in').forEach(function (p) { L.push(csvRow([p.name, p.credit, p.paid, p.balance])); });
    L.push(csvRow(['إجمالي اللي عليك', debtsTotal('in')]));
    L.push('');
    L.push(csvRow(['الدفعات']));
    L.push(csvRow(['التاريخ', 'الطرف', 'النوع', 'المبلغ', 'ملاحظات']));
    (state.payments || []).forEach(function (pm) { L.push(csvRow([dmy(pm.date), pm.party || '', paySideOf(pm) === 'in' ? 'مورد' : 'عميل', pm.amount, pm.note || ''])); });
    L.push('');
    L.push(csvRow(['المخزون']));
    L.push(csvRow(['الصنف', 'اتشرى', 'اتباع', 'الباقي', 'أقل حد']));
    state.items.forEach(function (i) {
      var st = stockOf(i);
      if (!st.bought && !st.sold) return;
      L.push(csvRow([i, st.bought, st.sold, st.left, st.min]));
    });
    L.push('');
    L.push(csvRow(['الملخص']));
    ['day', 'week', 'month', 'year', 'all'].forEach(function (p) {
      var t = totalsFor(p);
      L.push(csvRow([periodLabel(p), t.sales, t.purch, t.exp, t.profit]));
    });
    download('hasabat-embrator-' + today() + '.csv', '\ufeff' + L.join('\r\n'), 'text/csv;charset=utf-8');
    toast('الملف اتحمّل');
  }
  function backup() {
    var name = 'hasabat-embrator-' + today() + '.json';
    download(name, JSON.stringify({ app: 'hasabat-embrator', version: 2, exported_at: new Date().toISOString(), data: state }, null, 2), 'application/json');
    var m = readMeta(); m.lastBackup = today(); writeMeta(m);
    renderMore();
    toast('النسخة اتحمّلت: ' + name);
  }
  function restore(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var p = JSON.parse(String(r.result));
        var d = p && p.data ? p.data : p;
        if (!d || !Array.isArray(d.sales) || !Array.isArray(d.purchases) || !Array.isArray(d.expenses)) throw new Error('bad');
        var cnt = (d.sales || []).length + (d.purchases || []).length + (d.expenses || []).length;
        if (!window.confirm('هيتم استبدال كل البيانات اللي على الموبايل بالنسخة دي (' + cnt + ' عملية). نكمل؟')) return;
        state = {
          sales: d.sales, purchases: d.purchases, expenses: d.expenses,
          items: Array.isArray(d.items) && d.items.length ? d.items : DEFAULT_ITEMS.slice(),
          types: Array.isArray(d.types) && d.types.length ? d.types : DEFAULT_TYPES.slice(),
          min: d.min || {}, seq: d.seq || 1,
          payments: Array.isArray(d.payments) ? d.payments : []
        };
        save();
        var mm = readMeta(); mm.lastRestore = today(); writeMeta(mm);
        render(); toast('البيانات رجعت من النسخة');
      } catch (e) { window.alert('الملف مش مقروء.'); }
    };
    r.readAsText(file);
  }


  /* ---------------- الديون: الأطراف والدفعات ---------------- */
  var NO_NAME = 'عميل بدون اسم';
  var NO_NAME_IN = 'مورد بدون اسم';
  var debtSide = 'out';
  var openPartySide = 'out', openPartyKey = '', paySide = 'out', payKey = '', stmtSide = 'out', stmtKey = '', pendingPayDel = '';
  function pkey(name) { return String(name == null ? '' : name).trim(); }
  function plabel(k, side) { return k || (side === 'in' ? NO_NAME_IN : NO_NAME); }
  function creditEntries(side) { return side === 'in' ? listOf('purchases').filter(function (e) { return e.pay === 'آجل'; }) : listOf('sales').filter(function (e) { return e.pay === 'آجل'; }); }
  function lineDesc(e, side) { return side === 'in' ? 'شراء ' + e.item + ' · ' + qty(e.qty) + ' × ' + money(e.price) : e.item + ' · ' + qty(e.qty) + ' × ' + money(e.price); }
  function partyField(e, side) { return side === 'in' ? e.supplier : e.customer; }
  function paySideOf(pm) { return (pm && pm.side === 'in') ? 'in' : 'out'; }

  function buildParties(side) {
    side = (side === 'in') ? 'in' : 'out';
    var map = {}, order = [];
    function slot(k) {
      if (!map[k]) { map[k] = { key: k, name: plabel(k, side), credit: 0, paid: 0, entries: [], payments: [] }; order.push(k); }
      return map[k];
    }
    creditEntries(side).forEach(function (e) {
      var p = slot(pkey(partyField(e, side)));
      p.entries.push(e);
      p.credit += Number(e.total) || 0;
      if (e.settled) p.paid += Number(e.total) || 0;
    });
    (state.payments || []).forEach(function (pm) {
      if (paySideOf(pm) !== side) return;
      var p = slot(pkey(pm.party));
      p.payments.push(pm);
      p.paid += Number(pm.amount) || 0;
    });
    return order.map(function (k) {
      var p = map[k];
      p.credit = Math.round(p.credit * 100) / 100;
      p.paid = Math.round(p.paid * 100) / 100;
      p.balance = Math.round((p.credit - p.paid) * 100) / 100;
      if (p.balance < 0) p.balance = 0;
      return p;
    });
  }
  function partyByKey(side, k) {
    var all = buildParties(side);
    for (var i = 0; i < all.length; i++) if (all[i].key === k) return all[i];
    return null;
  }
  function owingParties(side) {
    return buildParties(side).filter(function (p) { return p.balance > 0.004; })
      .sort(function (a, b) { if (b.balance !== a.balance) return b.balance - a.balance; return a.name < b.name ? -1 : 1; });
  }
  function settledParties(side) {
    return buildParties(side).filter(function (p) { return p.balance <= 0.004 && (p.payments.length || p.entries.length); })
      .sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  }
  function debtsTotal(side) { return Math.round(sum(owingParties(side), function (p) { return p.balance; }) * 100) / 100; }
  function debtsTotalOut() { return debtsTotal('out'); }

  /* ---------------- الكاش في الإيد والبضاعة في المخزن (من أول يوم) ---------------- */
  function cashSummary() {
    var cashIn = 0, cashOut = 0;
    listOf('sales').forEach(function (e) {
      if (e.pay === 'آجل') { if (e.settled) cashIn += Number(e.total) || 0; }
      else cashIn += Number(e.total) || 0;
    });
    listOf('purchases').forEach(function (e) {
      if (e.pay === 'آجل') { if (e.settled) cashOut += Number(e.total) || 0; }
      else cashOut += Number(e.total) || 0;
    });
    (state.payments || []).forEach(function (pm) {
      if (paySideOf(pm) === 'in') cashOut += Number(pm.amount) || 0;
      else cashIn += Number(pm.amount) || 0;
    });
    listOf('expenses').forEach(function (e) { cashOut += Number(e.amount) || 0; });
    return { cashIn: cashIn, cashOut: cashOut, net: Math.round((cashIn - cashOut) * 100) / 100 };
  }
  function stockValue() {
    var v = 0;
    state.items.forEach(function (item) {
      var q = 0, val = 0;
      listOf('purchases').forEach(function (e) {
        if (e.item !== item) return;
        q += Number(e.qty) || 0;
        val += Number(e.total) || 0;
      });
      if (!(q > 0)) return;
      var sold = 0;
      listOf('sales').forEach(function (e) { if (e.item === item) sold += Number(e.qty) || 0; });
      var left = q - sold;
      if (left > 0) v += left * (val / q);
    });
    return Math.round(v * 100) / 100;
  }
  function partyLines(p, side) {
    var lines = [];
    p.entries.forEach(function (e) {
      lines.push({ id: e.id, date: e.date, sort: String(e.date) + '1', text: lineDesc(e, side), credit: Number(e.total) || 0, payment: 0, settled: !!e.settled });
    });
    p.payments.forEach(function (pm) {
      lines.push({ id: pm.id, date: pm.date, sort: String(pm.date) + '2', text: 'دفعة' + (pm.note ? ' · ' + pm.note : ''), credit: 0, payment: Number(pm.amount) || 0, settled: false });
    });
    lines.sort(function (a, b) { return a.sort < b.sort ? -1 : (a.sort > b.sort ? 1 : 0); });
    return lines;
  }
  function linesHtml(p, side, withDel) {
    var ls = partyLines(p, side);
    if (!ls.length) return '<div class="empty">مفيش حركة على الحساب.</div>';
    return ls.map(function (l) {
      var val = l.payment ? ('−' + money(l.payment)) : ('+' + money(l.credit));
      return '<div class="stmt-line">' +
        '<span class="d">' + dmy(l.date) + '</span>' +
        '<span class="t">' + esc(l.text) + (l.settled ? ' <span class="tag">مسددة</span>' : '') + '</span>' +
        '<span class="v ' + (l.payment ? 'dr' : 'cr') + '">' + val + '</span>' +
        (withDel && l.payment ? '<button class="pay-del" data-del-pay="' + esc(l.id) + '" aria-label="امسح الدفعة">✕</button>' : '') +
        '</div>';
    }).join('');
  }

  function renderDebtParties() {
    var side = debtSide, out = side !== 'in';
    var list = owingParties(side), done = settledParties(side);
    $('#debt-title').textContent = out ? 'الديون' : 'عليك للموردين';
    $('#debt-sub').textContent = out ? 'إجمالي اللي ليك عند الناس' : 'إجمالي اللي عليك للموردين';
    $('#debt-total').textContent = money(debtsTotal(side));
    var noneMsg = out ? 'مفيش فلوس آجلة عند الناس.' : 'مفيش فلوس عليك للموردين.';
    $('#debt-note').textContent = list.length ? (list.length + ' ' + (out ? 'عميل عليه فلوس' : 'مورد عليك فلوس') + (done.length ? ' · ' + done.length + ' مسددين' : '')) : noneMsg;
    var sw = $('#debt-switch');
    if (sw) {
      Array.prototype.forEach.call(sw.querySelectorAll('[data-debt]'), function (b) {
        b.className = 'seg-btn' + (b.getAttribute('data-debt') === side ? ' on' : '');
      });
    }
    $('#debt-list').innerHTML = list.length ? list.map(function (p) {
      return '<div class="party-row">' +
        '<div class="party-main" data-party="' + esc(p.key) + '" data-side="' + side + '">' +
          '<div class="party-name">' + esc(p.name) + '</div>' +
          '<div class="party-sub">آجل ' + money(p.credit) + ' · مدفوع ' + money(p.paid) + '</div>' +
        '</div>' +
        '<div class="party-amt">' + money(p.balance) + '</div>' +
        '<button class="btn-pay" data-pay="' + esc(p.key) + '" data-side="' + side + '">دفعة</button>' +
        '</div>';
    }).join('') : '<div class="empty">' + noneMsg + '</div>';
    var card = $('#debt-settled-card');
    if (card) {
      card.hidden = !done.length;
      $('#debt-settled').innerHTML = done.map(function (p) {
        return '<div class="party-row">' +
          '<div class="party-main" data-party="' + esc(p.key) + '" data-side="' + side + '">' +
            '<div class="party-name">' + esc(p.name) + '</div>' +
            '<div class="party-sub">آجل ' + money(p.credit) + ' · مدفوع ' + money(p.paid) + '</div>' +
          '</div>' +
          '<div class="party-amt done">مسدد</div>' +
          '<button class="btn-pay" data-stmt="' + esc(p.key) + '" data-side="' + side + '">كشف</button>' +
          '</div>';
      }).join('');
    }
  }
  function renderDebt(side) { if (side) debtSide = (side === 'in') ? 'in' : 'out'; renderDebtParties(); }

  function openParty(side, key) {
    var p = partyByKey(side, key);
    if (!p) return;
    openPartySide = side; openPartyKey = key;
    $('#party-title').textContent = p.name;
    $('#party-credit').textContent = money(p.credit);
    $('#party-paid').textContent = money(p.paid);
    $('#party-balance').textContent = money(p.balance);
    var hint = $('#party-hint');
    if (hint) {
      if (side === 'in') { hint.textContent = 'باقي ' + money(p.balance) + ' من حساب ' + p.name; hint.hidden = false; }
      else { hint.hidden = true; hint.textContent = ''; }
    }
    $('#party-lines').innerHTML = linesHtml(p, side, true);
    $('#party-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeParty() { $('#party-backdrop').hidden = true; document.body.style.overflow = ''; }

  function openPay(side, key) {
    var p = partyByKey(side, key);
    if (!p) return;
    paySide = side; payKey = key;
    $('#pay-who').textContent = p.name + ' · الباقي ' + money(p.balance);
    $('#pay-amount').value = p.balance > 0 ? p.balance : '';
    $('#pay-date').value = today();
    $('#pay-note').value = '';
    $('#pay-error').hidden = true;
    $('#pay-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closePay() { $('#pay-backdrop').hidden = true; document.body.style.overflow = ''; }
  function submitPay(ev) {
    ev.preventDefault();
    var amt = Number($('#pay-amount').value);
    if (!isFinite(amt) || amt <= 0) { $('#pay-error').textContent = 'اكتب مبلغ الدفعة.'; $('#pay-error').hidden = false; return; }
    state.payments = state.payments || [];
    state.payments.push({ id: uid(), date: $('#pay-date').value || today(), party: payKey, side: paySide, amount: Math.round(amt * 100) / 100, note: $('#pay-note').value.trim() });
    save(); closePay();
    if (openPartyKey === payKey && openPartySide === paySide) openParty(paySide, payKey);
    render();
    toast('الدفعة اتسجلت');
  }
  function askDeletePayment(id) {
    if (pendingPayDel !== id) { pendingPayDel = id; toast('اضغط ✕ تاني عشان تمسح الدفعة'); return; }
    state.payments = (state.payments || []).filter(function (x) { return x.id !== id; });
    pendingPayDel = ''; save();
    if (openPartyKey) openParty(openPartySide, openPartyKey);
    render();
    toast('الدفعة اتمسحت');
  }

  function openStatement(side, key) {
    stmtSide = side; stmtKey = key;
    closeParty();
    show('statement');
    renderStatement();
  }
  function renderStatement() {
    var p = partyByKey(stmtSide, stmtKey);
    var out = stmtSide !== 'in';
    var kind = $('#stmt-kind');
    if (kind) kind.textContent = out ? 'كشف حساب عميل · بضاعة آجلة' : 'كشف حساب مورد · مشتريات آجلة';
    if (!p) {
      $('#stmt-name').textContent = '—';
      $('#stmt-lines').innerHTML = '<div class="empty">مفيش بيانات.</div>';
      return;
    }
    $('#stmt-name').textContent = p.name;
    $('#stmt-date').textContent = 'التاريخ ' + dmy(today());
    $('#stmt-lines').innerHTML = linesHtml(p, stmtSide, false);
    $('#stmt-credit').textContent = money(p.credit);
    $('#stmt-paid').textContent = money(p.paid);
    $('#stmt-due').textContent = money(p.balance);
    $('#stmt-due2').textContent = money(p.balance);
    $('#stmt-state').textContent = p.balance > 0 ? (out ? 'الباقي على العميل' : 'الباقي للمورد') : (out ? 'الحساب مسدد بالكامل' : 'حساب المورد مسدد بالكامل');
    $('#stmt-foot').textContent = 'كشف حساب من التطبيق · ' + dmy(today());
  }
  function bindDebts() {
    document.addEventListener('click', function (ev) {
      var party = ev.target.closest('[data-party]');
      if (party) { openParty(party.getAttribute('data-side') || 'out', party.getAttribute('data-party')); return; }
      var pay = ev.target.closest('[data-pay]');
      if (pay) { openPay(pay.getAttribute('data-side') || 'out', pay.getAttribute('data-pay')); return; }
      var stm = ev.target.closest('[data-stmt]');
      if (stm) { openStatement(stm.getAttribute('data-side') || 'out', stm.getAttribute('data-stmt')); return; }
      var delp = ev.target.closest('[data-del-pay]');
      if (delp) { askDeletePayment(delp.getAttribute('data-del-pay')); return; }
    });
    $('#party-close').addEventListener('click', closeParty);
    $('#party-pay').addEventListener('click', function () { closeParty(); openPay(openPartySide, openPartyKey); });
    $('#party-stmt').addEventListener('click', function () { openStatement(openPartySide, openPartyKey); });
    $('#pay-close').addEventListener('click', closePay);
    $('#pay-cancel').addEventListener('click', closePay);
    $('#pay-form').addEventListener('submit', submitPay);
    $('#pay-backdrop').addEventListener('click', function (ev) { if (ev.target === this) closePay(); });
    $('#party-backdrop').addEventListener('click', function (ev) { if (ev.target === this) closeParty(); });
    $('#stmt-back').addEventListener('click', function () { show('debt'); renderDebtParties(); });
    $('#stmt-back2').addEventListener('click', function () { show('debt'); renderDebtParties(); });
    $('#stmt-print').addEventListener('click', function () { window.print(); });
  }

  /* ---------------- render ---------------- */
  function render() {
    renderHome();
    renderOps();
    renderReports();
    renderStock();
    renderMore();
    renderDebt();
    $('#items-list').innerHTML = state.items.map(function (i) { return '<option value="' + esc(i) + '">'; }).join('');
    $('#f-type-exp').innerHTML = state.types.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('');
  }

  /* ---------------- events ---------------- */
  function bind() {
    $$('.tab').forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-view')); }); });
    $$('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-goto')); }); });
    $('#btn-settings').addEventListener('click', function () { show('more'); });

    document.addEventListener('click', function (ev) {
      var add = ev.target.closest('[data-add]');
      if (add) {
        var k = add.getAttribute('data-add');
        if (k === 'menu') { $('#pick-backdrop').hidden = false; return; }
        $('#pick-backdrop').hidden = true;
        openSheet(k, null);
        return;
      }
      var del = ev.target.closest('[data-del]');
      if (del) { askDelete(del.getAttribute('data-kind'), del.getAttribute('data-del')); return; }
      var main = ev.target.closest('.op-main');
      if (main) {
        var row = main.closest('.op');
        var kind = row.getAttribute('data-kind');
        var e = findEntry(kind, row.getAttribute('data-id'));
        if (e) openSheet(kind, e);
        return;
      }
      var per = ev.target.closest('[data-period]');
      if (per) {
        repPeriod = per.getAttribute('data-period');
        $$('#rep-period button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-period') === repPeriod); });
        show('reports');
        return;
      }
      var debt = ev.target.closest('[data-debt]');
      if (debt) { openDebtView(debt.getAttribute('data-debt')); return; }
      var st = ev.target.closest('[data-settle]');
      if (st) { settle(st.getAttribute('data-settle'), st.getAttribute('data-side')); return; }
      var more = ev.target.closest('[data-more]');
      if (more) { openPanel(more.getAttribute('data-more')); return; }
      var rmItem = ev.target.closest('[data-rm-item]');
      if (rmItem) {
        var it = rmItem.getAttribute('data-rm-item');
        state.items = state.items.filter(function (x) { return x !== it; });
        save(); render(); openPanel('items'); toast('اتمسح');
        return;
      }
      var rmCat = ev.target.closest('[data-rm-cat]');
      if (rmCat) {
        var c = rmCat.getAttribute('data-rm-cat');
        state.types = state.types.filter(function (x) { return x !== c; });
        save(); render(); openPanel('cats'); toast('اتمسح');
        return;
      }
      if (ev.target.id === 'add-cat') {
        var inp = $('#new-cat');
        var v = (inp.value || '').trim();
        if (v && state.types.indexOf(v) === -1) { state.types.push(v); save(); render(); openPanel('cats'); toast('اتضاف'); }
        return;
      }
      if (ev.target.id === 'btn-backup' || ev.target.id === 'btn-backup-now') { backup(); return; }
      if (ev.target.id === 'btn-restore') { $('#file-restore').click(); return; }
      if (ev.target.id === 'btn-wipe') {
        if (window.confirm('هيتم مسح كل البيانات نهائيًا. متأكد؟')) {
          state = blank(); save(); render(); openPanel('backup'); toast('اتمسح كله');
        }
        return;
      }
    });

    document.addEventListener('change', function (ev) {
      var m = ev.target.closest('[data-min]');
      if (m) {
        var item = m.getAttribute('data-min');
        var v = Number(m.value);
        if (!isFinite(v) || v < 0) v = DEFAULT_MIN;
        state.min[item] = v;
        save(); renderHome(); renderStock(); renderMore();
        return;
      }
      if (ev.target.id === 'file-restore' && ev.target.files && ev.target.files[0]) {
        restore(ev.target.files[0]);
        ev.target.value = '';
      }
    });

    $('#ops-type-filter').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ops-type]');
      if (!b) return;
      opsType = b.getAttribute('data-ops-type');
      $$('#ops-type-filter .chip').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderOps();
    });
    $('#ops-period-filter').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ops-period]');
      if (!b) return;
      opsPeriod = b.getAttribute('data-ops-period');
      $$('#ops-period-filter .chip').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderOps();
    });
    $('#rep-period').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-period]');
      if (!b) return;
      repPeriod = b.getAttribute('data-period');
      $$('#rep-period button').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderReports();
    });
    $('#btn-csv').addEventListener('click', exportCSV);
    $('#btn-pdf').addEventListener('click', function () {
      $('#rep-print-text').textContent = reportText();
      $('#rep-print-area').hidden = false;
      setTimeout(function () { window.print(); }, 120);
    });

    $('#fab').addEventListener('click', function () { $('#pick-backdrop').hidden = false; });
    $('#pick-close').addEventListener('click', function () { $('#pick-backdrop').hidden = true; });
    $('#pick-backdrop').addEventListener('click', function (ev) { if (ev.target === this) this.hidden = true; });

    $('#entry-form').addEventListener('submit', submitForm);
    $('#sheet-close').addEventListener('click', closeSheet);
    $('#btn-cancel').addEventListener('click', closeSheet);
    $('#sheet-backdrop').addEventListener('click', function (ev) { if (ev.target === this) closeSheet(); });
    $('#f-qty').addEventListener('input', updateAmount);
    $('#f-price').addEventListener('input', updateAmount);
    $('#f-amount').addEventListener('input', updateAmount);
    $('#f-type-seg').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-type]');
      if (!b) return;
      var id = $('#f-id').value;
      if (id) { closeSheet(); return; }
      openSheet(b.getAttribute('data-type'), null);
    });

    $('#btn-add-item').addEventListener('click', function () {
      var name = window.prompt('اسم الصنف الجديد:');
      if (!name) return;
      name = name.trim();
      if (!name) return;
      if (state.items.indexOf(name) === -1) { state.items.push(name); save(); render(); toast('الصنف اتضاف'); }
      else toast('الصنف موجود');
    });
  }

  /* ---------------- boot ---------------- */
  bindDebts();
  bind();
  render();
  show('home');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  window.__app = { state: function () { return state; }, today: today, totals: totalsFor, render: render };
})();
