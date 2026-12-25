// The slider demo on the Concepts page: repeated mean aggregation on a small graph.

import { $ } from './common.js';

const POSITIONS = [
  [62, 92], [62, 208], [140, 48], [140, 252], [196, 150], // left group: nodes 0-4
  [284, 150], [356, 150],                                 // path: nodes 5-6
  [444, 150], [500, 48], [500, 252], [578, 92], [578, 208], // right group: nodes 7-11
];
const GROUPS = [[0, 1, 2, 3, 4], [7, 8, 9, 10, 11]];
const PATH = [[4, 5], [5, 6], [6, 7]];
const START_FEATURES = [1, 0.35, 0.9, 0.15, 0.7, 0.45, 0.6, 0.1, 0.8, 0.25, 0, 0.55];
const TARGET = 0;
const SOURCE = 10;

const COUNT = POSITIONS.length;
const EDGES = [
  ...PATH,
  ...GROUPS.flatMap((group) => group.flatMap((a, i) => group.slice(i + 1).map((b) => [a, b]))),
];
// Each node's neighbours, including itself (a self-loop).
const NEIGHBOURS = POSITIONS.map((_, node) => [
  node,
  ...EDGES.flatMap(([a, b]) => (a === node ? [b] : b === node ? [a] : [])),
]);

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

function spread(values) {
  const mean = average(values);
  return Math.sqrt(average(values.map((value) => (value - mean) ** 2)));
}

/** Runs the layers. influence[i] is the weight of node i in the target node's value. */
function run(layers) {
  let features = START_FEATURES;
  let influence = POSITIONS.map((_, node) => (node === TARGET ? 1 : 0));
  for (let layer = 0; layer < layers; layer += 1) {
    const current = features;
    features = NEIGHBOURS.map((list) => average(list.map((node) => current[node])));
    const next = Array(COUNT).fill(0);
    influence.forEach((weight, node) => {
      for (const neighbour of NEIGHBOURS[node]) next[neighbour] += weight / NEIGHBOURS[node].length;
    });
    influence = next;
  }
  return { features, influence };
}

// Stays high once the source is in range: extra layers do not remove the thin path.
function squashingLevel(influence) {
  return influence === 0 ? 'Not yet' : 'High';
}

// The cut-offs are chosen for this toy graph. They are not general rules.
function smoothingLevel(spreadLeft) {
  if (spreadLeft < 0.12) return 'High';
  return spreadLeft < 0.3 ? 'Medium' : 'Low';
}

function message(reach, influence, spreadLeft) {
  if (reach < COUNT) return 'Under-reaching: the source node cannot influence the target node yet.';
  if (influence < 0.03) return 'Every node is now in range, yet the source node contributes very little.';
  if (spreadLeft < 0.12) return 'All nodes now look nearly the same, so what arrives from the source is hard to tell apart.';
  return 'More of the source gets through, but the thin path is still there and the nodes are becoming alike.';
}

function drawGraph(features, influence) {
  const lines = EDGES.map(([a, b]) => {
    const inRange = influence[a] > 0 && influence[b] > 0;
    return `<line x1="${POSITIONS[a][0]}" y1="${POSITIONS[a][1]}" x2="${POSITIONS[b][0]}" y2="${POSITIONS[b][1]}" opacity="${inRange ? 0.8 : 0.25}"/>`;
  });
  const nodes = POSITIONS.map(([x, y], node) => {
    const colour = `color-mix(in oklab, #e2510f ${Math.round(features[node] * 100)}%, #103595)`;
    return `<g opacity="${influence[node] > 0 ? 1 : 0.35}">
      <circle cx="${x}" cy="${y}" r="21" fill="${colour}"${node === TARGET ? ' class="target"' : node === SOURCE ? ' class="source"' : ''}/>
      <text class="value" x="${x}" y="${y + 5}">${features[node].toFixed(2).replace(/^0/, '')}</text>
    </g>`;
  });
  $('#demo-graph').innerHTML = `${lines.join('')}${nodes.join('')}
    <text x="24" y="290">Target node: top left</text>
    <text x="616" y="290" text-anchor="end">Source node: top right</text>`;
}

function update() {
  const layers = Number($('#demo-layers').value);
  const { features, influence } = run(layers);
  const reach = influence.filter((weight) => weight > 0).length;
  const spreadLeft = spread(features) / spread(START_FEATURES);

  $('#demo-count').textContent = layers;
  $('#demo-reach').textContent = `${reach} of ${COUNT}`;
  $('#demo-influence').textContent = squashingLevel(influence[SOURCE]);
  $('#demo-spread').textContent = smoothingLevel(spreadLeft);
  $('#demo-message').textContent = message(reach, influence[SOURCE], spreadLeft);
  drawGraph(features, influence);
}

export function startDepthDemo() {
  $('#demo-layers').addEventListener('input', update);
  update();
}
