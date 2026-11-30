import { drawApparatus } from './apparatus.js';

for (const canvas of document.querySelectorAll('canvas[data-kind]')) {
  const kind = canvas.dataset.kind;
  drawApparatus(canvas.getContext('2d'), kind, {
    fill: 0.59,
    colors: Array.from({ length: 27 }, (_, index) => index % 4 === 0
      ? '#ffc473' : kind === 'piston' ? '#59edf6' : '#b986ff'),
  });
}
