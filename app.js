(function () {
  "use strict";

  var MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  var SHORT_MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  var VIEWS = ["inicio", "movimientos", "ventas", "gastos", "compras", "proveedores", "tesoreria", "vencimientos", "informes", "configuracion"];
  var TITLES = {
    inicio: "EL TIMÓN CONTABILIDAD",
    movimientos: "Movimientos",
    ventas: "Ventas",
    gastos: "Gastos",
    compras: "Compras y facturas",
    proveedores: "Proveedores",
    tesoreria: "Tesorería",
    vencimientos: "Vencimientos",
    informes: "Informes",
    configuracion: "Configuración"
  };
  var SLICE_COLORS = ["#112C46", "#174B76", "#2F6F9E", "#5E93B8", "#9A6244", "#C4A35A", "#6E7C8A", "#8C4E63"];
  var PAGE_SIZE = 12;


  var state = {
    view: "inicio",
    scope: "general",
    year: 2026,
    month: 12,
    types: [],
    concepts: [],
    methods: [],
    suppliers: [],
    movements: [],
    dues: [],
    purchases: [],
    purchasePayments: [],
    promissoryNotes: [],
    supplierCredits: [],
    purchaseSupplier: "",
    purchaseFilter: "pendientes",
    seq: 1000,
    ledgerVersion: 1,
    openingBalance:{fecha:"",efectivo:0,banco:0},
    filters: null,
    dueFilter: "pendientes",
    supplierQuery: "",
    editingId: null,
    pendingDelete: null,
    configKind: null,
    lastFocus: null
  };

  function svg(body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" class="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + "</svg>";
  }

  var ICONS = {
    home: svg('<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>'),
    list: svg('<path d="M8 7h12M8 12h12M8 17h12"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>'),
    trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>'),
    receipt: svg('<path d="M6 3h12v18l-2.2-1.3L13.5 21 11 19.6 8.2 21 6 19.7z"/><path d="M9 8h6M9 12h6"/>'),
    truck: svg('<path d="M3 7h11v8H3z"/><path d="M14 10h4l3 3v2h-7"/><circle cx="7" cy="17.5" r="1.4"/><circle cx="17" cy="17.5" r="1.4"/>'),
    wallet: svg('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M16 14h.01"/>'),
    calendar: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>'),
    chart: svg('<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-5M12 16V8M16 16v-7"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8 16.6 7.4M7.4 16.6 5.8 18.2"/>'),
    panel: svg('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M9 5v14"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    pencil: svg('<path d="M4 20h4L18 10l-4-4L4 16z"/><path d="M12.5 6.5l4 4"/>') + '<span class="action-label" aria-hidden="true">Editar</span>',
    trash: svg('<path d="M5 7h14"/><path d="M9 7V5h6v2"/><path d="M7.5 7l.8 13h7.4l.8-13"/>') + '<span class="action-label" aria-hidden="true">Eliminar</span>',
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    print: svg('<path d="M7 8V4h10v4"/><rect x="5" y="9" width="14" height="7" rx="1.5"/><path d="M8 14h8v6H8z"/>')
  };

  function round2(n) {
    var value = Number(n);
    if (!isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function norm(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  var moneyFmt = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping:"always" });

  function formatMoney(n) {
    return moneyFmt.format(round2(n || 0));
  }

  function compactMoney(n) {
    var value = round2(n || 0);
    if (Math.abs(value) >= 1000) {
      return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(value / 1000) + " mil";
    }
    return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(value);
  }

  function formatDate(iso) {
    if (!iso || String(iso).length < 10) return "";
    var parts = String(iso).slice(0, 10).split("-");
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function todayISO() {
    var d = new Date();
    return pad(d.getFullYear(), 4) + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2);
  }

  function pad(n, size) {
    var s = String(n);
    while (s.length < size) s = "0" + s;
    return s;
  }

  function isISODate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
    var parts = value.split("-");
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var d = Number(parts[2]);
    var dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function parseAmount(value) {
    var original = String(value == null ? "" : value).trim().replace(/\s/g, "").replace("€", "");
    if (!original) return null;
    var normalized = null;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(original) || /^\d+(,\d{1,2})?$/.test(original)) {
      normalized = original.replace(/\./g, "").replace(",", ".");
    } else if (/^\d+(\.\d{1,2})?$/.test(original)) {
      normalized = original;
    }
    if (normalized == null) return null;
    var n = Number(normalized);
    if (!isFinite(n) || n < 0) return null;
    return round2(n);
  }

  function amountToInput(n) {
    if (n === "" || n == null) return "";
    return String(round2(n)).replace(".", ",");
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function typeName(id) {
    var item = byId(state.types, id);
    return item ? item.nombre : "Tipo eliminado";
  }

  function conceptName(id) {
    var item = byId(state.concepts, id);
    return item ? item.nombre : "Concepto eliminado";
  }

  function methodName(id) {
    var item = byId(state.methods, id);
    return item ? item.nombre : "Método eliminado";
  }

  function supplierName(id) {
    if (!id) return "";
    var item = byId(state.suppliers, id);
    return item ? item.nombre : "Proveedor eliminado";
  }

  function isVentaType(typeId) {
    var item = byId(state.types, typeId);
    return !!(item && item.desglose);
  }

  function isProveedorType(typeId) {
    var item = byId(state.types, typeId);
    return typeId === "t-proveedor" || !!(item && String(item.nombre).trim().toUpperCase() === "PROVEEDOR");
  }

  function isProveedor(movement) {
    return !!movement && isProveedorType(movement.typeId);
  }

  function isIngreso(movement) {
    var concept = byId(state.concepts, movement.conceptId);
    if (concept) return concept.naturaleza === "ingreso";
    return isVentaType(movement.typeId);
  }

  function movementTotal(movement) {
    if (isVentaType(movement.typeId)) return round2((Number(movement.efectivo) || 0) + (Number(movement.tarjeta) || 0));
    return round2(movement.importe || 0);
  }

  function defaultAmbito(typeId) {
    var item = byId(state.types, typeId);
    var name = item ? item.nombre.trim().toUpperCase() : "";
    if (name === "GASTO CASA" || name === "MADRE") return "casa";
    return "tienda";
  }

  function nextId(prefix) {
    state.seq += 1;
    return prefix + "-" + state.seq;
  }

  function defaultFilters() {
    return { q: "", typeId: "", conceptId: "", from: "", to: "", supplierId: "", page: 1 };
  }

  function mov(data) {
    var item = {
      id: data.id,
      fecha: data.fecha,
      typeId: data.typeId,
      conceptId: data.conceptId,
      descripcion: data.descripcion || "",
      importe: round2(data.importe || 0),
      efectivo: round2(data.efectivo || 0),
      tarjeta: round2(data.tarjeta || 0),
      methodId: data.methodId,
      ambito: data.ambito,
      supplierId: data.supplierId || ""
    };
    if (item.typeId === "t-venta") {
      item.importe = round2(item.efectivo + item.tarjeta);
      if (item.efectivo > 0 && item.tarjeta > 0) item.methodId = "p-mixto";
      else if (item.tarjeta > 0) item.methodId = "p-tarjeta";
      else item.methodId = "p-efectivo";
    }
    return item;
  }

  function createEmptyLedger() {
    var types = [
      { id: "t-venta", nombre: "VENTA", desglose: true },
      { id: "t-proveedor", nombre: "PROVEEDOR", desglose: false },
      { id: "t-tienda", nombre: "GASTO TIENDA", desglose: false },
      { id: "t-casa", nombre: "GASTO CASA", desglose: false },
      { id: "t-banco", nombre: "BANCO", desglose: false },
      { id: "t-impuesto", nombre: "IMPUESTO", desglose: false },
      { id: "t-madre", nombre: "MADRE", desglose: false },
      { id: "t-otro", nombre: "OTRO", desglose: false }
    ];
    var concepts = [
      { id: "c-mostrador", typeId: "t-venta", nombre: "Venta mostrador", naturaleza: "ingreso" },
      { id: "c-encargo", typeId: "t-venta", nombre: "Venta por encargo", naturaleza: "ingreso" },
      { id: "c-factura", typeId: "t-proveedor", nombre: "Pago de factura", naturaleza: "pago" },
      { id: "c-acuenta", typeId: "t-proveedor", nombre: "Pago a cuenta", naturaleza: "pago" },
      { id: "c-alquiler", typeId: "t-tienda", nombre: "Alquiler del local", naturaleza: "pago" },
      { id: "c-suministros", typeId: "t-tienda", nombre: "Suministros", naturaleza: "pago" },
      { id: "c-seguro", typeId: "t-tienda", nombre: "Seguros", naturaleza: "pago" },
      { id: "c-nomina", typeId: "t-tienda", nombre: "Nómina", naturaleza: "pago" },
      { id: "c-embalaje", typeId: "t-tienda", nombre: "Material y embalaje", naturaleza: "pago" },
      { id: "c-transporte", typeId: "t-tienda", nombre: "Transporte", naturaleza: "pago" },
      { id: "c-vivienda", typeId: "t-casa", nombre: "Vivienda", naturaleza: "pago" },
      { id: "c-alimentacion", typeId: "t-casa", nombre: "Alimentación", naturaleza: "pago" },
      { id: "c-hogar", typeId: "t-casa", nombre: "Suministros del hogar", naturaleza: "pago" },
      { id: "c-trans-part", typeId: "t-casa", nombre: "Transporte particular", naturaleza: "pago" },
      { id: "c-salud", typeId: "t-casa", nombre: "Salud", naturaleza: "pago" },
      { id: "c-comision", typeId: "t-banco", nombre: "Comisión bancaria", naturaleza: "pago" },
      { id: "c-tpv", typeId: "t-banco", nombre: "Comisión TPV", naturaleza: "pago" },
      { id: "c-intereses", typeId: "t-banco", nombre: "Intereses", naturaleza: "ingreso" },
      { id: "c-iva", typeId: "t-impuesto", nombre: "IVA", naturaleza: "pago" },
      { id: "c-ss", typeId: "t-impuesto", nombre: "Seguridad Social", naturaleza: "pago" },
      { id: "c-irpf", typeId: "t-impuesto", nombre: "IRPF", naturaleza: "pago" },
      { id: "c-madre-mes", typeId: "t-madre", nombre: "Transferencia mensual", naturaleza: "pago" },
      { id: "c-madre-extra", typeId: "t-madre", nombre: "Gasto extraordinario", naturaleza: "pago" },
      { id: "c-ajuste", typeId: "t-otro", nombre: "Regularización", naturaleza: "pago" },
      { id: "c-extra", typeId: "t-otro", nombre: "Ingreso extraordinario", naturaleza: "ingreso" }
    ];
    var methods = [
      { id: "p-efectivo", nombre: "Efectivo" },
      { id: "p-tarjeta", nombre: "Tarjeta" },
      { id: "p-transferencia", nombre: "Transferencia" },
      { id: "p-bizum", nombre: "Bizum" },
      { id: "p-domiciliacion", nombre: "Domiciliación" },
      { id: "p-mixto", nombre: "Mixto" }
    ];
    methods.push({id:"p-pagare",nombre:"Pagaré"},{id:"p-otro",nombre:"Otro"});
    concepts.push({id:"c-adicional",typeId:"t-proveedor",nombre:"Pago adicional en efectivo",naturaleza:"pago"});
    return {schemaVersion:1,types:types,concepts:concepts,methods:methods,suppliers:[],movements:[],dues:[],purchases:[],purchasePayments:[],seq:1000,openingBalance:{fecha:"",efectivo:0,banco:0}};
  }

  function inMonth(fecha, year, month) {
    var parts = String(fecha).split("-");
    return Number(parts[0]) === year && Number(parts[1]) === month;
  }

  function movementsFor(year, month, ambito) {
    return state.movements.filter(function (m) {
      if (!inMonth(m.fecha, year, month)) return false;
      if (ambito && ambito !== "general" && m.ambito !== ambito) return false;
      return true;
    });
  }

  function currentMovements() {
    return movementsFor(state.year, state.month, state.scope);
  }

  function totals(list) {
    var ingresos = 0;
    var pagos = 0;
    var gastos = 0;
    list.forEach(function (m) {
      var amount = movementTotal(m);
      if (isIngreso(m)) ingresos += amount;
      else {
        pagos += amount;
        if (!isProveedor(m)) gastos += amount;
      }
    });
    ingresos = round2(ingresos);
    pagos = round2(pagos);
    gastos = round2(gastos);
    return { ingresos: ingresos, pagos: pagos, gastos: gastos, resultado: round2(ingresos - pagos) };
  }

  function previousTotals() {
    var index = state.year * 12 + state.month - 2;
    var year = Math.floor(index / 12);
    var month = (index % 12) + 1;
    return totals(movementsFor(year, month, state.scope));
  }

  function debtAmount(ambito) {
    return ambito === "casa" ? 0 : purchaseDebt(purchaseCutoff());
  }

  function periodLabel(year, month) {
    return MONTHS[(month || state.month) - 1] + " de " + (year || state.year);
  }

  function scopeLabel(scope) {
    if ((scope || state.scope) === "tienda") return "Tienda";
    if ((scope || state.scope) === "casa") return "Casa";
    return "General";
  }

  function deltaText(current, previous) {
    var diff = round2(current - previous);
    var prefix = diff > 0 ? "+" : "";
    return "Respecto al mes anterior: " + prefix + formatMoney(diff);
  }

  function endOfMonth(year, month) {
    var last = new Date(year, month, 0).getDate();
    return year + "-" + pad(month, 2) + "-" + pad(last, 2);
  }

  function accountOfMethod(methodId) {
    var method = byId(state.methods, methodId);
    var name = method ? method.nombre.trim().toUpperCase() : "";
    return name === "EFECTIVO" ? "efectivo" : "banco";
  }

  function treasuryUntil(iso) {
    var opening=state.openingBalance;
    var validOpening=!!opening.fecha && opening.fecha<=iso;
    var efectivo = validOpening ? opening.efectivo : 0;
    var banco = validOpening ? opening.banco : 0;
    state.movements.forEach(function (m) {
      if ((validOpening && m.fecha < opening.fecha) || m.fecha > iso) return;
      var sign = isIngreso(m) ? 1 : -1;
      if (isVentaType(m.typeId)) {
        efectivo += sign * (Number(m.efectivo) || 0);
        banco += sign * (Number(m.tarjeta) || 0);
      } else if (accountOfMethod(m.methodId) === "efectivo") {
        efectivo += sign * movementTotal(m);
      } else {
        banco += sign * movementTotal(m);
      }
    });
    efectivo = round2(efectivo);
    banco = round2(banco);
    return { efectivo: efectivo, banco: banco, total: round2(efectivo + banco), opening:validOpening };
  }

  function compareMov(a, b) {
    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  }

  function matchesSearch(m, q) {
    if (!q) return true;
    var blob = norm([
      typeName(m.typeId),
      conceptName(m.conceptId),
      m.descripcion,
      methodName(m.methodId),
      supplierName(m.supplierId),
      String(movementTotal(m)).replace(".", ","),
      formatMoney(movementTotal(m)),
      formatDate(m.fecha)
    ].join(" "));
    return blob.indexOf(norm(q)) !== -1;
  }

  function filteredMovements() {
    var f = state.filters;
    return state.movements.filter(function (m) {
      if (state.scope !== "general" && m.ambito !== state.scope) return false;
      if (f.typeId && m.typeId !== f.typeId) return false;
      if (f.conceptId && m.conceptId !== f.conceptId) return false;
      if (f.from && m.fecha < f.from) return false;
      if (f.to && m.fecha > f.to) return false;
      if (f.supplierId && m.supplierId !== f.supplierId) return false;
      return matchesSearch(m, f.q);
    }).sort(compareMov);
  }

  function pageOf(list) {
    var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.filters.page > pages) state.filters.page = pages;
    if (state.filters.page < 1) state.filters.page = 1;
    var start = (state.filters.page - 1) * PAGE_SIZE;
    return { items: list.slice(start, start + PAGE_SIZE), pages: pages, start: start, total: list.length };
  }

  function trailingMonths(count) {
    var end = state.year * 12 + state.month - 1;
    var rows = [];
    for (var i = count - 1; i >= 0; i--) {
      var index = end - i;
      rows.push({ year: Math.floor(index / 12), month: (index % 12) + 1 });
    }
    return rows;
  }

  function dueState(due) {
    if (due.estado === "pagado") return { cls: "badge-ok", label: "Pagado" };
    if (due.fecha < todayISO()) return { cls: "badge-danger", label: "Vencido" };
    if (due.fecha === todayISO()) return { cls: "badge-warn", label: "Hoy" };
    return { cls: "badge-warn", label: "Pendiente" };
  }

  function options(list, selected, labelFn) {
    return list.map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === selected ? " selected" : "") + ">" + esc(labelFn(item)) + "</option>";
    }).join("");
  }

  function scopeControl() {
    return '<div class="segmented" role="group" aria-label="Ámbito">' +
      [["general", "General"], ["tienda", "Tienda"], ["casa", "Casa"]].map(function (pair) {
        return '<button type="button" data-action="scope" data-scope="' + pair[0] + '" class="' + (state.scope === pair[0] ? "is-active" : "") + '">' + pair[1] + "</button>";
      }).join("") +
      "</div>";
  }

  function kpi(cls, label, value, sub, plain) {
    var shown = plain ? esc(String(value)) : esc(formatMoney(value));
    var negative = !plain && Number(value) < 0 ? " is-negative" : "";
    return '<article class="card kpi ' + cls + '"><p class="kpi-label">' + esc(label) + '</p><p class="kpi-value' + negative + '">' + shown + '</p><p class="kpi-sub">' + esc(sub) + "</p></article>";
  }

  function emptyBlock(title, text) {
    return '<div class="empty"><strong>' + esc(title) + "</strong>" + esc(text) + "</div>";
  }

  function barChart(rows, labelA, labelB) {
    var width = 640;
    var height = 280;
    var padL = 58;
    var padR = 12;
    var padT = 16;
    var padB = 36;
    var innerW = width - padL - padR;
    var innerH = height - padT - padB;
    var max = 1;
    rows.forEach(function (row) { max = Math.max(max, row.a, row.b); });
    var groupW = innerW / rows.length;
    var barW = Math.min(16, groupW * 0.28);
    function y(v) { return padT + innerH - (v / max) * innerH; }
    var grid = "";
    for (var g = 0; g <= 4; g++) {
      var val = max * (g / 4);
      var yy = y(val);
      grid += '<line x1="' + padL + '" y1="' + yy.toFixed(1) + '" x2="' + (width - padR) + '" y2="' + yy.toFixed(1) + '" stroke="#e3e9f0"/>';
      grid += '<text x="' + (padL - 8) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#5e7082">' + esc(compactMoney(val)) + "</text>";
    }
    var bars = "";
    rows.forEach(function (row, i) {
      var cx = padL + groupW * i + groupW / 2;
      var h1 = (row.a / max) * innerH;
      var h2 = (row.b / max) * innerH;
      bars += '<rect x="' + (cx - barW - 2).toFixed(1) + '" y="' + y(row.a).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(h1, 0).toFixed(1) + '" rx="3" fill="#174B76"><title>' + esc(labelA + " " + row.label + ": " + formatMoney(row.a)) + "</title></rect>";
      bars += '<rect x="' + (cx + 2).toFixed(1) + '" y="' + y(row.b).toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(h2, 0).toFixed(1) + '" rx="3" fill="#9A6244"><title>' + esc(labelB + " " + row.label + ": " + formatMoney(row.b)) + "</title></rect>";
      bars += '<text x="' + cx.toFixed(1) + '" y="' + (height - 12) + '" text-anchor="middle" font-size="12" fill="#5e7082">' + esc(row.label) + "</text>";
    });
    return '<svg class="chart-svg" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Gráfico de ' + esc(labelA) + " y " + esc(labelB) + '">' + grid + bars + "</svg>";
  }

  function stackedChart(rows) {
    var width = 640;
    var height = 260;
    var padL = 52;
    var padR = 12;
    var padT = 12;
    var padB = 36;
    var innerW = width - padL - padR;
    var innerH = height - padT - padB;
    var max = 1;
    rows.forEach(function (row) { max = Math.max(max, row.efectivo + row.tarjeta); });
    var groupW = innerW / rows.length;
    var barW = Math.min(28, groupW * 0.55);
    function y(v) { return padT + innerH - (v / max) * innerH; }
    var marks = "";
    rows.forEach(function (row, i) {
      var x = padL + groupW * i + (groupW - barW) / 2;
      var hCash = (row.efectivo / max) * innerH;
      var hCard = (row.tarjeta / max) * innerH;
      var yCard = y(row.efectivo + row.tarjeta);
      var yCash = y(row.efectivo);
      marks += '<rect x="' + x.toFixed(1) + '" y="' + yCard.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(hCard, 0).toFixed(1) + '" fill="#174B76"><title>' + esc(formatDate(row.fecha) + " tarjeta " + formatMoney(row.tarjeta)) + "</title></rect>";
      marks += '<rect x="' + x.toFixed(1) + '" y="' + yCash.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(hCash, 0).toFixed(1) + '" fill="#8FB4D4"><title>' + esc(formatDate(row.fecha) + " efectivo " + formatMoney(row.efectivo)) + "</title></rect>";
      marks += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (height - 12) + '" text-anchor="middle" font-size="11" fill="#5e7082">' + esc(row.fecha.slice(8, 10) + "/" + row.fecha.slice(5, 7)) + "</text>";
    });
    return '<svg class="chart-svg" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Ventas diarias en efectivo y tarjeta">' + marks + "</svg>";
  }

  function donutChart(slices) {
    var total = slices.reduce(function (sum, s) { return sum + s.value; }, 0);
    if (total <= 0) return "";
    var radius = 70;
    var circ = 2 * Math.PI * radius;
    var offset = 0;
    var arcs = slices.map(function (slice) {
      var len = circ * (slice.value / total);
      var dash = len.toFixed(2) + " " + Math.max(circ - len, 0).toFixed(2);
      var node = '<circle cx="100" cy="100" r="' + radius + '" fill="none" stroke="' + slice.color + '" stroke-width="24" stroke-dasharray="' + dash + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 100 100)"><title>' + esc(slice.label + ": " + formatMoney(slice.value)) + "</title></circle>";
      offset += len;
      return node;
    }).join("");
    return '<svg class="chart-svg" viewBox="0 0 200 200" role="img" aria-label="Distribución por categorías">' + arcs +
      '<circle cx="100" cy="100" r="46" fill="#ffffff"/>' +
      '<text x="100" y="96" text-anchor="middle" font-size="11" fill="#5e7082">Total</text>' +
      '<text x="100" y="114" text-anchor="middle" font-size="12" font-weight="700" fill="#112C46">' + esc(compactMoney(total)) + "</text></svg>";
  }

  function legend(items) {
    return '<div class="legend">' + items.map(function (item) {
      return "<span><i class=\"swatch\" style=\"background:" + item.color + "\"></i>" + esc(item.label) + "</span>";
    }).join("") + "</div>";
  }

  function chartTable(headers, rows) {
    return '<details class="chart-details"><summary>Ver cifras</summary><div class="table-wrap"><table class="compact fit"><thead><tr>' +
      headers.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows.map(function (row) {
        return "<tr>" + row.map(function (cell, index) {
          return '<td' + (index > 0 ? ' class="num"' : "") + ">" + esc(cell) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div></details>";
  }

  function slicesFrom(list) {
    var map = {};
    list.forEach(function (m) {
      var key = conceptName(m.conceptId);
      map[key] = round2((map[key] || 0) + movementTotal(m));
    });
    var rows = Object.keys(map).map(function (key) { return { label: key, value: map[key] }; });
    rows.sort(function (a, b) { return b.value - a.value; });
    if (rows.length > 6) {
      var rest = rows.slice(5).reduce(function (sum, row) { return sum + row.value; }, 0);
      rows = rows.slice(0, 5);
      rows.push({ label: "Resto", value: round2(rest) });
    }
    return rows.map(function (row, index) {
      row.color = SLICE_COLORS[index % SLICE_COLORS.length];
      return row;
    });
  }

  function movementHead(withActions) {
    return "<tr><th>Fecha</th><th>Tipo</th><th>Concepto</th><th>Descripción</th><th class=\"num\">Importe</th><th>Método de pago</th>" +
      (withActions ? "<th>Acciones</th>" : "") + "</tr>";
  }

  function movementRows(list, withActions) {
    if (!list.length) {
      return '<tr><td colspan="' + (withActions ? 7 : 6) + '">' + emptyBlock("No hay movimientos", "Prueba con otro ámbito, otro periodo o limpia los filtros.") + "</td></tr>";
    }
    return list.map(function (m) {
      var ingreso = isIngreso(m);
      var split = isVentaType(m.typeId)
        ? '<span class="cell-sub">Efectivo ' + esc(formatMoney(m.efectivo || 0)) + " · Tarjeta " + esc(formatMoney(m.tarjeta || 0)) + "</span>"
        : "";
      var supplier = m.supplierId ? '<span class="cell-sub">' + esc(supplierName(m.supplierId)) + "</span>" : "";
      var actions = withActions
        ? '<td><div class="row-actions"><button type="button" class="icon-btn" data-action="editar-movimiento" data-id="' + esc(m.id) + '" aria-label="Editar movimiento del ' + esc(formatDate(m.fecha)) + '">' + ICONS.pencil + '</button><button type="button" class="icon-btn" data-action="eliminar-movimiento" data-id="' + esc(m.id) + '" aria-label="Eliminar movimiento del ' + esc(formatDate(m.fecha)) + '">' + ICONS.trash + "</button></div></td>"
        : "";
      return "<tr><td>" + esc(formatDate(m.fecha)) + "</td><td><span class=\"badge " + (ingreso ? "" : "badge-pago") + "\">" + esc(typeName(m.typeId)) + "</span></td><td><span class=\"cell-title\">" + esc(conceptName(m.conceptId)) + "</span>" + supplier + "</td><td>" + esc(m.descripcion || "—") + "</td><td class=\"num " + (ingreso ? "amount-ingreso" : "amount-pago") + "\"><span class=\"sr-only\">" + (ingreso ? "Ingreso" : "Pago") + "</span>" + esc(formatMoney(movementTotal(m))) + split + "</td><td>" + esc(methodName(m.methodId)) + "</td>" + actions + "</tr>";
    }).join("");
  }

  function renderInicio() {
    var list = currentMovements();
    var now = totals(list);
    var prev = previousTotals();
    var debt = debtAmount(state.scope);
    var months = trailingMonths(6).map(function (item) {
      var t = totals(movementsFor(item.year, item.month, state.scope));
      return { label: SHORT_MONTHS[item.month - 1], a: t.ingresos, b: t.pagos, ingresos: t.ingresos, pagos: t.pagos };
    });
    var expenseList = list.filter(function (m) { return !isIngreso(m); });
    var slices = slicesFrom(expenseList);
    var latest = list.slice().sort(compareMov).slice(0, 7);
    var dues = state.dues.concat(purchaseDueRows(purchaseCutoff()).filter(function(d){return d.fecha;})).filter(function (d) {
      return d.estado === "pendiente" && (state.scope === "general" || d.ambito === state.scope);
    }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; }).slice(0, 5);
    var chart = months.some(function (m) { return m.a || m.b; })
      ? barChart(months, "Ingresos", "Pagos") + legend([{ label: "Ingresos", color: "#174B76" }, { label: "Pagos", color: "#9A6244" }]) + chartTable(["Mes", "Ingresos", "Pagos"], months.map(function (m) { return [m.label, formatMoney(m.ingresos), formatMoney(m.pagos)]; }))
      : emptyBlock("Sin evolución en este periodo", "No hay ingresos ni pagos para pintar el gráfico.");
    var donut = slices.length
      ? donutChart(slices) + legend(slices.map(function (s) { return { label: s.label + " · " + formatMoney(s.value), color: s.color }; }))
      : emptyBlock("Sin pagos en este periodo", "La distribución aparecerá cuando haya gastos o pagos.");
    var dueHtml = dues.length ? '<div class="due-list">' + dues.map(function (d) {
      var st = dueState(d);
      return '<article class="due-item"><div><div class="due-date">' + esc(formatDate(d.fecha)) + '</div><span class="badge ' + st.cls + '">' + st.label + '</span></div><div><strong>' + esc(d.descripcion) + "</strong>" + (d.supplierId ? '<span class="cell-sub">' + esc(supplierName(d.supplierId)) + "</span>" : "") + '</div><div class="num">' + esc(formatMoney(d.importe)) + "</div></article>";
    }).join("") + "</div>" : emptyBlock("Sin vencimientos pendientes", "No hay pagos previstos en este ámbito.");

    return '<section>' +
      '<div class="home-intro"><div class="brand-lockup"><img src="assets/logo.svg" width="58" height="58" alt=""><div><h2>Resumen de ' + esc(periodLabel()) + "</h2><p class=\"muted\">Ámbito " + esc(scopeLabel()) + " · versión 1.6</p></div></div>" +
      '<button type="button" class="btn btn-primary btn-lg" data-action="nuevo-movimiento">' + ICONS.plus + " Nuevo movimiento</button></div>" +
      backupReminder(true) + '<div class="page-tools">' + scopeControl() + "</div>" +
      '<div class="kpi-grid">' +
      kpi("kpi-in", "Ingresos", now.ingresos, deltaText(now.ingresos, prev.ingresos)) +
      kpi("kpi-out", "Pagos totales", now.pagos, "Incluye gastos y pagos a proveedores.") +
      kpi("kpi-net", "Saldo del periodo", now.resultado, "Ingresos menos todos los pagos. No es el beneficio contable.") +
      kpi("kpi-debt", "Deuda a proveedores", debt, "Documentos pendientes al cierre del mes.") +
      "</div>" +
      '<div class="callout"><strong>Cómo se lee el resultado.</strong> En ' + esc(periodLabel()) + " los ingresos son " + esc(formatMoney(now.ingresos)) + " y los pagos totales, incluidos proveedores, son " + esc(formatMoney(now.pagos)) + ". La diferencia es " + esc(formatMoney(now.resultado)) + ". Esta cifra no es el beneficio contable ni el resultado fiscal.</div>" +
      '<div class="chart-grid" style="margin-top:16px"><article class="card"><div class="card-head"><div><h3>Evolución mensual de ingresos y gastos</h3><p class="chart-caption">Seis meses hasta ' + esc(periodLabel()) + ". La serie de pagos incluye proveedores, gastos, impuestos y el resto de salidas.</p></div></div>" + chart + '</article><article class="card"><div class="card-head"><div><h3>Distribución de gastos por categorías</h3><p class="chart-caption">Pagos del mes, agrupados por concepto. ' + esc(scopeLabel()) + ".</p></div></div>" + donut + "</article></div>" +
      '<div class="split"><article class="card"><div class="card-head"><div><h3>Últimos movimientos</h3><p class="chart-caption">Del periodo seleccionado. Movimientos registrados.</p></div><button type="button" class="linkish" data-nav="movimientos">Ver todos</button></div><div class="table-wrap"><table class="compact"><thead>' + movementHead(false) + "</thead><tbody>" + movementRows(latest, false) + '</tbody></table></div></article><article class="card"><div class="card-head"><div><h3>Próximos vencimientos</h3><p class="chart-caption">Documentos pendientes y recordatorios.</p></div><button type="button" class="linkish" data-nav="vencimientos">Gestionar</button></div>' + dueHtml + "</article></div></section>";
  }

  function movementResultsHtml() {
    var filtered = filteredMovements();
    var page = pageOf(filtered);
    var from = page.total ? page.start + 1 : 0;
    var to = Math.min(page.start + PAGE_SIZE, page.total);
    return '<div class="table-wrap"><table><caption class="sr-only">Movimientos registrados</caption><thead>' + movementHead(true) + "</thead><tbody>" + movementRows(page.items, true) + "</tbody></table></div>" +
      '<div class="pager"><p class="muted">Mostrando ' + from + "–" + to + " de " + page.total + "</p><div class=\"toolbar\"><button type=\"button\" class=\"btn btn-ghost\" data-action=\"pagina\" data-dir=\"prev\"" + (state.filters.page <= 1 ? " disabled" : "") + '>Anterior</button><span class="muted">Página ' + state.filters.page + " de " + page.pages + '</span><button type="button" class="btn btn-ghost" data-action="pagina" data-dir="next"' + (state.filters.page >= page.pages ? " disabled" : "") + ">Siguiente</button></div></div>";
  }

  function renderMovimientos() {
    var concepts = state.concepts.filter(function (c) { return !state.filters.typeId || c.typeId === state.filters.typeId; });
    var chip = state.filters.supplierId
      ? '<button type="button" class="btn btn-ghost" data-action="quitar-proveedor">Proveedor: ' + esc(supplierName(state.filters.supplierId)) + " · quitar</button>"
      : "";
    return '<section><div class="page-head"><div><h2>Movimientos</h2><p>El mes del encabezado no limita esta tabla. Usa las fechas si quieres acotar el periodo.</p></div><button type="button" class="btn btn-primary" data-action="nuevo-movimiento">' + ICONS.plus + " Añadir</button></div>" +
      '<div class="page-tools">' + scopeControl() + chip + "</div>" +
      '<article class="card"><div class="filters"><div class="field grow"><label for="filtro-buscar">Buscar</label><input id="filtro-buscar" type="search" placeholder="Concepto, descripción, importe…" value="' + esc(state.filters.q) + '"></div>' +
      '<div class="field"><label for="filtro-desde">Desde</label><input id="filtro-desde" type="date" value="' + esc(state.filters.from) + '"></div>' +
      '<div class="field"><label for="filtro-hasta">Hasta</label><input id="filtro-hasta" type="date" value="' + esc(state.filters.to) + '"></div>' +
      '<div class="field"><label for="filtro-tipo">Tipo</label><select id="filtro-tipo"><option value="">Todos</option>' + options(state.types, state.filters.typeId, function (t) { return t.nombre; }) + "</select></div>" +
      '<div class="field"><label for="filtro-concepto">Concepto</label><select id="filtro-concepto"><option value="">Todos</option>' + options(concepts, state.filters.conceptId, function (c) { return c.nombre; }) + '</select></div>' +
      '<button type="button" class="btn btn-ghost" data-action="limpiar-filtros">Limpiar</button></div><div id="mov-results">' + movementResultsHtml() + "</div></article></section>";
  }

  function dailySales(list) {
    var map = {};
    list.filter(function (m) { return isVentaType(m.typeId) && isIngreso(m); }).forEach(function (m) {
      if (!map[m.fecha]) map[m.fecha] = { fecha: m.fecha, efectivo: 0, tarjeta: 0 };
      map[m.fecha].efectivo = round2(map[m.fecha].efectivo + (Number(m.efectivo) || 0));
      map[m.fecha].tarjeta = round2(map[m.fecha].tarjeta + (Number(m.tarjeta) || 0));
    });
    return Object.keys(map).sort().map(function (key) { return map[key]; });
  }

  function renderVentas() {
    var list = currentMovements().filter(function (m) { return isVentaType(m.typeId); }).sort(compareMov);
    var efectivo = round2(list.reduce(function (sum, m) { return sum + (Number(m.efectivo) || 0); }, 0));
    var tarjeta = round2(list.reduce(function (sum, m) { return sum + (Number(m.tarjeta) || 0); }, 0));
    var total = round2(efectivo + tarjeta);
    var ticket = list.length ? formatMoney(round2(total / list.length)) : "—";
    var days = dailySales(list);
    var chart = days.length
      ? stackedChart(days) + legend([{ label: "Efectivo", color: "#8FB4D4" }, { label: "Tarjeta", color: "#174B76" }])
      : emptyBlock("Sin ventas en este periodo", "Cambia el mes o el ámbito. En Casa no hay ventas de la tienda.");
    return '<section><div class="page-head"><div><h2>Ventas de ' + esc(periodLabel()) + '</h2><p>Efectivo y tarjeta de los movimientos de tipo VENTA. </p></div><button type="button" class="btn btn-primary" data-action="nuevo-movimiento" data-type="t-venta">' + ICONS.plus + " Nueva venta</button></div>" +
      '<div class="page-tools">' + scopeControl() + "</div><div class=\"kpi-grid\">" +
      kpi("kpi-in", "Total ventas", total, list.length + " operaciones") +
      kpi("kpi-net", "Venta efectivo", efectivo, "Cobrado en caja") +
      kpi("kpi-net", "Venta tarjeta", tarjeta, "Pendiente de liquidar en el banco solo como estimación") +
      kpi("kpi-debt", "Ticket medio", ticket, "Total dividido entre operaciones", true) +
      '</div><article class="card"><div class="card-head"><div><h3>Ventas del mes por día</h3><p class="chart-caption">Cada barra apila efectivo y tarjeta.</p></div></div>' + chart + '</article><article class="card" style="margin-top:16px"><div class="table-wrap"><table><thead>' + movementHead(false) + "</thead><tbody>" + movementRows(list, false) + "</tbody></table></div></article></section>";
  }

  function renderGastos() {
    var list = currentMovements().filter(function (m) { return !isIngreso(m) && !isProveedor(m); }).sort(compareMov);
    var figure = totals(list.concat(currentMovements().filter(isProveedor)));
    var only = totals(list);
    var slices = slicesFrom(list);
    var tienda = round2(list.filter(function (m) { return m.ambito === "tienda"; }).reduce(function (sum, m) { return sum + movementTotal(m); }, 0));
    var casa = round2(list.filter(function (m) { return m.ambito === "casa"; }).reduce(function (sum, m) { return sum + movementTotal(m); }, 0));
    var chart = slices.length ? donutChart(slices) + legend(slices.map(function (s) { return { label: s.label, color: s.color }; })) : emptyBlock("Sin gastos en este periodo", "No hay gastos para el ámbito y el mes elegidos.");
    return '<section><div class="page-head"><div><h2>Gastos de ' + esc(periodLabel()) + '</h2><p>No incluye los pagos a proveedores. Esos importes están en Proveedores y sí entran en el resultado de Inicio.</p></div><button type="button" class="btn btn-primary" data-action="nuevo-movimiento">' + ICONS.plus + " Añadir gasto</button></div>" +
      '<div class="page-tools">' + scopeControl() + "</div><div class=\"kpi-grid\">" +
      kpi("kpi-out", "Gastos del periodo", only.pagos, scopeLabel()) +
      kpi("kpi-out", "Tienda", tienda, "Gastos con ámbito tienda") +
      kpi("kpi-debt", "Casa", casa, "Gastos con ámbito casa") +
      kpi("kpi-net", "Pagos a proveedores", figure.pagos - only.pagos ? round2(totals(currentMovements().filter(isProveedor)).pagos) : 0, "Informativos. No están en la tabla de abajo.") +
      '</div><div class="chart-grid"><article class="card"><div class="card-head"><h3>Por categoría</h3></div>' + chart + '</article><article class="card"><div class="card-head"><h3>Detalle</h3></div><div class="table-wrap"><table><thead>' + movementHead(false) + "</thead><tbody>" + movementRows(list, false) + "</tbody></table></div></article></div></section>";
  }

  function supplierRows() {
    var q = norm(state.supplierQuery);
    var monthMoves = movementsFor(state.year, state.month, "general").filter(isProveedor);
    return state.suppliers.filter(function (s) {
      if (!q) return true;
      return norm(s.nombre + " " + s.ref + " " + s.email).indexOf(q) !== -1;
    }).map(function (s) {
      var paid = round2(monthMoves.filter(function (m) { return m.supplierId === s.id; }).reduce(function (sum, m) { return sum + movementTotal(m); }, 0));
      var debt = purchaseDebt(purchaseCutoff(), s.id);
      return "<tr><td><span class=\"cell-title\">" + esc(s.nombre) + '</span><span class="cell-sub">' + esc(s.ref) + "</span></td><td>" + esc(s.email) + '<span class="cell-sub">' + esc(s.telefono) + "</span></td><td class=\"num\">" + esc(formatMoney(paid)) + "</td><td class=\"num\">" + esc(formatMoney(debt)) + (supplierCreditRemaining(purchaseCutoff(),s.id)?'<span class="cell-sub">Abonos sin aplicar: '+formatMoney(supplierCreditRemaining(purchaseCutoff(),s.id))+'</span>':"") + (noteCommitmentTotal(purchaseCutoff(),s.id)?'<span class="cell-sub">En pagarés: '+formatMoney(noteCommitmentTotal(purchaseCutoff(),s.id))+'</span>':"") + "</td><td><div class=\"row-actions\"><button type=\"button\" class=\"btn btn-ghost\" data-action=\"ver-proveedor\" data-id=\"" + esc(s.id) + "\">Ver pagos</button>" + purchaseButton("compras-proveedor","Documentos",s.id) + purchaseButton("pago-automatico","Pagar",s.id) + purchaseButton("nuevo-abono","Abono",s.id) + "<button type=\"button\" class=\"icon-btn\" data-action=\"editar-proveedor\" data-id=\"" + esc(s.id) + "\" aria-label=\"Editar " + esc(s.nombre) + "\">" + ICONS.pencil + "</button><button type=\"button\" class=\"icon-btn\" data-action=\"eliminar-proveedor\" data-id=\"" + esc(s.id) + "\" aria-label=\"Eliminar " + esc(s.nombre) + "\">" + ICONS.trash + "</button></div></td></tr>";
    }).join("") || '<tr><td colspan="5">' + emptyBlock("Ningún proveedor coincide", "Añade un proveedor o cambia el filtro.") + "</td></tr>";
  }

  function renderProveedores() {
    var debt = purchaseDebt(purchaseCutoff());
    var paid = totals(movementsFor(state.year, state.month, "general").filter(isProveedor)).pagos;
    return '<section><div class="page-head"><div><h2>Proveedores</h2><p>Deuda de facturas y albaranes abiertos al cierre del periodo.</p></div><div class="toolbar"><button type="button" class="btn btn-ghost" data-action="nuevo-proveedor">Añadir proveedor</button><button type="button" class="btn btn-primary" data-action="pago-automatico">' + ICONS.plus + " Pago a proveedor</button>" + purchaseButton("nuevo-abono","Registrar abono")+purchaseButton("pago-agrupado","Pago manual")+"</div></div>" +
      '<div class="kpi-grid"><div class="card kpi kpi-debt"><p class="kpi-label">Deuda de proveedores</p><p class="kpi-value">' + esc(formatMoney(debt)) + '</p><p class="kpi-sub">Documentos pendientes, incluidos los que no tienen fecha.</p></div><div class="card kpi kpi-out"><p class="kpi-label">Pagado en ' + esc(periodLabel()) + '</p><p class="kpi-value">' + esc(formatMoney(paid)) + '</p><p class="kpi-sub">Movimientos de tipo PROVEEDOR del mes, ámbito general.</p></div></div>' +
      '<article class="card"><div class="filters" style="grid-template-columns:1fr"><div class="field"><label for="buscar-proveedor">Buscar proveedor</label><input id="buscar-proveedor" type="search" value="' + esc(state.supplierQuery) + '" placeholder="Nombre, referencia o correo"></div></div><div class="table-wrap" id="prov-results"><table><thead><tr><th>Proveedor</th><th>Contacto</th><th class="num">Pagado en el mes</th><th class="num">Deuda pendiente</th><th>Acciones</th></tr></thead><tbody>' + supplierRows() + "</tbody></table></div></article>"+creditSummary(purchaseCutoff(),"")+creditTable(purchaseCutoff(),"")+"</section>";
  }

  function renderTesoreria() {
    var position = treasuryUntil(endOfMonth(state.year, state.month));
    var list = currentMovements().slice().sort(compareMov);
    var flowIn = 0;
    var flowOut = 0;
    var byMethod = {};
    list.forEach(function (m) {
      var amount = movementTotal(m);
      if (isIngreso(m)) flowIn += amount;
      else {
        flowOut += amount;
        var name = methodName(m.methodId);
        byMethod[name] = round2((byMethod[name] || 0) + amount);
      }
    });
    var methodRows = Object.keys(byMethod).sort().map(function (name) {
      return "<tr><td>" + esc(name) + '</td><td class="num">' + esc(formatMoney(byMethod[name])) + "</td></tr>";
    }).join("") || '<tr><td colspan="2">' + emptyBlock("Sin pagos", "No hay salidas en el ámbito y el mes elegidos.") + "</td></tr>";
    return '<section><div class="page-head"><div><h2>Tesorería estimada</h2><p>Saldo estimado con los movimientos registrados. No es un extracto bancario.</p></div><button type="button" class="btn btn-primary" data-action="nuevo-movimiento" data-type="t-banco">' + ICONS.plus + " Movimiento bancario</button></div>" +
      '<div class="page-tools">' + scopeControl() + "</div>" +
      '<div class="callout">'+(position.opening?'Saldo al inicio del '+esc(formatDate(state.openingBalance.fecha))+': caja '+formatMoney(state.openingBalance.efectivo)+' · banco '+formatMoney(state.openingBalance.banco)+'.':'No hay saldo inicial aplicable al periodo. Las cifras representan movimientos acumulados, no saldos reales.')+' Las ventas con tarjeta y los demás métodos no efectivos se estiman en banco; registra únicamente pagos realizados. El saldo es global. <button class="linkish" data-action="saldo-inicial">Configurar saldo inicial</button></div>' +
      '<div class="kpi-grid" style="margin-top:16px">' +
      kpi("kpi-in", position.opening?"Caja a fin de mes":"Flujo acumulado de caja", position.efectivo, "Estimación acumulada") +
      kpi("kpi-net", position.opening?"Banco a fin de mes":"Flujo acumulado no efectivo", position.banco, "Estimación acumulada") +
      kpi("kpi-debt", position.opening?"Tesorería total estimada":"Flujo acumulado total", position.total, "Caja más banco") +
      kpi("kpi-out", "Flujo del mes", round2(flowIn - flowOut), "Entradas " + formatMoney(flowIn) + " · salidas " + formatMoney(flowOut)) +
      '</div><div class="split"><article class="card"><div class="card-head"><h3>Movimientos del mes que afectan a la estimación</h3></div><div class="table-wrap"><table><thead>' + movementHead(false) + "</thead><tbody>" + movementRows(list, false) + '</tbody></table></div></article><article class="card"><div class="card-head"><h3>Pagos del mes por método</h3></div><div class="table-wrap"><table class="compact"><thead><tr><th>Método</th><th class="num">Pagos</th></tr></thead><tbody>' + methodRows + "</tbody></table></div></article></div></section>";
  }

  function dueRows() {
    var today = todayISO();
    return state.dues.filter(function (d) {
      if (state.scope !== "general" && d.ambito !== state.scope) return false;
      if (state.dueFilter === "pendientes") return d.estado === "pendiente";
      if (state.dueFilter === "pagados") return d.estado === "pagado";
      if (state.dueFilter === "vencidos") return d.estado === "pendiente" && d.fecha < today;
      return true;
    }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
  }

  function renderVencimientos() {
    var rows = dueRows();
    var body = rows.map(function (d) {
      var st = dueState(d);
      var actionLabel = d.estado === "pagado" ? "Marcar pendiente" : "Marcar pagado";
      return "<tr><td>" + esc(formatDate(d.fecha)) + "</td><td>" + esc(d.descripcion) + (d.supplierId ? '<span class="cell-sub">' + esc(supplierName(d.supplierId)) + "</span>" : "") + "</td><td>" + esc(d.ambito === "casa" ? "Casa" : "Tienda") + '</td><td class="num">' + esc(formatMoney(d.importe)) + '</td><td><span class="badge ' + st.cls + '">' + st.label + '</span></td><td><div class="row-actions"><button type="button" class="btn btn-ghost" data-action="marcar-vencimiento" data-id="' + esc(d.id) + '">' + actionLabel + '</button><button type="button" class="icon-btn" data-action="editar-vencimiento" data-id="' + esc(d.id) + '" aria-label="Editar vencimiento">' + ICONS.pencil + '</button><button type="button" class="icon-btn" data-action="eliminar-vencimiento" data-id="' + esc(d.id) + '" aria-label="Eliminar vencimiento">' + ICONS.trash + "</button></div></td></tr>";
    }).join("") || '<tr><td colspan="6">' + emptyBlock("No hay vencimientos", "Cambia el filtro o el ámbito.") + "</td></tr>";
    var purchaseRows = purchaseDueRows(purchaseCutoff()).filter(function(d){return state.scope!=="casa"&&!d.note;}).map(function(d){
      return '<tr><td>'+esc(d.fecha?formatDate(d.fecha):"Sin fecha")+'</td><td>'+esc(supplierName(d.supplierId))+'</td><td>'+esc(d.descripcion)+'</td><td class="num">'+formatMoney(d.importe)+'</td><td>'+purchaseButton("editar-compra","Ver",d.id)+(activePurchase(byId(state.purchases,d.id),todayISO())&&availableFor(byId(state.purchases,d.id),todayISO())>0?purchaseButton("pagar-compra","Pagar",d.id):"")+'</td></tr>';
    }).join("")||'<tr><td colspan="5">Sin documentos pendientes en este ámbito.</td></tr>';
    return '<section><div class="page-head"><div><h2>Vencimientos</h2><p>Las facturas pendientes se controlan en Compras; los otros recordatorios no crean movimientos automáticamente.</p></div><button type="button" class="btn btn-primary" data-action="nuevo-vencimiento">' + ICONS.plus + " Añadir vencimiento</button></div>" +
      '<div class="page-tools">' + scopeControl() + '<div class="field"><label for="filtro-venc">Estado</label><select id="filtro-venc"><option value="pendientes"' + (state.dueFilter === "pendientes" ? " selected" : "") + '>Pendientes</option><option value="vencidos"' + (state.dueFilter === "vencidos" ? " selected" : "") + '>Vencidos</option><option value="pagados"' + (state.dueFilter === "pagados" ? " selected" : "") + '>Pagados</option><option value="todos"' + (state.dueFilter === "todos" ? " selected" : "") + ">Todos</option></select></div></div>" +
      (state.scope!=="casa"?purchaseDebtPanel(): "") +
      '<article class="card report-block"><div class="card-head"><h3>Deuda sin comprometer en pagarés al '+formatDate(purchaseCutoff())+'</h3></div><div class="table-wrap"><table><thead><tr><th>Vencimiento</th><th>Proveedor</th><th>Documento</th><th class="num">Pendiente</th><th>Acciones</th></tr></thead><tbody>'+purchaseRows+'</tbody></table></div></article>'+(state.scope!=="casa"?noteTable(purchaseCutoff(),"",true):"")+'<article class="card report-block"><div class="card-head"><h3>Otros recordatorios</h3></div><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Descripción</th><th>Ámbito</th><th class="num">Importe</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' + body + "</tbody></table></div><p class=\"foot-note\" style=\"margin-top:10px\">Los otros recordatorios no generan pagos automáticamente.</p></article></section>";
  }

  function reportTable(title, rows) {
    var body = rows.map(function (row) {
      var net = round2(row.ingresos - row.pagos);
      return "<tr><td>" + esc(row.label) + '</td><td class="num">' + esc(formatMoney(row.ingresos)) + '</td><td class="num">' + esc(formatMoney(row.pagos)) + '</td><td class="num">' + esc(formatMoney(net)) + "</td></tr>";
    }).join("") || '<tr><td colspan="4">' + emptyBlock("Sin datos", "No hay movimientos para este cruce.") + "</td></tr>";
    return '<article class="card report-block"><div class="card-head"><h3>' + esc(title) + '</h3></div><div class="table-wrap"><table class="compact"><thead><tr><th>Detalle</th><th class="num">Ingresos</th><th class="num">Pagos</th><th class="num">Ingresos − pagos</th></tr></thead><tbody>' + body + "</tbody></table></div></article>";
  }

  function grouped(list, labelOf) {
    var map = {};
    list.forEach(function (m) {
      var key = labelOf(m);
      if (!map[key]) map[key] = { label: key, ingresos: 0, pagos: 0 };
      if (isIngreso(m)) map[key].ingresos = round2(map[key].ingresos + movementTotal(m));
      else map[key].pagos = round2(map[key].pagos + movementTotal(m));
    });
    return Object.keys(map).map(function (key) { return map[key]; }).sort(function (a, b) {
      return (b.ingresos + b.pagos) - (a.ingresos + a.pagos);
    });
  }

  function renderInformes() {
    var list = currentMovements();
    var now = totals(list);
    var compare = "";
    if (state.scope === "general") {
      var tienda = totals(movementsFor(state.year, state.month, "tienda"));
      var casa = totals(movementsFor(state.year, state.month, "casa"));
      compare = reportTable("Tienda y casa", [
        { label: "Tienda", ingresos: tienda.ingresos, pagos: tienda.pagos },
        { label: "Casa", ingresos: casa.ingresos, pagos: casa.pagos }
      ]);
    }
    return '<section><div class="page-head"><div><h2>Informe económico</h2><p>' + esc(periodLabel()) + " · ámbito " + esc(scopeLabel()) + ". Documento de gestión interna, no un estado financiero.</p></div><button type=\"button\" class=\"btn btn-ghost\" data-action=\"imprimir\">" + ICONS.print + " Imprimir</button></div>" +
      '<div class="page-tools">' + scopeControl() + "</div>" +
      '<div class="callout"><strong>Aviso.</strong> El resultado de ' + esc(formatMoney(now.resultado)) + " es ingresos (" + esc(formatMoney(now.ingresos)) + ") menos pagos (" + esc(formatMoney(now.pagos)) + "). No es el beneficio contable, no es la base del impuesto y no debe usarse como cifra oficial.</div>" +
      '<div class="kpi-grid" style="margin-top:16px">' +
      kpi("kpi-in", "Ingresos", now.ingresos, "Conceptos de naturaleza ingreso") +
      kpi("kpi-out", "Pagos", now.pagos, "Incluye proveedores y gastos") +
      kpi("kpi-net", "Saldo del periodo", now.resultado, "Ingresos − pagos") +
      kpi("kpi-debt", "Deuda a proveedores al cierre", debtAmount(state.scope), "Compras pendientes de todos los meses") +
      "</div>" +
      (state.scope!=="casa"?noteSummary(purchaseCutoff(),"")+creditSummary(purchaseCutoff(),""):"")+
      reportTable("Por tipo", grouped(list, function (m) { return typeName(m.typeId); })) +
      reportTable("Por tipo y concepto", grouped(list, function (m) { return typeName(m.typeId)+" · "+(isProveedor(m)&&m.supplierId?supplierName(m.supplierId)+" · "+conceptName(m.conceptId):conceptName(m.conceptId)); })) +
      reportTable("Por concepto", grouped(list, function (m) { return isProveedor(m)&&m.supplierId?supplierName(m.supplierId):conceptName(m.conceptId); })) +
      reportTable("Por método de pago", grouped(list, function (m) { return methodName(m.methodId); })) +
      compare + "</section>";
  }

  function renderConfiguracion() {
    var typeRows = state.types.map(function (t) {
      var count = state.concepts.filter(function (c) { return c.typeId === t.id; }).length;
      return "<tr><td>" + esc(t.nombre) + "</td><td>" + (t.desglose ? "Efectivo y tarjeta" : "Importe único") + "</td><td class=\"num\">" + count + "</td><td><div class=\"row-actions\"><button type=\"button\" class=\"icon-btn\" data-action=\"editar-tipo\" data-id=\"" + esc(t.id) + "\" aria-label=\"Editar tipo " + esc(t.nombre) + "\">" + ICONS.pencil + "</button><button type=\"button\" class=\"icon-btn\" data-action=\"eliminar-tipo\" data-id=\"" + esc(t.id) + "\" aria-label=\"Eliminar tipo " + esc(t.nombre) + "\">" + ICONS.trash + "</button></div></td></tr>";
    }).join("");
    var concepts = state.concepts.filter(function (c) { return !state.configTypeFilter || c.typeId === state.configTypeFilter; });
    var conceptRows = concepts.map(function (c) {
      return "<tr><td>" + esc(c.nombre) + "</td><td>" + esc(typeName(c.typeId)) + "</td><td>" + (c.naturaleza === "ingreso" ? "Ingreso" : "Pago") + "</td><td><div class=\"row-actions\"><button type=\"button\" class=\"icon-btn\" data-action=\"editar-concepto\" data-id=\"" + esc(c.id) + "\" aria-label=\"Editar concepto\">" + ICONS.pencil + "</button><button type=\"button\" class=\"icon-btn\" data-action=\"eliminar-concepto\" data-id=\"" + esc(c.id) + "\" aria-label=\"Eliminar concepto\">" + ICONS.trash + "</button></div></td></tr>";
    }).join("") || '<tr><td colspan="4">' + emptyBlock("Sin conceptos", "Añade uno para este tipo.") + "</td></tr>";
    var methodRows = state.methods.map(function (m) {
      var uses = state.movements.filter(function (movItem) { return movItem.methodId === m.id; }).length;
      return "<tr><td>" + esc(m.nombre) + "</td><td class=\"num\">" + uses + "</td><td><div class=\"row-actions\"><button type=\"button\" class=\"icon-btn\" data-action=\"editar-metodo\" data-id=\"" + esc(m.id) + "\" aria-label=\"Editar método\">" + ICONS.pencil + "</button><button type=\"button\" class=\"icon-btn\" data-action=\"eliminar-metodo\" data-id=\"" + esc(m.id) + "\" aria-label=\"Eliminar método\">" + ICONS.trash + "</button></div></td></tr>";
    }).join("");
    return '<section><div class="page-head"><div><h2>Configuración</h2><p>Tipos, conceptos y métodos de pago. Los cambios se guardan en tu cuenta.</p></div><div class="toolbar"><button type="button" class="btn btn-ghost" data-action="saldo-inicial">Saldo inicial</button><button type="button" class="btn btn-primary" data-action="exportar-copia">Descargar copia JSON</button><button type="button" class="btn btn-ghost" data-action="restaurar-copia">Restaurar copia JSON</button></div></div>' +
      backupReminder() + '<div class="config-grid"><article class="card"><div class="card-head"><h3>Tipos</h3><button type="button" class="btn btn-primary" data-action="nuevo-tipo">Añadir tipo</button></div><div class="table-wrap"><table class="compact"><thead><tr><th>Nombre</th><th>Importe</th><th class="num">Conceptos</th><th>Acciones</th></tr></thead><tbody>' + typeRows + "</tbody></table></div></article>" +
      '<article class="card"><div class="card-head"><h3>Conceptos</h3><button type="button" class="btn btn-primary" data-action="nuevo-concepto">Añadir concepto</button></div><div class="field" style="max-width:280px;margin-bottom:12px"><label for="filtro-config-tipo">Filtrar por tipo</label><select id="filtro-config-tipo"><option value="">Todos</option>' + options(state.types, state.configTypeFilter || "", function (t) { return t.nombre; }) + '</select></div><div class="table-wrap"><table class="compact"><thead><tr><th>Concepto</th><th>Tipo</th><th>Naturaleza</th><th>Acciones</th></tr></thead><tbody>' + conceptRows + "</tbody></table></div></article>" +
      '<article class="card"><div class="card-head"><h3>Métodos de pago</h3><button type="button" class="btn btn-primary" data-action="nuevo-metodo">Añadir método</button></div><div class="table-wrap"><table class="compact"><thead><tr><th>Nombre</th><th class="num">Usos</th><th>Acciones</th></tr></thead><tbody>' + methodRows + "</tbody></table></div></article></div></section>";
  }

  // Compras y pagos: documentos y movimientos de caja son registros distintos.
  // Los pagarés reservan deuda; únicamente el cargo confirmado genera un pago.
  var LAST_DATE="9999-12-31";
  function notePayment(n){return n.paymentId?byId(state.purchasePayments,n.paymentId):null;}
  function noteStatus(n,cutoff){
    if(n.date>cutoff)return "future";
    if(n.canceledDate&&n.canceledDate<=cutoff)return "canceled";
    var p=notePayment(n);
    return p&&p.date<=cutoff?"paid":"pending";
  }
  function noteLinks(d){return !!d&&state.promissoryNotes.some(function(n){return n.allocations.some(function(a){return a.docId===d.id;});});}
  function noteCommitted(doc,cutoff){
    return sumMoney(state.promissoryNotes.filter(function(n){return noteStatus(n,cutoff)==="pending";}),function(n){
      return sumMoney(n.allocations.filter(function(a){return a.docId===doc.id;}),function(a){return a.amount;});
    });
  }
  function noteCommitmentTotal(cutoff,sid){
    return sumMoney(state.promissoryNotes.filter(function(n){return noteStatus(n,cutoff)==="pending"&&(!sid||n.supplierId===sid);}),function(n){return n.amount;});
  }
  // Incluye fechas intermedias: un pago retroactivo no puede dejar un pagaré histórico sin cobertura.
  function availableFor(doc,date){
    if(!doc||!activePurchase(doc,date)||doc.invoiceId)return 0;
    if(!noteLinks(doc))return Math.max(0,purchaseBalance(doc,LAST_DATE));
    var dates=[date,LAST_DATE].concat(creditEventsFor(doc,date));
    state.promissoryNotes.forEach(function(n){if(n.allocations.some(function(a){return a.docId===doc.id;})){
      if(n.date>=date)dates.push(n.date);
      if(n.canceledDate>=date)dates.push(n.canceledDate);
    }});
    state.purchasePayments.forEach(function(p){if(!p.extra&&p.date>=date&&(p.allocations.some(function(a){return a.docId===doc.id||purchaseChildren(doc).some(function(c){return c.id===a.docId;});})))dates.push(p.date);});
    return Math.max(0,Math.min.apply(null,dates.map(function(at){return round2(purchaseBalance(doc,at)-noteCommitted(doc,at));})));
  }
  function noteSummary(cutoff,sid){
    var committed=noteCommitmentTotal(cutoff,sid);
    return '<div class="note-summary"><div><span>Deuda comprometida en pagarés</span><strong>'+formatMoney(committed)+'</strong></div><div><span>Deuda sin pago programado por pagaré</span><strong>'+formatMoney(round2(purchaseDebt(cutoff,sid)-committed))+'</strong></div><p>Los pagarés pendientes forman parte de la deuda. No se descuentan hasta registrar el cargo.</p></div>';
  }
  function noteTable(cutoff,sid,dueOnly){
    var notes=state.promissoryNotes.filter(function(n){
      if(n.date>cutoff||(sid&&sid!==n.supplierId))return false;
      if(!dueOnly)return true;
      var status=noteStatus(n,cutoff);
      if(state.dueFilter==="pagados")return status==="paid";
      if(state.dueFilter==="vencidos")return status==="pending"&&n.due<cutoff;
      if(state.dueFilter==="todos")return true;
      return status==="pending";
    }).sort(function(a,b){return dueOnly?(a.due.localeCompare(b.due)||a.id.localeCompare(b.id)):(b.date.localeCompare(a.date)||b.liquidationId.localeCompare(a.liquidationId)||a.due.localeCompare(b.due));});
    var body=notes.map(function(n){
      var liquidTotal=sumMoney(state.promissoryNotes.filter(function(x){return x.liquidationId===n.liquidationId;}),function(x){return x.amount;});
      var status=noteStatus(n,cutoff),actual=noteStatus(n,LAST_DATE),pay=notePayment(n);
      var badge=status==="paid"?["Cargo registrado","badge-ok"]:status==="canceled"?["Anulado","badge-neutral"]:n.due<cutoff?["Vencido sin cargo","badge-danger"]:["Pendiente de cargo","badge-warn"];
      var actions=purchaseButton("ver-pagare","Ver detalle",n.id);
      if(actual==="pending")actions+=purchaseButton("cargar-pagare","Registrar cargo",n.id,true)+purchaseButton("anular-pagare","Anular pagaré",n.id);
      if(actual==="paid")actions+=purchaseButton("borrar-pago-compra","Corregir cargo",pay.id);
      return '<tr><td>'+esc(supplierName(n.supplierId))+'<span class="cell-sub">Liquidación '+esc(n.liquidationId.replace("liq-","#"))+' · '+formatDate(n.date)+'<br>Total emitido: '+formatMoney(liquidTotal)+'</span></td><td>'+esc(n.number)+'</td><td>'+formatDate(n.due)+'</td><td class="num">'+formatMoney(n.amount)+'</td><td><span class="badge '+badge[1]+'">'+badge[0]+'</span>'+(status==="paid"?'<span class="cell-sub">Cargo: '+formatDate(pay.date)+'</span>':status==="canceled"?'<span class="cell-sub">'+formatDate(n.canceledDate)+'</span>':"")+'</td><td><div class="row-actions purchase-actions">'+actions+'</div></td></tr>';
    }).join("")||'<tr><td colspan="6">'+emptyBlock("Sin pagarés en esta vista","Las liquidaciones registradas aparecerán aquí.")+'</td></tr>';
    return '<article class="card report-block"><div class="card-head"><div><h3>Liquidaciones y pagarés</h3><p class="muted">Vencimientos de los pagarés emitidos hasta '+formatDate(cutoff)+'. No son deuda adicional.</p></div>'+(!dueOnly?purchaseButton("nueva-liquidacion","Nueva liquidación",null,true):"")+'</div><div class="table-wrap"><table><thead><tr><th>Proveedor / liquidación</th><th>N.º pagaré</th><th>Vencimiento</th><th class="num">Importe</th><th>Estado al cierre</th><th>Acciones</th></tr></thead><tbody>'+body+'</tbody></table></div></article>';
  }
  function selectedNoteDocs(){
    return Array.from(document.querySelectorAll("[data-note-doc]:checked")).map(function(e){return byId(state.purchases,e.value);}).filter(Boolean);
  }
  function noteEligible(d,sid,date,from,to){
    return d.supplierId===sid&&(d.kind==="factura"||d.kind==="saldo")&&!d.invoiceId&&activePurchase(d,date)&&(!from||d.date>=from)&&(!to||d.date<=to)&&availableFor(d,date)>0;
  }
  function openLiquidation(){
    purchaseForm("Liquidación de facturas · Pagarés","liquidation-form",
      '<div class="form-grid"><div class="callout span-2">Selecciona facturas de un proveedor y reparte su deuda entre uno o varios pagarés. Se conservan las facturas originales. No se registra ningún pago al emitirlos. Para deuda inicial, usa la fecha de incorporación (p. ej. 01/01/2027) o posterior.</div>'+
      purchaseField("liq-supplier","Proveedor",purchaseSelect("liq-supplier",state.suppliers,state.purchaseSupplier,"Selecciona proveedor"))+
      purchaseField("liq-date","Fecha de liquidación / incorporación",purchaseInput("liq-date",todayISO(),'type="date"'))+
      purchaseField("liq-from","Facturas desde (opcional)",purchaseInput("liq-from","",'type="date"'))+
      purchaseField("liq-to","Facturas hasta (opcional)",purchaseInput("liq-to","",'type="date"'))+
      '<div class="span-2" id="liq-docs"></div><div class="span-2 note-entry"><div class="card-head"><h3>Pagarés</h3>'+purchaseButton("anadir-pagare","Añadir otro pagaré")+'</div><div id="liq-notes"></div></div><div id="liq-preview" class="span-2 total-box" aria-live="polite"></div><p class="span-2 muted">La asignación se realiza por orden de vencimiento de los pagarés y de las facturas más antiguas a las más recientes. Puedes cubrir solo parte de la deuda seleccionada.</p></div>');
    state.noteDraftCount=0;addNoteLine();refreshLiquidationDocs();
  }
  function refreshLiquidationDocs(){
    var box=document.getElementById("liq-docs");if(!box)return;
    var sid=fieldValue("liq-supplier"),date=fieldValue("liq-date"),from=fieldValue("liq-from"),to=fieldValue("liq-to");
    var selected=new Set(selectedNoteDocs().map(function(d){return d.id;}));
    var docs=isISODate(date)?state.purchases.filter(function(d){return noteEligible(d,sid,date,from,to);}).sort(function(a,b){return a.date.localeCompare(b.date)||a.id.localeCompare(b.id);}):[];
    box.innerHTML='<div class="purchase-checks"><div class="card-head"><strong>Facturas y saldos disponibles</strong>'+purchaseButton("seleccionar-liquidacion","Seleccionar todas")+'</div>'+
      (docs.length?docs.map(function(d){return '<label class="checkline"><input type="checkbox" data-note-doc value="'+esc(d.id)+'"'+(selected.has(d.id)?" checked":"")+'><span>'+esc(purchaseLabel(d))+' · '+formatDate(d.date)+'<small>Pendiente: '+formatMoney(purchaseBalance(d,date))+' · Disponible para pagarés: '+formatMoney(availableFor(d,date))+'</small></span></label>';}).join(""):'<p class="muted">No hay facturas o saldos sin comprometer para este proveedor y fechas. Si son deudas de apertura, selecciona su fecha de incorporación o una posterior.</p>')+'</div>';
    refreshLiquidationPreview();
  }
  function addNoteLine(){
    var box=document.getElementById("liq-notes");if(!box)return;
    var i=++state.noteDraftCount;
    if(document.querySelectorAll("[data-note-line]").length>=50)return toast("Máximo 50 pagarés por liquidación.");
    var row=document.createElement("div");row.className="note-line form-grid";row.dataset.noteLine=String(i);
    row.innerHTML='<div class="span-2 note-line-head"><strong>Pagaré</strong>'+purchaseButton("quitar-pagare","Quitar",String(i))+'</div>'+
      purchaseField("note-number-"+i,"Número / referencia",purchaseInput("note-number-"+i,"",'maxlength="80" data-note-value'),true)+
      purchaseField("note-due-"+i,"Vencimiento",purchaseInput("note-due-"+i,"",'type="date" data-note-value'))+
      purchaseField("note-amount-"+i,"Importe (€)",purchaseInput("note-amount-"+i,"",'inputmode="decimal" data-note-value'));
    box.appendChild(row);refreshLiquidationPreview();
  }
  function readDraftNotes(){
    return Array.from(document.querySelectorAll("[data-note-line]")).map(function(e){
      var i=e.dataset.noteLine;
      return {number:fieldValue("note-number-"+i).trim(),due:fieldValue("note-due-"+i),amount:parseAmount(fieldValue("note-amount-"+i))};
    });
  }
  function refreshLiquidationPreview(){
    var box=document.getElementById("liq-preview");if(!box)return;
    var date=fieldValue("liq-date"),total=sumMoney(selectedNoteDocs(),function(d){return availableFor(d,date);}),notes=sumMoney(readDraftNotes(),function(n){return n.amount||0;});
    box.innerHTML='<span class="muted note-preview-line">Deuda disponible seleccionada: '+formatMoney(total)+'</span><span class="muted note-preview-line">Total de pagarés: '+formatMoney(notes)+'</span><strong>'+(notes>total?'Exceso: ':'Sin comprometer: ')+formatMoney(Math.abs(round2(total-notes)))+'</strong>';
  }
  function planLiquidation(sid,date,docs,drafts){
    if(!byId(state.suppliers,sid)||!isISODate(date)||!docs.length||!drafts.length||drafts.length>50)throw Error("Selecciona proveedor, fecha, facturas y al menos un pagaré.");
    var seen=new Set(),references=new Set();
    var balances=docs.slice().sort(function(a,b){return a.date.localeCompare(b.date)||a.id.localeCompare(b.id);}).map(function(d){
      if(seen.has(d.id)||!noteEligible(d,sid,date,"",""))throw Error("Hay documentos no disponibles para esta liquidación.");
      seen.add(d.id);return {id:d.id,amount:availableFor(d,date)};
    });
    var total=sumMoney(balances,function(d){return d.amount;});
    drafts.forEach(function(n){
      var ref=norm(n.number).trim();
      if(!ref||!isISODate(n.due)||n.due<date||!validMoney(n.amount,true))throw Error("Cada pagaré necesita referencia, importe positivo y vencimiento igual o posterior a la liquidación.");
      if(references.has(ref)||state.promissoryNotes.some(function(p){return p.supplierId===sid&&norm(p.number).trim()===ref;}))throw Error("Ya existe esa referencia de pagaré para este proveedor.");
      references.add(ref);
    });
    if(sumMoney(drafts,function(n){return n.amount;})>total)throw Error("Los pagarés superan la deuda disponible seleccionada.");
    return drafts.slice().sort(function(a,b){return a.due.localeCompare(b.due);}).map(function(n){
      var left=n.amount,allocations=[];
      balances.forEach(function(d){
        var amount=Math.min(left,d.amount);
        if(amount>0){allocations.push({docId:d.id,amount:amount});d.amount=round2(d.amount-amount);left=round2(left-amount);}
      });
      if(left!==0)throw Error("La deuda disponible no cubre todos los pagarés.");
      return {supplierId:sid,date:date,number:n.number,due:n.due,amount:n.amount,allocations:allocations,paymentId:"",canceledDate:""};
    });
  }
  function saveLiquidation(event){
    event.preventDefault();
    var sid=fieldValue("liq-supplier"),date=fieldValue("liq-date"),from=fieldValue("liq-from"),to=fieldValue("liq-to");
    var docs=selectedNoteDocs();
    if((from&&!isISODate(from))||(to&&!isISODate(to))||(from&&to&&from>to)||docs.some(function(d){return !noteEligible(d,sid,date,from,to);}))return setFormError("Revisa las fechas del filtro y las facturas seleccionadas.");
    var planned;
    try{planned=planLiquidation(sid,date,docs,readDraftNotes());}catch(e){return setFormError(e.message);}
    var previousSeq=state.seq,previousVersion=state.ledgerVersion,previousLength=state.promissoryNotes.length;
    var lid=nextId("liq");
    planned.forEach(function(n){n.id=nextId("pagare");n.liquidationId=lid;state.promissoryNotes.push(n);});
    state.ledgerVersion=Math.max(state.ledgerVersion,3);
    try{validateBackupData(snapshot());}catch(e){state.seq=previousSeq;state.ledgerVersion=previousVersion;state.promissoryNotes.splice(previousLength);return setFormError("No se guardó la liquidación: "+e.message);}
    state.purchaseSupplier=sid;state.purchaseFilter="todos";state.purchaseQuery="";
    selectPurchasePeriod(date);closeModal();go("compras");renderMain();toast("Liquidación guardada. No se ha registrado ningún pago.");
  }
  function noteDetail(n){
    return '<div class="total-box"><span class="muted">'+esc(supplierName(n.supplierId))+' · Referencia '+esc(n.number)+'</span><strong>'+formatMoney(n.amount)+'</strong><span>Liquidación '+formatDate(n.date)+' · Vencimiento '+formatDate(n.due)+'</span></div><div class="purchase-checks"><strong>Facturas asignadas</strong>'+n.allocations.map(function(a){return '<div class="payment-line"><span>'+esc(purchaseLabel(byId(state.purchases,a.docId)))+'</span><strong class="num">'+formatMoney(a.amount)+'</strong></div>';}).join("")+'</div>';
  }
  function openNote(id){
    var n=byId(state.promissoryNotes,id);if(!n)return;
    var p=notePayment(n);
    openShell("Detalle del pagaré",'<div class="modal-body">'+noteDetail(n)+'<p class="muted">'+(p?'Cargo registrado el '+formatDate(p.date):n.canceledDate?'Anulado el '+formatDate(n.canceledDate):"Pendiente de cargo")+'</p></div><footer><button type="button" class="btn btn-ghost" data-action="cerrar-modal">Cerrar</button></footer>');
  }
  function noteMethods(){return state.methods.filter(function(m){return !["p-efectivo","p-mixto","p-tarjeta"].includes(m.id);});}
  function openNoteCharge(id){
    var n=byId(state.promissoryNotes,id);if(!n||noteStatus(n,LAST_DATE)!=="pending")return;
    state.noteEditing=id;
    var methods=noteMethods(),preferred=methods.find(function(m){return norm(m.nombre)==="pagare";})||methods.find(function(m){return m.id==="p-transferencia";});
    purchaseForm("Registrar cargo del pagaré","note-charge-form",noteDetail(n)+'<div class="form-grid">'+
      purchaseField("note-charge-date","Fecha real del cargo bancario",purchaseInput("note-charge-date",todayISO(),'type="date"'))+
      purchaseField("note-charge-method","Método",purchaseSelect("note-charge-method",methods,preferred?preferred.id:"","Selecciona"))+
      '<label class="checkline span-2"><input id="note-charge-ack" type="checkbox"> Confirmo que el banco ha cargado este importe.</label></div><p class="muted">Se registrará un único pago a proveedor, reduciendo la deuda de las facturas asignadas.</p>');
  }
  function chargeNote(n,date,method){
    if(!n||noteStatus(n,LAST_DATE)!=="pending"||!isISODate(date)||date<n.date||date>todayISO()||!noteMethods().some(function(m){return m.id===method;}))throw Error("El pagaré debe estar pendiente. Indica un método bancario y una fecha real de cargo no futura ni anterior a la liquidación.");
    if(n.allocations.some(function(a){var d=byId(state.purchases,a.docId);return !d||!activePurchase(d,date)||purchaseBalance(d,LAST_DATE)<a.amount;}))throw Error("La deuda ya no cubre este pagaré. Revisa antes de guardar.");
    var p=addPurchasePayment(n.supplierId,date,method,n.allocations.map(function(a){return {docId:a.docId,amount:a.amount};}),false);
    n.paymentId=p.id;
    var m=byId(state.movements,p.movementId);if(m)m.descripcion="Cargo pagaré "+n.number+" · "+m.descripcion;
  }
  function saveNoteCharge(event){
    event.preventDefault();
    if(!document.getElementById("note-charge-ack").checked)return setFormError("Confirma el cargo bancario antes de registrar el pago.");
    var n=byId(state.promissoryNotes,state.noteEditing),date=fieldValue("note-charge-date");
    try{chargeNote(n,date,fieldValue("note-charge-method"));}catch(e){return setFormError(e.message);}
    state.purchaseSupplier=n.supplierId;state.purchaseFilter="todos";selectPurchasePeriod(date);closeModal();go("compras");renderMain();toast("Cargo registrado. Deuda y tesorería actualizadas.");
  }
  function openNoteCancel(id){
    var n=byId(state.promissoryNotes,id);if(!n||noteStatus(n,LAST_DATE)!=="pending")return;
    state.noteEditing=id;
    purchaseForm("Anular pagaré","note-cancel-form",noteDetail(n)+'<div class="callout">Solo anula un pagaré que ya no se vaya a cobrar. Se libera la deuda reservada, sin crear ni eliminar ningún pago bancario.</div>'+
      purchaseField("note-cancel-date","Fecha efectiva de anulación",purchaseInput("note-cancel-date",todayISO()<n.date?n.date:todayISO(),'type="date"'),true)+
      '<label class="checkline"><input id="note-cancel-ack" type="checkbox"> Confirmo que este pagaré queda sin efecto.</label>');
  }
  function saveNoteCancel(event){
    event.preventDefault();
    var n=byId(state.promissoryNotes,state.noteEditing),date=fieldValue("note-cancel-date");
    if(!n||noteStatus(n,LAST_DATE)!=="pending"||!isISODate(date)||date<n.date||date>(todayISO()<n.date?n.date:todayISO())||!document.getElementById("note-cancel-ack").checked)return setFormError("Confirma la anulación e indica una fecha válida.");
    n.canceledDate=date;closeModal();renderMain();toast("Pagaré anulado. Se ha liberado la deuda comprometida.");
  }
  function noteAction(action,id){
    if(action==="nueva-liquidacion"){if(!state.suppliers.length){go("proveedores");toast("Añade primero un proveedor.");}else openLiquidation();return true;}
    if(action==="anadir-pagare"){addNoteLine();return true;}
    if(action==="quitar-pagare"){
      var row=document.querySelector('[data-note-line="'+id+'"]');if(row)row.remove();
      if(!document.querySelectorAll("[data-note-line]").length)addNoteLine();
      refreshLiquidationPreview();return true;
    }
    if(action==="seleccionar-liquidacion"){
      document.querySelectorAll("[data-note-doc]").forEach(function(e){e.checked=true;});refreshLiquidationPreview();return true;
    }
    if(action==="ver-pagare"){openNote(id);return true;}
    if(action==="cargar-pagare"){openNoteCharge(id);return true;}
    if(action==="anular-pagare"){openNoteCancel(id);return true;}
    return false;
  }

  // Asignaciones automáticas: por antigüedad del documento, respetando pagos,
  // abonos y reservas de pagarés incluso cuando la fecha introducida es histórica.
  function oldestAvailable(sid,date){
    if(!byId(state.suppliers,sid)||!isISODate(date))return [];
    return state.purchases.filter(function(d){return d.supplierId===sid&&activePurchase(d,date)&&!d.invoiceId;})
      .map(function(d){return {doc:d,amount:availableFor(d,date)};})
      .filter(function(x){return x.amount>0;})
      .sort(function(a,b){
        return a.doc.date.localeCompare(b.doc.date)||(a.doc.openingDate?0:1)-(b.doc.openingDate?0:1)||purchaseEffectiveDate(a.doc).localeCompare(purchaseEffectiveDate(b.doc))||a.doc.id.localeCompare(b.doc.id,undefined,{numeric:true});
      });
  }
  function fifoPlan(sid,date,amount){
    var docs=oldestAvailable(sid,date),available=sumMoney(docs,function(x){return x.amount;}),left=amount,allocations=[];
    docs.forEach(function(x){
      var applied=round2(Math.min(left,x.amount));
      if(applied>0){allocations.push({docId:x.doc.id,amount:applied});left=round2(left-applied);}
    });
    return {available:available,allocations:allocations,remainder:Math.max(0,round2(left)),allocated:round2(amount-left)};
  }
  function allocationPreview(allocations){
    return allocations.length?'<div class="purchase-checks auto-allocation"><strong>Reparto automático · más antigua primero</strong>'+
      allocations.map(function(a){var d=byId(state.purchases,a.docId);return '<div class="payment-line"><span>'+esc(purchaseLabel(d))+'<small>'+formatDate(d.date)+'</small></span><strong class="num">'+formatMoney(a.amount)+'</strong></div>';}).join("")+'</div>':"";
  }
  function openAutoPayment(sid){
    if(!state.suppliers.length){go("proveedores");toast("Añade primero un proveedor.");return;}
    purchaseForm("Pago a proveedor · automático","auto-payment-form",'<div class="form-grid">'+
      purchaseField("auto-supplier","Proveedor",purchaseSelect("auto-supplier",state.suppliers,byId(state.suppliers,sid)?sid:(state.view==="compras"?state.purchaseSupplier:""),"Selecciona proveedor"),true)+
      purchaseField("auto-method","Forma de pago",purchaseSelect("auto-method",state.methods,"p-transferencia","Selecciona"))+
      purchaseField("auto-date","Fecha real del pago",purchaseInput("auto-date",todayISO(),'type="date"'))+
      purchaseField("auto-amount","Cantidad a pagar (€)",purchaseInput("auto-amount","",'inputmode="decimal" placeholder="0,00"'),true)+
      '<div class="span-2" id="auto-preview" aria-live="polite"></div><p class="span-2 muted">No tienes que seleccionar documentos. Solo se reparte deuda disponible, sin interferir con los pagarés ya emitidos. Registra aquí el dinero que realmente has pagado.</p></div>');
    refreshAutoPayment();
  }
  function refreshAutoPayment(){
    var box=document.getElementById("auto-preview");if(!box)return;
    var sid=fieldValue("auto-supplier"),date=fieldValue("auto-date"),amount=parseAmount(fieldValue("auto-amount"));
    if(!sid||!isISODate(date)||date>todayISO()){box.innerHTML='<p class="muted">Selecciona proveedor y fecha real del pago.</p>';return;}
    var plan=fifoPlan(sid,date,validMoney(amount,true)?amount:0),unapplied=supplierCreditRemaining(date,sid);
    box.innerHTML='<div class="total-box"><span class="muted">Deuda disponible sin pagarés</span><strong>'+formatMoney(plan.available)+'</strong>'+
      (unapplied>0?'<span class="note-preview-line muted">Hay '+formatMoney(unapplied)+' de abonos sin aplicar. Puedes aplicarlos desde el histórico de abonos antes de registrar un pago.</span>':"")+
      '</div>'+allocationPreview(plan.allocations)+(plan.remainder>0?'<p class="form-error">El pago supera la deuda disponible en '+formatMoney(plan.remainder)+'. Revisa el importe o registra antes los documentos pendientes.</p>':(plan.allocated>0?'<p class="muted">Deuda disponible restante tras el pago: '+formatMoney(round2(plan.available-plan.allocated))+'</p>':""));
  }
  function saveAutoPayment(event){
    event.preventDefault();
    var sid=fieldValue("auto-supplier"),date=fieldValue("auto-date"),method=fieldValue("auto-method"),amount=parseAmount(fieldValue("auto-amount"));
    if(!byId(state.suppliers,sid)||!byId(state.methods,method)||!isISODate(date)||date>todayISO()||!validMoney(amount,true))return setFormError("Selecciona proveedor, método, fecha real e importe positivo.");
    var plan=fifoPlan(sid,date,amount);
    if(plan.remainder>0||plan.allocated!==amount)return setFormError("La cantidad supera la deuda disponible ("+formatMoney(plan.available)+"). No se ha registrado ningún pago.");
    addPurchasePayment(sid,date,method,plan.allocations,false);
    finishSupplierRecord(sid,date,"Pago registrado automáticamente en "+plan.allocations.length+(plan.allocations.length===1?" documento.":" documentos."));
  }
  function finishSupplierRecord(sid,date,message){
    state.purchaseSupplier=sid;state.purchaseFilter="todos";state.purchaseQuery="";
    selectPurchasePeriod(date);closeModal();go("compras");renderMain();toast(message);
  }

  // Los abonos documentales son crédito del proveedor, nunca ingresos de caja.
  // Se conservan las aplicaciones con sus fechas para respetar los cierres históricos.
  function creditLinks(d){
    return !!d&&state.supplierCredits.some(function(c){return c.applications.some(function(ap){return ap.allocations.some(function(a){return a.docId===d.id;});});});
  }
  function creditEventsFor(doc,date){
    var ids=[doc.id].concat(purchaseChildren(doc).map(function(d){return d.id;})),dates=[];
    state.supplierCredits.forEach(function(c){c.applications.forEach(function(ap){
      if(ap.date>=date&&ap.allocations.some(function(a){return ids.includes(a.docId);}))dates.push(ap.date);
    });});return dates;
  }
  function purchaseCredited(doc,cutoff){
    var ids=[doc.id].concat(purchaseChildren(doc).map(function(d){return d.id;}));
    return sumMoney(state.supplierCredits,function(c){
      return sumMoney(c.applications.filter(function(ap){return ap.date<=cutoff;}),function(ap){
        return sumMoney(ap.allocations.filter(function(a){return ids.includes(a.docId);}),function(a){return a.amount;});
      });
    });
  }
  function purchaseSettled(doc,cutoff){return round2(purchasePaid(doc,cutoff)+purchaseCredited(doc,cutoff));}
  function creditApplied(c,cutoff){return sumMoney(c.applications.filter(function(ap){return ap.date<=cutoff;}),function(ap){return sumMoney(ap.allocations,function(a){return a.amount;});});}
  function creditRemaining(c,cutoff){return c.date<=cutoff?round2(c.amount-creditApplied(c,cutoff)):0;}
  function supplierCreditRemaining(cutoff,sid){
    return sumMoney(state.supplierCredits.filter(function(c){return !sid||c.supplierId===sid;}),function(c){return creditRemaining(c,cutoff);});
  }
  function supplierCreditsInMonth(sid){
    return sumMoney(state.supplierCredits.filter(function(c){return (!sid||c.supplierId===sid)&&inMonth(c.date,state.year,state.month);}),function(c){return c.amount;});
  }
  function creditSummary(cutoff,sid){
    var issued=supplierCreditsInMonth(sid),remaining=supplierCreditRemaining(cutoff,sid);
    return '<div class="note-summary credit-summary"><div><span>Abonos del mes</span><strong>'+formatMoney(issued)+'</strong></div><div><span>Compras netas del mes (compras − abonos)</span><strong>'+formatMoney(round2(purchasePeriodTotal(sid)-issued))+'</strong></div><div><span>Saldo de abonos sin aplicar al cierre</span><strong>'+formatMoney(remaining)+'</strong></div><p>Los abonos aplicados reducen la deuda de los documentos, no la tesorería. El saldo sin aplicar se conserva para futuras compras.</p></div>';
  }
  function creditTable(cutoff,sid){
    var list=state.supplierCredits.filter(function(c){return c.date<=cutoff&&(!sid||c.supplierId===sid);}).sort(function(a,b){return b.date.localeCompare(a.date)||b.id.localeCompare(a.id,undefined,{numeric:true});});
    var body=list.map(function(c){
      var applied=creditApplied(c,cutoff),remaining=creditRemaining(c,cutoff),actions=purchaseButton("ver-abono","Ver detalle",c.id);
      if(creditRemaining(c,LAST_DATE)>0)actions+=purchaseButton("aplicar-abono","Aplicar saldo",c.id,true);
      actions+=purchaseButton("borrar-abono","Corregir / eliminar",c.id);
      return '<tr><td>'+formatDate(c.date)+'</td><td><strong>'+esc(supplierName(c.supplierId))+'</strong><span class="cell-sub">'+esc(c.number)+'</span>'+(c.notes?'<span class="cell-sub">'+esc(c.notes)+'</span>':"")+'</td><td class="num">'+formatMoney(c.amount)+'</td><td class="num">'+formatMoney(applied)+'</td><td class="num">'+formatMoney(remaining)+'</td><td><div class="row-actions purchase-actions">'+actions+'</div></td></tr>';
    }).join("")||'<tr><td colspan="6">'+emptyBlock("Sin abonos registrados","Podrás consultar aquí los abonos y los saldos a tu favor.")+'</td></tr>';
    return '<article class="card report-block"><div class="card-head"><div><h3>Abonos de proveedores</h3><p class="muted">Hasta el cierre de '+esc(periodLabel())+'.</p></div>'+purchaseButton("nuevo-abono","Registrar abono",null,true)+'</div><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Proveedor / referencia</th><th class="num">Importe</th><th class="num">Aplicado</th><th class="num">Sin aplicar</th><th>Acciones</th></tr></thead><tbody>'+body+'</tbody></table></div></article>';
  }
  function openSupplierCredit(sid){
    if(!state.suppliers.length){go("proveedores");toast("Añade primero un proveedor.");return;}
    purchaseForm("Registrar abono de proveedor","supplier-credit-form",'<div class="form-grid">'+
      purchaseField("credit-supplier","Proveedor",purchaseSelect("credit-supplier",state.suppliers,byId(state.suppliers,sid)?sid:(state.view==="compras"?state.purchaseSupplier:""),"Selecciona proveedor"),true)+
      purchaseField("credit-number","Número / referencia del abono",purchaseInput("credit-number","",'maxlength="80"'))+
      purchaseField("credit-date","Fecha del abono",purchaseInput("credit-date",todayISO(),'type="date"'))+
      purchaseField("credit-amount","Importe del abono (€)",purchaseInput("credit-amount","",'inputmode="decimal" placeholder="0,00"'),true)+
      purchaseField("credit-notes","Motivo / observaciones (opcional)",purchaseInput("credit-notes","",'maxlength="200"'),true)+
      '<div class="span-2" id="credit-preview" aria-live="polite"></div><p class="span-2 muted">El abono se aplicará a la deuda disponible más antigua. Si sobra importe, se mantendrá como saldo a favor. No se registra ningún ingreso ni pago bancario.</p></div>');
    refreshSupplierCredit();
  }
  function refreshSupplierCredit(){
    var box=document.getElementById("credit-preview");if(!box)return;
    var sid=fieldValue("credit-supplier"),date=fieldValue("credit-date"),amount=parseAmount(fieldValue("credit-amount"));
    if(!sid||!isISODate(date)||date>todayISO()){box.innerHTML='<p class="muted">Selecciona proveedor y fecha válida.</p>';return;}
    var plan=fifoPlan(sid,date,validMoney(amount,true)?amount:0);
    box.innerHTML='<div class="total-box"><span class="muted">Deuda disponible sin pagarés: '+formatMoney(plan.available)+'</span><span class="note-preview-line muted">Se descontará de la deuda: '+formatMoney(plan.allocated)+'</span><span class="note-preview-line muted">Saldo a favor sin aplicar</span><strong>'+formatMoney(plan.remainder)+'</strong></div>'+allocationPreview(plan.allocations);
  }
  function saveSupplierCredit(event){
    event.preventDefault();
    var sid=fieldValue("credit-supplier"),date=fieldValue("credit-date"),number=fieldValue("credit-number").trim(),amount=parseAmount(fieldValue("credit-amount")),notes=fieldValue("credit-notes").trim();
    if(!byId(state.suppliers,sid)||!number||!isISODate(date)||date>todayISO()||!validMoney(amount,true))return setFormError("Indica proveedor, referencia, fecha real e importe positivo.");
    if(state.supplierCredits.some(function(c){return c.supplierId===sid&&norm(c.number).trim()===norm(number).trim();}))return setFormError("Ya existe ese número de abono para el proveedor.");
    var plan=fifoPlan(sid,date,amount),previousSeq=state.seq,previousVersion=state.ledgerVersion;
    var c={id:nextId("abono"),supplierId:sid,number:number,date:date,amount:amount,notes:notes,applications:plan.allocations.length?[{date:date,allocations:plan.allocations}]:[]};
    state.supplierCredits.push(c);state.ledgerVersion=4;
    try{validateBackupData(snapshot());}catch(e){state.supplierCredits.pop();state.seq=previousSeq;state.ledgerVersion=previousVersion;return setFormError("No se guardó el abono: "+e.message);}
    finishSupplierRecord(sid,date,"Abono registrado. "+(plan.remainder>0?"Saldo sin aplicar: "+formatMoney(plan.remainder)+".":"Deuda actualizada sin movimiento de tesorería."));
  }
  function openCreditDetail(id){
    var c=byId(state.supplierCredits,id);if(!c)return;
    var apps=c.applications.slice().sort(function(a,b){return a.date.localeCompare(b.date);});
    openShell("Detalle del abono",'<div class="modal-body"><div class="total-box"><span class="muted">'+esc(supplierName(c.supplierId))+' · '+esc(c.number)+' · '+formatDate(c.date)+'</span><strong>'+formatMoney(c.amount)+'</strong><span>Aplicado: '+formatMoney(creditApplied(c,LAST_DATE))+' · Sin aplicar: '+formatMoney(creditRemaining(c,LAST_DATE))+'</span></div>'+
      (apps.length?apps.map(function(ap){return '<h3 class="credit-application-date">Aplicado el '+formatDate(ap.date)+'</h3>'+allocationPreview(ap.allocations);}).join(""):'<p class="muted">Todavía no hay aplicaciones.</p>')+
      (c.notes?'<p>'+esc(c.notes)+'</p>':"")+'</div><footer><button type="button" class="btn btn-ghost" data-action="cerrar-modal">Cerrar</button></footer>');
  }
  function openApplyCredit(id){
    var c=byId(state.supplierCredits,id);if(!c||creditRemaining(c,LAST_DATE)<=0)return;
    state.creditEditing=id;
    purchaseForm("Aplicar saldo del abono","apply-credit-form",'<div class="form-grid"><div class="span-2 total-box"><span class="muted">'+esc(supplierName(c.supplierId))+' · '+esc(c.number)+' · Saldo disponible</span><strong>'+formatMoney(creditRemaining(c,LAST_DATE))+'</strong></div>'+
      purchaseField("apply-credit-date","Fecha de aplicación a la deuda",purchaseInput("apply-credit-date",todayISO(),'type="date"'),true)+
      '<div id="apply-credit-preview" class="span-2" aria-live="polite"></div><p class="span-2 muted">El saldo disponible se aplicará automáticamente de la deuda más antigua a la más reciente. Si queda saldo a favor, se conserva.</p></div>');
    refreshApplyCredit();
  }
  function refreshApplyCredit(){
    var box=document.getElementById("apply-credit-preview"),c=byId(state.supplierCredits,state.creditEditing),date=fieldValue("apply-credit-date");
    if(!box||!c)return;
    if(!isISODate(date)||date<c.date||date>todayISO()){box.innerHTML='<p class="form-error">La fecha no puede ser anterior al abono ni futura.</p>';return;}
    var plan=fifoPlan(c.supplierId,date,creditRemaining(c,LAST_DATE));
    box.innerHTML='<div class="total-box"><span class="muted">Se aplicará a la deuda</span><strong>'+formatMoney(plan.allocated)+'</strong><span class="muted">Saldo restante: '+formatMoney(plan.remainder)+'</span></div>'+allocationPreview(plan.allocations);
  }
  function saveApplyCredit(event){
    event.preventDefault();
    var c=byId(state.supplierCredits,state.creditEditing),date=fieldValue("apply-credit-date");
    if(!c||!isISODate(date)||date<c.date||date>todayISO()||creditRemaining(c,LAST_DATE)<=0)return setFormError("Selecciona una fecha válida y un abono con saldo pendiente.");
    var plan=fifoPlan(c.supplierId,date,creditRemaining(c,LAST_DATE));
    if(!plan.allocations.length)return setFormError("No hay deuda disponible sin comprometer en esa fecha.");
    c.applications.push({date:date,allocations:plan.allocations});
    try{validateBackupData(snapshot());}catch(e){c.applications.pop();return setFormError("No se aplicó el abono: "+e.message);}
    finishSupplierRecord(c.supplierId,date,"Saldo aplicado: "+formatMoney(plan.allocated)+".");
  }
  function supplierCreditAction(action,id){
    if(action==="pago-automatico"){openAutoPayment(id);return true;}
    if(action==="nuevo-abono"){openSupplierCredit(id);return true;}
    if(action==="ver-abono"){openCreditDetail(id);return true;}
    if(action==="aplicar-abono"){openApplyCredit(id);return true;}
    if(action==="borrar-abono"){
      var c=byId(state.supplierCredits,id);if(c)askDelete("abono",id,"Se eliminará el abono "+c.number+" de "+formatMoney(c.amount)+" y todas sus aplicaciones. Se recuperará la deuda descontada. Solo sirve para corregir un registro erróneo; no mueve dinero.");
      return true;
    }
    return false;
  }

  function purchaseCutoff() { return endOfMonth(state.year, state.month); }
  function sumMoney(list, fn) { return round2(list.reduce(function (s, x) { return s + fn(x); }, 0)); }
  // Una deuda de apertura no crea una compra ni un movimiento de dinero.
  // Los pagos previos son información del documento: no vuelven a salir de tesorería.
  function purchaseEffectiveDate(d){return d.openingDate||d.date;}
  function priorPurchasePaid(doc,cutoff){
    return sumMoney([doc].concat(purchaseChildren(doc)),function(d){
      return d.openingDate&&d.openingDate<=cutoff?Number(d.openingPaid)||0:0;
    });
  }
  function openingDebtLocked(d){
    return !!(d&&(creditLinks(d)||noteLinks(d)||d.invoiceId||purchaseChildren(d).length||state.purchasePayments.some(function(p){return p.allocations.some(function(a){return a.docId===d.id;});})));
  }
  function openOpeningDebt(id){
    var d=byId(state.purchases,id),locked=openingDebtLocked(d);
    state.openingDebtEditing=d?d.id:null;
    var type=d?d.kind:"saldo",disabled=locked?' disabled':'',readOnly=locked?' readonly':'';
    var initial=d?d.openingDate:(state.openingBalance.fecha||"2027-01-01");
    var selector='<select id="opening-debt-kind"'+disabled+'>'+[["saldo","Saldo acumulado del proveedor"],["factura","Factura anterior pendiente"],["albaran","Albarán anterior pendiente"]].map(function(x){return '<option value="'+x[0]+'"'+(type===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join("")+'</select>';
    var body='<p class="restore-warning">Introduce únicamente deudas existentes al iniciar la aplicación. No se crean compras ni pagos anteriores. Si conoces una factura o un albarán, conserva su número, total y lo ya abonado. Si solo conoces el saldo, registra el importe pendiente sin inventar una factura.</p><div class="form-grid">'+
      purchaseField("opening-debt-kind","Tipo de deuda",selector,true)+
      purchaseField("opening-debt-supplier","Proveedor",purchaseSelect("opening-debt-supplier",state.suppliers,d?d.supplierId:state.purchaseSupplier||"","Selecciona proveedor").replace('<select','<select'+disabled),true)+
      purchaseField("opening-debt-date","Fecha de incorporación / apertura",purchaseInput("opening-debt-date",initial,'type="date"'+readOnly))+
      purchaseField("opening-debt-due","Vencimiento (opcional)",purchaseInput("opening-debt-due",d?d.due:"",'type="date"'))+
      '<div class="span-2 form-grid" id="opening-debt-document">'+
      purchaseField("opening-debt-number","Número real del documento",purchaseInput("opening-debt-number",d&&type!=="saldo"?d.number:"",'maxlength="80"'+readOnly))+
      purchaseField("opening-debt-original","Fecha original del documento",purchaseInput("opening-debt-original",d&&type!=="saldo"?d.date:"",'type="date"'+readOnly))+'</div>'+
      purchaseField("opening-debt-amount",'<span id="opening-debt-amount-label">Importe pendiente (€)</span>',purchaseInput("opening-debt-amount",d?amountToInput(d.amount):"",'inputmode="decimal"'+readOnly))+
      '<div id="opening-debt-paid-wrap">'+purchaseField("opening-debt-paid","Abonado antes de la apertura (€)",purchaseInput("opening-debt-paid",d?amountToInput(d.openingPaid):"",'inputmode="decimal"'+readOnly))+'</div>'+
      purchaseField("opening-debt-notes","Observaciones",purchaseInput("opening-debt-notes",d?d.notes:"",'maxlength="200" placeholder="Referencia, explicación o detalle del saldo"'),true)+
      '<div class="span-2 total-box" id="opening-debt-preview"></div>'+
      (locked?'<p class="muted span-2">Ya existen pagos o vínculos: solo se pueden cambiar el vencimiento y las observaciones.</p>':'<label class="checkline span-2"><input id="opening-debt-ack" type="checkbox"> Confirmo que este importe no está incluido en otra deuda o documento ya registrado.</label>')+'</div>';
    purchaseForm(d?"Detalle de deuda inicial":"Nueva deuda inicial","opening-debt-form",body);
    refreshOpeningDebt();
  }
  function refreshOpeningDebt(){
    var box=document.getElementById("opening-debt-preview");if(!box)return;
    var saldo=fieldValue("opening-debt-kind")==="saldo";
    document.getElementById("opening-debt-document").hidden=saldo;
    document.getElementById("opening-debt-paid-wrap").hidden=saldo;
    document.getElementById("opening-debt-amount-label").textContent=saldo?"Importe pendiente (€)":"Total original del documento (€)";
    var total=parseAmount(fieldValue("opening-debt-amount")),paid=saldo?0:(parseAmount(fieldValue("opening-debt-paid"))||0);
    var old=byId(state.purchases,state.openingDebtEditing);
    var after=old?Math.max(0,round2(purchasePaid(old,LAST_DATE)-priorPurchasePaid(old,LAST_DATE))):0,credited=old?purchaseCredited(old,LAST_DATE):0;
    box.innerHTML='<span class="muted">Deuda pendiente a la apertura</span><strong>'+formatMoney(Math.max(0,round2((total||0)-paid)))+'</strong>'+((after||credited)?'<span class="muted">Pagos registrados después de la apertura: '+formatMoney(after)+' · Abonos aplicados: '+formatMoney(credited)+' · Pendiente actual: '+formatMoney(Math.max(0,round2((total||0)-paid-after-credited)))+'</span>':'<span class="muted">Sin movimiento de tesorería al guardar</span>');
  }
  function saveOpeningDebt(event){
    event.preventDefault();
    var old=byId(state.purchases,state.openingDebtEditing),kind=fieldValue("opening-debt-kind");
    var sid=fieldValue("opening-debt-supplier"),opening=fieldValue("opening-debt-date"),due=fieldValue("opening-debt-due"),saldo=kind==="saldo";
    var date=saldo?opening:fieldValue("opening-debt-original"),number=saldo?"SALDO-"+opening:fieldValue("opening-debt-number").trim();
    var amount=parseAmount(fieldValue("opening-debt-amount")),raw=fieldValue("opening-debt-paid").trim(),paid=saldo||!raw?0:parseAmount(raw);
    var notes=fieldValue("opening-debt-notes").trim(),locked=openingDebtLocked(old);
    if(!["saldo","factura","albaran"].includes(kind)||!byId(state.suppliers,sid)||!isISODate(opening)||!number||!isISODate(date)||(!saldo&&date>=opening))return setFormError("Revisa proveedor, tipo y fechas. La fecha del documento debe ser anterior a la apertura.");
    if(amount===null||paid===null||amount<=0||paid>=amount)return setFormError("El importe pendiente debe ser positivo. Lo abonado anteriormente debe ser inferior al total.");
    if(due&&(!isISODate(due)||(!saldo&&due<date)))return setFormError("Revisa el vencimiento. Puede quedar vacío o estar vencido al iniciar.");
    if(locked&&(old.kind!==kind||old.supplierId!==sid||old.openingDate!==opening||old.date!==date||old.number!==number||old.amount!==amount||old.openingPaid!==paid))return setFormError("Los datos principales están protegidos por pagos o vínculos.");
    if(!locked){
      var ack=document.getElementById("opening-debt-ack");if(!ack||!ack.checked)return setFormError("Confirma que no estás duplicando una deuda.");
    }
    if(state.purchases.some(function(d){return d.id!==(old&&old.id)&&d.supplierId===sid&&d.kind===kind&&norm(d.number)===norm(number);}))return setFormError(saldo?"Ya existe un saldo acumulado de este proveedor para esa fecha. Edítalo en lugar de duplicarlo.":"Ya existe ese documento para el proveedor.");
    var record={id:old?old.id:nextId("doc"),kind:kind,supplierId:sid,number:number,date:date,due:due,amount:amount,notes:notes,invoiceId:old?old.invoiceId:"",openingDate:opening,openingPaid:paid};
    if(old)Object.assign(old,record);else state.purchases.push(record);
    state.ledgerVersion=Math.max(state.ledgerVersion,2);
    state.purchaseSupplier=sid;state.purchaseFilter="todos";state.purchaseQuery="";
    selectPurchasePeriod(opening);closeModal();go("compras");renderMain();toast("Deuda inicial registrada sin crear una compra ni un pago.");
  }
  function purchaseChildren(doc) { return state.purchases.filter(function (d) { return d.invoiceId === doc.id; }); }
  function activePurchase(doc, cutoff) {
    var invoice = byId(state.purchases, doc.invoiceId);
    return purchaseEffectiveDate(doc) <= cutoff && (!invoice || purchaseEffectiveDate(invoice) > cutoff);
  }
  function purchasePaid(doc, cutoff) {
    var ids = [doc.id].concat(purchaseChildren(doc).map(function (d) { return d.id; }));
    return round2(priorPurchasePaid(doc,cutoff)+sumMoney(state.purchasePayments.filter(function (p) { return !p.extra && p.date <= cutoff; }), function (p) {
      return sumMoney(p.allocations.filter(function (a) { return ids.indexOf(a.docId) !== -1; }), function (a) { return a.amount; });
    }));
  }
  function purchaseBalance(doc, cutoff) { return round2(doc.amount - purchaseSettled(doc, cutoff)); }
  function purchaseDebt(cutoff, supplierId) {
    return sumMoney(state.purchases.filter(function (d) { return activePurchase(d, cutoff) && (!supplierId || d.supplierId === supplierId); }), function (d) { return Math.max(0, purchaseBalance(d, cutoff)); });
  }
  function purchasePeriodTotal(supplierId) {
    return sumMoney(state.purchases.filter(function (d) { return !d.openingDate && inMonth(d.date, state.year, state.month) && (!supplierId || d.supplierId === supplierId); }), function (d) {
      return round2(d.amount - sumMoney(purchaseChildren(d), function (child) { return child.amount; }));
    });
  }
  function purchaseExtra(doc, cutoff) {
    return sumMoney(state.purchasePayments.filter(function (p) { return p.extra && p.date <= cutoff && p.allocations.some(function (a) { return a.docId === doc.id || purchaseChildren(doc).some(function (c) { return c.id === a.docId; }); }); }), function (p) { return p.amount; });
  }
  function purchaseBadge(doc, cutoff) {
    var balance = purchaseBalance(doc, cutoff);
    if (!activePurchase(doc, cutoff)) return {label:"Agrupado", cls:"badge-neutral"};
    if (balance <= 0) return {label:purchaseCredited(doc,cutoff)>0?"Saldado · abono":"Pagado", cls:"badge-ok"};
    if (noteCommitted(doc,cutoff)>=balance) return {label:"Con pagarés",cls:"badge-neutral"};
    if (doc.due && doc.due < cutoff) return {label:"Vencido", cls:"badge-danger"};
    if (!doc.due) return {label:purchaseSettled(doc, cutoff) ? "Parcial · sin fecha" : "Sin vencimiento", cls:"badge-neutral"};
    return {label:purchaseSettled(doc, cutoff) ? "Parcial" : "Pendiente", cls:"badge-warn"};
  }
  function purchaseLabel(doc) { return doc.kind==="saldo"?"Saldo inicial · "+formatDate(doc.openingDate):(doc.kind === "albaran" ? "Albarán " : "Factura ") + doc.number; }
  function purchaseDueRows(cutoff) {
    var docs=state.purchases.filter(function(d){return activePurchase(d,cutoff)&&round2(purchaseBalance(d,cutoff)-noteCommitted(d,cutoff))>0;}).map(function(d){
      return {id:d.id,fecha:d.due,descripcion:purchaseLabel(d),importe:round2(purchaseBalance(d,cutoff)-noteCommitted(d,cutoff)),ambito:"tienda",supplierId:d.supplierId,estado:"pendiente",purchase:true};
    });
    return docs.concat(state.promissoryNotes.filter(function(n){return noteStatus(n,cutoff)==="pending";}).map(function(n){
      return {id:n.id,fecha:n.due,descripcion:"Pagaré "+n.number,importe:n.amount,ambito:"tienda",supplierId:n.supplierId,estado:"pendiente",purchase:true,note:true};
    }));
  }
  function purchaseDebtPanel(compact) {
    var cutoff = purchaseCutoff(), rows = purchaseDueRows(cutoff);
    var soon = new Date(cutoff+"T12:00:00"); soon.setDate(soon.getDate()+7);
    var limit = soon.getFullYear()+"-"+pad(soon.getMonth()+1,2)+"-"+pad(soon.getDate(),2);
    var counts = [sumMoney(rows.filter(function(d){return d.fecha && d.fecha<cutoff;}),function(d){return d.importe;}),
      sumMoney(rows.filter(function(d){return d.fecha && d.fecha>=cutoff && d.fecha<=limit;}),function(d){return d.importe;}),
      sumMoney(rows.filter(function(d){return d.fecha && d.fecha>limit;}),function(d){return d.importe;}),
      sumMoney(rows.filter(function(d){return !d.fecha;}),function(d){return d.importe;})];
    return '<div class="kpi-grid purchase-kpis">'+kpi("kpi-out","Vencidas",counts[0],"Antes del cierre")+kpi("kpi-debt","Próximos 7 días",counts[1],"Desde el cierre")+kpi("kpi-net","Con fecha posterior",counts[2],"Más de 7 días")+kpi("kpi-debt","Sin vencimiento",counts[3],"Sin fecha límite")+'</div>';
  }
  function purchaseButton(action,label,id,primary) {
    return '<button type="button" class="btn '+(primary?"btn-primary":"btn-ghost")+'" data-action="'+action+'"'+(id?' data-id="'+esc(id)+'"':"")+'>'+esc(label)+'</button>';
  }
  function renderCompras() {
    var cutoff=purchaseCutoff(), supplier=state.purchaseSupplier||"", filter=state.purchaseFilter||"pendientes", q=norm(state.purchaseQuery||"");
    var rows=state.purchases.filter(function(d){
      if(purchaseEffectiveDate(d)>cutoff || (supplier && d.supplierId!==supplier) || (q && norm(purchaseLabel(d)+" "+supplierName(d.supplierId)).indexOf(q)===-1)) return false;
      var active=activePurchase(d,cutoff), balance=purchaseBalance(d,cutoff);
      if(filter==="pendientes") return active && balance>0;
      if(filter==="pagadas") return active && balance<=0;
      if(filter==="albaranes") return active && d.kind==="albaran";
      if(filter==="apertura") return !!d.openingDate;
      if(filter==="pagare") return active && noteCommitted(d,cutoff)>0;
      if(filter==="sinfecha") return active && balance>noteCommitted(d,cutoff) && !d.due;
      if(filter==="vencidas") return active && balance>noteCommitted(d,cutoff) && d.due && d.due<cutoff;
      return true;
    }).sort(function(a,b){return purchaseEffectiveDate(b).localeCompare(purchaseEffectiveDate(a))||b.id.localeCompare(a.id);});
    var actual=todayISO();
    var body=rows.map(function(d){
      var badge=purchaseBadge(d,cutoff), invoice=byId(state.purchases,d.invoiceId), children=purchaseChildren(d);
      var extra=purchaseExtra(d,cutoff);
      var actions=purchaseButton("editar-compra","Ver / editar",d.id);
      if(activePurchase(d,actual) && availableFor(d,actual)>0) actions+=purchaseButton("pagar-compra","Pagar",d.id,true);
      if(!creditLinks(d) && !noteLinks(d) && !d.invoiceId && !children.length && !state.purchasePayments.some(function(p){return p.allocations.some(function(a){return a.docId===d.id;});})) actions+=purchaseButton("borrar-compra","Eliminar",d.id);
      return '<tr><td>'+esc(formatDate(d.date))+'</td><td><strong>'+esc(supplierName(d.supplierId))+'</strong><span class="cell-sub">'+esc(purchaseLabel(d))+'</span>'+(d.openingDate?'<span class="cell-sub">Deuda de apertura · '+formatDate(d.openingDate)+'</span>':"")+(invoice?'<span class="cell-sub">Incluido en '+esc(purchaseLabel(invoice))+'</span>':children.length?'<span class="cell-sub">'+children.length+' albaranes vinculados</span>':"")+'</td><td>'+esc(d.due?formatDate(d.due):"Sin fecha")+'</td><td class="num">'+formatMoney(d.amount)+(extra?'<span class="cell-sub">Adicional: '+formatMoney(extra)+'</span>':"")+'</td><td class="num">'+formatMoney(purchasePaid(d,cutoff))+(purchaseCredited(d,cutoff)?'<span class="cell-sub">Abonos: '+formatMoney(purchaseCredited(d,cutoff))+'</span>':"")+(priorPurchasePaid(d,cutoff)?'<span class="cell-sub">Anterior: '+formatMoney(priorPurchasePaid(d,cutoff))+'</span>':"")+'</td><td class="num">'+(activePurchase(d,cutoff)?formatMoney(Math.max(0,purchaseBalance(d,cutoff)))+(noteCommitted(d,cutoff)?'<span class="cell-sub">En pagarés: '+formatMoney(noteCommitted(d,cutoff))+'</span>':""):"—")+'</td><td><span class="badge '+badge.cls+'">'+badge.label+'</span></td><td><div class="row-actions purchase-actions">'+actions+'</div></td></tr>';
    }).join("")||'<tr><td colspan="8">'+emptyBlock("No hay documentos","Cambia el filtro o registra una compra.")+'</td></tr>';
    var paid=totals(movementsFor(state.year,state.month,"general").filter(function(m){return isProveedor(m)&&(!supplier||m.supplierId===supplier);})).pagos;
    var payments=state.purchasePayments.filter(function(p){return p.date<=cutoff && (!supplier||p.supplierId===supplier);}).sort(function(a,b){return b.date.localeCompare(a.date);});
    var history=payments.map(function(p){return '<tr><td>'+formatDate(p.date)+'</td><td>'+esc(supplierName(p.supplierId))+'</td><td>'+esc(p.extra?"Pago adicional · no reduce deuda":(state.promissoryNotes.find(function(n){return n.paymentId===p.id;})?"Cargo de pagaré "+state.promissoryNotes.find(function(n){return n.paymentId===p.id;}).number+" · ":"")+p.allocations.map(function(a){var d=byId(state.purchases,a.docId);return purchaseLabel(d)+": "+formatMoney(a.amount);}).join(" · "))+'</td><td>'+esc(methodName(p.methodId))+'</td><td class="num">'+formatMoney(p.amount)+'</td><td>'+purchaseButton("borrar-pago-compra","Anular registro",p.id)+'</td></tr>';}).join("")||'<tr><td colspan="6">'+emptyBlock("Sin pagos vinculados","Los pagos de documentos aparecerán aquí.")+'</td></tr>';
    return '<section><div class="page-head"><div><h2>Compras y facturas</h2><p>Documentos y deuda acumulada hasta el '+formatDate(cutoff)+'. Los pagos se contabilizan en su fecha real.</p></div><div class="toolbar">'+purchaseButton("nueva-compra","Nueva factura",null,true)+purchaseButton("nuevo-albaran","Nuevo albarán")+purchaseButton("nueva-deuda-inicial","Deuda inicial")+purchaseButton("agrupar-albaranes","Agrupar albaranes")+purchaseButton("nueva-liquidacion","Liquidar / pagarés")+purchaseButton("pago-automatico","Pago a proveedor",null,true)+purchaseButton("nuevo-abono","Registrar abono")+purchaseButton("pago-agrupado","Pago manual")+'</div></div>'+
      '<div class="kpi-grid">'+kpi("kpi-in","Compras del mes",purchasePeriodTotal(supplier),"No incluye deudas de apertura; sin duplicar albaranes")+kpi("kpi-out","Pagos a proveedores",paid,"Salidas del mes, incluidos adicionales")+kpi("kpi-debt","Deuda al cierre",purchaseDebt(cutoff,supplier),"Acumulada de todos los meses")+kpi("kpi-net","Pagos adicionales del mes",sumMoney(state.purchasePayments.filter(function(p){return p.extra&&inMonth(p.date,state.year,state.month)&&(!supplier||p.supplierId===supplier);}),function(p){return p.amount;}),"Separados de la factura; revisar justificante")+'</div>'+noteSummary(cutoff,supplier)+creditSummary(cutoff,supplier)+
      '<article class="card"><div class="card-head"><h3>Documentos</h3></div><div class="purchase-filters"><div class="field"><label for="compra-proveedor">Proveedor</label><select id="compra-proveedor"><option value="">Todos</option>'+options(state.suppliers,supplier,function(s){return s.nombre;})+'</select></div><div class="field"><label for="compra-filtro">Estado</label><select id="compra-filtro">'+[["pendientes","Pendientes"],["todos","Todos los documentos"],["pagadas","Pagados"],["albaranes","Albaranes sin agrupar"],["apertura","Deudas de apertura"],["pagare","Con pagarés"],["sinfecha","Sin vencimiento"],["vencidas","Vencidos"]].map(function(x){return '<option value="'+x[0]+'"'+(filter===x[0]?" selected":"")+'>'+x[1]+'</option>';}).join("")+'</select></div><div class="field"><label for="compra-buscar">Buscar</label><input id="compra-buscar" value="'+esc(state.purchaseQuery||"")+'" placeholder="Número o proveedor"></div></div><div class="table-wrap"><table class="purchase-table"><thead><tr><th>Fecha</th><th>Proveedor / documento</th><th>Vencimiento</th><th class="num">Importe</th><th class="num">Pagado</th><th class="num">Pendiente</th><th>Estado al cierre</th><th>Acciones</th></tr></thead><tbody>'+body+'</tbody></table></div></article>'+creditTable(cutoff,supplier)+noteTable(cutoff,supplier,false)+
      '<article class="card report-block"><div class="card-head"><h3>Histórico de pagos vinculados hasta el cierre</h3></div><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Proveedor</th><th>Asignación</th><th>Método</th><th class="num">Importe</th><th>Acción</th></tr></thead><tbody>'+history+'</tbody></table></div></article></section>';
  }
  function purchaseField(id,label,html,wide) { return '<div class="field'+(wide?' span-2':'')+'"><label for="'+id+'">'+label+'</label>'+html+'</div>'; }
  function purchaseInput(id,val,attrs) {return '<input id="'+id+'" value="'+esc(val==null?"":val)+'" '+(attrs||"")+'>'; }
  function purchaseSelect(id,items,selected,empty) {return '<select id="'+id+'">'+(empty?'<option value="">'+esc(empty)+'</option>':"")+options(items,selected,function(x){return x.nombre;})+'</select>'; }
  function purchaseForm(title,id,body) {openShell(title,'<form id="'+id+'" novalidate><div class="modal-body">'+body+'<p class="form-error" id="form-error" role="alert"></p></div>'+formFooter()+'</form>');}
  function openPurchase(kind,id,group) {
    var d=id?byId(state.purchases,id):null;
    if(d&&d.openingDate){openOpeningDebt(id);return;}
    state.purchaseEditing=id||null; state.purchaseGrouping=!!group;
    var linked=!!(d && (creditLinks(d)||noteLinks(d)||d.invoiceId || purchaseChildren(d).length || state.purchasePayments.some(function(p){return p.allocations.some(function(a){return a.docId===d.id;});})));
    var supplier=d?d.supplierId:state.purchaseSupplier||"", date=d?d.date:todayISO();
    var readonly=linked?" readonly ":"";
    var body='<div class="form-grid">'+(!d&&!group&&kind==="factura"?'<div class="callout span-2">Si la factura corresponde a albaranes ya registrados, utiliza Agrupar albaranes para no duplicar la compra.</div>':"")+
      purchaseField("doc-kind","Documento",'<select id="doc-kind"'+(d||group?' disabled':'')+'><option value="factura"'+(kind==="factura"?" selected":"") +'>Factura</option><option value="albaran"'+(kind==="albaran"?" selected":"") +'>Albarán</option></select>')+
      purchaseField("doc-supplier","Proveedor",purchaseSelect("doc-supplier",state.suppliers,supplier,"Selecciona proveedor").replace('<select','<select'+(d?' disabled':'')))+
      purchaseField("doc-number","Número de documento",purchaseInput("doc-number",d?d.number:"",'maxlength="80"'+readonly))+
      purchaseField("doc-date","Fecha del documento",purchaseInput("doc-date",date,'type="date"'+readonly))+
      (group?'<div class="span-2" id="doc-children"></div>':"")+
      purchaseField("doc-amount","Total final del documento (€)",purchaseInput("doc-amount",d?amountToInput(d.amount):"",'inputmode="decimal"'+readonly))+
      purchaseField("doc-due","Fecha de vencimiento (opcional)",purchaseInput("doc-due",d?d.due:"",'type="date"'))+
      purchaseField("doc-notes","Observaciones",purchaseInput("doc-notes",d?d.notes:"",'maxlength="200"'),true)+
      (!d?'<div class="field span-2"><label for="doc-status">Pago en el momento</label><select id="doc-status"><option value="pending">Pendiente</option><option value="full">Pagado totalmente</option><option value="partial">Pago parcial</option></select></div><div class="field" id="doc-partial-wrap" hidden>'+purchaseField("doc-paid","Importe abonado (€)",purchaseInput("doc-paid","",'inputmode="decimal"'))+'</div><div id="doc-method-wrap" hidden>'+purchaseField("doc-method","Método del pago",purchaseSelect("doc-method",state.methods,"p-transferencia","Selecciona"))+'</div>'+
      purchaseField("doc-extra","Pago adicional en efectivo (€)",purchaseInput("doc-extra","",'inputmode="decimal" placeholder="Opcional"'),true)+'<p class="muted span-2">El pago adicional es una salida de caja separada. No reduce la deuda ni se considera justificado fiscalmente sin revisar su documentación. Si ya fue registrado con un albarán, no lo repitas.</p>':'<p class="muted span-2">'+(linked?'Documento con pagos o vínculos: el importe, número y fecha quedan protegidos. Puedes actualizar el vencimiento y las observaciones.':'Puedes corregir el documento mientras no tenga pagos ni vínculos.')+'</p>')+
      '<div class="span-2 total-box" id="doc-preview"></div></div>';
    purchaseForm(d?"Detalle de "+purchaseLabel(d):group?"Factura agrupada":kind==="albaran"?"Nuevo albarán":"Nueva factura","purchase-form",body);
    if(group) refreshChildren();
    refreshPurchasePreview();
  }
  function selectedChildren() { return Array.from(document.querySelectorAll("[data-group-child]:checked")).map(function(e){return byId(state.purchases,e.value);}).filter(Boolean); }
  function refreshChildren() {
    var box=document.getElementById("doc-children"); if(!box)return;
    var sid=fieldValue("doc-supplier"),date=fieldValue("doc-date");
    var children=state.purchases.filter(function(d){return d.kind==="albaran"&&!d.invoiceId&&d.supplierId===sid&&purchaseEffectiveDate(d)<=date&&!creditEventsFor(d,date).some(function(at){return at>date;})&&!state.purchasePayments.some(function(p){return !p.extra&&p.date>date&&p.allocations.some(function(a){return a.docId===d.id;});});});
    box.innerHTML='<div class="purchase-checks"><strong>Albaranes que incluye la factura</strong>'+(!children.length?'<p class="muted">No hay albaranes disponibles para este proveedor y fecha.</p>':children.map(function(d){return '<label class="checkline"><input type="checkbox" data-group-child value="'+esc(d.id)+'"> <span>'+esc(purchaseLabel(d))+' · '+formatDate(d.date)+' · '+formatMoney(d.amount)+'<small> Pagado: '+formatMoney(purchasePaid(d,date))+(purchaseCredited(d,date)?' · Abonos: '+formatMoney(purchaseCredited(d,date)):"")+'</small></span></label>';}).join(""))+'</div>';
  }
  function refreshPurchasePreview() {
    var box=document.getElementById("doc-preview"); if(!box)return;
    var doc=byId(state.purchases,state.purchaseEditing), amount=parseAmount(fieldValue("doc-amount"))||0, children=selectedChildren();
    var inheritedPaid=doc?purchasePaid(doc,LAST_DATE):sumMoney(children,function(d){return purchasePaid(d,fieldValue("doc-date"));});
    var inheritedCredits=doc?purchaseCredited(doc,LAST_DATE):sumMoney(children,function(d){return purchaseCredited(d,fieldValue("doc-date"));});
    var inherited=round2(inheritedPaid+inheritedCredits);
    var status=fieldValue("doc-status"), payment=status==="full"?Math.max(0,round2(amount-inherited)):status==="partial"?(parseAmount(fieldValue("doc-paid"))||0):0;
    var extra=parseAmount(fieldValue("doc-extra"))||0;
    var wrap=document.getElementById("doc-partial-wrap");if(wrap)wrap.hidden=status!=="partial";
    wrap=document.getElementById("doc-method-wrap");if(wrap)wrap.hidden=status==="pending";
    box.innerHTML='<span class="muted">Pendiente tras guardar</span><strong>'+formatMoney(Math.max(0,round2(amount-inherited-payment)))+'</strong><span class="muted">Pagos de factura: '+formatMoney(inheritedPaid+payment)+' · Abonos: '+formatMoney(inheritedCredits)+' · salida adicional: '+formatMoney(doc?purchaseExtra(doc,"9999-12-31"):extra)+'</span>';
  }
  function addPurchasePayment(supplierId,date,methodId,allocations,extra) {
    var amount=sumMoney(allocations,function(a){return a.amount;});
    if(amount<=0)return;
    var id=nextId("pago-compra"), mid=nextId("mov");
    var p={id:id,supplierId:supplierId,date:date,methodId:methodId,amount:amount,allocations:allocations,extra:!!extra,movementId:mid};
    state.purchasePayments.push(p);
    state.movements.push(Object.assign(mov({id:mid,fecha:date,typeId:"t-proveedor",conceptId:extra?"c-adicional":"c-factura",descripcion:extra?"Pago adicional en efectivo · revisar justificante":allocations.map(function(a){return purchaseLabel(byId(state.purchases,a.docId));}).join(" / "),importe:amount,methodId:methodId,ambito:"tienda",supplierId:supplierId}),{purchasePaymentId:id}));
    return p;
  }
  function savePurchase(event) {
    event.preventDefault();
    var old=byId(state.purchases,state.purchaseEditing), kind=fieldValue("doc-kind"), sid=fieldValue("doc-supplier"), number=fieldValue("doc-number").trim(), date=fieldValue("doc-date"), due=fieldValue("doc-due"), amount=parseAmount(fieldValue("doc-amount")), notes=fieldValue("doc-notes").trim();
    if(old&&old.openingDate)return setFormError("Edita este registro desde Deuda inicial.");
    if(!byId(state.suppliers,sid)||!number||!isISODate(date)||amount===null||amount<=0)return setFormError("Indica proveedor, número, fecha e importe positivo.");
    if(due&&(!isISODate(due)||due<date))return setFormError("El vencimiento debe ser igual o posterior a la fecha del documento, o quedar vacío.");
    if(state.purchases.some(function(d){return d.id!==(old&&old.id)&&d.supplierId===sid&&d.kind===kind&&norm(d.number)===norm(number);}))return setFormError("Ya existe ese número de documento para este proveedor.");
    var children=state.purchaseGrouping?selectedChildren():[];
    if(state.purchaseGrouping&&(!children.length||children.some(function(d){return d.invoiceId||d.kind!=="albaran"||d.supplierId!==sid||purchaseEffectiveDate(d)>date||creditEventsFor(d,date).some(function(at){return at>date;})||state.purchasePayments.some(function(p){return !p.extra&&p.date>date&&p.allocations.some(function(a){return a.docId===d.id;});});})))return setFormError("Selecciona albaranes válidos del mismo proveedor, sin pagos ni abonos posteriores a la fecha de agrupación.");
    var locked=old&&(creditLinks(old)||noteLinks(old)||old.invoiceId||purchaseChildren(old).length||state.purchasePayments.some(function(p){return p.allocations.some(function(a){return a.docId===old.id;});}));
    if(locked&&(amount!==old.amount||number!==old.number||date!==old.date||sid!==old.supplierId||kind!==old.kind))return setFormError("Los datos principales de este documento están protegidos.");
    var inherited=old?purchaseSettled(old,LAST_DATE):sumMoney(children,function(d){return purchaseSettled(d,date);});
    if(amount<inherited)return setFormError("El total no puede quedar por debajo de lo ya pagado y abonado.");
    var status=fieldValue("doc-status"), rawExtra=fieldValue("doc-extra").trim(), extra=rawExtra?parseAmount(rawExtra):0, methodId=fieldValue("doc-method");
    var payment=old?0:status==="full"?round2(amount-inherited):status==="partial"?parseAmount(fieldValue("doc-paid")):0;
    if(extra===null||payment===null||payment<0||payment>round2(amount-inherited)||(status==="partial"&&payment<=0))return setFormError("Revisa los importes de los pagos. No pueden superar la deuda.");
    if((payment>0||extra>0)&&date>todayISO())return setFormError("No registres como realizado un pago de fecha futura.");
    if(payment>0&&!byId(state.methods,methodId))return setFormError("Selecciona el método de pago.");
    if(extra>0&&!byId(state.methods,"p-efectivo"))return setFormError("Debe existir el método Efectivo.");
    var d={id:old?old.id:nextId("doc"),kind:kind,supplierId:sid,number:number,date:date,due:due,amount:amount,notes:notes,invoiceId:old?old.invoiceId||"":""};
    if(old) Object.assign(old,d);else state.purchases.push(d);
    children.forEach(function(c){c.invoiceId=d.id;});
    if(payment>0)addPurchasePayment(sid,date,methodId,[{docId:d.id,amount:payment}],false);
    if(extra>0)addPurchasePayment(sid,date,"p-efectivo",[{docId:d.id,amount:extra}],true);
    state.purchaseSupplier=sid; state.purchaseFilter="todos"; state.purchaseQuery="";
    selectPurchasePeriod(date);closeModal();go("compras");renderMain();toast("Documento guardado. Deuda y tesorería actualizadas.");
  }
  function selectPurchasePeriod(date) { state.year=Number(date.slice(0,4));state.month=Number(date.slice(5,7));fillPeriodSelects(); }
  function openPurchasePayment(id) {
    var doc=byId(state.purchases,id),sid=doc?doc.supplierId:state.purchaseSupplier||"";
    state.paymentTarget=id||"";
    purchaseForm(doc?"Registrar pago · "+purchaseLabel(doc):"Registrar pago manual","purchase-payment-form",
      '<div class="form-grid">'+purchaseField("pay-supplier","Proveedor",purchaseSelect("pay-supplier",state.suppliers,sid,"Selecciona proveedor"))+
      purchaseField("pay-date","Fecha del pago",purchaseInput("pay-date",todayISO(),'type="date"'))+
      purchaseField("pay-method","Método de pago",purchaseSelect("pay-method",state.methods,"p-transferencia","Selecciona"),true)+
      '<div id="pay-docs" class="span-2"></div><div class="span-2 total-box"><span class="muted">Total a registrar</span><strong id="pay-total">0,00 €</strong></div></div>');
    refreshPaymentDocs();
  }
  function refreshPaymentDocs() {
    var box=document.getElementById("pay-docs");if(!box)return;
    var sid=fieldValue("pay-supplier"),date=fieldValue("pay-date");
    var docs=state.purchases.filter(function(d){return d.supplierId===sid&&activePurchase(d,date)&&!d.invoiceId&&availableFor(d,date)>0;});
    box.innerHTML=docs.length?'<div class="purchase-checks"><strong>Importe que abonas a cada documento</strong>'+docs.map(function(d){var balance=availableFor(d,date);return '<div class="payment-line"><label for="alloc-'+esc(d.id)+'">'+esc(purchaseLabel(d))+' <small>Disponible (sin comprometer): '+formatMoney(balance)+'</small></label><input id="alloc-'+esc(d.id)+'" data-alloc="'+esc(d.id)+'" inputmode="decimal" placeholder="0,00" value="'+(state.paymentTarget===d.id?amountToInput(balance):"")+'"></div>';}).join("")+'</div>':'<p class="muted">No hay deuda disponible sin comprometer en esa fecha. Si hay pagarés, registra sus cargos desde Liquidaciones y pagarés.</p>';
    refreshPaymentTotal();
  }
  function refreshPaymentTotal() {
    var el=document.getElementById("pay-total");if(el)el.textContent=formatMoney(sumMoney(Array.from(document.querySelectorAll("[data-alloc]")),function(e){return parseAmount(e.value)||0;}));
  }
  function savePurchasePayment(event) {
    event.preventDefault();
    var sid=fieldValue("pay-supplier"),date=fieldValue("pay-date"),method=fieldValue("pay-method"),allocations=[],invalid=false;
    if(!byId(state.suppliers,sid)||!isISODate(date)||date>todayISO()||!byId(state.methods,method))return setFormError("Selecciona proveedor, método y fecha de pago válida (no futura).");
    document.querySelectorAll("[data-alloc]").forEach(function(e){
      if(!e.value.trim())return;
      var amount=parseAmount(e.value),d=byId(state.purchases,e.dataset.alloc);
      if(amount===null||!d||d.supplierId!==sid||d.invoiceId||!activePurchase(d,date)||amount>availableFor(d,date)){invalid=true;return;}
      if(amount>0)allocations.push({docId:d.id,amount:amount});
    });
    if(invalid||!allocations.length)return setFormError("Indica un pago positivo sin superar la deuda disponible (excluye pagarés comprometidos).");
    addPurchasePayment(sid,date,method,allocations,false);
    state.purchaseSupplier=sid;state.purchaseFilter="todos";state.purchaseQuery="";
    selectPurchasePeriod(date);closeModal();go("compras");renderMain();toast("Pago registrado y deuda actualizada.");
  }
  function purchaseAction(action,id) {
    var d=byId(state.purchases,id);
    if(["nueva-compra","nuevo-albaran","agrupar-albaranes","pago-agrupado","nueva-deuda-inicial"].indexOf(action)!==-1&&!state.suppliers.length){go("proveedores");toast("Añade primero un proveedor.");return true;}
    if(action==="nueva-compra")openPurchase("factura");
    else if(action==="nuevo-albaran")openPurchase("albaran");
    else if(action==="nueva-deuda-inicial")openOpeningDebt();
    else if(action==="agrupar-albaranes")openPurchase("factura",null,true);
    else if(action==="editar-compra"&&d)openPurchase(d.kind,id);
    else if(action==="pagar-compra"&&d)openPurchasePayment(id);
    else if(action==="pago-agrupado")openPurchasePayment();
    else if(action==="compras-proveedor"){state.purchaseSupplier=id;state.purchaseFilter="todos";state.purchaseQuery="";go("compras");}
    else if(action==="borrar-compra"&&d){
      if(creditLinks(d)||noteLinks(d)||d.invoiceId||purchaseChildren(d).length||state.purchasePayments.some(function(p){return p.allocations.some(function(a){return a.docId===id;});}))return true;
      askDelete("compra",id,"Se eliminará "+purchaseLabel(d)+". No tiene pagos ni vínculos.");
    } else if(action==="borrar-pago-compra"&&byId(state.purchasePayments,id)){
      var note=state.promissoryNotes.find(function(n){return n.paymentId===id;});
      askDelete("pago-compra",id,note?"Se corregirá el registro del cargo y el pagaré volverá a estar pendiente, reservando de nuevo la deuda. Esto no devuelve dinero al banco.":"Se anulará el registro del pago y su movimiento de tesorería. La deuda se recalculará. Esto no devuelve dinero al banco.");
    }
    else return false;
    return true;
  }

  function renderView() {
    if (state.view === "compras") return renderCompras();
    if (state.view === "movimientos") return renderMovimientos();
    if (state.view === "ventas") return renderVentas();
    if (state.view === "gastos") return renderGastos();
    if (state.view === "proveedores") return renderProveedores();
    if (state.view === "tesoreria") return renderTesoreria();
    if (state.view === "vencimientos") return renderVencimientos();
    if (state.view === "informes") return renderInformes();
    if (state.view === "configuracion") return renderConfiguracion();
    return renderInicio();
  }

  function sanitizeFilters() {
    if (!state.filters) state.filters = defaultFilters();
    if (state.filters.typeId && !byId(state.types, state.filters.typeId)) state.filters.typeId = "";
    if (state.filters.conceptId && !byId(state.concepts, state.filters.conceptId)) state.filters.conceptId = "";
    if (state.filters.supplierId && !byId(state.suppliers, state.filters.supplierId)) state.filters.supplierId = "";
    if (state.configTypeFilter && !byId(state.types, state.configTypeFilter)) state.configTypeFilter = "";
  }

  function syncChrome() {
    document.getElementById("page-title").textContent = TITLES[state.view] || "EL TIMÓN CONTABILIDAD";
    document.title = (TITLES[state.view] || "EL TIMÓN CONTABILIDAD") + " · El Timón";
    document.querySelectorAll("[data-nav]").forEach(function (btn) {
      var on = btn.dataset.nav === state.view;
      btn.classList.toggle("is-active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    var month = document.getElementById("select-month");
    var year = document.getElementById("select-year");
    if (month && month.value !== String(state.month)) month.value = String(state.month);
    if (year && year.value !== String(state.year)) year.value = String(state.year);
  }

  function renderMain(options) {
    if(!cloud.active)return;
    sanitizeFilters();
    syncChrome();
    var root = document.getElementById("contenido");
    root.innerHTML = renderView();
    if (options && options.focus) root.focus();
    watchChanges();
  }

  function toast(message) {
    if(cloud.active && (cloud.busy||cloud.pending)) message="Cambio preparado; guardado pendiente de confirmación.";
    var el = document.getElementById("toast");
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove("is-visible"); }, 3400);
  }

  function closeModal() {
    restoreDraft=null;state.openingDebtEditing=null;state.noteEditing=null;state.creditEditing=null;
    document.getElementById("modal-root").innerHTML = "";
    document.body.classList.remove("modal-open");
    state.editingId = null;
    state.pendingDelete = null;
    state.configKind = null;
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
    state.lastFocus = null;
  }

  function openShell(title, inner, wide) {
    state.lastFocus = state.lastFocus || document.activeElement;
    document.getElementById("modal-root").innerHTML = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"' + (wide ? "" : "") + '><header><h2 id="modal-title">' + esc(title) + '</h2><button type="button" class="icon-btn" data-action="cerrar-modal" aria-label="Cerrar">' + ICONS.close + "</button></header>" + inner + "</div></div>";
    document.body.classList.add("modal-open");
    var focus = document.querySelector("#modal-root input, #modal-root select, #modal-root textarea, #modal-root button");
    if (focus) focus.focus();
  }

  function formFooter() {
    return '<footer><button type="button" class="btn btn-ghost" data-action="cerrar-modal">Cancelar</button><button type="submit" class="btn btn-primary">Guardar</button></footer>';
  }

  function openMovementModal(source) {
    if(source && source.purchasePaymentId){toast("Este movimiento se gestiona desde el histórico de Compras.");return;}
    if(source && !source.id && isProveedorType(source.typeId)){openPurchase("factura");return;}
    var editing = !!(source && source.id);
    state.editingId = editing ? source.id : null;
    state.lastFocus = document.activeElement;
    var data = {
      fecha: editing ? source.fecha : todayISO(),
      typeId: source && source.typeId ? source.typeId : "",
      conceptId: editing ? source.conceptId : "",
      descripcion: editing ? source.descripcion : "",
      importe: editing ? amountToInput(source.importe) : "",
      efectivo: editing ? amountToInput(source.efectivo) : "",
      tarjeta: editing ? amountToInput(source.tarjeta) : "",
      methodId: editing ? source.methodId : (state.methods[0] ? state.methods[0].id : ""),
      ambito: editing ? source.ambito : "tienda",
      supplierId: editing ? (source.supplierId || "") : ""
    };
    if (editing && isVentaType(source.typeId) && !source.efectivo && !source.tarjeta && source.importe) {
      data.efectivo = amountToInput(source.importe);
      data.tarjeta = "";
    }
    if (!editing && data.typeId && !data.conceptId) {
      var first = state.concepts.filter(function (c) { return c.typeId === data.typeId; })[0];
      data.conceptId = first ? first.id : "";
      data.ambito = defaultAmbito(data.typeId);
    }
    var venta = isVentaType(data.typeId);
    var concepts = state.concepts.filter(function (c) { return c.typeId === data.typeId; });
    var body = '<form id="movement-form" novalidate><div class="modal-body"><div class="form-grid">' +
      '<div class="field"><label for="fld-fecha">Fecha</label><input id="fld-fecha" type="date" value="' + esc(data.fecha) + '"></div>' +
      '<div class="field"><label for="fld-tipo">Tipo</label><select id="fld-tipo"><option value="">Selecciona un tipo</option>' + options(state.types, data.typeId, function (t) { return t.nombre; }) + "</select></div>" +
      '<div class="field"><label for="fld-concepto">Concepto</label><select id="fld-concepto">' + options(concepts, data.conceptId, function (c) { return c.nombre; }) + "</select></div>" +
      '<div class="field"><label for="fld-ambito">Ámbito</label><select id="fld-ambito"><option value="tienda"' + (data.ambito === "tienda" ? " selected" : "") + '>Tienda</option><option value="casa"' + (data.ambito === "casa" ? " selected" : "") + ">Casa</option></select></div>" +
      '<div class="field span-2"><label for="fld-desc">Descripción <span class="muted">(opcional)</span></label><input id="fld-desc" maxlength="180" value="' + esc(data.descripcion) + '" placeholder="Detalle opcional"></div>' +
      '<div class="span-2" id="wrap-venta"' + (venta ? "" : " hidden") + '><div class="form-grid"><div class="field"><label for="fld-efectivo">Venta efectivo</label><input id="fld-efectivo" inputmode="decimal" placeholder="0,00" value="' + esc(data.efectivo) + '"></div><div class="field"><label for="fld-tarjeta">Venta tarjeta</label><input id="fld-tarjeta" inputmode="decimal" placeholder="0,00" value="' + esc(data.tarjeta) + '"></div></div><div class="total-box" style="margin-top:12px"><span class="muted">Total</span><strong id="fld-total">' + esc(formatMoney(0)) + '</strong></div></div>' +
      '<div class="field span-2" id="wrap-importe"' + (venta ? " hidden" : "") + '><label for="fld-importe">Importe</label><input id="fld-importe" inputmode="decimal" placeholder="0,00" value="' + esc(venta ? "" : data.importe) + '"></div>' +
      '<div class="field" id="wrap-proveedor"' + (isProveedorType(data.typeId) ? "" : " hidden") + '><label for="fld-proveedor">Proveedor</label><select id="fld-proveedor"><option value="">Selecciona un proveedor</option>' + options(state.suppliers, data.supplierId, function (s) { return s.nombre; }) + "</select></div>" +
      '<div class="field"><label for="fld-metodo">Método de pago</label><select id="fld-metodo"' + (venta ? " disabled" : "") + ">" + options(state.methods, data.methodId, function (m) { return m.nombre; }) + '</select><span class="muted" id="metodo-ayuda"></span></div>' +
      '</div><p class="form-error" id="form-error" role="alert"></p></div>' + formFooter() + "</form>";
    openShell(editing ? "Editar movimiento" : "Nuevo movimiento", body);
    if (venta) updateVentaPreview();
  }

  function refreshMovementDynamics() {
    var typeId = document.getElementById("fld-tipo").value;
    var venta = isVentaType(typeId);
    document.getElementById("wrap-venta").hidden = !venta;
    document.getElementById("wrap-importe").hidden = venta;
    document.getElementById("wrap-proveedor").hidden = !isProveedorType(typeId);
    var select = document.getElementById("fld-concepto");
    var concepts = state.concepts.filter(function (c) { return c.typeId === typeId; });
    select.innerHTML = options(concepts, "", function (c) { return c.nombre; });
    if (concepts[0]) select.value = concepts[0].id;
    if (typeId) document.getElementById("fld-ambito").value = defaultAmbito(typeId);
    var method = document.getElementById("fld-metodo");
    method.disabled = venta;
    if (venta) updateVentaPreview();
    else document.getElementById("metodo-ayuda").textContent = isProveedorType(typeId) ? "Registra las nuevas facturas y pagos en el apartado Compras." : "Elige cómo se ha pagado.";
  }

  function updateVentaPreview() {
    var efectivoEl = document.getElementById("fld-efectivo");
    var tarjetaEl = document.getElementById("fld-tarjeta");
    if (!efectivoEl || !tarjetaEl) return;
    var efectivo = parseAmount(efectivoEl.value) || 0;
    var tarjeta = parseAmount(tarjetaEl.value) || 0;
    var total = document.getElementById("fld-total");
    if (total) total.textContent = formatMoney(round2(efectivo + tarjeta));
    var select = document.getElementById("fld-metodo");
    if (!select) return;
    var efectivoId = idByName(state.methods, "Efectivo");
    var tarjetaId = idByName(state.methods, "Tarjeta");
    var mixtoId = idByName(state.methods, "Mixto");
    var next = mixtoId || select.value;
    if (efectivo > 0 && tarjeta <= 0 && efectivoId) next = efectivoId;
    else if (tarjeta > 0 && efectivo <= 0 && tarjetaId) next = tarjetaId;
    else if (efectivo > 0 && tarjeta > 0 && mixtoId) next = mixtoId;
    if (optionExists(select, next)) select.value = next;
    select.disabled = true;
    var help = document.getElementById("metodo-ayuda");
    if (help) help.textContent = "En una venta, el método se completa con el desglose de efectivo y tarjeta.";
  }

  function optionExists(select, value) {
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value === value) return true;
    }
    return false;
  }

  function idByName(list, name) {
    var found = null;
    list.forEach(function (item) {
      if (norm(item.nombre) === norm(name)) found = item.id;
    });
    return found;
  }

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  function setFormError(message) {
    var el = document.getElementById("form-error");
    if (el) el.textContent = message || "";
  }

  function saveMovement(event) {
    event.preventDefault();
    var typeId = fieldValue("fld-tipo");
    var conceptId = fieldValue("fld-concepto");
    var fecha = fieldValue("fld-fecha");
    var descripcion = fieldValue("fld-desc").trim();
    var ambito = fieldValue("fld-ambito");
    var methodId = fieldValue("fld-metodo");
    var supplierId = fieldValue("fld-proveedor");
    var concept = state.concepts.filter(function (c) { return c.id === conceptId && c.typeId === typeId; })[0];
    if (!isISODate(fecha)) return setFormError("Indica una fecha válida.");
    if (!typeId) return setFormError("Selecciona un tipo.");
    if (isProveedorType(typeId) && (!state.editingId || !isProveedor(byId(state.movements,state.editingId)))) return setFormError("Para proveedores, registra la factura o albarán desde Compras. Allí podrás pagar y controlar la deuda.");
    if (!concept) return setFormError("Selecciona un concepto del tipo elegido.");
    if (ambito !== "tienda" && ambito !== "casa") return setFormError("Selecciona el ámbito.");
    if (descripcion.length > 180) return setFormError("La descripción admite hasta 180 caracteres.");
    var importe = 0;
    var efectivo = 0;
    var tarjeta = 0;
    if (isVentaType(typeId)) {
      var rawEfectivo = fieldValue("fld-efectivo").trim();
      var rawTarjeta = fieldValue("fld-tarjeta").trim();
      if (rawEfectivo) {
        var parsedE = parseAmount(rawEfectivo);
        if (parsedE == null) return setFormError("La venta en efectivo no es un importe válido.");
        efectivo = parsedE;
      }
      if (rawTarjeta) {
        var parsedT = parseAmount(rawTarjeta);
        if (parsedT == null) return setFormError("La venta con tarjeta no es un importe válido.");
        tarjeta = parsedT;
      }
      importe = round2(efectivo + tarjeta);
      if (importe <= 0) return setFormError("Indica efectivo, tarjeta o ambos. El total debe ser mayor que cero.");
    } else {
      var parsed = parseAmount(fieldValue("fld-importe"));
      if (parsed == null || parsed <= 0) return setFormError("Indica un importe mayor que cero. Usa coma o punto para los céntimos.");
      importe = parsed;
    }
    if (!methodId) return setFormError("Selecciona un método de pago.");
    if (isProveedorType(typeId) && !supplierId) return setFormError("Selecciona el proveedor.");
    var record = {
      id: state.editingId || nextId("mov"),
      fecha: fecha,
      typeId: typeId,
      conceptId: conceptId,
      descripcion: descripcion,
      importe: importe,
      efectivo: isVentaType(typeId) ? efectivo : 0,
      tarjeta: isVentaType(typeId) ? tarjeta : 0,
      methodId: methodId,
      ambito: ambito,
      supplierId: isProveedorType(typeId) ? supplierId : ""
    };
    if (state.editingId) {
      var index = -1;
      state.movements.forEach(function (m, i) { if (m.id === state.editingId) index = i; });
      if (index >= 0) state.movements[index] = record;
      toast("Cambio preparado.");
    } else {
      state.movements.push(record);
      toast("Cambio preparado.");
    }
    closeModal();
    renderMain();
  }

  function openConfirm(title, message, confirmLabel) {
    state.lastFocus = document.activeElement;
    openShell(title, '<div class="modal-body"><p>' + esc(message) + '</p></div><footer><button type="button" class="btn btn-ghost" data-action="cerrar-modal" autofocus>Cancelar</button><button type="button" class="btn btn-danger" data-action="confirmar-borrado">' + esc(confirmLabel) + "</button></footer>");
  }

  function askDelete(kind, id, message) {
    state.pendingDelete = { kind: kind, id: id };
    openConfirm("Confirmar eliminación", message, "Eliminar");
  }

  function confirmDelete() {
    var pending = state.pendingDelete;
    if (!pending) return;
    if (pending.kind === "compra") {
      state.purchases=state.purchases.filter(function(d){return d.id!==pending.id;});
      toast("Documento eliminado.");
    } else if(pending.kind==="abono"){
      state.supplierCredits=state.supplierCredits.filter(function(c){return c.id!==pending.id;});
      toast("Abono eliminado. Deuda recalculada sin movimiento de tesorería.");
    } else if(pending.kind==="pago-compra"){
      var p=byId(state.purchasePayments,pending.id);
      if(p){var n=state.promissoryNotes.find(function(n){return n.paymentId===p.id;});if(n)n.paymentId="";state.movements=state.movements.filter(function(m){return m.id!==p.movementId;});state.purchasePayments=state.purchasePayments.filter(function(x){return x.id!==p.id;});}
      toast("Registro anulado. Tesorería y deuda recalculadas.");
    } else if (pending.kind === "movimiento") {
      state.movements = state.movements.filter(function (m) { return m.id !== pending.id; });
      toast("Cambio preparado.");
    } else if (pending.kind === "tipo") {
      state.types = state.types.filter(function (t) { return t.id !== pending.id; });
      toast("Tipo eliminado.");
    } else if (pending.kind === "concepto") {
      state.concepts = state.concepts.filter(function (c) { return c.id !== pending.id; });
      toast("Concepto eliminado.");
    } else if (pending.kind === "metodo") {
      state.methods = state.methods.filter(function (m) { return m.id !== pending.id; });
      toast("Método de pago eliminado.");
    } else if (pending.kind === "proveedor") {
      state.suppliers = state.suppliers.filter(function (s) { return s.id !== pending.id; });
      toast("Cambio preparado.");
    } else if (pending.kind === "vencimiento") {
      state.dues = state.dues.filter(function (d) { return d.id !== pending.id; });
      toast("Cambio preparado.");
    }
    closeModal();
    renderMain();
  }

  function usageBlocked(message) {
    toast(message);
  }

  function openTypeModal(id) {
    var current = id ? byId(state.types, id) : null;
    state.configKind = "tipo";
    state.editingId = id || null;
    state.lastFocus = document.activeElement;
    openShell(current ? "Editar tipo" : "Nuevo tipo", '<form id="config-form" novalidate><div class="modal-body"><div class="form-grid"><div class="field span-2"><label for="fld-nombre">Nombre</label><input id="fld-nombre" maxlength="40" value="' + esc(current ? current.nombre : "") + '" placeholder="VENTA"></div><div class="field span-2"><label class="checkline"><input id="fld-desglose" type="checkbox"' + (current && current.desglose ? " checked" : "") + "> Desglosar el importe en venta efectivo y venta tarjeta</label></div></div><p class=\"form-error\" id=\"form-error\" role=\"alert\"></p><p class=\"muted\">Si el nombre es VENTA, el desglose queda activo.</p></div>" + formFooter() + "</form>");
  }

  function openConceptModal(id) {
    var current = id ? byId(state.concepts, id) : null;
    state.configKind = "concepto";
    state.editingId = id || null;
    state.lastFocus = document.activeElement;
    var typeId = current ? current.typeId : (state.configTypeFilter || (state.types[0] ? state.types[0].id : ""));
    openShell(current ? "Editar concepto" : "Nuevo concepto", '<form id="config-form" novalidate><div class="modal-body"><div class="form-grid"><div class="field"><label for="fld-tipo-config">Tipo</label><select id="fld-tipo-config">' + options(state.types, typeId, function (t) { return t.nombre; }) + '</select></div><div class="field"><label for="fld-naturaleza">Naturaleza</label><select id="fld-naturaleza"><option value="pago"' + (!current || current.naturaleza === "pago" ? " selected" : "") + '>Pago</option><option value="ingreso"' + (current && current.naturaleza === "ingreso" ? " selected" : "") + '>Ingreso</option></select></div><div class="field span-2"><label for="fld-nombre">Nombre</label><input id="fld-nombre" maxlength="60" value="' + esc(current ? current.nombre : "") + '"></div></div><p class="form-error" id="form-error" role="alert"></p></div>' + formFooter() + "</form>");
  }

  function openMethodModal(id) {
    var current = id ? byId(state.methods, id) : null;
    state.configKind = "metodo";
    state.editingId = id || null;
    state.lastFocus = document.activeElement;
    openShell(current ? "Editar método de pago" : "Nuevo método de pago", '<form id="config-form" novalidate><div class="modal-body"><div class="field"><label for="fld-nombre">Nombre</label><input id="fld-nombre" maxlength="40" value="' + esc(current ? current.nombre : "") + '"></div><p class="form-error" id="form-error" role="alert"></p></div>' + formFooter() + "</form>");
  }

  function saveConfig(event) {
    event.preventDefault();
    var nombre = fieldValue("fld-nombre").trim();
    if (!nombre) return setFormError("Indica un nombre.");
    if (state.configKind === "tipo") {
      if(["t-proveedor","t-venta"].indexOf(state.editingId)!==-1)return setFormError("Este tipo está reservado por la aplicación.");
      nombre = nombre.toUpperCase();
      var duplicado = state.types.some(function (t) { return t.id !== state.editingId && norm(t.nombre) === norm(nombre); });
      if (duplicado) return setFormError("Ya existe un tipo con ese nombre.");
      var desglose = document.getElementById("fld-desglose").checked || nombre === "VENTA";
      if (state.editingId) {
        var tipo = byId(state.types, state.editingId);
        if(tipo.desglose!==desglose && state.movements.some(function(m){return m.typeId===tipo.id;}))return setFormError("No cambies el desglose de un tipo con movimientos registrados.");
        tipo.nombre = nombre;
        tipo.desglose = desglose;
      } else {
        state.types.push({ id: nextId("tipo"), nombre: nombre, desglose: desglose });
      }
      toast("Tipo guardado.");
    } else if (state.configKind === "concepto") {
      if(["c-factura","c-adicional"].indexOf(state.editingId)!==-1)return setFormError("Concepto reservado por Compras.");
      var typeId = fieldValue("fld-tipo-config");
      var naturaleza = fieldValue("fld-naturaleza") === "ingreso" ? "ingreso" : "pago";
      if (!typeId) return setFormError("Selecciona un tipo.");
      var dupC = state.concepts.some(function (c) {
        return c.id !== state.editingId && c.typeId === typeId && norm(c.nombre) === norm(nombre);
      });
      if (dupC) return setFormError("Ese tipo ya tiene un concepto con el mismo nombre.");
      if (isVentaType(typeId)) naturaleza = "ingreso";
      if (state.editingId) {
        var concept = byId(state.concepts, state.editingId);
        if((concept.typeId!==typeId||concept.naturaleza!==naturaleza)&&state.movements.some(function(m){return m.conceptId===concept.id;}))return setFormError("No cambies el tipo o naturaleza de un concepto con movimientos registrados.");
        concept.nombre = nombre;
        concept.typeId = typeId;
        concept.naturaleza = naturaleza;
      } else {
        state.concepts.push({ id: nextId("con"), typeId: typeId, nombre: nombre, naturaleza: naturaleza });
      }
      toast("Concepto guardado.");
    } else if (state.configKind === "metodo") {
      if(["p-efectivo","p-tarjeta","p-mixto"].indexOf(state.editingId)!==-1)return setFormError("Método reservado por la aplicación.");
      var dupM = state.methods.some(function (m) { return m.id !== state.editingId && norm(m.nombre) === norm(nombre); });
      if (dupM) return setFormError("Ya existe un método con ese nombre.");
      if (state.editingId) byId(state.methods, state.editingId).nombre = nombre;
      else state.methods.push({ id: nextId("met"), nombre: nombre });
      toast("Método de pago guardado.");
    }
    closeModal();
    renderMain();
  }

  function openSupplierModal(id) {
    var current = id ? byId(state.suppliers, id) : null;
    state.editingId = id || null;
    state.lastFocus = document.activeElement;
    openShell(current ? "Editar proveedor" : "Nuevo proveedor", '<form id="supplier-form" novalidate><div class="modal-body"><div class="form-grid"><div class="field span-2"><label for="fld-nombre">Nombre</label><input id="fld-nombre" maxlength="80" value="' + esc(current ? current.nombre : "") + '"></div><div class="field"><label for="fld-ref">Referencia</label><input id="fld-ref" maxlength="30" value="' + esc(current ? current.ref : "") + '" placeholder="Referencia opcional"></div><div class="field"><label for="fld-tel">Teléfono</label><input id="fld-tel" maxlength="20" value="' + esc(current ? current.telefono : "") + '"></div><div class="field span-2"><label for="fld-email">Correo</label><input id="fld-email" maxlength="80" value="' + esc(current ? current.email : "") + '" placeholder="contacto@ejemplo.es"></div></div><p class="form-error" id="form-error" role="alert"></p></div>' + formFooter() + "</form>");
  }

  function saveSupplier(event) {
    event.preventDefault();
    var nombre = fieldValue("fld-nombre").trim();
    var ref = fieldValue("fld-ref").trim();
    var email = fieldValue("fld-email").trim();
    var telefono = fieldValue("fld-tel").trim();
    if (!nombre) return setFormError("Indica el nombre del proveedor.");
    if (state.suppliers.some(function (s) { return s.id !== state.editingId && norm(s.nombre) === norm(nombre); })) {
      return setFormError("Ya hay un proveedor con ese nombre.");
    }
    var record = { id: state.editingId || nextId("prov"), nombre: nombre, ref: ref, email: email, telefono: telefono };
    if (state.editingId) {
      var index = -1;
      state.suppliers.forEach(function (s, i) { if (s.id === state.editingId) index = i; });
      if (index >= 0) state.suppliers[index] = record;
      toast("Proveedor actualizado.");
    } else {
      state.suppliers.push(record);
      toast("Cambio preparado.");
    }
    closeModal();
    renderMain();
  }

  function openDueModal(id) {
    var current = id ? byId(state.dues, id) : null;
    state.editingId = id || null;
    state.lastFocus = document.activeElement;
    openShell(current ? "Editar vencimiento" : "Nuevo vencimiento", '<form id="due-form" novalidate><div class="modal-body"><div class="form-grid">' +
      '<div class="field"><label for="fld-fecha">Fecha</label><input id="fld-fecha" type="date" value="' + esc(current ? current.fecha : todayISO()) + '"></div>' +
      '<div class="field"><label for="fld-importe">Importe</label><input id="fld-importe" inputmode="decimal" value="' + esc(current ? amountToInput(current.importe) : "") + '" placeholder="0,00"></div>' +
      '<div class="field span-2"><label for="fld-desc">Descripción</label><input id="fld-desc" maxlength="160" value="' + esc(current ? current.descripcion : "") + '"></div>' +
      '<div class="field"><label for="fld-ambito">Ámbito</label><select id="fld-ambito"><option value="tienda"' + (!current || current.ambito === "tienda" ? " selected" : "") + '>Tienda</option><option value="casa"' + (current && current.ambito === "casa" ? " selected" : "") + ">Casa</option></select></div>" +
      '<div class="field"><label for="fld-estado">Estado</label><select id="fld-estado"><option value="pendiente"' + (!current || current.estado !== "pagado" ? " selected" : "") + '>Pendiente</option><option value="pagado"' + (current && current.estado === "pagado" ? " selected" : "") + ">Pagado</option></select></div>" +
      '<div class="field span-2"><label for="fld-proveedor">Proveedor <span class="muted">(opcional)</span></label><select id="fld-proveedor"><option value="">Sin proveedor</option>' + options(state.suppliers, current ? current.supplierId : "", function (s) { return s.nombre; }) + '</select></div></div><p class="form-error" id="form-error" role="alert"></p></div>' + formFooter() + "</form>");
  }

  function saveDue(event) {
    event.preventDefault();
    var fecha = fieldValue("fld-fecha");
    var descripcion = fieldValue("fld-desc").trim();
    var importe = parseAmount(fieldValue("fld-importe"));
    var ambito = fieldValue("fld-ambito");
    var estado = fieldValue("fld-estado") === "pagado" ? "pagado" : "pendiente";
    var supplierId = fieldValue("fld-proveedor");
    if (supplierId) return setFormError("Registra las deudas de proveedores desde Compras, para no duplicarlas.");
    if (!isISODate(fecha)) return setFormError("Indica una fecha válida.");
    if (!descripcion) return setFormError("Indica una descripción.");
    if (importe == null || importe <= 0) return setFormError("Indica un importe mayor que cero.");
    var record = { id: state.editingId || nextId("ven"), fecha: fecha, descripcion: descripcion, importe: importe, ambito: ambito === "casa" ? "casa" : "tienda", supplierId: supplierId, estado: estado };
    if (state.editingId) {
      var index = -1;
      state.dues.forEach(function (d, i) { if (d.id === state.editingId) index = i; });
      if (index >= 0) state.dues[index] = record;
      toast("Vencimiento actualizado.");
    } else {
      state.dues.push(record);
      toast("Cambio preparado.");
    }
    closeModal();
    renderMain();
  }

  function readView() {
    var hash = location.hash.replace(/^#/, "");
    return VIEWS.indexOf(hash) === -1 ? "inicio" : hash;
  }

  function go(view) {
    if (VIEWS.indexOf(view) === -1) return;
    var next = "#" + view;
    if (location.hash === next) renderAfterNav();
    else location.hash = next;
  }

  function renderAfterNav() {
    state.view = readView();
    closeMobile();
    renderMain({ focus: true });
  }

  function closeMobile() {
    document.getElementById("sidebar").classList.remove("is-open");
    document.getElementById("sidebar-backdrop").hidden = true;
    document.getElementById("btn-menu").setAttribute("aria-expanded", "false");
  }

  function toggleMenu() {
    var mobile = window.matchMedia("(max-width: 860px)").matches;
    if (mobile) {
      var sidebar = document.getElementById("sidebar");
      var open = !sidebar.classList.contains("is-open");
      sidebar.classList.toggle("is-open", open);
      document.getElementById("sidebar-backdrop").hidden = !open;
      document.getElementById("btn-menu").setAttribute("aria-expanded", open ? "true" : "false");
      return;
    }
    document.body.classList.toggle("is-collapsed");
    var collapsed = document.body.classList.contains("is-collapsed");
    var btn = document.getElementById("btn-collapse");
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    var label = btn.querySelector(".nav-label");
    if (label) label.textContent = collapsed ? "Abrir menú" : "Plegar menú";
  }

  function paintIcons() {
    document.querySelectorAll("[data-icon]").forEach(function (el) {
      el.innerHTML = ICONS[el.dataset.icon] || "";
    });
  }

  function fillPeriodSelects() {
    document.getElementById("select-month").innerHTML = MONTHS.map(function (name, index) {
      return '<option value="' + (index + 1) + '">' + name + "</option>";
    }).join("");
    var y=new Date().getFullYear();
    var years = [2025, 2026, 2027, y, y+1, y+2, state.year].concat(state.purchases.map(function(d){return Number(purchaseEffectiveDate(d).slice(0,4));}), state.movements.map(function(m){return Number(m.fecha.slice(0,4));}),state.promissoryNotes.flatMap(function(n){return [Number(n.date.slice(0,4)),Number(n.due.slice(0,4))];}),state.supplierCredits.flatMap(function(c){return [Number(c.date.slice(0,4))].concat(c.applications.map(function(ap){return Number(ap.date.slice(0,4));}));}));
    var unique = [];
    years.forEach(function (year) { if (unique.indexOf(year) === -1) unique.push(year); });
    unique.sort(function (a, b) { return a - b; });
    document.getElementById("select-year").innerHTML = unique.map(function (year) {
      return '<option value="' + year + '">' + year + "</option>";
    }).join("");
  }

  function initialPeriod() {
    var now = new Date();
    return {year:now.getFullYear(),month:now.getMonth()+1};
  }

  function onClick(event) {
    if(!cloud.active||cloud.busy||cloud.pending||cloud.phase==="offline"||cloud.phase==="error"||cloud.phase==="conflict")return;
    if (event.target.classList && event.target.classList.contains("modal-backdrop")) {
      closeModal();
      return;
    }
    var nav = event.target.closest("[data-nav]");
    if (nav && nav.dataset.nav) {
      go(nav.dataset.nav);
      return;
    }
    var el = event.target.closest("[data-action]");
    if (!el || el.disabled) return;
    var action = el.dataset.action;
    var id = el.dataset.id;
    if(action==="exportar-copia"){exportLedger(false);renderMain();return;}
    if(action==="restaurar-copia"){openRestore();return;}
    if(action==="descargar-preventiva"){preventiveDownload();return;}
    if(action==="saldo-inicial"){openOpening();return;}
    if(supplierCreditAction(action,id)||noteAction(action,id)||purchaseAction(action,id))return;
    if (action === "scope") {
      state.scope = el.dataset.scope;
      renderMain();
    } else if (action === "nuevo-movimiento") {
      openMovementModal(el.dataset.type ? { typeId: el.dataset.type } : null);
    } else if (action === "editar-movimiento") {
      openMovementModal(byId(state.movements, id));
    } else if (action === "eliminar-movimiento") {
      var movement = byId(state.movements, id);
      if(movement.purchasePaymentId)return toast("Anula el pago desde el histórico de Compras.");
      askDelete("movimiento", id, "Se eliminará el movimiento " + formatDate(movement.fecha) + " · " + conceptName(movement.conceptId) + " · " + formatMoney(movementTotal(movement)) + ". Se actualizará la base de datos.");
    } else if (action === "confirmar-borrado") {
      confirmDelete();
    } else if (action === "cerrar-modal") {
      closeModal();
    } else if (action === "pagina") {
      state.filters.page += el.dataset.dir === "next" ? 1 : -1;
      var box = document.getElementById("mov-results");
      if (box) box.innerHTML = movementResultsHtml();
    } else if (action === "limpiar-filtros") {
      state.filters = defaultFilters();
      renderMain();
    } else if (action === "quitar-proveedor") {
      state.filters.supplierId = "";
      state.filters.page = 1;
      renderMain();
    } else if (action === "ver-proveedor") {
      state.filters = defaultFilters();
      state.filters.supplierId = id;
      state.filters.typeId = "t-proveedor";
      go("movimientos");
    } else if (action === "nuevo-proveedor") {
      openSupplierModal(null);
    } else if (action === "editar-proveedor") {
      openSupplierModal(id);
    } else if (action === "eliminar-proveedor") {
      var used = state.movements.some(function (m) { return m.supplierId === id; }) || state.dues.some(function (d) { return d.supplierId === id; }) || state.purchases.some(function(d){return d.supplierId===id;}) || state.supplierCredits.some(function(c){return c.supplierId===id;});
      if (used) usageBlocked("No se puede eliminar: tiene movimientos, compras, abonos o vencimientos.");
      else askDelete("proveedor", id, "Se eliminará el proveedor " + supplierName(id) + ".");
    } else if (action === "nuevo-vencimiento") {
      openDueModal(null);
    } else if (action === "editar-vencimiento") {
      openDueModal(id);
    } else if (action === "eliminar-vencimiento") {
      var due = byId(state.dues, id);
      askDelete("vencimiento", id, "Se eliminará el vencimiento «" + due.descripcion + "».");
    } else if (action === "marcar-vencimiento") {
      var item = byId(state.dues, id);
      item.estado = item.estado === "pagado" ? "pendiente" : "pagado";
      toast(item.estado === "pagado" ? "Marcado como pagado. No se ha creado un movimiento." : "Marcado como pendiente.");
      renderMain();
    } else if (action === "imprimir") {
      window.print();
    } else if (action === "nuevo-tipo") {
      openTypeModal(null);
    } else if (action === "editar-tipo") {
      openTypeModal(id);
    } else if (action === "eliminar-tipo") {
      if(["t-proveedor","t-venta"].indexOf(id)!==-1)return usageBlocked("Tipo reservado por la aplicación.");
      if (state.types.length <= 1) return usageBlocked("Debe quedar al menos un tipo.");
      var typeUses = state.concepts.some(function (c) { return c.typeId === id; }) || state.movements.some(function (m) { return m.typeId === id; });
      if (typeUses) usageBlocked("Este tipo tiene conceptos o movimientos. No se elimina para no dejar datos huérfanos.");
      else askDelete("tipo", id, "Se eliminará el tipo " + typeName(id) + ".");
    } else if (action === "nuevo-concepto") {
      openConceptModal(null);
    } else if (action === "editar-concepto") {
      openConceptModal(id);
    } else if (action === "eliminar-concepto") {
      if(["c-factura","c-adicional"].indexOf(id)!==-1)return usageBlocked("Concepto reservado por Compras.");
      if (state.movements.some(function (m) { return m.conceptId === id; })) usageBlocked("Este concepto está usado por movimientos.");
      else askDelete("concepto", id, "Se eliminará el concepto " + conceptName(id) + ".");
    } else if (action === "nuevo-metodo") {
      openMethodModal(null);
    } else if (action === "editar-metodo") {
      openMethodModal(id);
    } else if (action === "eliminar-metodo") {
      if(["p-efectivo","p-tarjeta","p-mixto"].indexOf(id)!==-1)return usageBlocked("Método reservado por la aplicación.");
      if (state.methods.length <= 1) return usageBlocked("Debe quedar al menos un método de pago.");
      if (state.movements.some(function (m) { return m.methodId === id; })) usageBlocked("Este método está usado por movimientos.");
      else askDelete("metodo", id, "Se eliminará el método " + methodName(id) + ".");
    }
  }

  function onChange(event) {
    if(!cloud.active||cloud.busy||cloud.pending||cloud.phase==="offline"||cloud.phase==="error"||cloud.phase==="conflict")return;
    var id = event.target.id;
    if(["auto-supplier","auto-date","auto-amount"].includes(id)){refreshAutoPayment();return;}
    if(["credit-supplier","credit-date","credit-amount"].includes(id)){refreshSupplierCredit();return;}
    if(id==="apply-credit-date"){refreshApplyCredit();return;}
    if(["liq-supplier","liq-date","liq-from","liq-to"].includes(id)){refreshLiquidationDocs();return;}
    if(event.target.hasAttribute("data-note-doc")||event.target.hasAttribute("data-note-value")){refreshLiquidationPreview();return;}
    if(id==="restore-file"){loadRestoreFile(event.target);return;}
    if(id==="opening-debt-kind"){refreshOpeningDebt();return;}
    if(id==="restore-ack"){cloudElement("restore-submit").disabled=!(restoreDraft&&restoreDraft.preventive&&event.target.checked);return;}
    if(id==="compra-proveedor"||id==="compra-filtro"){state[id==="compra-proveedor"?"purchaseSupplier":"purchaseFilter"]=event.target.value;renderMain();}
    else if(id==="compra-buscar"){state.purchaseQuery=event.target.value;renderMain();}
    else if(id==="doc-supplier"||id==="doc-date"){refreshChildren();refreshPurchasePreview();}
    else if(event.target.hasAttribute("data-group-child")){
      document.getElementById("doc-amount").value=amountToInput(sumMoney(selectedChildren(),function(d){return d.amount;}));
      refreshPurchasePreview();
    } else if(id==="doc-status"||id==="doc-kind"){refreshPurchasePreview();}
    else if(id==="pay-supplier"||id==="pay-date"){state.paymentTarget="";refreshPaymentDocs();}
    else if (id === "select-month") {
      state.month = Number(event.target.value);
      renderMain();
    } else if (id === "select-year") {
      state.year = Number(event.target.value);
      renderMain();
    } else if (id === "fld-tipo") {
      refreshMovementDynamics();
    } else if (id === "filtro-tipo" || id === "filtro-concepto" || id === "filtro-desde" || id === "filtro-hasta") {
      state.filters.typeId = fieldValue("filtro-tipo");
      state.filters.from = fieldValue("filtro-desde");
      state.filters.to = fieldValue("filtro-hasta");
      var conceptOk = state.concepts.some(function (c) {
        return c.id === fieldValue("filtro-concepto") && (!state.filters.typeId || c.typeId === state.filters.typeId);
      });
      state.filters.conceptId = conceptOk ? fieldValue("filtro-concepto") : "";
      state.filters.page = 1;
      renderMain();
    } else if (id === "filtro-venc") {
      state.dueFilter = event.target.value;
      renderMain();
    } else if (id === "filtro-config-tipo") {
      state.configTypeFilter = event.target.value;
      renderMain();
    }
  }

  function onInput(event) {
    if(!cloud.active||cloud.busy||cloud.pending||cloud.phase==="offline"||cloud.phase==="error"||cloud.phase==="conflict")return;
    if(event.target.id==="auto-amount"){refreshAutoPayment();return;}
    if(event.target.id==="credit-amount"){refreshSupplierCredit();return;}
    if(event.target.hasAttribute("data-note-value")){refreshLiquidationPreview();return;}
    if(["opening-debt-amount","opening-debt-paid"].indexOf(event.target.id)!==-1){refreshOpeningDebt();}
    else if(["doc-amount","doc-paid","doc-extra"].indexOf(event.target.id)!==-1){refreshPurchasePreview();}
    else if(event.target.hasAttribute("data-alloc")){refreshPaymentTotal();}
    else if (event.target.id === "filtro-buscar") {
      state.filters.q = event.target.value;
      state.filters.page = 1;
      var results = document.getElementById("mov-results");
      if (results) results.innerHTML = movementResultsHtml();
    } else if (event.target.id === "fld-efectivo" || event.target.id === "fld-tarjeta") {
      updateVentaPreview();
    } else if (event.target.id === "buscar-proveedor") {
      state.supplierQuery = event.target.value;
      var table = document.querySelector("#prov-results tbody");
      if (table) table.innerHTML = supplierRows();
    }
  }

  function onSubmit(event) {
    if(event.target.id==="auth-form")return;
    if(!cloud.active||cloud.busy||cloud.pending||cloud.phase==="offline"||cloud.phase==="error"||cloud.phase==="conflict"){event.preventDefault();return;}
    if(event.target.id==="auto-payment-form"){saveAutoPayment(event);return;}
    if(event.target.id==="supplier-credit-form"){saveSupplierCredit(event);return;}
    if(event.target.id==="apply-credit-form"){saveApplyCredit(event);return;}
    if(event.target.id==="liquidation-form"){saveLiquidation(event);return;}
    if(event.target.id==="note-charge-form"){saveNoteCharge(event);return;}
    if(event.target.id==="note-cancel-form"){saveNoteCancel(event);return;}
    if(event.target.id==="opening-form"){saveOpening(event);return;}
    if(event.target.id==="restore-form"){submitRestore(event);return;}
    if(event.target.id==="opening-debt-form"){saveOpeningDebt(event);return;}
    if (event.target.id === "purchase-form") savePurchase(event);
    else if(event.target.id==="purchase-payment-form") savePurchasePayment(event);
    else if (event.target.id === "movement-form") saveMovement(event);
    else if (event.target.id === "config-form") saveConfig(event);
    else if (event.target.id === "supplier-form") saveSupplier(event);
    else if (event.target.id === "due-form") saveDue(event);
    else event.preventDefault();
  }

  // La base de datos es la fuente de verdad. Una revisión se guarda de forma atómica.
  var cloud = { user:null, active:false, busy:false, reading:false, pending:null, revision:null, baseline:null, phase:"login", generation:0, lost:null };
  var ledgerKeys = ["types","concepts","methods","suppliers","movements","dues","purchases","purchasePayments"];
  function canonical(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "["+value.map(canonical).join(",")+"]";
    return "{"+Object.keys(value).sort().map(function(k){return JSON.stringify(k)+":"+canonical(value[k]);}).join(",")+"}";
  }
  function same(a,b) { return canonical(a) === canonical(b); }
  function snapshot() {
    var data={schemaVersion:state.ledgerVersion,seq:state.seq,openingBalance:state.openingBalance};
    ledgerKeys.forEach(function(k){data[k]=state[k];});
    if(state.ledgerVersion>=3)data.promissoryNotes=state.promissoryNotes;
    if(state.ledgerVersion>=4)data.supplierCredits=state.supplierCredits;
    return JSON.parse(JSON.stringify(data));
  }
  function validateLedger(data) {
    if (!data || ![1,2,3,4].includes(data.schemaVersion) || !Number.isSafeInteger(data.seq) || data.seq<1000 || ledgerKeys.some(function(k){return !Array.isArray(data[k]);})) throw new Error("Estructura de datos incompatible. Actualiza la aplicación. No se ha sobrescrito la contabilidad.");
    if(data.schemaVersion>=3?!Array.isArray(data.promissoryNotes):data.promissoryNotes!==undefined)throw new Error("Estructura de pagarés incompatible.");
    if(data.schemaVersion>=4?!Array.isArray(data.supplierCredits):data.supplierCredits!==undefined)throw new Error("Estructura de abonos incompatible.");
    if (!data.openingBalance || typeof data.openingBalance.fecha!=="string" || !Number.isFinite(data.openingBalance.efectivo) || !Number.isFinite(data.openingBalance.banco)) throw new Error("Saldo inicial incompatible.");
    return data;
  }
  function applyLedger(data) {
    validateLedger(data);
    var copy=JSON.parse(JSON.stringify(data));
    ledgerKeys.forEach(function(k){state[k]=copy[k];});
    state.promissoryNotes=copy.promissoryNotes||[];state.supplierCredits=copy.supplierCredits||[];
    state.ledgerVersion=copy.schemaVersion;state.seq=copy.seq;state.openingBalance=copy.openingBalance;
    if(state.purchaseSupplier&&!byId(state.suppliers,state.purchaseSupplier))state.purchaseSupplier="";
    sanitizeFilters();
  }
  function openOpening() {
    var o=state.openingBalance;
    purchaseForm("Saldo inicial de tesorería","opening-form",'<div class="form-grid">'+
      purchaseField("opening-date","Fecha de inicio",purchaseInput("opening-date",o.fecha||todayISO(),'type="date"'),true)+
      purchaseField("opening-cash","Efectivo (€)",purchaseInput("opening-cash",amountToInput(o.efectivo),'inputmode="decimal"'))+
      purchaseField("opening-bank","Banco (€)",purchaseInput("opening-bank",amountToInput(o.banco),'inputmode="decimal"'))+
      '<p class="muted span-2">Introduce el saldo disponible al comienzo de ese día. No se crea un ingreso: la aplicación suma los movimientos desde esa fecha. Puedes introducir un saldo bancario negativo.</p></div>');
  }
  function signedAmount(value) {
    var raw=String(value||"").trim();var negative=raw[0]==="-";var n=parseAmount(negative?raw.slice(1):raw);
    return n===null?null:negative?-n:n;
  }
  function saveOpening(event) {
    event.preventDefault();
    var date=fieldValue("opening-date"),cash=parseAmount(fieldValue("opening-cash")),bank=signedAmount(fieldValue("opening-bank"));
    if(!isISODate(date)||date>todayISO()||cash===null||bank===null)return setFormError("Revisa la fecha y los saldos.");
    state.openingBalance={fecha:date,efectivo:cash,banco:bank};closeModal();renderMain();
  }
  function cloudElement(id) { return document.getElementById(id); }
  function cloudText(id,value) {var e=cloudElement(id);if(e)e.textContent=value||"";}
  function cloudStatus(phase,message) {
    cloud.phase=phase;
    var box=cloudElement("sync-box");
    if(box)box.dataset.phase=phase;
    cloudText("sync-text",message);
    var blocked=!cloud.active||cloud.busy||!!cloud.pending||phase==="offline"||phase==="error"||phase==="conflict";
    ["contenido","side-nav","period-controls"].forEach(function(id){var el=cloudElement(id);if(el)el.inert=blocked;});
    ["btn-menu","btn-collapse"].forEach(function(id){var e=cloudElement(id);if(e)e.disabled=blocked;});
    var retry=cloudElement("sync-retry"),recover=cloudElement("sync-reload"),backup=cloudElement("sync-draft"),logout=cloudElement("sync-logout");
    if(retry)retry.hidden=!(phase==="offline"||phase==="error"||phase==="conflict");
    if(recover)recover.hidden=!(cloud.pending && !cloud.busy);
    if(backup)backup.hidden=!(cloud.pending && !cloud.busy);
    if(logout)logout.disabled=cloud.busy;
    var now=cloudElement("sync-now");if(now)now.disabled=cloud.busy;
  }
  function readyMessage() {
    return "Guardado en Supabase · revisión "+cloud.revision;
  }
  function safeError(e) {
    if(e && (e.code==="42501"||e.code==="PGRST205"||e.code==="42P01"))return "No se puede acceder a la tabla. Comprueba la configuración de Supabase y los permisos.";
    return e && e.message ? String(e.message).slice(0,180) : "Comprueba la conexión a Internet.";
  }
  function acceptRemote(row) {
    if(!row||!Number.isSafeInteger(Number(row.revision))||Number(row.revision)<1)throw new Error("Respuesta de base de datos inválida.");
    validateLedger(row.datos);
    if(row.datos.schemaVersion>=3)validateBackupData(row.datos);
    cloud.revision=Number(row.revision);cloud.baseline=JSON.parse(JSON.stringify(row.datos));
    applyLedger(row.datos);
  }
  function acceptSaved(row,pending) {
    if(!row || !same(row.datos,pending.data) || !Number.isSafeInteger(Number(row.revision)))throw new Error("No se pudo confirmar el contenido guardado.");
    cloud.revision=Number(row.revision);cloud.baseline=JSON.parse(JSON.stringify(row.datos));
    cloud.pending=null;
  }
  async function readOrCreate(userId) {
    var row=await ElTimonDB.read(userId);
    if(row)return row;
    try{return await ElTimonDB.insert(userId,createEmptyLedger());}
    catch(e){if(e.code==="23505"){row=await ElTimonDB.read(userId);if(row)return row;}throw e;}
  }
  function showLogin(message,retry) {
    cloudElement("private-app").hidden=true;
    cloudElement("auth-screen").hidden=false;
    cloudElement("auth-form").hidden=!!retry;
    cloudElement("auth-recovery").hidden=!retry;
    cloudText("auth-error",message||"");
    cloudElement("auth-submit").disabled=false;
    cloudElement("auth-password").value="";
    document.title="Acceso privado · El Timón";
  }
  function showPrivate() {
    cloudElement("auth-screen").hidden=true;
    cloudElement("private-app").hidden=false;
    cloudText("sync-user",cloud.user.email||"Usuario privado");
    state.view=readView();
    fillPeriodSelects();renderMain();
  }
  function clearPrivate() {
    cloud.generation++;
    if(cloud.pending&&cloud.user)cloud.lost={userId:cloud.user.id,pending:cloud.pending,baseline:cloud.baseline,revision:cloud.revision};
    cloud.active=false;cloud.busy=false;cloud.reading=false;cloud.pending=null;cloud.baseline=null;cloud.revision=null;cloud.user=null;
    closeModal();
    cloudElement("contenido").innerHTML="";
    ledgerKeys.forEach(function(k){state[k]=[];});state.promissoryNotes=[];state.supplierCredits=[];
    state.openingBalance={fecha:"",efectivo:0,banco:0};state.seq=1000;state.ledgerVersion=1;
    state.purchaseSupplier="";state.filters=defaultFilters();state.supplierQuery="";state.purchaseQuery="";
  }
  async function activateCloud(user) {
    var token=++cloud.generation;
    cloud.user=user;cloud.busy=true;cloud.active=false;
    showLogin("Cargando tu contabilidad…",true);cloudElement("auth-retry").disabled=true;
    try {
      var row=await readOrCreate(user.id);
      if(token!==cloud.generation)return;
      acceptRemote(row);
      cloud.active=true;cloud.busy=false;
      cloudStatus("saved",readyMessage());
      showPrivate();
      if(cloud.lost&&cloud.lost.userId===user.id){
        var lost=cloud.lost;cloud.lost=null;
        if(!same(row.datos,lost.pending.data)){
          cloud.pending=lost.pending;
          cloud.pending.expected=lost.revision;
          cloud.pending.base=lost.baseline;
          applyLedger(lost.pending.data);renderMain();
          cloudStatus("error","Se recuperó un cambio no confirmado de tu sesión anterior. Revisa y reintenta o descarga un borrador.");
        }
      }
    } catch(e) {
      if(token!==cloud.generation)return;
      cloud.active=false;cloud.busy=false;
      showLogin("No se pudo cargar la base de datos. "+safeError(e),true);
    } finally {cloudElement("auth-retry").disabled=false;}
  }
  async function startCloud() {
    showLogin("Comprobando sesión…",true);
    cloudElement("auth-retry").disabled=true;
    try{
      ElTimonDB.onAuth(function(event,session){
        if(event==="SIGNED_OUT"){
          if(cloud.active||cloud.user){clearPrivate();showLogin("La sesión ha terminado. Vuelve a identificarte.");}
        }else if(session && cloud.user && session.user.id!==cloud.user.id){
          clearPrivate();showLogin("La cuenta ha cambiado. Identifícate de nuevo.");
        }
      });
      var session=await ElTimonDB.session();
      if(session){var user=await ElTimonDB.user();if(user)await activateCloud(user);else showLogin("");}
      else showLogin("");
    }catch(e){showLogin("No se pudo conectar. "+safeError(e),true);}
    finally{cloudElement("auth-retry").disabled=false;}
  }
  async function loginCloud(event) {
    event.preventDefault();
    var email=fieldValue("auth-email").trim(),password=fieldValue("auth-password");
    if(!email||!password){cloudText("auth-error","Introduce correo y contraseña.");return;}
    cloudElement("auth-submit").disabled=true;cloudText("auth-error","Iniciando sesión…");
    try{var user=await ElTimonDB.login(email,password);if(!user)throw new Error("No se pudo iniciar sesión.");await activateCloud(user);}
    catch(e){showLogin("No se pudo iniciar sesión. Revisa tu correo, contraseña y conexión.");}
    finally{cloudElement("auth-submit").disabled=false;cloudElement("auth-password").value="";}
  }
  function watchChanges() {
    if(!cloud.active||cloud.pending||cloud.busy||!cloud.baseline)return;
    var data=snapshot();
    if(same(data,cloud.baseline))return;
    cloud.pending={data:data,expected:cloud.revision,base:cloud.baseline};
    saveCloud(false);
  }
  async function saveCloud(reconcile) {
    if(!cloud.active||cloud.busy||!cloud.pending)return;
    var pending=cloud.pending, token=cloud.generation,userId=cloud.user.id;
    cloud.busy=true;cloudStatus("saving","Guardando cambios… No cierres la página.");
    try {
      if(reconcile){
        var current=await ElTimonDB.read(userId);
        if(token!==cloud.generation)return;
        if(current&&same(current.datos,pending.data)){
          acceptSaved(current,pending);cloud.busy=false;cloudStatus("saved",readyMessage());if(state.view!==readView())renderAfterNav();return;
        }
        if(!current||Number(current.revision)!==pending.expected||!same(current.datos,pending.base)){
          cloud.busy=false;cloudStatus("conflict","Otro dispositivo ha cambiado los datos. No se ha sobrescrito nada. Descarga el borrador y carga la versión remota para revisar.");return;
        }
      }
      var row=await ElTimonDB.update(userId,pending.expected,pending.data);
      if(token!==cloud.generation)return;
      if(!row){cloud.busy=false;cloudStatus("conflict","Otro dispositivo guardó cambios antes. Tus cambios siguen sin guardar. Descarga el borrador o carga la versión remota.");return;}
      acceptSaved(row,pending);
      cloud.busy=false;cloudStatus("saved",readyMessage());
      if(state.view!==readView())renderAfterNav();
      toast("Cambios guardados en Supabase.");
    } catch(e) {
      if(token!==cloud.generation)return;
      cloud.busy=false;cloudStatus("error","Guardado no confirmado. "+safeError(e)+" Reintenta o descarga el borrador antes de cerrar.");
    }
  }
  async function syncRemote(force) {
    if(!cloud.active||cloud.busy||cloud.reading)return;
    if(cloud.pending&&!force)return;
    if(!force&&document.querySelector(".modal-backdrop"))return;
    var token=cloud.generation;
    cloud.reading=true;
    if(force){cloud.busy=true;closeModal();cloudStatus("saving","Comprobando la versión remota…");}
    try {
      if(!force){
        var meta=await ElTimonDB.revision(cloud.user.id);
        if(token!==cloud.generation||cloud.pending||cloud.busy||document.querySelector(".modal-backdrop"))return;
        if(!meta)throw new Error("No se encontró el registro remoto.");
        if(Number(meta.revision)===cloud.revision){cloudStatus("saved",readyMessage());return;}
      }
      var row=await ElTimonDB.read(cloud.user.id);
      if(token!==cloud.generation)return;
      if(!force&&(cloud.pending||cloud.busy||document.querySelector(".modal-backdrop")))return;
      if(!row)throw new Error("No se encontró el registro remoto.");
      if(force||Number(row.revision)!==cloud.revision){
        acceptRemote(row);
        cloud.pending=null;cloud.busy=false;cloudStatus("saved",readyMessage());
        fillPeriodSelects();renderMain();toast("Contabilidad sincronizada.");
      }else if(!same(row.datos,cloud.baseline)){
        throw new Error("Los datos remotos no coinciden con la revisión cargada.");
      }else{cloud.busy=false;cloudStatus("saved",readyMessage());}
    } catch(e) {
      if(token!==cloud.generation)return;
      if(!force&&(cloud.pending||cloud.busy||document.querySelector(".modal-backdrop")))return;
      cloud.busy=false;
      cloudStatus(cloud.pending?"error":"offline","No se pudo sincronizar. "+safeError(e)+" Reintenta cuando tengas conexión.");
    } finally {if(token===cloud.generation)cloud.reading=false;}
  }
  // Copias independientes: la restauración nunca combina ni modifica registros por separado.
  var restoreDraft = null;
  var MAX_BACKUP_BYTES = 16 * 1024 * 1024;
  function objectRecord(x) {return !!x && typeof x==="object" && !Array.isArray(x);}
  function requireBackup(ok,message) {if(!ok)throw new Error(message);}
  function validString(x,required) {return typeof x==="string" && (!required || !!x.trim());}
  function validMoney(x,positive) {return typeof x==="number"&&Number.isFinite(x)&&Math.abs(x)<=Number.MAX_SAFE_INTEGER/100&&(positive?x>0:x>=0)&&Math.abs(x*100-Math.round(x*100))<0.0001;}
  function validateBackupData(data) {
    validateLedger(data);
    requireBackup(Object.keys(data).every(function(k){return ledgerKeys.includes(k)||["seq","schemaVersion","openingBalance","promissoryNotes","supplierCredits"].includes(k);}),"La copia contiene campos de una versión no compatible.");
    var required=Object.create(null), maxId=1000;
    ledgerKeys.forEach(function(k){
      var ids=new Map();
      data[k].forEach(function(x){
        requireBackup(objectRecord(x)&&typeof x.id==="string"&&/^[A-Za-z0-9_-]+$/.test(x.id)&&!ids.has(x.id),"Identificador inválido o repetido en "+k+".");
        ids.set(x.id,x);
        var seq=/^(?:tipo|con|met|prov|mov|ven|doc|pago-compra)-(\d+)$/.exec(x.id);
        if(seq)maxId=Math.max(maxId,Number(seq[1]));
      });
      required[k]=ids;
    });
    requireBackup(data.seq>=maxId,"El contador de identificadores no es válido.");
    var ty=required.types, co=required.concepts, me=required.methods, su=required.suppliers, mo=required.movements, docs=required.purchases, pays=required.purchasePayments;
    var o=data.openingBalance;
    requireBackup((o.fecha===""||isISODate(o.fecha))&&validMoney(o.efectivo,false)&&validMoney(Math.abs(o.banco),false),"Saldo inicial inválido.");
    ty.forEach(function(t){requireBackup(validString(t.nombre,true)&&typeof t.desglose==="boolean","Tipo de movimiento inválido.");});
    co.forEach(function(c){requireBackup(validString(c.nombre,true)&&ty.has(c.typeId)&&["ingreso","pago"].includes(c.naturaleza),"Concepto o tipo asociado inválido.");});
    me.forEach(function(m){requireBackup(validString(m.nombre,true),"Método de pago inválido.");});
    su.forEach(function(s){requireBackup(validString(s.nombre,true)&&["ref","email","telefono"].every(function(k){return validString(s[k],false);}),"Proveedor inválido.");});
    requireBackup(ty.has("t-venta")&&ty.get("t-venta").desglose&&ty.has("t-proveedor")&&!ty.get("t-proveedor").desglose,"Faltan los tipos reservados de Ventas o Compras.");
    ["p-efectivo","p-tarjeta","p-mixto"].forEach(function(id){requireBackup(me.has(id),"Falta un método de pago reservado.");});
    ["c-factura","c-adicional"].forEach(function(id){requireBackup(co.has(id)&&co.get(id).typeId==="t-proveedor"&&co.get(id).naturaleza==="pago","Falta un concepto reservado de Compras.");});
    mo.forEach(function(m){
      requireBackup(isISODate(m.fecha)&&ty.has(m.typeId)&&co.has(m.conceptId)&&co.get(m.conceptId).typeId===m.typeId&&me.has(m.methodId)&&["casa","tienda"].includes(m.ambito)&&validString(m.descripcion,false)&&validString(m.supplierId,false)&&(!m.supplierId||su.has(m.supplierId)),"Movimiento inválido o con referencias incompletas.");
      requireBackup(validMoney(m.importe,true)&&validMoney(m.efectivo,false)&&validMoney(m.tarjeta,false),"Importes de movimiento inválidos.");
      requireBackup(ty.get(m.typeId).desglose?round2(m.efectivo+m.tarjeta)===m.importe:(m.efectivo===0&&m.tarjeta===0),"El importe de un movimiento no coincide con su desglose.");
      if(m.purchasePaymentId)requireBackup(pays.has(m.purchasePaymentId)&&pays.get(m.purchasePaymentId).movementId===m.id,"Movimiento de compra sin pago correspondiente.");
    });
    required.dues.forEach(function(d){
      requireBackup(isISODate(d.fecha)&&validMoney(d.importe,true)&&validString(d.descripcion,true)&&["casa","tienda"].includes(d.ambito)&&["pendiente","pagado"].includes(d.estado)&&validString(d.supplierId,false)&&(!d.supplierId||su.has(d.supplierId)),"Vencimiento inválido.");
    });
    docs.forEach(function(d){
      var opening=d.openingDate!==undefined;
      requireBackup(["factura","albaran","saldo"].includes(d.kind)&&su.has(d.supplierId)&&validString(d.number,true)&&isISODate(d.date)&&(d.due===""||(isISODate(d.due)&&(d.kind==="saldo"||d.due>=d.date)))&&validMoney(d.amount,true)&&validString(d.notes,false)&&validString(d.invoiceId,false),"Documento de compra inválido.");
      if(opening){
        requireBackup(data.schemaVersion>=2&&isISODate(d.openingDate)&&validMoney(d.openingPaid,false)&&d.openingPaid<d.amount,"Deuda de apertura inválida.");
        if(d.kind==="saldo")requireBackup(d.date===d.openingDate&&d.openingPaid===0&&!d.invoiceId&&d.number==="SALDO-"+d.openingDate,"Saldo de apertura inválido.");
        else requireBackup(d.date<d.openingDate,"El documento previo no es anterior a la apertura.");
      }else requireBackup(d.kind!=="saldo"&&d.openingPaid===undefined,"Falta la fecha de apertura.");
      if(d.invoiceId){
        var parent=docs.get(d.invoiceId);
        requireBackup(d.kind==="albaran"&&parent&&parent.kind==="factura"&&!parent.invoiceId&&parent.supplierId===d.supplierId&&purchaseEffectiveDate(parent)>=purchaseEffectiveDate(d),"Agrupación de albaranes inválida.");
      }
    });
    var paid=new Map();
    docs.forEach(function(d){if(d.openingDate)paid.set(d.id,d.openingPaid);});
    pays.forEach(function(p){
      requireBackup(su.has(p.supplierId)&&isISODate(p.date)&&me.has(p.methodId)&&validMoney(p.amount,true)&&typeof p.extra==="boolean"&&Array.isArray(p.allocations)&&p.allocations.length&&mo.has(p.movementId),"Pago de compra inválido.");
      var m=mo.get(p.movementId);
      requireBackup(m.purchasePaymentId===p.id&&m.typeId==="t-proveedor"&&m.ambito==="tienda"&&m.supplierId===p.supplierId&&m.fecha===p.date&&m.methodId===p.methodId&&m.importe===p.amount&&m.conceptId===(p.extra?"c-adicional":"c-factura")&&(!p.extra||p.methodId==="p-efectivo"),"Un pago no coincide con su movimiento de tesorería.");
      var total=0,seen=new Set();
      p.allocations.forEach(function(a){
        var d=objectRecord(a)&&docs.get(a.docId);
        requireBackup(d&&!seen.has(a.docId)&&d.supplierId===p.supplierId&&purchaseEffectiveDate(d)<=p.date&&validMoney(a.amount,true),"Asignación de pago inválida.");
        seen.add(a.docId); total=round2(total+a.amount);
        if(!p.extra)paid.set(a.docId,round2((paid.get(a.docId)||0)+a.amount));
      });
      requireBackup(total===p.amount,"Las asignaciones de un pago no suman su importe.");
    });
    // Los abonos se validan por separado y se suman a lo liquidado de cada documento.
    // Una aplicación no puede superar el importe del abono ni la deuda de un documento.
    var creditEvents=[];
    if(data.schemaVersion>=4){
      var creditIds=new Set(),creditRefs=new Map();
      data.supplierCredits.forEach(function(c){
        requireBackup(objectRecord(c)&&typeof c.id==="string"&&/^abono-\d+$/.test(c.id)&&!creditIds.has(c.id)&&Number(c.id.split("-")[1])<=data.seq,"Identificador de abono inválido o duplicado.");
        creditIds.add(c.id);
        requireBackup(su.has(c.supplierId)&&validString(c.number,true)&&isISODate(c.date)&&validMoney(c.amount,true)&&validString(c.notes,false)&&Array.isArray(c.applications),"Abono de proveedor inválido.");
        var refs=creditRefs.get(c.supplierId)||new Set(),ref=norm(c.number).trim();
        requireBackup(!refs.has(ref),"Referencia de abono duplicada.");refs.add(ref);creditRefs.set(c.supplierId,refs);
        var total=0;
        c.applications.forEach(function(ap){
          requireBackup(objectRecord(ap)&&isISODate(ap.date)&&ap.date>=c.date&&Array.isArray(ap.allocations)&&ap.allocations.length,"Fecha o aplicación de abono inválida.");
          var seen=new Set();
          ap.allocations.forEach(function(a){
            var d=objectRecord(a)&&docs.get(a.docId);
            requireBackup(d&&!seen.has(d.id)&&d.supplierId===c.supplierId&&purchaseEffectiveDate(d)<=ap.date&&(!d.invoiceId||purchaseEffectiveDate(docs.get(d.invoiceId))>=ap.date)&&validMoney(a.amount,true),"Asignación de abono inválida.");
            seen.add(d.id);total=round2(total+a.amount);
            paid.set(d.id,round2((paid.get(d.id)||0)+a.amount));
            creditEvents.push({docId:d.id,date:ap.date,amount:a.amount});
          });
        });
        requireBackup(total<=c.amount,"Las aplicaciones superan el importe del abono.");
      });
    }
    var grouped=new Map();
    docs.forEach(function(d){if(d.invoiceId)grouped.set(d.invoiceId,round2((grouped.get(d.invoiceId)||0)+(paid.get(d.id)||0)));});
    docs.forEach(function(d){requireBackup(round2((paid.get(d.id)||0)+(grouped.get(d.id)||0))<=d.amount,"Un documento tiene pagos y abonos superiores a su importe.");});
    if(data.schemaVersion>=3){
      var notes=data.promissoryNotes, noteIds=new Set(), noteRefs=new Map(), liqs=new Map(), linkedPays=new Set(), affected=new Map();
      function event(docId,date,delta){
        if(!affected.has(docId))affected.set(docId,new Map());
        var events=affected.get(docId);
        events.set(date,round2((events.get(date)||0)+delta));
      }
      notes.forEach(function(n){
        requireBackup(objectRecord(n)&&typeof n.id==="string"&&/^pagare-\d+$/.test(n.id)&&!noteIds.has(n.id)&&typeof n.liquidationId==="string"&&/^liq-\d+$/.test(n.liquidationId),"Identificador de pagaré o liquidación inválido.");
        noteIds.add(n.id);
        requireBackup(Number(n.id.split("-")[1])<=data.seq&&Number(n.liquidationId.split("-")[1])<=data.seq,"Contador de pagaré inválido.");
        requireBackup(su.has(n.supplierId)&&validString(n.number,true)&&isISODate(n.date)&&isISODate(n.due)&&n.due>=n.date&&validMoney(n.amount,true)&&Array.isArray(n.allocations)&&n.allocations.length&&validString(n.paymentId,false)&&validString(n.canceledDate,false),"Pagaré inválido.");
        var refs=noteRefs.get(n.supplierId)||new Set(),ref=norm(n.number).trim();
        requireBackup(!refs.has(ref),"Referencia de pagaré duplicada.");refs.add(ref);noteRefs.set(n.supplierId,refs);
        var liq=liqs.get(n.liquidationId);
        requireBackup(!liq||(liq.date===n.date&&liq.supplierId===n.supplierId),"Liquidación con fechas o proveedores incoherentes.");liqs.set(n.liquidationId,n);
        var payment=n.paymentId?pays.get(n.paymentId):null;
        if(n.paymentId)requireBackup(payment&&!linkedPays.has(n.paymentId)&&!payment.extra&&payment.supplierId===n.supplierId&&payment.amount===n.amount&&payment.date>=n.date&&!["p-efectivo","p-mixto","p-tarjeta"].includes(payment.methodId)&&same(payment.allocations,n.allocations)&&!n.canceledDate,"Cargo de pagaré inválido o duplicado.");
        if(payment)linkedPays.add(n.paymentId);
        if(n.canceledDate)requireBackup(isISODate(n.canceledDate)&&n.canceledDate>=n.date&&!n.paymentId,"Anulación de pagaré inválida.");
        var total=0,seen=new Set();
        n.allocations.forEach(function(a){
          var d=objectRecord(a)&&docs.get(a.docId);
          requireBackup(d&&!seen.has(d.id)&&d.supplierId===n.supplierId&&["factura","saldo"].includes(d.kind)&&!d.invoiceId&&purchaseEffectiveDate(d)<=n.date&&validMoney(a.amount,true),"Asignación de pagaré inválida.");
          seen.add(d.id);total=round2(total+a.amount);event(d.id,n.date,a.amount);
          if(payment||n.canceledDate)event(d.id,payment?payment.date:n.canceledDate,-a.amount);
        });
        requireBackup(total===n.amount,"Las asignaciones del pagaré no suman su importe.");
      });
      creditEvents.forEach(function(e){var d=docs.get(e.docId),parent=d.invoiceId||d.id;if(affected.has(parent))event(parent,e.date,e.amount);});
      // Comprueba la cobertura en cada fecha histórica, incluidas reservas ya canceladas o cobradas.
      docs.forEach(function(d){
        var parent=d.invoiceId||d.id;
        if(affected.has(parent)&&d.openingDate)event(parent,d.openingDate,d.openingPaid);
      });
      pays.forEach(function(p){
        if(!p.extra)p.allocations.forEach(function(a){var d=docs.get(a.docId),parent=d.invoiceId||d.id;if(affected.has(parent))event(parent,p.date,a.amount);});
      });
      affected.forEach(function(events,id){
        var used=0,doc=docs.get(id);
        Array.from(events.keys()).sort().forEach(function(date){used=round2(used+events.get(date));requireBackup(used<=doc.amount,"Los pagos, abonos y pagarés superan la deuda de una factura en una fecha histórica.");});
      });
    }
    return data;
  }
  function parseBackup(text,userId) {
    var b;
    try{b=JSON.parse(text.replace(/^\uFEFF/,""));}catch(e){throw new Error("No es un archivo JSON válido.");}
    requireBackup(objectRecord(b)&&objectRecord(b.datos)&&typeof b.exportedAt==="string"&&Number.isFinite(Date.parse(b.exportedAt))&&Number.isSafeInteger(b.revision)&&b.revision>=1&&typeof b.pending==="boolean","No es una copia de El Timón Contabilidad compatible.");
    if(b.format!==undefined)requireBackup(b.format==="el-timon-contabilidad","El archivo pertenece a otra aplicación.");
    if(b.ownerId!==undefined)requireBackup(b.ownerId===userId,"La copia pertenece a otra cuenta.");
    validateBackupData(b.datos);
    return b;
  }
  function backupLocalKey(){return "el-timon-ultima-copia:"+(cloud.user?cloud.user.id:"");}
  function lastBackupDate(){try{var value=Number(localStorage.getItem(backupLocalKey()));return Number.isFinite(value)&&value>0&&value<=Date.now()?value:0;}catch(e){return 0;}}
  function backupReminder(home){
    var date=lastBackupDate(),old=!date||Date.now()-date>=7*86400000;
    if(home&&!old)return "";
    return '<div class="backup-note '+(old?'backup-due':'')+'"><div><strong>'+(old?'Copia de seguridad recomendada':'Copia solicitada recientemente')+'</strong><span>'+(date?'Última descarga solicitada en este navegador: '+esc(new Date(date).toLocaleDateString("es-ES"))+'.':'No consta una descarga en este navegador.')+' Guarda tus copias fuera de GitHub. El aviso es local a este dispositivo.</span></div>'+(home?'<button type="button" class="btn btn-ghost" data-action="exportar-copia">Descargar copia JSON</button>':'')+'</div>';
  }
  function openRestore(){
    restoreDraft=null;
    openShell("Restaurar copia de seguridad",'<form id="restore-form"><div class="modal-body"><p class="restore-warning"><strong>La restauración reemplaza toda la contabilidad actual.</strong> No añade ni fusiona movimientos. Los cambios se guardarán en Supabase y llegarán a tus otros dispositivos.</p><div class="field"><label for="restore-file">Archivo de copia JSON (máximo 16 MB)</label><input id="restore-file" type="file" accept=".json,application/json"></div><p id="restore-status" class="muted" role="status" aria-live="polite">Selecciona una copia creada por El Timón Contabilidad.</p><div id="restore-preview" hidden></div><div id="restore-protection" hidden><button type="button" class="btn btn-ghost" id="restore-prevent" data-action="descargar-preventiva">Descargar copia preventiva de los datos actuales</button><label class="checkline restore-ack"><input type="checkbox" id="restore-ack" disabled> He guardado la copia preventiva y acepto reemplazar toda la contabilidad.</label></div><p id="form-error" class="form-error" role="alert"></p></div><footer><button type="button" class="btn btn-ghost" data-action="cerrar-modal">Cancelar</button><button type="submit" class="btn btn-danger" id="restore-submit" disabled>Restaurar en Supabase</button></footer></form>');
  }
  function countComparison(current,other){
    var keys=[["types","Tipos"],["concepts","Conceptos"],["methods","Métodos"],["suppliers","Proveedores"],["movements","Movimientos"],["purchases","Facturas y albaranes"],["purchasePayments","Pagos de compras"],["dues","Recordatorios"],["promissoryNotes","Pagarés"],["supplierCredits","Abonos de proveedores"]];
    return '<div class="table-wrap restore-compare"><table class="compact"><thead><tr><th>Contenido</th><th class="num">Actual</th><th class="num">Copia</th></tr></thead><tbody>'+keys.map(function(k){return '<tr><td>'+k[1]+'</td><td class="num">'+(current[k[0]]||[]).length+'</td><td class="num">'+(other[k[0]]||[]).length+'</td></tr>';}).join("")+'</tbody></table></div>';
  }
  async function loadRestoreFile(input){
    restoreDraft=null;
    var preview=cloudElement("restore-preview"), protection=cloudElement("restore-protection"), ack=cloudElement("restore-ack"), submit=cloudElement("restore-submit"), status=cloudElement("restore-status");
    if(!preview||!protection||!ack||!submit||!status)return;
    preview.hidden=true;protection.hidden=true;ack.checked=false;ack.disabled=true;submit.disabled=true;
    setFormError("");
    var file=input.files&&input.files[0],generation=cloud.generation,user=cloud.user,revision=cloud.revision;
    if(!file){status.textContent="Selecciona una copia creada por El Timón Contabilidad.";return;}
    status.textContent="Comprobando el archivo…";
    try{
      requireBackup(file.size>0&&file.size<=MAX_BACKUP_BYTES,"El archivo está vacío o supera los 16 MB.");
      var b=parseBackup(await file.text(),user.id);
      if(generation!==cloud.generation||cloudElement("restore-file")!==input||input.files[0]!==file)return;
      requireBackup(revision===cloud.revision&&!cloud.pending&&!cloud.busy&&cloud.phase==="saved","La contabilidad ha cambiado. Sincroniza y vuelve a abrir la restauración.");
      restoreDraft={backup:b,revision:revision,userId:user.id,preventive:false};
      status.textContent="Estructura y relaciones verificadas. Revisa la comparación antes de restaurar.";
      preview.innerHTML='<div class="restore-meta"><strong>'+esc(file.name)+'</strong><p class="muted">Fecha de copia: '+esc(new Date(b.exportedAt).toLocaleString("es-ES"))+' · revisión '+b.revision+'</p>'+(b.ownerId===undefined?'<p class="muted">Copia de una versión anterior: la cuenta de origen no está identificada en el archivo. Comprueba que sea tuya.</p>':'')+(b.pending?'<p class="restore-warning">Es un borrador de cambios sin confirmar. Comprueba cuidadosamente su contenido.</p>':'')+'</div>'+countComparison(snapshot(),b.datos);
      preview.hidden=false;protection.hidden=false;
    }catch(e){
      if(generation!==cloud.generation||cloudElement("restore-file")!==input||input.files[0]!==file)return;
      status.textContent="El archivo no se puede restaurar.";setFormError(safeError(e));
    }
  }
  function preventiveDownload(){
    var draft=restoreDraft;
    if(!draft||draft.revision!==cloud.revision||draft.userId!==cloud.user.id)return setFormError("Sincroniza y vuelve a iniciar la restauración.");
    try{
      exportLedger(false,true);
      draft.preventive=true;
      var ack=cloudElement("restore-ack");ack.disabled=false;ack.checked=false;
      cloudElement("restore-submit").disabled=true;
      cloudText("restore-status","Descarga preventiva solicitada. Comprueba que el archivo se haya guardado antes de confirmar.");
    }catch(e){setFormError("No se pudo iniciar la descarga preventiva. No se restaurará nada.");}
  }
  async function submitRestore(event){
    event.preventDefault();
    var draft=restoreDraft,ack=cloudElement("restore-ack");
    if(!draft||!draft.preventive||!ack||!ack.checked)return setFormError("Guarda primero la copia preventiva y confirma.");
    if(cloud.reading||cloud.busy||cloud.pending||cloud.phase!=="saved"||draft.userId!==cloud.user.id||draft.revision!==cloud.revision)return setFormError("Hay una sincronización en curso o una revisión diferente. Espera o vuelve a empezar.");
    if(same(draft.backup.datos,cloud.baseline)){closeModal();toast("La copia es idéntica a la contabilidad actual. No se ha modificado nada.");return;}
    if(!window.confirm("Se reemplazarán los datos de todos tus dispositivos con la copia seleccionada. ¿Restaurar ahora?"))return;
    var token=cloud.generation;
    cloud.busy=true;cloudStatus("saving","Verificando revisión antes de restaurar…");
    ["restore-submit","restore-file","restore-prevent","restore-ack"].forEach(function(id){cloudElement(id).disabled=true;});
    var verified=false;
    try{
      var row=await ElTimonDB.read(cloud.user.id);
      if(token!==cloud.generation)return;
      if(restoreDraft!==draft){cloud.busy=false;cloudStatus("saved",readyMessage());return;}
      if(!row||Number(row.revision)!==draft.revision||!same(row.datos,cloud.baseline)){
        cloud.busy=false;closeModal();await syncRemote(true);toast("Restauración cancelada: otro dispositivo guardó datos. Revisa la versión actual y empieza de nuevo.");return;
      }
      // La escritura posterior usa la misma revisión verificada, nunca sobrescribe una revisión más nueva.
      verified=true;
      validateBackupData(draft.backup.datos);
      applyLedger(draft.backup.datos);
      cloud.pending={data:snapshot(),expected:cloud.revision,base:cloud.baseline};
      closeModal();cloud.busy=false;fillPeriodSelects();renderMain();
      await saveCloud(false);
    }catch(e){
      if(token!==cloud.generation)return;
      cloud.busy=false;
      if(cloud.pending){cloudStatus("error","Restauración no confirmada. Reintenta o descarga un borrador.");}
      else if(!verified){closeModal();cloudStatus("offline","No se pudo verificar la revisión. No se ha restaurado nada. Sincroniza y vuelve a empezar.");}
      else {cloudStatus("saved",readyMessage());if(restoreDraft===draft){setFormError("No se ha restaurado nada. "+safeError(e));["restore-submit","restore-file","restore-prevent","restore-ack"].forEach(function(id){cloudElement(id).disabled=false;});}}
    }
  }
  function exportLedger(draft,preventive) {
    var data=draft&&cloud.pending?cloud.pending.data:snapshot();
    var stamp=new Date(),time=stamp.toISOString().replace(/[:.]/g,"-");
    var file=new Blob([JSON.stringify({format:"el-timon-contabilidad",ownerId:cloud.user.id,exportedAt:stamp.toISOString(),revision:cloud.revision,pending:!!draft,datos:data},null,2)],{type:"application/json"});
    var url=URL.createObjectURL(file),a=document.createElement("a");
    a.href=url;a.download=(draft?"El_Timon_Borrador_":preventive?"El_Timon_Preventiva_":"El_Timon_Copia_")+time+"_r"+cloud.revision+".json";
    document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);
    if(!draft){try{localStorage.setItem(backupLocalKey(),String(stamp.getTime()));}catch(e){}}
  }
  async function logoutCloud() {
    if(cloud.busy)return;
    if(cloud.pending&&!window.confirm("Hay cambios sin guardar. ¿Cerrar sesión y conservarlos solo en memoria hasta volver a entrar? Descarga un borrador antes si quieres conservarlos al cerrar la página."))return;
    cloud.busy=true;
    try{await ElTimonDB.logout();clearPrivate();showLogin("Sesión cerrada.");}
    catch(e){cloud.busy=false;cloudStatus(cloud.pending?"error":"offline","No se pudo cerrar sesión. "+safeError(e));}
  }
  function bindCloud() {
    cloudElement("auth-form").addEventListener("submit",loginCloud);
    cloudElement("auth-retry").addEventListener("click",function(){if(cloud.user)activateCloud(cloud.user);else location.reload();});
    cloudElement("auth-logout").addEventListener("click",logoutCloud);
    cloudElement("sync-logout").addEventListener("click",logoutCloud);
    cloudElement("sync-now").addEventListener("click",function(){if(cloud.pending)saveCloud(true);else syncRemote(true);});
    cloudElement("sync-retry").addEventListener("click",function(){if(cloud.pending)saveCloud(true);else syncRemote(true);});
    cloudElement("sync-draft").addEventListener("click",function(){exportLedger(true);});
    cloudElement("sync-reload").addEventListener("click",function(){if(window.confirm("¿Cargar la versión de Supabase y descartar los cambios locales no guardados? Descarga primero un borrador si deseas conservarlos."))syncRemote(true);});
    window.addEventListener("focus",function(){syncRemote(false);});
    window.addEventListener("online",function(){if(cloud.pending)saveCloud(true);else syncRemote(false);});
    window.addEventListener("beforeunload",function(e){if(cloud.pending||cloud.lost){e.preventDefault();e.returnValue="";}});
    setInterval(function(){if(!document.hidden)syncRemote(false);},15000);
    startCloud();
  }

  function init() {
    var period = initialPeriod();
    state.year = period.year;
    state.month = period.month;
    state.view = readView();
    state.scope = "general";
    state.filters = defaultFilters();
    state.dueFilter = "pendientes";
    state.supplierQuery = "";
    state.configTypeFilter = "";
    fillPeriodSelects();
    paintIcons();
    document.getElementById("btn-menu").setAttribute("aria-expanded", "false");
    document.getElementById("btn-menu").addEventListener("click", toggleMenu);
    document.getElementById("btn-collapse").addEventListener("click", toggleMenu);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobile);
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && document.querySelector(".modal-backdrop")) closeModal();
    });
    window.addEventListener("hashchange", function(){if(cloud.active&&!cloud.busy&&!cloud.pending)renderAfterNav();});
    bindCloud();
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
