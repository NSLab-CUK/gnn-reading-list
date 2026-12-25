// Debates page. Content: data/debates.yml

import { $, escapeHtml, loadData, loadLibrary, paperItems, startPage } from './common.js';

startPage(async () => {
  const [debates, library] = await Promise.all([loadData('debates.yml'), loadLibrary()]);
  $('#debates').innerHTML = debates.map((debate) => `
    <article class="debate">
      <h2>${escapeHtml(debate.question)}</h2>
      <div class="sides">
        <div><h3>Makes the case</h3><ul>${paperItems(debate.for, library)}</ul></div>
        <div class="against"><h3>Pushes back</h3><ul>${paperItems(debate.against, library)}</ul></div>
      </div>
      <p>${escapeHtml(debate.discuss)}</p>
    </article>`).join('');
});
