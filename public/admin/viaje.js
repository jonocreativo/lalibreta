/* La Libreta · El viaje
   Un autito recorre sin parar un camino infinito de lugares dibujados a mano, todo con código.
   El auto avanza mientras la pantalla del título está abierta y la próxima vez sigue desde donde quedó.
   Uso: viaje.iniciar(canvas, { cargar: () => Promise<number>, guardar: (km) => void }); viaje.detener(); */
(function () {
  'use strict';

  // ── Azar determinista ──────────────────────────────────────────
  function hash(a, b) {
    var h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function ruido(seed, x) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return hash(seed, i) * (1 - u) + hash(seed, i + 1) * u;
  }
  function azar(semilla) {
    var x = (((Math.floor(semilla) % 2147483646) + 2147483646) % 2147483646) + 1;
    return function () { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; };
  }

  // ── El lápiz: trazo irregular con presión variable ─────────────
  var ctx, u = 1, cam = 0, hervor = 0, alfaBase = 0.8;
  function semillaDe(p, n) { return Math.floor((p[0] + cam) * 0.37) * 31 + Math.floor(p[1] * 0.53) * 7 + n * 13; }

  function lapiz(puntos, op) {
    op = op || {};
    if (puntos.length < 2) return;
    var seed = (op.seed != null ? op.seed : semillaDe(puntos[0], puntos.length)) + hervor * 101;
    var grosor = (op.g || 1.25) * u, temblor = (op.t != null ? op.t : 1) * 0.9 * u;
    var a = op.a != null ? op.a : alfaBase;
    // color sólido (no transparente) para que los tramos no se vean como cuentas al superponerse
    var mez = function (f, b) { return Math.round(b + (f - b) * a); };
    // densificar
    var pts = [], i, j;
    for (i = 0; i < puntos.length - 1; i++) {
      var p = puntos[i], q = puntos[i + 1];
      var d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      var n = Math.max(1, Math.ceil(d / (5 * u)));
      for (j = 0; j < n; j++) pts.push([p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]);
    }
    pts.push(puntos[puntos.length - 1]);
    if (op.cerrado) pts.push(pts[0]);
    var total = pts.length;
    ctx.strokeStyle = 'rgb(' + mez(236, 14) + ',' + mez(234, 16) + ',' + mez(228, 20) + ')';
    ctx.lineCap = 'round';
    var prev = null;
    for (i = 0; i < total; i++) {
      var k = i / 3.5;
      var dx = (ruido(seed, k) - 0.5) * 2 * temblor;
      var dy = (ruido(seed + 7, k) - 0.5) * 2 * temblor;
      var cur = [pts[i][0] + dx, pts[i][1] + dy];
      if (prev) {
        var fin = op.cerrado ? 1 : Math.min(1, i / 4, (total - i) / 4);
        var presion = 0.5 + 0.95 * ruido(seed + 99, i / 7);
        ctx.lineWidth = Math.max(0.35 * u, grosor * presion * (0.45 + 0.55 * fin));
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cur[0], cur[1]); ctx.stroke();
      }
      prev = cur;
    }
  }
  function linea(x1, y1, x2, y2, op) { lapiz([[x1, y1], [x2, y2]], op); }
  function rect(x, y, w, h, op) { lapiz([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], Object.assign({ cerrado: true }, op)); }
  function arco(cx, cy, r, a0, a1, op, ry) {
    var n = Math.max(16, Math.ceil(Math.abs(a1 - a0) * Math.max(r, ry || 0) / (3 * u))), pts = [];
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * (ry || r)]); }
    lapiz(pts, op);
  }
  function circulo(cx, cy, r, op) { arco(cx, cy, r, 0, Math.PI * 2, op); }
  function puntos(arr, op) { lapiz(arr, op); }
  function punto(x, y, r, a) { ctx.fillStyle = 'rgba(236,234,228,' + (a != null ? a : 0.7) + ')'; ctx.beginPath(); ctx.arc(x, y, r * u, 0, 6.283); ctx.fill(); }

  // ── Piezas reutilizables ───────────────────────────────────────
  function arbolPino(x, gy, h) { puntos([[x - h * 0.28, gy], [x, gy - h], [x + h * 0.28, gy]]); linea(x - h * 0.18, gy - h * 0.35, x + h * 0.18, gy - h * 0.35, { g: 0.8 }); }
  function arbolRedondo(x, gy, h) { linea(x, gy, x, gy - h * 0.45); circulo(x, gy - h * 0.7, h * 0.3); }
  function montana(x, gy, w, h, nieve) {
    puntos([[x, gy], [x + w * 0.45, gy - h], [x + w * 0.55, gy - h * 0.92], [x + w, gy]], { a: 0.55 });
    if (nieve) puntos([[x + w * 0.32, gy - h * 0.7], [x + w * 0.4, gy - h * 0.62], [x + w * 0.47, gy - h * 0.72], [x + w * 0.55, gy - h * 0.64], [x + w * 0.62, gy - h * 0.72]], { a: 0.5, g: 0.9 });
  }
  function nube(x, y, s) {
    var bultos = [[-1.6, -0.3, 0.85], [-0.4, -0.8, 1.15], [1.0, -0.5, 0.95], [2.0, -0.1, 0.6]], pts = [];
    for (var px = -2.45; px <= 2.6; px += 0.12) {
      var top = 0;
      bultos.forEach(function (bb) { var dx = px - bb[0]; if (Math.abs(dx) < bb[2]) top = Math.max(top, -bb[1] + Math.sqrt(bb[2] * bb[2] - dx * dx) * 0.9); });
      pts.push([x + px * s, y - top * s]);
    }
    lapiz(pts, { cerrado: true, a: 0.42, g: 1, seed: Math.floor(y) * 3 + Math.floor(s) });
  }
  function ola(x, y, w, t, amp) {
    var pts = [];
    for (var i = 0; i <= w; i += 10 * u) pts.push([x + i, y + Math.sin((x + i + cam) / (22 * u) + t / 700) * (amp || 3) * u]);
    lapiz(pts, { a: 0.55, seed: 77 + Math.floor(y) });
  }
  function edificio(x, gy, w, h, r) {
    rect(x, gy - h, w, h, { a: 0.55 });
    for (var vy = gy - h + 9 * u; vy < gy - 8 * u; vy += 12 * u)
      for (var vx = x + 5 * u; vx < x + w - 6 * u; vx += 9 * u)
        if (r() < 0.22) { ctx.fillStyle = 'rgba(236,234,228,0.45)'; ctx.fillRect(vx, vy, 3 * u, 4 * u); }
  }
  function farol(x, gy, h, encendido) {
    linea(x, gy, x, gy - h);
    arco(x + 5 * u, gy - h, 5 * u, Math.PI, Math.PI * 2);
    if (encendido) punto(x + 9 * u, gy - h + 3 * u, 2.2, 0.8);
  }

  // ── Lugares ────────────────────────────────────────────────────
  // Cada lugar: [ancho en unidades, función de dibujo (x, gy, W, r, t, noche)]
  var LUGARES = {
    bosque: [700, function (x, gy, W, r) { for (var i = 0; i < 14; i++) { var px = x + r() * W, h = (50 + r() * 70) * u; (r() < 0.6 ? arbolPino : arbolRedondo)(px, gy, h); } }],
    araucarias: [850, function (x, gy, W, r, t) {
      montana(x + W * 0.35, gy, W * 0.5, 190 * u, true);
      var cx = x + W * 0.6, cy = gy - 190 * u;
      for (var k = 0; k < 4; k++) circulo(cx + Math.sin(t / 1800 + k) * 6 * u + k * 6 * u, cy - 18 * u - k * 16 * u - (t / 90 % 16) * u, (6 + k * 3) * u, { a: 0.3, seed: 500 + k });
      for (var i = 0; i < 6; i++) { var px = x + 40 * u + i * W / 6, h = (90 + r() * 40) * u; linea(px, gy, px, gy - h); arco(px, gy - h + 6 * u, 26 * u, Math.PI * 1.1, Math.PI * 1.9); arco(px, gy - h + 18 * u, 32 * u, Math.PI * 1.1, Math.PI * 1.9, { g: 0.9 }); }
    }],
    paris: [800, function (x, gy, W, r) {
      var cx = x + W * 0.5, h = 260 * u;
      puntos([[cx - 55 * u, gy], [cx - 10 * u, gy - h * 0.7], [cx, gy - h]]); puntos([[cx + 55 * u, gy], [cx + 10 * u, gy - h * 0.7], [cx, gy - h]]);
      arco(cx, gy, 30 * u, Math.PI, Math.PI * 2, { g: 1 }); linea(cx - 40 * u, gy - h * 0.3, cx + 40 * u, gy - h * 0.3); linea(cx - 20 * u, gy - h * 0.6, cx + 20 * u, gy - h * 0.6);
      for (var i = 0; i < 6; i++) linea(cx - 44 * u + i * 4 * u, gy - h * 0.3 + i * 8 * u, cx + 44 * u - i * 4 * u, gy - h * 0.3 + i * 8 * u, { g: 0.5, a: 0.4 });
      for (var j = 0; j < 5; j++) arbolRedondo(x + 40 * u + j * 60 * u + (j > 2 ? 200 * u : 0), gy, 50 * u);
    }],
    piramides: [900, function (x, gy, W) {
      puntos([[x + 60 * u, gy], [x + 210 * u, gy - 170 * u], [x + 360 * u, gy]]); linea(x + 210 * u, gy - 170 * u, x + 250 * u, gy, { g: 0.8, a: 0.5 });
      puntos([[x + 330 * u, gy], [x + 450 * u, gy - 130 * u], [x + 570 * u, gy]]);
      puntos([[x + 600 * u, gy], [x + 680 * u, gy - 80 * u], [x + 760 * u, gy]]);
      for (var i = 0; i < 3; i++) { var cx = x + (700 + i * 50) * u; puntos([[cx, gy], [cx + 4 * u, gy - 22 * u], [cx + 12 * u, gy - 26 * u], [cx + 14 * u, gy - 18 * u], [cx + 24 * u, gy - 12 * u], [cx + 26 * u, gy]], { g: 1 }); }
    }],
    londres: [800, function (x, gy, W, r, t) {
      var cx = x + W * 0.4; rect(cx - 18 * u, gy - 200 * u, 36 * u, 200 * u); rect(cx - 22 * u, gy - 240 * u, 44 * u, 40 * u); circulo(cx, gy - 220 * u, 13 * u);
      var an = t / 9000; linea(cx, gy - 220 * u, cx + Math.cos(an) * 10 * u, gy - 220 * u + Math.sin(an) * 10 * u, { seed: 9 }); linea(cx, gy - 220 * u, cx + Math.cos(an * 12) * 7 * u, gy - 220 * u + Math.sin(an * 12) * 7 * u, { seed: 10 });
      puntos([[cx - 22 * u, gy - 240 * u], [cx, gy - 285 * u], [cx + 22 * u, gy - 240 * u]]);
      edificio(x + 20 * u, gy, 90 * u, 90 * u, r); edificio(x + W * 0.6, gy, 120 * u, 70 * u, r);
      var bx = x + W * 0.75; rect(bx, gy - 52 * u, 70 * u, 44 * u); linea(bx, gy - 30 * u, bx + 70 * u, gy - 30 * u, { g: 0.8 }); circulo(bx + 15 * u, gy - 6 * u, 6 * u); circulo(bx + 55 * u, gy - 6 * u, 6 * u);
    }],
    pisa: [650, function (x, gy, W) {
      ctx.save(); var cx = x + W * 0.5; ctx.translate(cx, gy); ctx.rotate(0.08);
      for (var i = 0; i < 7; i++) { rect(-22 * u, -(i + 1) * 28 * u, 44 * u, 28 * u, { g: 1 }); for (var c = -16; c <= 16; c += 8) linea(c * u, -(i + 1) * 28 * u + 4 * u, c * u, -i * 28 * u - 2 * u, { g: 0.5, a: 0.4 }); }
      rect(-14 * u, -224 * u, 28 * u, 20 * u); ctx.restore();
      arbolPino(x + 60 * u, gy, 60 * u); arbolPino(x + W - 70 * u, gy, 70 * u);
    }],
    oriente: [900, function (x, gy, W, r) {
      var px = x + 160 * u; for (var i = 0; i < 5; i++) { var w = (110 - i * 18) * u, y = gy - 40 * u - i * 40 * u; rect(px - w / 2 + 8 * u, y, w - 16 * u, 40 * u, { g: 0.9 }); puntos([[px - w / 2 - 10 * u, y + 4 * u], [px - w / 2, y], [px + w / 2, y], [px + w / 2 + 10 * u, y + 4 * u]]); }
      linea(px, gy - 240 * u, px, gy - 270 * u);
      var tx = x + 450 * u; linea(tx, gy, tx, gy - 90 * u, { g: 1.6 }); linea(tx + 80 * u, gy, tx + 80 * u, gy - 90 * u, { g: 1.6 }); puntos([[tx - 20 * u, gy - 96 * u], [tx + 40 * u, gy - 90 * u], [tx + 100 * u, gy - 96 * u]], { g: 1.8 }); linea(tx - 6 * u, gy - 74 * u, tx + 86 * u, gy - 74 * u);
      for (var j = 0; j < 4; j++) { var cx = x + (620 + j * 70) * u; linea(cx, gy, cx + 5 * u, gy - 50 * u); for (var k = 0; k < 6; k++) punto(cx + 5 * u + (r() - 0.5) * 50 * u, gy - 50 * u - r() * 35 * u, 2.5, 0.5); }
    }],
    rapanui: [900, function (x, gy, W, r, t) {
      ola(x, gy - 8 * u, W, t, 2);
      for (var i = 0; i < 5; i++) { var cx = x + (120 + i * 140) * u, h = (90 + (i % 2) * 20) * u;
        puntos([[cx - 18 * u, gy], [cx - 20 * u, gy - h * 0.7], [cx - 16 * u, gy - h], [cx + 14 * u, gy - h], [cx + 20 * u, gy - h * 0.72], [cx + 18 * u, gy]]);
        linea(cx - 10 * u, gy - h * 0.7, cx - 2 * u, gy - h * 0.7, { g: 1.6 }); linea(cx + 4 * u, gy - h * 0.62, cx + 6 * u, gy - h * 0.5); linea(cx - 8 * u, gy - h * 0.38, cx + 8 * u, gy - h * 0.38, { g: 0.8 }); }
    }],
    andesincas: [950, function (x, gy, W) {
      montana(x + W * 0.45, gy, W * 0.5, 230 * u, false); montana(x + W * 0.58, gy, W * 0.35, 280 * u, false);
      for (var i = 0; i < 6; i++) { var y = gy - i * 18 * u; puntos([[x + 60 * u + i * 30 * u, y], [x + 420 * u - i * 20 * u, y]], { a: 0.5 }); }
      for (var j = 0; j < 4; j++) rect(x + (140 + j * 50) * u, gy - 130 * u, 30 * u, 22 * u, { g: 0.9 });
    }],
    mar: [1000, function (x, gy, W, r, t) {
      for (var k = 0; k < 4; k++) ola(x, gy - 6 * u - k * 14 * u, W, t + k * 400, 2.5);
      var wx = x + W * 0.35; arco(wx, gy - 30 * u, 50 * u, Math.PI, Math.PI * 2, {}, 18 * u); puntos([[wx + 50 * u, gy - 30 * u], [wx + 70 * u, gy - 48 * u], [wx + 66 * u, gy - 26 * u]]);
      var sp = (t / 400) % 6; if (sp < 3) for (var s = 0; s < 3; s++) arco(wx - 30 * u, gy - 48 * u - sp * 10 * u, (6 + s * 4) * u, Math.PI * (1.1 + s * 0.15), Math.PI * (1.5 + s * 0.15), { a: 0.4, seed: 60 + s });
      var bx = x + W * 0.72 + Math.sin(t / 2000) * 10 * u; puntos([[bx - 30 * u, gy - 52 * u], [bx + 30 * u, gy - 52 * u], [bx + 20 * u, gy - 40 * u], [bx - 22 * u, gy - 40 * u]], { cerrado: true, seed: 71 }); linea(bx, gy - 52 * u, bx, gy - 120 * u, { seed: 72 }); puntos([[bx, gy - 118 * u], [bx + 34 * u, gy - 60 * u], [bx, gy - 58 * u]], { seed: 73 });
    }],
    desierto: [950, function (x, gy, W, r, t) {
      for (var i = 0; i < 3; i++) arco(x + (150 + i * 280) * u, gy, (160 + i * 30) * u, Math.PI * 1.1, Math.PI * 1.9, { a: 0.45 }, 40 * u);
      for (var j = 0; j < 5; j++) { var cx = x + (80 + j * 170) * u, h = (50 + r() * 40) * u; linea(cx, gy, cx, gy - h, { g: 1.6 }); puntos([[cx, gy - h * 0.5], [cx - 14 * u, gy - h * 0.5], [cx - 14 * u, gy - h * 0.8]]); puntos([[cx, gy - h * 0.6], [cx + 12 * u, gy - h * 0.6], [cx + 12 * u, gy - h * 0.85]]); }
      // la columna de fuego que guía en el desierto
      var fx = x + W * 0.6; for (var k = 0; k < 4; k++) { var ph = t / 300 + k; puntos([[fx - 10 * u, gy - 20 * u], [fx - 14 * u + Math.sin(ph) * 4 * u, gy - 90 * u - k * 30 * u], [fx + Math.sin(ph * 1.3) * 6 * u, gy - 150 * u - k * 20 * u], [fx + 14 * u + Math.cos(ph) * 4 * u, gy - 90 * u - k * 25 * u], [fx + 10 * u, gy - 20 * u]], { a: 0.5 - k * 0.08, seed: 300 + k }); }
    }],
    piedras: [800, function (x, gy, W) {
      for (var i = 0; i < 5; i++) { var cx = x + (120 + i * 120) * u; rect(cx - 30 * u, gy - 80 * u, 14 * u, 80 * u, { g: 1.2 }); rect(cx + 16 * u, gy - 80 * u, 14 * u, 80 * u, { g: 1.2 }); rect(cx - 36 * u, gy - 96 * u, 72 * u, 16 * u, { g: 1.2 }); }
      for (var k = 0; k < 3; k++) puntos([[x, gy - (20 + k * 18) * u], [x + W * 0.3, gy - (26 + k * 18) * u], [x + W * 0.7, gy - (18 + k * 18) * u], [x + W, gy - (24 + k * 18) * u]], { a: 0.18, g: 2 });
    }],
    castillo: [900, function (x, gy, W, r, t) {
      var cx = x + W * 0.45; rect(cx - 110 * u, gy - 110 * u, 220 * u, 110 * u);
      for (var i = -110; i < 110; i += 20) rect(cx + i * u, gy - 122 * u, 10 * u, 12 * u, { g: 0.9 });
      [-130, 110].forEach(function (o) { rect(cx + o * u, gy - 170 * u, 22 * u, 170 * u); puntos([[cx + (o - 6) * u, gy - 170 * u], [cx + (o + 11) * u, gy - 205 * u], [cx + (o + 28) * u, gy - 170 * u]]); var fx = cx + (o + 11) * u; linea(fx, gy - 205 * u, fx, gy - 225 * u); puntos([[fx, gy - 225 * u], [fx + 16 * u, gy - 220 * u + Math.sin(t / 300) * 3 * u], [fx, gy - 215 * u]], { seed: 400 + o }); });
      arco(cx, gy, 22 * u, Math.PI, Math.PI * 2); arbolPino(x + 40 * u, gy, 70 * u); arbolPino(x + W - 60 * u, gy, 80 * u);
    }],
    dragones: [1300, function (x, gy, W, r, t) {
      montana(x, gy, W * 0.45, 200 * u, true); montana(x + W * 0.35, gy, W * 0.5, 250 * u, true); montana(x + W * 0.7, gy, W * 0.4, 180 * u, false);
      // el dragón vuela junto al auto un buen rato
      var dx = x + W * 0.25 + ((t / 30) % (W * 0.6)), dy = gy - 300 * u + Math.sin(t / 900) * 20 * u, ala = Math.sin(t / 220) * 26 * u;
      var cuerpo = [[dx - 60 * u, dy + 6 * u], [dx - 30 * u, dy], [dx, dy - 2 * u], [dx + 30 * u, dy - 8 * u], [dx + 44 * u, dy - 16 * u]];
      lapiz(cuerpo, { g: 1.6, seed: 901 }); puntos([[dx + 44 * u, dy - 16 * u], [dx + 56 * u, dy - 14 * u], [dx + 44 * u, dy - 8 * u]], { seed: 902 });
      puntos([[dx - 10 * u, dy - 2 * u], [dx - 20 * u, dy - 40 * u - ala], [dx + 20 * u, dy - 30 * u - ala * 0.7], [dx + 10 * u, dy - 4 * u]], { seed: 903 });
      puntos([[dx - 60 * u, dy + 6 * u], [dx - 80 * u, dy + 14 * u], [dx - 92 * u, dy + 6 * u], [dx - 84 * u, dy + 2 * u]], { seed: 904 });
      if ((t / 1500) % 4 < 1) for (var f = 0; f < 3; f++) arco(dx + (62 + f * 10) * u, dy - 14 * u, (4 + f * 3) * u, -0.8, 0.8, { a: 0.5, seed: 905 + f });
    }],
    islaflotante: [900, function (x, gy, W, r, t) {
      var cx = x + W * 0.5, cy = gy - 240 * u + Math.sin(t / 1600) * 8 * u;
      puntos([[cx - 120 * u, cy], [cx + 120 * u, cy], [cx + 60 * u, cy + 50 * u], [cx, cy + 90 * u], [cx - 70 * u, cy + 40 * u]], { cerrado: true, seed: 950 });
      rect(cx - 30 * u, cy - 60 * u, 60 * u, 60 * u, { seed: 951 }); puntos([[cx - 34 * u, cy - 60 * u], [cx, cy - 90 * u], [cx + 34 * u, cy - 60 * u]], { seed: 952 });
      arbolRedondo(cx - 80 * u, cy, 40 * u); arbolPino(cx + 80 * u, cy, 44 * u);
      for (var k = 0; k < 4; k++) { var yy = cy + 50 * u + ((t / 30 + k * 30) % 120) * u; linea(cx + 60 * u + k * 3 * u, yy, cx + 60 * u + k * 3 * u, yy + 14 * u, { a: 0.35, seed: 960 + k }); }
    }],
    hongos: [800, function (x, gy, W, r, t) {
      for (var i = 0; i < 6; i++) { var cx = x + (80 + i * 120) * u, h = (60 + r() * 110) * u, rr = (24 + r() * 36) * u; linea(cx - 6 * u, gy, cx - 4 * u, gy - h); linea(cx + 6 * u, gy, cx + 4 * u, gy - h); arco(cx, gy - h, rr, Math.PI, Math.PI * 2, {}, rr * 0.7); linea(cx - rr, gy - h, cx + rr, gy - h); }
      for (var k = 0; k < 12; k++) { var fx = x + hash(k, 3) * W, fy = gy - (20 + hash(k, 4) * 160) * u + Math.sin(t / 700 + k) * 8 * u; punto(fx, fy, 1.6, 0.4 + 0.4 * Math.sin(t / 400 + k)); }
    }],
    granja: [900, function (x, gy, W, r, t) {
      var bx = x + 120 * u; rect(bx, gy - 80 * u, 110 * u, 80 * u); puntos([[bx - 10 * u, gy - 80 * u], [bx + 55 * u, gy - 130 * u], [bx + 120 * u, gy - 80 * u]]); rect(bx + 40 * u, gy - 50 * u, 30 * u, 50 * u);
      var vx = x + W * 0.62; arco(vx, gy - 34 * u, 26 * u, Math.PI, Math.PI * 2, {}, 14 * u); linea(vx - 26 * u, gy - 34 * u, vx - 26 * u, gy); linea(vx + 22 * u, gy - 34 * u, vx + 22 * u, gy); puntos([[vx + 26 * u, gy - 40 * u], [vx + 40 * u, gy - 46 * u], [vx + 40 * u, gy - 34 * u]]);
      // un platillo curioso
      var ux = vx + Math.sin(t / 2500) * 30 * u, uy = gy - 230 * u; arco(ux, uy, 50 * u, 0, Math.PI * 2, { seed: 980 }, 12 * u); arco(ux, uy - 4 * u, 20 * u, Math.PI, Math.PI * 2, { seed: 981 }, 18 * u);
      for (var k = 0; k < 5; k++) punto(ux - 36 * u + k * 18 * u, uy + 2 * u, 1.6, ((t / 200 + k) % 5) < 1 ? 0.9 : 0.3);
      if ((t / 3000) % 3 < 2) { linea(ux - 20 * u, uy + 12 * u, ux - 50 * u, gy, { a: 0.25, seed: 982 }); linea(ux + 20 * u, uy + 12 * u, ux + 50 * u, gy, { a: 0.25, seed: 983 }); }
    }],
    dinosaurios: [1000, function (x, gy, W, r, t) {
      montana(x + W * 0.55, gy, W * 0.4, 170 * u, false); for (var k = 0; k < 3; k++) circulo(x + W * 0.75 + k * 8 * u, gy - 190 * u - k * 18 * u - (t / 80 % 18) * u, (6 + k * 3) * u, { a: 0.3, seed: 990 + k });
      var cx = x + W * 0.3 + Math.sin(t / 3000) * 10 * u, cuello = Math.sin(t / 1200) * 8 * u;
      puntos([[cx - 90 * u, gy - 40 * u], [cx - 40 * u, gy - 80 * u], [cx + 30 * u, gy - 84 * u], [cx + 60 * u, gy - 70 * u], [cx + 90 * u, gy - 160 * u + cuello], [cx + 104 * u, gy - 164 * u + cuello]], { g: 1.5, seed: 991 });
      puntos([[cx - 90 * u, gy - 40 * u], [cx - 130 * u, gy - 30 * u]], { seed: 992 }); puntos([[cx - 40 * u, gy - 40 * u], [cx + 40 * u, gy - 44 * u], [cx + 60 * u, gy - 70 * u]], { seed: 993 });
      [-30, -10, 20, 36].forEach(function (o, i) { linea(cx + o * u, gy - 42 * u, cx + o * u, gy, { g: 1.6, seed: 994 + i }); });
      for (var p = 0; p < 4; p++) { var px = x + (600 + p * 90) * u; linea(px, gy, px, gy - 60 * u); for (var h = 0; h < 4; h++) puntos([[px, gy - 60 * u], [px + Math.cos(h * 1.6) * 30 * u, gy - 60 * u + Math.sin(h * 1.6 - 1) * 14 * u]], { g: 0.9 }); }
    }],
    cohete: [800, function (x, gy, W, r, t) {
      var cx = x + W * 0.5, fase = (t / 1000) % 40, sube = fase > 30 ? Math.pow(fase - 30, 2) * 6 * u : 0;
      linea(cx - 60 * u, gy, cx - 60 * u, gy - 200 * u, { g: 1 }); for (var i = 0; i < 8; i++) linea(cx - 60 * u, gy - i * 25 * u, cx - 34 * u, gy - i * 25 * u - 12 * u, { g: 0.6, a: 0.4 });
      var ry = gy - sube; puntos([[cx - 16 * u, ry - 20 * u], [cx - 16 * u, ry - 160 * u], [cx, ry - 200 * u], [cx + 16 * u, ry - 160 * u], [cx + 16 * u, ry - 20 * u]], { seed: 1000 });
      puntos([[cx - 16 * u, ry - 50 * u], [cx - 32 * u, ry - 10 * u], [cx - 16 * u, ry - 20 * u]], { seed: 1001 }); puntos([[cx + 16 * u, ry - 50 * u], [cx + 32 * u, ry - 10 * u], [cx + 16 * u, ry - 20 * u]], { seed: 1002 }); circulo(cx, ry - 120 * u, 7 * u, { seed: 1003 });
      if (fase > 27) for (var k = 0; k < 6; k++) circulo(cx + (hash(k, 9) - 0.5) * 50 * u, ry + (k * 8) * u, (8 + k * 4) * u, { a: 0.3, seed: 1010 + k });
    }],
    roma: [1000, function (x, gy, W) {
      for (var i = 0; i < 6; i++) { var ax = x + (40 + i * 60) * u; arco(ax + 30 * u, gy - 60 * u, 22 * u, Math.PI, Math.PI * 2); linea(ax + 8 * u, gy, ax + 8 * u, gy - 60 * u); linea(ax + 52 * u, gy, ax + 52 * u, gy - 60 * u); }
      linea(x + 40 * u, gy - 88 * u, x + 400 * u, gy - 88 * u, { g: 1.4 });
      var cx = x + W * 0.72; arco(cx, gy - 10 * u, 140 * u, Math.PI, Math.PI * 1.75, {}, 120 * u);
      for (var f = 0; f < 3; f++) for (var c = 0; c < 7; c++) { var px = cx - 130 * u + c * 32 * u; arco(px + 12 * u, gy - (28 + f * 34) * u, 10 * u, Math.PI, Math.PI * 2, { g: 0.8, a: 0.5 }); }
    }],
    fiordo: [1000, function (x, gy, W, r, t) {
      puntos([[x, gy - 40 * u], [x + 80 * u, gy - 220 * u], [x + 200 * u, gy - 60 * u]], { a: 0.55 }); puntos([[x + W - 220 * u, gy - 70 * u], [x + W - 100 * u, gy - 240 * u], [x + W, gy - 50 * u]], { a: 0.55 });
      for (var k = 0; k < 3; k++) ola(x, gy - 6 * u - k * 12 * u, W, t + k * 300, 2);
      var bx = x + W * 0.5 + Math.sin(t / 2200) * 20 * u, by = gy - 30 * u + Math.sin(t / 700) * 3 * u;
      puntos([[bx - 80 * u, by - 18 * u], [bx - 70 * u, by], [bx + 70 * u, by], [bx + 80 * u, by - 18 * u]], { seed: 1100 }); puntos([[bx - 80 * u, by - 18 * u], [bx - 92 * u, by - 32 * u]], { seed: 1101 }); puntos([[bx + 80 * u, by - 18 * u], [bx + 92 * u, by - 32 * u]], { seed: 1102 });
      linea(bx, by, bx, by - 90 * u, { seed: 1103 }); rect(bx - 34 * u, by - 86 * u, 68 * u, 50 * u, { seed: 1104 });
      for (var s = 0; s < 6; s++) circulo(bx - 60 * u + s * 24 * u, by - 10 * u, 6 * u, { g: 0.8, seed: 1110 + s });
    }],
    cafe: [800, function (x, gy, W, r, t, noche) {
      var cx = x + 100 * u; rect(cx, gy - 150 * u, 260 * u, 150 * u); rect(cx + 20 * u, gy - 100 * u, 90 * u, 70 * u); rect(cx + 150 * u, gy - 100 * u, 50 * u, 100 * u);
      for (var i = 0; i < 9; i++) arco(cx + 15 * u + i * 26 * u, gy - 112 * u, 13 * u, 0, Math.PI, { g: 1 });
      linea(cx - 6 * u, gy - 112 * u, cx + 252 * u, gy - 112 * u);
      for (var s = 0; s < 3; s++) { var sx = cx + 30 * u + s * 28 * u; circulo(sx, gy - 34 * u, 8 * u, { g: 0.8 }, 3 * u); linea(sx, gy - 32 * u, sx, gy, { g: 0.8 }); }
      for (var k = 0; k < 3; k++) arco(cx + 70 * u + Math.sin(t / 500 + k) * 3 * u, gy - 60 * u - k * 8 * u, 4 * u, Math.PI, Math.PI * 2, { a: 0.35, seed: 1200 + k });
      farol(cx + 300 * u, gy, 110 * u, true); farol(cx + 420 * u, gy, 110 * u, noche);
    }],
    balcones: [900, function (x, gy, W, r, t, noche) {
      for (var b = 0; b < 2; b++) { var bx = x + (60 + b * 280) * u; rect(bx, gy - 220 * u, 200 * u, 220 * u);
        for (var f = 0; f < 4; f++) for (var c = 0; c < 3; c++) { var wx = bx + 20 * u + c * 60 * u, wy = gy - 200 * u + f * 50 * u; rect(wx, wy, 30 * u, 34 * u, { g: 0.8 }); linea(wx - 6 * u, wy + 34 * u, wx + 36 * u, wy + 34 * u); for (var v = 0; v < 5; v++) linea(wx - 4 * u + v * 9 * u, wy + 34 * u, wx - 4 * u + v * 9 * u, wy + 44 * u, { g: 0.5, a: 0.4 });
          if (noche && hash(f * 7 + c, Math.floor(t / 6000) + b) < 0.35) { ctx.fillStyle = 'rgba(236,234,228,0.18)'; ctx.fillRect(wx + 2 * u, wy + 2 * u, 26 * u, 30 * u); } } }
      for (var p = 0; p < 4; p++) farol(x + (620 + p * 70) * u, gy, 90 * u, noche);
    }],
    lluviasur: [1000, function (x, gy, W, r, t) {
      for (var k = 0; k < 3; k++) ola(x, gy - 4 * u - k * 10 * u, W, t + k * 500, 1.5);
      for (var i = 0; i < 4; i++) { var bx = x + (100 + i * 220) * u; arco(bx, gy - 34 * u, 30 * u, 0, Math.PI, { g: 1 }, 12 * u); linea(bx - 30 * u, gy - 34 * u, bx + 30 * u, gy - 34 * u); }
      // dos bajo un mismo paraguas
      var px = x + W * 0.7; arco(px, gy - 150 * u, 40 * u, Math.PI, Math.PI * 2, {}, 22 * u); linea(px, gy - 150 * u, px, gy - 100 * u);
      [-12, 12].forEach(function (o, i) { circulo(px + o * u, gy - 120 * u, 8 * u, { seed: 1300 + i }); linea(px + o * u, gy - 112 * u, px + o * u, gy - 62 * u, { seed: 1302 + i }); });
      return 'lluvia';
    }],
    fuente: [800, function (x, gy, W, r, t) {
      var cx = x + W * 0.5; arco(cx, gy - 10 * u, 120 * u, 0, Math.PI, {}, 16 * u); linea(cx - 120 * u, gy - 10 * u, cx + 120 * u, gy - 10 * u);
      rect(cx - 14 * u, gy - 90 * u, 28 * u, 80 * u); arco(cx, gy - 90 * u, 50 * u, 0, Math.PI, { g: 1 }, 10 * u);
      for (var k = 0; k < 6; k++) { var ph = (t / 600 + k / 6) % 1; arco(cx + (k < 3 ? -1 : 1) * 10 * u, gy - 110 * u, (10 + ph * 50) * u, k < 3 ? Math.PI * 1.1 : Math.PI * 1.6, k < 3 ? Math.PI * 1.4 : Math.PI * 1.9, { a: 0.5 * (1 - ph), seed: 1400 + k }); }
      for (var j = 0; j < 4; j++) arbolRedondo(x + (40 + j * 50) * u + (j > 1 ? 480 * u : 0), gy, 70 * u);
    }],
    buenosaires: [1000, function (x, gy, W, r) {
      for (var i = 0; i < 8; i++) edificio(x + i * 120 * u + 10 * u, gy, (60 + r() * 40) * u, (60 + r() * 120) * u, r);
      var ox = x + W * 0.55; puntos([[ox - 9 * u, gy], [ox - 4 * u, gy - 250 * u], [ox, gy - 270 * u], [ox + 4 * u, gy - 250 * u], [ox + 9 * u, gy]], { g: 1.4 });
      var cx = x + W * 0.2; rect(cx - 70 * u, gy - 100 * u, 140 * u, 100 * u); arco(cx, gy - 110 * u, 34 * u, Math.PI, Math.PI * 2); rect(cx - 40 * u, gy - 110 * u, 80 * u, 10 * u); linea(cx, gy - 144 * u, cx, gy - 160 * u);
    }],
    santiago: [1000, function (x, gy, W, r) {
      montana(x - 50 * u, gy - 30 * u, W * 0.6, 220 * u, true); montana(x + W * 0.4, gy - 30 * u, W * 0.7, 260 * u, true);
      for (var i = 0; i < 7; i++) edificio(x + i * 130 * u, gy, (50 + r() * 50) * u, (40 + r() * 90) * u, r);
      var tx = x + W * 0.62; puntos([[tx - 22 * u, gy], [tx - 14 * u, gy - 300 * u], [tx, gy - 320 * u], [tx + 14 * u, gy - 300 * u], [tx + 22 * u, gy]]); for (var k = 1; k < 10; k++) linea(tx - 20 * u + k * 0.8 * u, gy - k * 30 * u, tx + 20 * u - k * 0.8 * u, gy - k * 30 * u, { g: 0.5, a: 0.35 });
      arco(x + W * 0.25, gy, 70 * u, Math.PI, Math.PI * 2, { a: 0.5 }, 50 * u); linea(x + W * 0.25, gy - 50 * u, x + W * 0.25, gy - 74 * u);
    }],
    granciudad: [1000, function (x, gy, W, r) {
      for (var i = 0; i < 9; i++) { var h = (80 + r() * 200) * u, w = (50 + r() * 40) * u, bx = x + i * 105 * u; edificio(bx, gy, w, h, r); if (r() < 0.4) linea(bx + w / 2, gy - h, bx + w / 2, gy - h - 40 * u); }
      var sx = x + W * 0.88; puntos([[sx - 12 * u, gy], [sx - 8 * u, gy - 120 * u], [sx + 8 * u, gy - 120 * u], [sx + 12 * u, gy]]); circulo(sx, gy - 130 * u, 9 * u); linea(sx + 8 * u, gy - 132 * u, sx + 20 * u, gy - 170 * u, { g: 1.2 }); arco(sx + 22 * u, gy - 176 * u, 6 * u, Math.PI * 1.2, Math.PI * 2.2, { g: 0.9 });
    }],
    patagonia: [1000, function (x, gy, W, r, t) {
      [0.35, 0.47, 0.58].forEach(function (p, i) { var px = x + W * p; puntos([[px - 30 * u, gy - 60 * u], [px - 14 * u, gy - (240 + i * 20) * u], [px + 6 * u, gy - (250 + i * 20) * u], [px + 30 * u, gy - 60 * u]]); });
      montana(x, gy - 20 * u, W * 0.4, 140 * u, true); montana(x + W * 0.62, gy - 20 * u, W * 0.38, 150 * u, true);
      for (var k = 0; k < 3; k++) ola(x, gy - 30 * u - k * 10 * u, W, t + k * 800, 1);
      for (var g = 0; g < 3; g++) { var gx = x + (120 + g * 90) * u; puntos([[gx, gy - 20 * u], [gx + 30 * u, gy - 22 * u], [gx + 36 * u, gy - 44 * u], [gx + 42 * u, gy - 46 * u]], { g: 1 }); linea(gx + 4 * u, gy - 20 * u, gx + 4 * u, gy); linea(gx + 26 * u, gy - 22 * u, gx + 26 * u, gy); }
    }],
    aurora: [1000, function (x, gy, W, r, t) {
      for (var b = 0; b < 4; b++) { var pts = []; for (var i = 0; i <= W; i += 14 * u) pts.push([x + i, gy - 280 * u - b * 22 * u + Math.sin((i + cam) / (60 * u) + t / 1500 + b) * 22 * u]); lapiz(pts, { a: 0.18 + b * 0.05, g: 2.4, seed: 1500 + b }); }
      var ix = x + W * 0.4; arco(ix, gy, 50 * u, Math.PI, Math.PI * 2); arco(ix, gy, 14 * u, Math.PI, Math.PI * 2, { g: 0.9 }); for (var k = 1; k < 3; k++) arco(ix, gy, 50 * u, Math.PI + k * 0.3, Math.PI * 2 - k * 0.3, { g: 0.5, a: 0.35 }, (50 - k * 14) * u);
      for (var j = 0; j < 6; j++) arbolPino(x + W * 0.6 + j * 50 * u, gy, (40 + r() * 30) * u);
      return 'nieve';
    }],
    faro: [900, function (x, gy, W, r, t) {
      for (var k = 0; k < 3; k++) ola(x, gy - 6 * u - k * 12 * u, W, t + k * 300, 3);
      var fx = x + W * 0.55; puntos([[fx - 60 * u, gy - 30 * u], [fx - 30 * u, gy - 70 * u], [fx + 40 * u, gy - 64 * u], [fx + 70 * u, gy - 30 * u]]);
      puntos([[fx - 18 * u, gy - 66 * u], [fx - 12 * u, gy - 230 * u], [fx + 12 * u, gy - 230 * u], [fx + 18 * u, gy - 66 * u]]); rect(fx - 16 * u, gy - 256 * u, 32 * u, 26 * u); puntos([[fx - 20 * u, gy - 256 * u], [fx, gy - 276 * u], [fx + 20 * u, gy - 256 * u]]);
      for (var s = 0; s < 3; s++) linea(fx - 14 * u, gy - (110 + s * 40) * u, fx + 14 * u, gy - (100 + s * 40) * u, { g: 0.7 });
      var an = t / 1400, lx = fx + Math.cos(an) * 220 * u; linea(fx, gy - 243 * u, lx, gy - 243 * u - Math.sin(an) * 24 * u, { a: 0.25 * Math.abs(Math.cos(an)), g: 3, seed: 1600 });
      if ((t / 4000) % 5 < 0.06) puntos([[fx + 200 * u, gy - 420 * u], [fx + 180 * u, gy - 360 * u], [fx + 196 * u, gy - 356 * u], [fx + 170 * u, gy - 290 * u]], { g: 2, seed: 1601 });
      return 'lluvia';
    }],
    casaembrujada: [900, function (x, gy, W, r, t) {
      var cx = x + W * 0.5; puntos([[cx - 80 * u, gy], [cx - 80 * u, gy - 120 * u], [cx - 10 * u, gy - 190 * u], [cx + 70 * u, gy - 120 * u], [cx + 70 * u, gy]]); rect(cx + 20 * u, gy - 230 * u, 30 * u, 70 * u); puntos([[cx + 14 * u, gy - 230 * u], [cx + 35 * u, gy - 270 * u], [cx + 56 * u, gy - 230 * u]]);
      rect(cx - 50 * u, gy - 100 * u, 26 * u, 30 * u); rect(cx + 20 * u, gy - 100 * u, 26 * u, 30 * u); arco(cx - 10 * u, gy, 18 * u, Math.PI, Math.PI * 2);
      if ((t / 2000) % 3 < 1.4) { ctx.fillStyle = 'rgba(236,234,228,0.22)'; ctx.fillRect(cx + 22 * u, gy - 98 * u, 22 * u, 26 * u); }
      for (var b = 0; b < 4; b++) { var bx = cx - 100 * u + ((t / 25 + b * 90) % 300) * u, by = gy - 260 * u - Math.sin(t / 300 + b) * 20 * u, a = Math.sin(t / 120 + b) * 6 * u; puntos([[bx - 10 * u, by - a], [bx - 4 * u, by], [bx, by - 3 * u], [bx + 4 * u, by], [bx + 10 * u, by - a]], { g: 1, seed: 1700 + b }); }
      puntos([[x + 60 * u, gy], [x + 70 * u, gy - 110 * u], [x + 40 * u, gy - 150 * u]], { g: 1.3 }); puntos([[x + 70 * u, gy - 110 * u], [x + 110 * u, gy - 140 * u]]);
      for (var c = 0; c < 4; c++) { var tx = x + W - 200 * u + c * 40 * u; arco(tx, gy - 30 * u, 12 * u, Math.PI, Math.PI * 2); linea(tx - 12 * u, gy - 30 * u, tx - 12 * u, gy); linea(tx + 12 * u, gy - 30 * u, tx + 12 * u, gy); }
    }],
    autocine: [1000, function (x, gy, W, r, t) {
      var sx = x + 150 * u; rect(sx, gy - 230 * u, 300 * u, 160 * u); linea(sx + 60 * u, gy - 70 * u, sx + 60 * u, gy); linea(sx + 240 * u, gy - 70 * u, sx + 240 * u, gy);
      var esc = Math.floor(t / 2500) % 4; ctx.save(); ctx.beginPath(); ctx.rect(sx + 4 * u, gy - 226 * u, 292 * u, 152 * u); ctx.clip();
      if (esc === 0) { circulo(sx + 150 * u, gy - 150 * u, 40 * u, { a: 0.4, seed: 1800 }); } else if (esc === 1) { puntos([[sx + 40 * u, gy - 90 * u], [sx + 130 * u, gy - 200 * u], [sx + 220 * u, gy - 90 * u]], { a: 0.4, seed: 1801 }); } else if (esc === 2) { for (var h = 0; h < 5; h++) linea(sx + 40 * u, gy - (100 + h * 20) * u, sx + 260 * u, gy - (100 + h * 20) * u, { a: 0.25, seed: 1802 + h }); } else { arco(sx + 150 * u, gy - 120 * u, 50 * u, Math.PI * 0.2, Math.PI * 0.8, { a: 0.4, seed: 1810 }); }
      ctx.restore();
      for (var c = 0; c < 4; c++) { var cx = x + (500 + c * 110) * u; arco(cx, gy - 18 * u, 40 * u, Math.PI, Math.PI * 2, { g: 1 }, 20 * u); circulo(cx - 22 * u, gy - 6 * u, 6 * u, { g: 0.8 }); circulo(cx + 22 * u, gy - 6 * u, 6 * u, { g: 0.8 }); }
    }],
    gigante: [1100, function (x, gy, W, r, t) {
      for (var i = 0; i < 6; i++) edificio(x + i * 160 * u, gy, (60 + r() * 30) * u, (50 + r() * 70) * u, r);
      var gx = x + W * 0.3 + ((t / 80) % (W * 0.4)), paso = Math.sin(t / 600) * 18 * u, gyT = gy - 140 * u;
      rect(gx - 30 * u, gyT - 260 * u, 60 * u, 90 * u, { seed: 1900 }); rect(gx - 20 * u, gyT - 300 * u, 40 * u, 36 * u, { seed: 1901 }); linea(gx - 10 * u, gyT - 284 * u, gx + 10 * u, gyT - 284 * u, { g: 2, seed: 1902 }); linea(gx, gyT - 300 * u, gx, gyT - 320 * u, { seed: 1903 }); punto(gx, gyT - 322 * u, 2.4, 0.4 + 0.4 * Math.sin(t / 300));
      puntos([[gx - 30 * u, gyT - 250 * u], [gx - 54 * u, gyT - 200 * u + paso], [gx - 50 * u, gyT - 160 * u + paso]], { seed: 1904 }); puntos([[gx + 30 * u, gyT - 250 * u], [gx + 54 * u, gyT - 200 * u - paso], [gx + 50 * u, gyT - 160 * u - paso]], { seed: 1905 });
      puntos([[gx - 14 * u, gyT - 170 * u], [gx - 18 * u + paso, gyT - 80 * u], [gx - 20 * u + paso, gyT]], { seed: 1906 }); puntos([[gx + 14 * u, gyT - 170 * u], [gx + 18 * u - paso, gyT - 80 * u], [gx + 20 * u - paso, gyT]], { seed: 1907 });
    }],
    selva: [1000, function (x, gy, W, r, t) {
      var cx = x + W * 0.45; for (var i = 0; i < 5; i++) { var w = (220 - i * 36) * u; rect(cx - w / 2, gy - (i + 1) * 34 * u, w, 34 * u, { g: 1 }); }
      rect(cx - 20 * u, gy - 200 * u, 40 * u, 30 * u); linea(cx - 6 * u, gy, cx - 6 * u, gy - 170 * u, { g: 0.6, a: 0.4 }); linea(cx + 6 * u, gy, cx + 6 * u, gy - 170 * u, { g: 0.6, a: 0.4 });
      for (var p = 0; p < 6; p++) { var px = x + (40 + p * 170) * u + (p > 2 ? 120 * u : 0); if (Math.abs(px - cx) < 140 * u) continue; puntos([[px, gy], [px + 6 * u, gy - 70 * u], [px + 4 * u, gy - 130 * u]], { g: 1.3 }); for (var h = 0; h < 5; h++) arco(px + 4 * u + Math.cos(h * 1.3) * 30 * u, gy - 130 * u, 30 * u, Math.PI * (1 + h * 0.2), Math.PI * (1.3 + h * 0.2), { g: 0.9 }); }
      for (var b = 0; b < 3; b++) { var bx = x + ((t / 20 + b * 200) % W), by = gy - 260 * u - b * 20 * u, a = Math.sin(t / 150 + b) * 5 * u; puntos([[bx - 8 * u, by - a], [bx, by], [bx + 8 * u, by - a]], { seed: 2000 + b }); }
    }],
    cascada: [900, function (x, gy, W, r, t) {
      var cx = x + W * 0.5; puntos([[x, gy], [x + 30 * u, gy - 220 * u], [cx - 30 * u, gy - 230 * u]]); puntos([[cx + 30 * u, gy - 220 * u], [x + W - 60 * u, gy - 200 * u], [x + W, gy]]);
      for (var k = 0; k < 8; k++) { var ph = (t / 400 + k / 8) % 1; linea(cx - 24 * u + k * 6 * u, gy - 225 * u + ph * 200 * u, cx - 24 * u + k * 6 * u, gy - 205 * u + ph * 200 * u, { a: 0.45, seed: 2100 + k }); }
      for (var s = 0; s < 5; s++) circulo(cx - 30 * u + s * 15 * u, gy - 10 * u, (6 + Math.sin(t / 300 + s) * 3) * u, { a: 0.3, seed: 2110 + s });
      arbolPino(x + 60 * u, gy - 200 * u, 40 * u); arbolPino(x + W - 110 * u, gy - 190 * u, 46 * u);
    }],
    molinos: [1000, function (x, gy, W, r, t) {
      for (var i = 0; i < 3; i++) { var mx = x + (150 + i * 300) * u, an = t / 1400 + i; puntos([[mx - 24 * u, gy], [mx - 14 * u, gy - 130 * u], [mx + 14 * u, gy - 130 * u], [mx + 24 * u, gy]]); puntos([[mx - 16 * u, gy - 130 * u], [mx, gy - 150 * u], [mx + 16 * u, gy - 130 * u]]);
        for (var a = 0; a < 4; a++) { var ang = an + a * Math.PI / 2, ex = mx + Math.cos(ang) * 90 * u, ey = gy - 140 * u + Math.sin(ang) * 90 * u; linea(mx, gy - 140 * u, ex, ey, { seed: 2200 + i * 4 + a }); linea(ex, ey, mx + Math.cos(ang + 0.18) * 80 * u, gy - 140 * u + Math.sin(ang + 0.18) * 80 * u, { g: 0.8, seed: 2220 + i * 4 + a }); } }
      for (var f = 0; f < 12; f++) { var fx = x + f * W / 12; linea(fx, gy, fx, gy - 16 * u, { g: 0.7 }); circulo(fx, gy - 19 * u, 3 * u, { g: 0.7 }); }
    }],
    feria: [1000, function (x, gy, W, r, t) {
      var cx = x + W * 0.4, cy = gy - 150 * u, R = 120 * u, an = t / 5000; circulo(cx, cy, R, { seed: 2300 }); circulo(cx, cy, 10 * u, { seed: 2301 });
      for (var i = 0; i < 10; i++) { var a = an + i * Math.PI / 5, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R; linea(cx, cy, px, py, { g: 0.6, a: 0.45, seed: 2310 + i }); arco(px, py + 10 * u, 10 * u, 0, Math.PI, { g: 0.9, seed: 2330 + i }); }
      linea(cx, cy, cx - 70 * u, gy); linea(cx, cy, cx + 70 * u, gy);
      var tx = x + W * 0.8; puntos([[tx - 60 * u, gy - 60 * u], [tx, gy - 120 * u], [tx + 60 * u, gy - 60 * u]]); rect(tx - 56 * u, gy - 60 * u, 112 * u, 60 * u); for (var s = 0; s < 4; s++) linea(tx - 56 * u + s * 37 * u, gy - 60 * u, tx, gy - 120 * u, { g: 0.5, a: 0.4 });
    }],
    tren: [1100, function (x, gy, W, r, t) {
      for (var i = 0; i < 4; i++) montana(x + i * 250 * u, gy - 30 * u, 320 * u, (90 + r() * 60) * u, false);
      var tx = x + W - ((t / 12) % (W + 600 * u)), ty = gy - 40 * u;
      for (var c = 0; c < 4; c++) { var cx = tx + c * 120 * u; rect(cx, ty - 50 * u, 110 * u, 44 * u, { seed: 2400 + c }); for (var v = 0; v < 4; v++) rect(cx + 10 * u + v * 25 * u, ty - 42 * u, 16 * u, 14 * u, { g: 0.6, seed: 2410 + c * 4 + v }); circulo(cx + 20 * u, ty - 2 * u, 8 * u, { seed: 2430 + c }); circulo(cx + 90 * u, ty - 2 * u, 8 * u, { seed: 2440 + c }); }
      linea(x, ty + 6 * u, x + W, ty + 6 * u, { a: 0.4 });
      for (var k = 0; k < 4; k++) circulo(tx + 20 * u - k * 4 * u, ty - 70 * u - k * 16 * u, (6 + k * 4) * u, { a: 0.3, seed: 2450 + k });
    }],
    estrellas: [900, function (x, gy, W, r, t) {
      var figs = [[[0, 0], [40, -30], [80, -20], [120, -60], [150, -40]], [[0, 0], [30, 30], [70, 10], [100, 40]], [[0, 0], [20, -50], [60, -70], [90, -40], [60, -10], [20, -50]]];
      figs.forEach(function (f, i) { var ox = x + (100 + i * 260) * u, oy = gy - (330 - i * 30) * u; var pts = f.map(function (p) { return [ox + p[0] * u, oy + p[1] * u]; }); lapiz(pts, { a: 0.3, g: 0.8 }); pts.forEach(function (p, j) { punto(p[0], p[1], 2, 0.5 + 0.4 * Math.sin(t / 500 + j + i)); }); });
      puntos([[x, gy - 20 * u], [x + W * 0.4, gy - 40 * u], [x + W, gy - 24 * u]], { a: 0.4 });
      var px = x + W * 0.6; circulo(px, gy - 56 * u, 8 * u); linea(px, gy - 48 * u, px, gy - 20 * u); linea(px, gy - 40 * u, px - 10 * u, gy - 54 * u); linea(px, gy - 40 * u, px + 12 * u, gy - 56 * u);
      return 'noche';
    }],
    roca: [900, function (x, gy, W, r, t) {
      var cx = x + W * 0.5; puntos([[cx - 90 * u, gy], [cx - 70 * u, gy - 110 * u], [cx - 10 * u, gy - 150 * u], [cx + 60 * u, gy - 120 * u], [cx + 90 * u, gy]], { g: 1.4 });
      for (var k = 0; k < 6; k++) { var ph = (t / 500 + k / 6) % 1; arco(cx + 50 * u, gy - 70 * u, (10 + ph * 50) * u, Math.PI * 1.7, Math.PI * 2.2, { a: 0.5 * (1 - ph), seed: 2500 + k }); }
      arco(cx + 110 * u, gy, 50 * u, Math.PI, Math.PI * 2, { a: 0.4 }, 8 * u);
      for (var d = 0; d < 3; d++) arco(x + (100 + d * 300) * u, gy, (120 + d * 20) * u, Math.PI * 1.15, Math.PI * 1.85, { a: 0.35 }, 30 * u);
    }],
    futuro: [1000, function (x, gy, W, r, t) {
      for (var i = 0; i < 5; i++) { var cx = x + (80 + i * 190) * u, rr = (40 + r() * 50) * u; arco(cx, gy, rr, Math.PI, Math.PI * 2); linea(cx, gy - rr, cx, gy - rr - (40 + r() * 80) * u); circulo(cx, gy - rr - 50 * u, 10 * u, { g: 0.9 }); }
      for (var k = 0; k < 3; k++) { var fx = x + ((t / (10 + k * 4) + k * 300) % W), fy = gy - (200 + k * 40) * u; arco(fx, fy, 22 * u, 0, Math.PI * 2, { seed: 2600 + k }, 7 * u); arco(fx, fy - 4 * u, 9 * u, Math.PI, Math.PI * 2, { seed: 2610 + k }, 8 * u); }
      linea(x, gy - 100 * u, x + W, gy - 120 * u, { a: 0.3 });
    }],
    puente: [1100, function (x, gy, W, r, t) {
      var p1 = x + W * 0.2, p2 = x + W * 0.8; [p1, p2].forEach(function (px, i) { rect(px - 10 * u, gy - 220 * u, 20 * u, 220 * u, { seed: 2700 + i }); linea(px - 10 * u, gy - 150 * u, px + 10 * u, gy - 150 * u); });
      var cab = []; for (var i = 0; i <= 20; i++) { var q = i / 20; cab.push([p1 + (p2 - p1) * q, gy - 210 * u + Math.sin(q * Math.PI) * 170 * u]); } lapiz(cab, { seed: 2710 });
      for (var s = 1; s < 20; s++) linea(cab[s][0], cab[s][1], cab[s][0], gy - 12 * u, { g: 0.5, a: 0.35, seed: 2720 + s });
      puntos([[x, gy - 12 * u], [x + W, gy - 12 * u]], { a: 0.5 }); for (var k = 0; k < 2; k++) ola(x, gy + 0 * u + k * 8 * u, W, t + k * 400, 1.5);
    }],
  };

  var ORDEN = Object.keys(LUGARES);
  var CAMINO = 90; // separación entre lugares, en unidades

  // Orden de los lugares por vuelta: cada vuelta se mezcla distinto
  var cacheVuelta = {};
  function ordenVuelta(v) {
    if (cacheVuelta[v]) return cacheVuelta[v];
    var r = azar(v * 7919 + 17), o = ORDEN.slice();
    for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var tmp = o[i]; o[i] = o[j]; o[j] = tmp; }
    var largo = 0, tramos = o.map(function (n) { var t = { nombre: n, ini: largo }; largo += LUGARES[n][0] + CAMINO; return t; });
    cacheVuelta[v] = { tramos: tramos, largo: largo };
    return cacheVuelta[v];
  }
  var LARGO_VUELTA = ordenVuelta(0).largo; // igual en todas las vueltas

  // ── Estado ─────────────────────────────────────────────────────
  var c, w, h, dpr, raf = null, quieto = false, km = 0, ultimo = 0, opciones = {}, guardadoEn = 0, gy;
  var VELOCIDAD = 30; // unidades por segundo
  var estrellasCielo = [], nubesCielo = [];

  function cielo(t, noche) {
    if (noche) {
      estrellasCielo.forEach(function (e) { punto(e.x * w, e.y * h, 0.9, quieto ? 0.5 : 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(t / 900 * e.s + e.f))); });
      var lx = w * 0.84, ly = h * 0.12, lr = 15 * u;
      arco(lx, ly, lr, Math.PI * 0.35, Math.PI * 1.65, { seed: 3000, g: 1.3 }); arco(lx + 7 * u, ly, lr * 0.82, Math.PI * 1.55, Math.PI * 0.45, { seed: 3001, g: 1 });
    } else {
      var sx = w * 0.84, sy = h * 0.12; circulo(sx, sy, 13 * u, { seed: 3002, g: 1.3 });
      for (var i = 0; i < 8; i++) { var an = i / 8 * Math.PI * 2 + (quieto ? 0 : t / 20000); linea(sx + Math.cos(an) * 19 * u, sy + Math.sin(an) * 19 * u, sx + Math.cos(an) * 26 * u, sy + Math.sin(an) * 26 * u, { seed: 3010 + i, g: 1 }); }
    }
    nubesCielo.forEach(function (n, i) { var x = ((n.x * w - (km * u * 0.08) - t * 0.004 * u) % (w + 160 * u) + w + 160 * u) % (w + 160 * u) - 80 * u; nube(x, n.y * h, n.s * u); });
  }

  // Visitantes del cielo: cada tramo del camino trae uno distinto (o ninguno)
  function visitantes(t) {
    var tramo = 520, i0 = Math.floor((km - (w * 0.3) / u) / tramo) - 1, i1 = Math.ceil((km + (w * 0.7) / u) / tramo) + 1;
    for (var i = i0; i <= i1; i++) {
      var tipo = Math.floor(hash(i, 501) * 9); if (tipo > 5) continue;
      var x = (i * tramo + hash(i, 502) * 300 - km * 0.6) * u + w * 0.3, y = h * (0.1 + hash(i, 503) * 0.22), s = u, sd = 8000 + (i % 50) * 10;
      if (x < -120 * u || x > w + 120 * u) continue;
      if (tipo === 0) { // globo
        circulo(x, y, 18 * s, { seed: sd }); linea(x - 14 * s, y + 12 * s, x - 6 * s, y + 30 * s, { seed: sd + 1 }); linea(x + 14 * s, y + 12 * s, x + 6 * s, y + 30 * s, { seed: sd + 2 }); rect(x - 6 * s, y + 30 * s, 12 * s, 8 * s, { seed: sd + 3 });
      } else if (tipo === 1) { // avioncito con su estela
        var ax = x + ((t / 15) % 400) * s; puntos([[ax - 16 * s, y], [ax + 14 * s, y], [ax + 18 * s, y - 3 * s]], { seed: sd }); linea(ax - 2 * s, y, ax - 8 * s, y + 8 * s, { seed: sd + 1 }); linea(ax - 2 * s, y, ax - 8 * s, y - 7 * s, { seed: sd + 2 }); linea(ax - 30 * s, y + 1 * s, ax - 120 * s, y + 2 * s, { a: 0.2, g: 0.8, seed: sd + 3 });
      } else if (tipo === 2) { // bandada
        for (var b = 0; b < 5; b++) { var bx = x + b * 16 * s + ((t / 40) % 200) * s, by = y + Math.abs(b - 2) * 8 * s, a = Math.sin(t / 160 + b) * 4 * s; puntos([[bx - 7 * s, by - a], [bx, by], [bx + 7 * s, by - a]], { g: 0.9, seed: sd + b }); }
      } else if (tipo === 3) { // volantín
        var vx = x + Math.sin(t / 900) * 10 * s, vy = y + Math.cos(t / 1100) * 6 * s; puntos([[vx, vy - 16 * s], [vx + 12 * s, vy], [vx, vy + 18 * s], [vx - 12 * s, vy]], { cerrado: true, seed: sd }); var cola = []; for (var k = 0; k < 8; k++) cola.push([vx + Math.sin(t / 300 + k) * 5 * s, vy + 18 * s + k * 7 * s]); lapiz(cola, { g: 0.7, a: 0.5, seed: sd + 1 });
      } else if (tipo === 4) { // estrella fugaz o cometa
        var p = (t / 2500 + i) % 3; if (p < 1) linea(x + p * 120 * s, y + p * 40 * s, x + p * 120 * s - 40 * s, y + p * 40 * s - 14 * s, { a: 0.5 * (1 - p), seed: sd });
      } else { // dragón chiquito lejano
        var dx = x + ((t / 20) % 300) * s, ala = Math.sin(t / 200) * 8 * s; lapiz([[dx - 18 * s, y + 2 * s], [dx, y], [dx + 12 * s, y - 4 * s]], { seed: sd }); puntos([[dx - 4 * s, y], [dx - 8 * s, y - 12 * s - ala], [dx + 6 * s, y - 8 * s - ala * 0.6], [dx + 2 * s, y]], { seed: sd + 1 });
      }
    }
  }

  function clima(tipo, t) {
    if (quieto) return;
    if (tipo === 'lluvia') {
      for (var i = 0; i < 70; i++) { var x = (hash(i, 1) * w + t * 0.05 * u) % w, y = (hash(i, 2) * gy + t * (0.35 + hash(i, 3) * 0.2) * u) % gy; linea(x, y, x - 2 * u, y + 10 * u, { a: 0.28, g: 0.8, t: 0.2, seed: 4000 + i }); }
    } else if (tipo === 'nieve') {
      for (var j = 0; j < 60; j++) { var nx = (hash(j, 5) * w + Math.sin(t / 900 + j) * 10 * u) % w, ny = (hash(j, 6) * gy + t * (0.04 + hash(j, 7) * 0.04) * u) % gy; punto(nx, ny, 1.3, 0.55); }
    }
  }

  function auto(t) {
    var cx = w * 0.3, rueda = 9 * u, by = gy - rueda - (quieto ? 0 : Math.abs(Math.sin(t / 160)) * 1.2 * u);
    var s = u;
    // carrocería: un autito clásico redondito
    lapiz([[cx - 38 * s, by], [cx - 40 * s, by - 12 * s], [cx - 30 * s, by - 16 * s], [cx - 20 * s, by - 32 * s], [cx + 12 * s, by - 33 * s], [cx + 22 * s, by - 17 * s], [cx + 38 * s, by - 14 * s], [cx + 40 * s, by - 3 * s], [cx + 36 * s, by]], { seed: 5000, g: 1.5, a: 0.95 });
    lapiz([[cx - 17 * s, by - 17 * s], [cx - 13 * s, by - 28 * s], [cx - 2 * s, by - 28 * s], [cx - 2 * s, by - 17 * s]], { seed: 5001, g: 1, a: 0.85, cerrado: true });
    lapiz([[cx + 3 * s, by - 17 * s], [cx + 3 * s, by - 28 * s], [cx + 10 * s, by - 28 * s], [cx + 17 * s, by - 17 * s]], { seed: 5002, g: 1, a: 0.85, cerrado: true });
    linea(cx - 26 * s, by, cx + 20 * s, by, { seed: 5003, g: 1, a: 0.8 });
    punto(cx + 37 * s, by - 9 * s, 1.8, 0.9);
    [cx - 24 * s, cx + 24 * s].forEach(function (rx, i) {
      circulo(rx, by, rueda, { seed: 5010 + i, g: 1.4, a: 0.95 });
      var an = quieto ? 0 : -t / 120;
      for (var k = 0; k < 3; k++) { var a = an + k * 2.094; linea(rx, by, rx + Math.cos(a) * rueda * 0.75, by + Math.sin(a) * rueda * 0.75, { seed: 5020 + i * 3 + k, g: 0.7, a: 0.7, t: 0.2 }); }
    });
    if (!quieto) for (var p = 0; p < 3; p++) { var ph = ((t / 700) + p / 3) % 1; circulo(cx - 44 * s - ph * 30 * s, by - 4 * s - ph * 10 * s, (2 + ph * 6) * s, { seed: 5030 + p, a: 0.35 * (1 - ph), g: 0.8 }); }
  }

  // Lomas lejanas que avanzan más lento, y cosas chicas a la orilla del camino
  function fondo() {
    var pts = [], par = km * u * 0.35;
    for (var x = -20 * u; x <= w + 20 * u; x += 16 * u) {
      var wx = (x + par) / (140 * u);
      pts.push([x, gy - (26 + ruido(808, wx) * 46 + ruido(809, wx * 2.3) * 14) * u]);
    }
    lapiz(pts, { a: 0.22, g: 1, t: 0.6, seed: 7000 + Math.floor(par / (16 * u)) % 3 });
  }
  function orilla() {
    var paso = 230, desde = Math.floor((km - (w * 0.3) / u) / paso) - 1, hasta = Math.ceil((km + (w * 0.7) / u) / paso) + 1;
    for (var i = desde; i <= hasta; i++) {
      var tipo = Math.floor(hash(i, 77) * 7), x = (i * paso + hash(i, 78) * 120 - km) * u + w * 0.3, y = gy;
      if (tipo === 0) { linea(x, y, x, y - 26 * u, { a: 0.5 }); linea(x - 6 * u, y - 18 * u, x + 6 * u, y - 18 * u, { a: 0.5, g: 0.8 }); }
      else if (tipo === 1) arco(x, y, 12 * u, Math.PI, Math.PI * 2, { a: 0.45 }, 8 * u);
      else if (tipo === 2) { for (var k = 0; k < 4; k++) linea(x + k * 10 * u, y, x + k * 10 * u, y - 14 * u, { a: 0.4, g: 0.8 }); linea(x - 3 * u, y - 10 * u, x + 33 * u, y - 10 * u, { a: 0.4, g: 0.8 }); }
      else if (tipo === 3) arbolPino(x, y, (28 + hash(i, 79) * 24) * u);
      else if (tipo === 4) { for (var g = 0; g < 4; g++) linea(x + g * 4 * u, y, x + g * 4 * u + (g - 1.5) * 3 * u, y - (8 + g % 2 * 5) * u, { a: 0.4, g: 0.7, t: 0.3 }); }
      else if (tipo === 5) { linea(x, y, x, y - 34 * u, { a: 0.45 }); rect(x - 10 * u, y - 44 * u, 20 * u, 12 * u, { a: 0.45, g: 0.8 }); }
    }
  }

  function camino(t) {
    lapiz([[0, gy], [w, gy]], { seed: 6000, a: 0.8, g: 1.3 });
    var paso = 46 * u, off = (km * u) % paso;
    for (var x = -off; x < w; x += paso) linea(x, gy + 12 * u, x + 20 * u, gy + 12 * u, { seed: 6100 + Math.floor((x + km * u) / paso), a: 0.35, g: 0.9, t: 0.4 });
  }

  function cuadro(ms) {
    if (!c) return;
    var dt = ultimo ? Math.min(100, ms - ultimo) : 0; ultimo = ms;
    if (!quieto) km += VELOCIDAD * dt / 1000;
    hervor = quieto ? 0 : Math.floor(ms / 260) % 3;
    cam = km * u;
    var hr = new Date().getHours(), noche = hr >= 20 || hr < 7;
    ctx.clearRect(0, 0, w, h);
    cielo(ms, noche);
    visitantes(ms);
    fondo();

    // lugares visibles
    var climaActual = null, izq = km - (w * 0.3) / u, der = km + (w * 0.7) / u;
    var v0 = Math.floor(izq / LARGO_VUELTA), v1 = Math.floor(der / LARGO_VUELTA);
    for (var v = v0; v <= v1; v++) {
      var vuelta = ordenVuelta(v), base = v * LARGO_VUELTA;
      vuelta.tramos.forEach(function (tr, idx) {
        var ancho = LUGARES[tr.nombre][0], ini = base + tr.ini;
        if (ini > der || ini + ancho < izq) return;
        var sx = (ini - km) * u + w * 0.3;
        var r = azar(v * 1000 + idx + 1);
        var cl = LUGARES[tr.nombre][1](sx, gy, ancho * u, r, ms, noche);
        if (cl && ini - 100 < km && ini + ancho + 100 > km) climaActual = cl;
      });
    }
    clima(climaActual, ms);
    orilla();
    camino(ms);
    auto(ms);

    if (ms - guardadoEn > 5000) { guardadoEn = ms; try { localStorage.setItem('libreta:viaje', String(Math.floor(km))); } catch (e) {} }
    if (!quieto) raf = requestAnimationFrame(cuadro);
  }

  function preparar() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = c.clientWidth; h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    u = Math.max(0.7, Math.min(h / 844, w / 390) * 0.9);
    gy = h * 0.82;
    var r = azar(31337);
    estrellasCielo = []; for (var i = 0; i < 60; i++) estrellasCielo.push({ x: r(), y: r() * 0.42, f: r() * 6.28, s: 0.6 + r() * 0.9 });
    nubesCielo = []; for (var k = 0; k < 3; k++) nubesCielo.push({ x: r(), y: 0.12 + r() * 0.14, s: 14 + r() * 8 });
  }

  window.viaje = {
    iniciar: function (canvas, op) {
      c = canvas; ctx = c.getContext && c.getContext('2d');
      if (!ctx) return;
      opciones = op || {};
      quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      preparar();
      var local = 0;
      try { local = Number(localStorage.getItem('libreta:viaje') || 0); } catch (e) {}
      km = Math.max(km, local);
      if (opciones.cargar) opciones.cargar().then(function (remoto) { if (remoto > km) km = remoto; if (quieto) cuadro(performance.now()); }).catch(function () {});
      ultimo = 0; guardadoEn = performance.now();
      cancelAnimationFrame(raf);
      cuadro(performance.now());
    },
    detener: function () {
      cancelAnimationFrame(raf); raf = null;
      try { localStorage.setItem('libreta:viaje', String(Math.floor(km))); } catch (e) {}
      if (opciones.guardar) opciones.guardar(km, true);
    },
    _lugares: ORDEN, _largo: LARGO_VUELTA,
  };
})();
