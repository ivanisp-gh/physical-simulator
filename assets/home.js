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

const thumbnail = document.getElementById('transition-thumb');
if (thumbnail) {
  import('./transition-plot.js').then(({ drawTransitionPlot }) => {
    const nodes = [
      { number: 1, p: 100, v: 25, t: 301 },
      { number: 2, p: 100, v: 40, t: 481 },
      { number: 3, p: 70, v: 40, t: 337 },
    ];
    const traces = [
      { type: 'isobaric', samples: nodes.slice(0, 2) },
      { type: 'isochoric', samples: nodes.slice(1) },
    ];
    const render = () => drawTransitionPlot(thumbnail, { nodes, traces, mode: '3d', thumbnail: true });
    new ResizeObserver(render).observe(thumbnail);
    render();
  });
}
