const W = 460;
const H = 330;

function ellipse(ctx, x, y, rx, ry, color, outline) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
}

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function metal(ctx, x, width) {
  const gradient = ctx.createLinearGradient(x, 0, x + width, 0);
  for (const [offset, color] of [[0, '#1f3047'], [.08, '#9faebe'], [.19, '#d6dfe4'],
    [.34, '#607286'], [.54, '#293b52'], [.77, '#abbcca'], [.91, '#455b73'], [1, '#1b293a']]) {
    gradient.addColorStop(offset, color);
  }
  return gradient;
}

function particles(ctx, colors, time, x, y, width, height) {
  const bounce = value => 1 - Math.abs(1 - ((value % 2 + 2) % 2));
  colors.forEach((color, index) => {
    const seed = (index + 1) * 47.392;
    const px = x + bounce(seed + time * (.14 + (index % 5) * .035)) * width;
    const py = y + bounce(seed * 1.631 + time * (.22 - (index % 7) * .064)) * height;
    const radius = 2 + (index % 4) * .38;
    ellipse(ctx, px, py, radius * 2.8, radius * 2.8, color + '22');
    ellipse(ctx, px, py, radius, radius, color);
    ellipse(ctx, px - .55, py - .5, .85, .85, '#ffffffc4');
  });
}

function drawPiston(ctx, { fill, colors, time, widthScale }) {
  const rx = 66 + 37 * widthScale;
  const cx = 225;
  const left = cx - rx;
  const top = 80;
  const bottom = 269;
  const level = bottom - fill * 165;
  const accent = '#5de7f4';
  const glass = ctx.createLinearGradient(left, 0, cx + rx, 0);
  glass.addColorStop(0, '#69dfff46');
  glass.addColorStop(.1, '#c1e8ff12');
  glass.addColorStop(.28, '#08141f40');
  glass.addColorStop(.83, '#89eaff12');
  glass.addColorStop(1, '#6fe7ff42');

  ellipse(ctx, cx, 289, rx * 1.25, 21, '#03101eaa');
  ctx.fillStyle = metal(ctx, left - 9, rx * 2 + 18);
  ctx.fillRect(left - 9, 271, rx * 2 + 18, 12);
  ellipse(ctx, cx, 282, rx + 9, 17, metal(ctx, left - 9, rx * 2 + 18), '#536a82');
  ellipse(ctx, cx, 269, rx + 9, 18, '#405b73', '#a2b6c9');
  ellipse(ctx, cx, top, rx, 20, '#152037', '#6c879e');
  ctx.fillStyle = glass;
  ctx.fillRect(left, top, rx * 2, bottom - top);
  ellipse(ctx, cx, bottom, rx, 16, '#16465e99', '#73c8df');
  ctx.fillStyle = '#44c8f012';
  ctx.fillRect(left, level, rx * 2, bottom - level);
  particles(ctx, colors, time, left + 13, level + 13, rx * 2 - 26, Math.max(2, bottom - level - 20));

  ctx.fillStyle = metal(ctx, left + 3, rx * 2 - 6);
  ctx.fillRect(left + 3, level - 13, rx * 2 - 6, 14);
  ellipse(ctx, cx, level, rx - 3, 15, metal(ctx, left, rx * 2), '#627b92');
  ellipse(ctx, cx, level - 14, rx - 3, 15, '#677e90', '#b0c6d4');
  const rodTop = Math.max(17, Math.min(top - 25, level - 113));
  ctx.fillStyle = metal(ctx, cx - 11, 22);
  ctx.fillRect(cx - 11, rodTop, 22, level - 13 - rodTop);
  ellipse(ctx, cx, rodTop, 11, 4, '#9aafbf', '#d6e3eb');
  ellipse(ctx, cx, top, rx + 2, 20, null, '#a4cce5');
  ctx.strokeStyle = '#96d9efb8';
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.moveTo(cx + rx, top);
  ctx.lineTo(cx + rx, bottom);
  ctx.stroke();

  const ruler = cx + rx + 27;
  ctx.strokeStyle = '#4a8192';
  ctx.beginPath();
  ctx.moveTo(ruler, top);
  ctx.lineTo(ruler, bottom);
  for (let y = bottom; y >= top; y -= 9) {
    ctx.moveTo(ruler, y);
    ctx.lineTo(ruler + ((bottom - y) % 45 === 0 ? 13 : 6), y);
  }
  ctx.stroke();
  polygon(ctx, [[ruler - 2, level], [ruler + 8, level - 5], [ruler + 8, level + 5]], accent);
}

function drawVessel(ctx, { scale, colors, time }) {
  ctx.save();
  ctx.translate(W / 2, H / 2 + 10);
  ctx.scale(scale, scale);
  ctx.translate(-W / 2, -H / 2);
  const x = 101;
  const y = 102;
  const w = 221;
  const h = 162;
  const dx = 48;
  const dy = -34;
  ellipse(ctx, 236, 276, 151, 25, '#231940a0');
  polygon(ctx, [[x, y], [x + dx, y + dy], [x + w + dx, y + dy], [x + w, y]], '#3e325f', '#aa8cf1');
  polygon(ctx, [[x + w, y], [x + w + dx, y + dy], [x + w + dx, y + h + dy], [x + w, y + h]], '#29203f', '#a88ae4');
  const front = ctx.createLinearGradient(x, y, x + w, y + h);
  front.addColorStop(0, '#493667');
  front.addColorStop(.6, '#16172d');
  front.addColorStop(1, '#30244f');
  ctx.fillStyle = front;
  ctx.fillRect(x, y, w, h);
  polygon(ctx, [[x, y + h], [x + dx, y + h + dy], [x + w, y + h + dy], [x + w, y + h]], '#8b62cc26', '#9c7ad16b');
  particles(ctx, colors, time, x + 15, y + 17, w - 30, h - 34);
  ctx.strokeStyle = '#7d60af';
  ctx.lineWidth = 8;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = '#d7beff';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ellipse(ctx, cx, cy, 6, 6, '#211932', '#cab0f5');
    ctx.fillStyle = '#be9cf0';
    ctx.fillRect(cx - 2, cy, 4, 1);
  }
  ctx.restore();
}

export function drawApparatus(ctx, kind, { fill = .58, scale = 1, widthScale = .6, colors, time = 0 }) {
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 1;
  const halo = ctx.createRadialGradient(230, 185, 12, 230, 185, 175);
  halo.addColorStop(0, kind === 'piston' ? '#24536688' : '#55419180');
  halo.addColorStop(1, '#080d1700');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  for (const [rx, ry] of [[142, 30], [163, 40], [188, 51]]) {
    ellipse(ctx, 230, 274, rx, ry, null, kind === 'piston' ? '#42cfff27' : '#ac75ff29');
  }
  const options = { fill, scale, widthScale, colors, time };
  if (kind === 'piston') drawPiston(ctx, options);
  else drawVessel(ctx, options);
}
