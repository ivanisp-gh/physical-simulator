import { processInfo, quantities, scientific } from './transitions-physics.js';

export const initialView = { yaw: -.57, pitch: .52 };

function domain(nodes, key) {
  const values = nodes.map(node => node[key]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max((high - low) * .1, high * .05, Number.MIN_VALUE);
  return [Math.max(0, low - pad), Math.min(Number.MAX_VALUE, high + pad)];
}

function line(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}

function dot(ctx, [x, y], radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function chart2d(ctx, width, height, domains, xKey, yKey) {
  const left = 73;
  const right = width - 18;
  const top = 31;
  const bottom = height - 38;
  const [x0, x1] = domains[xKey];
  const [y0, y1] = domains[yKey];
  const x = value => left + (value - x0) / (x1 - x0) * (right - left);
  const y = value => bottom - (value - y0) / (y1 - y0) * (bottom - top);
  const ticks = width > 540 ? 5 : 3;
  ctx.font = '11px ui-monospace, monospace';
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#283b51';
  ctx.fillStyle = '#a6b5c9';
  for (let i = 0; i <= ticks; i++) {
    const vx = x0 + (x1 - x0) * i / ticks;
    const vy = y0 + (y1 - y0) * i / ticks;
    line(ctx, [[x(vx), top], [x(vx), bottom]]);
    line(ctx, [[left, y(vy)], [right, y(vy)]]);
    ctx.textAlign = 'center';
    ctx.fillText(scientific(vx), x(vx), bottom + 15);
    ctx.textAlign = 'right';
    ctx.fillText(scientific(vy), left - 7, y(vy) + 4);
  }
  ctx.textAlign = 'left';
  ctx.fillText(`${quantities[yKey].symbol}, ${quantities[yKey].unit}`, left, 16);
  ctx.textAlign = 'right';
  ctx.fillText(`${quantities[xKey].symbol}, ${quantities[xKey].unit}`, right, height - 5);
  return state => [x(state[xKey]), y(state[yKey])];
}

function chart3d(ctx, width, height, domains, { yaw, pitch }, thumbnail) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const tilt = Math.sin(pitch);
  const vertical = Math.cos(pitch);
  const scale = Math.min(width * .56, height * .53);
  function project(p, v, t) {
    const x = p - .5;
    const y = v - .5;
    const z = t - .5;
    return [
      width * .5 + (x * c - y * s) * scale,
      height * .47 + ((x * s + y * c) * tilt - z * vertical) * scale,
    ];
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#304457';
  for (let i = 0; i <= 4; i++) {
    line(ctx, [project(i / 4, 0, 0), project(i / 4, 1, 0)]);
    line(ctx, [project(0, i / 4, 0), project(1, i / 4, 0)]);
  }
  const axes = [
    { key: 'p', c: [1, 0, 0], label: [1.12, 0, 0], color: '#78eaff' },
    { key: 'v', c: [0, 1, 0], label: [0, 1.12, 0], color: '#c4a4ff' },
    { key: 't', c: [0, 0, 1], label: [0, 0, 1.12], color: '#ffd69a' },
  ];
  ctx.font = '12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (const axis of axes) {
    ctx.strokeStyle = axis.color;
    ctx.fillStyle = axis.color;
    line(ctx, [project(0, 0, 0), project(...axis.c)]);
    const [x, y] = project(...axis.label);
    const { symbol, unit } = quantities[axis.key];
    ctx.fillText(thumbnail ? symbol : `${symbol}, ${unit}`, x, y + 3);
    if (!thumbnail) {
      const [low, high] = domains[axis.key];
      ctx.font = '10px ui-monospace, monospace';
      const [lx, ly] = project(...axis.c.map(n => n * .15));
      const [hx, hy] = project(...axis.c.map(n => n * .86));
      ctx.fillText(scientific(low + (high - low) * .15), lx, ly + 14);
      ctx.fillText(scientific(low + (high - low) * .86), hx, hy + 14);
      ctx.font = '12px ui-monospace, monospace';
    }
  }
  return state => project(...['p', 'v', 't'].map(key => {
    const [low, high] = domains[key];
    return (state[key] - low) / (high - low);
  }));
}

function drawArrow(ctx, points, color) {
  const i = Math.max(1, Math.floor((points.length - 1) * .58));
  const [u, v] = points[i - 1];
  const [startX, startY] = points[i];
  const x = (u + startX) / 2;
  const y = (v + startY) / 2;
  if (Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 22) return;
  const angle = Math.atan2(startY - v, startX - u);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 5 * Math.cos(angle), y + 5 * Math.sin(angle));
  for (const sign of [-1, 1]) {
    const a = angle + sign * 2.45;
    ctx.lineTo(x + 7 * Math.cos(a), y + 7 * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
}

export function drawTransitionPlot(canvas, { nodes, traces, mode = '2d', x = 'v', y = 'p', view = initialView, marker, thumbnail = false }) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!nodes.length) return;

  const domains = Object.fromEntries(Object.keys(quantities).map(key => [key, domain(nodes, key)]));
  const project = mode === '3d'
    ? chart3d(ctx, width, height, domains, view, thumbnail)
    : chart2d(ctx, width, height, domains, x, y);
  for (const trace of traces) {
    const color = processInfo[trace.type].color;
    const points = trace.samples.map(project);
    ctx.lineWidth = thumbnail ? 2 : 2.5;
    ctx.strokeStyle = color;
    if (trace.type === 'unknown') ctx.setLineDash([6, 6]);
    line(ctx, points);
    ctx.setLineDash([]);
    if (trace.type !== 'unknown' && points.length > 1) drawArrow(ctx, points, color);
  }

  ctx.font = '600 13px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const labels = [];
  for (const node of nodes) {
    const point = project(node);
    dot(ctx, point, 7, '#13283a');
    dot(ctx, point, 4, '#eaf3ff');
    const nearby = labels.find(label => Math.hypot(label.x - point[0], label.y - point[1]) < 11);
    if (nearby) nearby.numbers.push(node.number);
    else labels.push({ x: point[0], y: point[1], numbers: [node.number] });
  }
  for (const label of labels) {
    const text = label.numbers.join(' / ');
    const half = ctx.measureText(text).width / 2 + 3;
    const xPos = Math.max(half, Math.min(width - half, label.x));
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#101b2c';
    ctx.strokeText(text, xPos, label.y - 12);
    ctx.fillStyle = '#f0f7ff';
    ctx.fillText(text, xPos, label.y - 12);
  }
  if (marker) {
    const point = project(marker);
    dot(ctx, point, 11, '#ffd69a44');
    dot(ctx, point, 6, '#ffd69a');
  }
}
