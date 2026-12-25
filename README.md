# GNN Reading List

A website for people who are starting graph neural networks: a topic map, basic concepts, an annotated reading list, debates and course material.

There is no build step. The pages are plain HTML, and all content is in YAML files under `data/`. Edit a file, push, and the site updates.

## Publish on GitHub Pages

1. Create a repository on GitHub and push these files to the `main` branch. Keep the hidden files `.nojekyll` and `.github`.
2. Open **Settings → Pages**. Under **Source**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Wait a minute or two. The address is `https://<owner>.github.io/<repository>/`.
4. Optional: set `repository:` in `data/site.yml` to show "Suggest a paper" and "Edit this site" in the footer.

All links between pages are relative, so the repository can have any name.

## Preview on your computer

Opening `index.html` by double-click does not work, because browsers block pages from loading data files that way. Start a small server instead:

```
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Where to change what

| To change | Edit |
|---|---|
| Papers | `data/papers/` (one file per stage) |
| Stages, topics, map lines, study material per topic | `data/topics.yml` |
| Vocabulary | `data/concepts.yml` |
| Graph properties and equations | `data/properties.yml` |
| Debates | `data/debates.yml` |
| Table that matches the two courses | `data/courses.yml` |
| Videos, code, assignments | `data/resources.yml` |
| Books and benchmarks | `data/books-benchmarks.yml` |
| Logo, menu, footer, URL shortcuts | `data/site.yml` |
| Page headings and introductions | the `.html` file of that page |
| Colours | the top of `assets/css/site.css` |

## Add a paper

Open the file of its stage in `data/papers/` and copy a block:

```yaml
- id: gcn                      # unique, lower case, used in debates.yml
  topic: spectral-gnns         # a topic id from data/topics.yml, in the same stage
  priority: essential          # essential, recommended or optional
  name: GCN                    # short name shown as the link
  title: Semi-Supervised Classification with Graph Convolutional Networks
  authors: Kipf and Welling
  venue: ICLR 2017
  link: https://arxiv.org/abs/1609.02907
  note: One sentence on why to read it.
  support:                     # optional: videos, articles, notebooks or code
  - label: 'Video: Aladdin Persson (27 min)'
    url: https://www.youtube.com/watch?v=5SintlY9hbY
```

Put quotes around text that contains a colon followed by a space, such as `title: 'DeepWalk: Online Learning of Social Representations'`.

Links get their icon from the address. For a book, benchmark or dataset, add `icon: book` or `icon: benchmark` under the `url`. `video`, `slides`, `colab`, `code` and `assignment` work too, for addresses that are not recognised.

## Add a topic

Add a block under its stage in `data/topics.yml`. The ids listed under `needs`, each with a short reason, become the lines on the map. List only direct needs: if A needs B, and B needs C, do not list C under A. Topics listed under `uses` are not required, but their ideas appear in the papers. They become dashed lines. Then give papers the new topic id.

## Move to a new course year

The course addresses are defined once, under `url_shortcuts` in `data/site.yml`. Change them there, then check that the file names in the new course are the same. The course names and years on the Courses page are in `courses.html`.

## Check your changes

```
pip install pyyaml
python tools/check.py
```

This finds missing fields, repeated ids, unknown topics and wrong paper ids. GitHub runs the same check on every push. If a data file has a mistake, the page also shows a message that names the file.

## Folders

```
index.html, papers.html, ... one file per page
data/                        all content
assets/js/common.js          loading data, header and footer
assets/js/<page>.js          the code of one page
assets/js/depth-demo.js      the slider demo on the Concepts page
assets/js/progress.js        remembers which papers a visitor has read
assets/css/site.css          the look of the site
assets/vendor/               js-yaml and KaTeX, unchanged copies
tools/check.py               checks the data files
```
