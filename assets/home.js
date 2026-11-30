import { drawApparatus } from './apparatus.js';

const highlights = { piston: '#59edf6', vessel: '#b986ff', chamber: '#91ffc7' };

for (const canvas of document.querySelectorAll('canvas[data-kind]')) {
  const kind = canvas.dataset.kind;
  drawApparatus(canvas.getContext('2d'), kind, {
    fill: 0.59,
    colors: Array.from({ length: 27 }, (_, index) => index % 4 === 0
      ? '#ffc473' : highlights[kind]),
  });
}
