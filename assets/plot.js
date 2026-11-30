import { evolve, format, limits } from './physics.js';

export function drawPlot(canvas, initial, state, key, process, accent) {
  const range = limits[process.input];
  const samples = Array.from({ length: 61 }, (_, i) =>
    evolve(initial, key, range.min + (range.max - range.min) * i / 60));
  const xMin = Math.min(samples[0][process.x], samples.at(-1)[process.x]);
  const xMax = Math.max(samples[0][process.x], samples.at(-1)[process.x]);
  const yMin = Math.min(samples[0][process.y], samples.at(-1)[process.y]);
  const yMax = Math.max(samples[0][process.y], samples.at(-1)[process.y]);
  const width = Math.max(canvas.clientWidth, 240);
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const height = Math.max(canvas.clientHeight, 200);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const left = 52;
  const top = 28;
  const bottom = height - 41;
  const right = width - 20;
  const x = value => left + (value - xMin) / (xMax - xMin) * (right - left);
  const y = value => bottom - (value - yMin) / (yMax - yMin) * (bottom - top);

  ctx.font = '11px ui-monospace, monospace';
  ctx.strokeStyle = '#a3b4df28';
  ctx.fillStyle = '#acbbd0';
  for (let i = 0; i <= 4; i++) {
    const vx = xMin + (xMax - xMin) * i / 4;
    const vy = yMin + (yMax - yMin) * i / 4;
    ctx.beginPath();
    ctx.moveTo(x(vx), top);
    ctx.lineTo(x(vx), bottom);
    ctx.moveTo(left, y(vy));
    ctx.lineTo(right, y(vy));
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(format(vx, 1), x(vx), bottom + 17);
    ctx.textAlign = 'right';
    ctx.fillText(format(vy, 1), left - 7, y(vy) + 4);
  }
  ctx.fillText(process.xLabel, right, height - 4);
  ctx.textAlign = 'left';
  ctx.fillText(process.yLabel, left, 15);
  ctx.beginPath();
  samples.forEach((sample, index) => {
    const p = [x(sample[process.x]), y(sample[process.y])];
    if (index === 0) ctx.moveTo(...p);
    else ctx.lineTo(...p);
  });
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  ctx.stroke();
  for (const [point, color] of [[initial, '#121c2c'], [state, accent]]) {
    ctx.beginPath();
    ctx.arc(x(point[process.x]), y(point[process.y]), 4.5, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
}
