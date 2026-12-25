// Home page: the map of topics and the links to the other pages.

import { $, $$, escapeHtml, loadLibrary, startPage } from './common.js';
import { isRead } from './progress.js';

const WIDE_SCREEN = window.matchMedia('(min-width: 981px)');

function drawMap({ stages, papers }) {
  const columns = stages.filter((stage) => stage.on_map).map((stage) => {
    const chips = stage.topics.map((topic) => {
      const own = papers.filter((paper) => paper.topic === topic.id);
      const done = own.filter((paper) => isRead(paper.id)).length;
      return `<a href="papers.html#${topic.id}" data-topic="${topic.id}">${escapeHtml(topic.name)}<span>${done}/${own.length}</span></a>`;
    }).join('');
    return `<div class="map-column">
      <h2>${escapeHtml(stage.name)}<small>${escapeHtml(stage.when)}</small></h2>
      <div class="map-topics">${chips}</div>
    </div>`;
  }).join('');
  $('#map').innerHTML = `<svg aria-hidden="true"></svg>${columns}`;
}

const needsOf = (topic) => Object.keys(topic.needs);
const usesOf = (topic) => Object.keys(topic.uses ?? {});

/** Every topic that comes before this one, directly or through other topics. */
function allNeeds(topic, topicById, found = new Set()) {
  for (const id of needsOf(topic)) {
    if (!found.has(id)) {
      found.add(id);
      allNeeds(topicById.get(id), topicById, found);
    }
  }
  return found;
}

/** Measures the columns and boxes, in map coordinates. */
function measure() {
  const map = $('#map').getBoundingClientRect();
  return $$('#map .map-column').map((column) => {
    const boxes = [...column.querySelectorAll('[data-topic]')].map((chip) => {
      const box = chip.getBoundingClientRect();
      return { id: chip.dataset.topic, top: box.top - map.top, bottom: box.bottom - map.top, y: box.top + box.height / 2 - map.top };
    });
    const box = column.getBoundingClientRect();
    const gaps = boxes.slice(1).map((lower, i) => (boxes[i].bottom + lower.top) / 2);
    return { left: box.left - map.left, right: box.right - map.left, boxes, gaps };
  });
}

/** Finds the points of the line from one topic to another. Long lines pass between the boxes of the columns they cross. */
function route(columns, from, to, lanes) {
  const place = (id) => {
    const index = columns.findIndex((column) => column.boxes.some((box) => box.id === id));
    return { index, y: columns[index]?.boxes.find((box) => box.id === id).y };
  };
  const start = place(from);
  const end = place(to);
  if (start.index < 0 || end.index < 0) return '';

  if (start.index === end.index) {
    const x = columns[start.index].left;
    const bulge = x - Math.min(24, 10 + Math.abs(end.y - start.y) / 22);
    return `M${x} ${start.y}C${bulge} ${start.y} ${bulge} ${end.y} ${x} ${end.y}`;
  }

  const curve = (x1, y1, x2, y2) => `C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;
  let x = columns[start.index].right;
  let { y } = start;
  let path = `M${x} ${y}`;
  for (let i = start.index + 1; i < end.index; i += 1) {
    const { left, right, gaps } = columns[i];
    const gap = gaps.reduce((best, value) => (Math.abs(value - y) < Math.abs(best - y) ? value : best));
    // Lines from one topic share a lane. Lines from other topics run beside it.
    const key = `${i}:${gap}`;
    const lane = lanes.get(key) ?? [];
    if (!lane.includes(from)) lane.push(from);
    lanes.set(key, lane);
    const laneY = gap + [0, -3, 3][lane.indexOf(from) % 3];
    path += `${curve(x, y, left, laneY)}H${right}`;
    x = right;
    y = laneY;
  }
  return path + curve(x, y, columns[end.index].left, end.y);
}

function drawLines({ topics, topicById }, active) {
  if (!WIDE_SCREEN.matches) return;
  const columns = measure();
  const lanes = new Map();
  const before = active ? allNeeds(topicById.get(active), topicById).add(active) : new Set();
  const line = (from, to, kind, isActive) => {
    const state = !active ? '' : isActive ? 'active' : from === active ? 'next' : 'faded';
    return { state, html: `<path class="${kind} ${state}" d="${route(columns, from, to, lanes)}"></path>` };
  };
  const lines = topics.flatMap((topic) => [
    ...usesOf(topic).map((id) => line(id, topic.id, 'uses', topic.id === active)),
    ...needsOf(topic).map((id) => line(id, topic.id, 'needs', before.has(topic.id))),
  ]);
  // Highlighted lines are drawn last, so that they lie on top.
  const order = ['faded', '', 'next', 'active'];
  lines.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  $('#map svg').innerHTML = lines.map((line) => line.html).join('');
}

function explain(topic, topicById) {
  const list = (title, reasons) => {
    const items = Object.entries(reasons ?? {}).map(([id, why]) =>
      `<li><b>${escapeHtml(topicById.get(id).name)}</b> ${escapeHtml(why)}</li>`).join('');
    return items && `<div><h3>${title}</h3><ul>${items}</ul></div>`;
  };
  return `<h2>${escapeHtml(topic.name)}</h2>
    <div class="map-lists">${list('Learn first', topic.needs) || '<p>Begin here.</p>'}${list('Also uses ideas from', topic.uses)}</div>`;
}

function highlight(library, active) {
  const { topicById } = library;
  const topic = topicById.get(active);
  const before = topic ? allNeeds(topic, topicById).add(active) : new Set();
  $('#map').classList.toggle('has-active', Boolean(topic));
  for (const chip of $$('#map [data-topic]')) {
    const id = chip.dataset.topic;
    chip.classList.toggle('active', before.has(id));
    chip.classList.toggle('used', Boolean(topic) && usesOf(topic).includes(id));
    const other = topicById.get(id);
    chip.classList.toggle('next', Boolean(topic) && [...needsOf(other), ...usesOf(other)].includes(active));
  }
  // The reasons stay after the pointer leaves, so that there is time to read them.
  if (topic) $('#map-reasons').innerHTML = explain(topic, topicById);
  drawLines(library, active);
}

startPage(async (site) => {
  const library = await loadLibrary();
  drawMap(library);

  for (const chip of $$('#map [data-topic]')) {
    chip.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') highlight(library, chip.dataset.topic);
    });
    chip.addEventListener('pointerleave', () => highlight(library, null));
    chip.addEventListener('focus', () => {
      if (chip.matches(':focus-visible')) highlight(library, chip.dataset.topic);
    });
    chip.addEventListener('blur', () => highlight(library, null));
  }
  new ResizeObserver(() => drawLines(library, null)).observe($('#map'));

  $('#page-links').innerHTML = site.menu
    .filter((item) => item.page !== 'index.html')
    .map((item) => `<li><a href="${item.page}">${escapeHtml(item.label)}</a><p>${escapeHtml(item.about)}</p></li>`)
    .join('');
});
