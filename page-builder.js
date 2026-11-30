import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {config} from './config.js';

const db = createClient(config.url, config.key);
const $ = id => document.getElementById(id);
const bucket = db.storage.from('studio-art');

const style = document.createElement('style');

style.textContent = `
#pbWorkspace {
  padding:16px;
  margin:16px 0;
  border:1px solid #b49b65;
  border-radius:8px;
}
#pbScroll {
  overflow:auto;
  background:#d8d6ce;
  padding:12px;
}
#pbPage {
  box-sizing:border-box;
  width:816px;
  height:1056px;
  padding:28px 34px;
  overflow:hidden;
  position:relative;
  background:#f7efd9;
  color:#203623;
  border:7px double #a78c4c;
  font-family:Georgia,serif;
}
#pbPage .ns-banner {
  background:#173b27;
  color:#f5dfa0;
  border:4px double #c5a35c;
  padding:10px;
  font-size:20px;
}
#pbPage .ns-heading {
  grid-template-columns:2fr 1fr;
}
#pbPage .ns-panel {
  border-radius:2px;
}
#pbPage .ns-panel h3 {
  background:#24462c;
  font-size:13px;
}
#pbPage .ns-panel p {
  font-size:11px;
  line-height:1.35;
  min-height:28px;
  padding:6px;
}
#pbPage .ns-hero {
  height:220px;
  min-height:0;
}
#pbPage .ns-slots {
  grid-template-columns:repeat(3,minmax(0,1fr));
}
#pbPage .ns-art:not(.ns-hero) {
  min-height:0;
  height:77px;
}
#pbPage .ns-art img {
  min-height:0;
  object-fit:contain;
  flex:1;
}
#pbPage .ns-panels {
  grid-template-columns:repeat(2,minmax(0,1fr));
}
#pbPage .ns-tab {
  top:100px;
  right:0;
  height:110px;
  width:18px;
}
#pbPage [contenteditable=true] {
  cursor:text;
}
#pbPage [contenteditable=true]:focus {
  outline:2px solid #b49b65;
  background:#fffdf2;
}
#pbPage .ns-map {
  min-height:100px;
}
#pbPage .ns-map-space {
  min-height:55px;
}
#pbReference img {
  max-width:100%;
  max-height:650px;
  object-fit:contain;
}
#pbCompare {
  display:grid;
  grid-template-columns:1fr;
  gap:12px;
}
@media(min-width:1200px) {
  #pbCompare {
    grid-template-columns:1fr 1fr;
  }
}
@page {
  size:letter portrait;
  margin:0;
}
@media print {
  body.pb-printing * {
    visibility:hidden !important;
  }
  body.pb-printing #pbPage,
  body.pb-printing #pbPage * {
    visibility:visible !important;
  }
  body.pb-printing #pbPage {
    position:absolute !important;
    top:0;
    left:0;
    margin:0;
    width:8.5in;
    height:11in;
    print-color-adjust:exact;
    -webkit-print-color-adjust:exact;
  }
}
`;

document.head.append(style);

const workspace = document.createElement('section');
workspace.id = 'pbWorkspace';

workspace.innerHTML = `
<h2>Visual Page Builder</h2>

<p>Compose, edit and review individual specimen pages.</p>

<button type="button" id="pbBuild">
Build Selected Specimen Page
</button>

<button type="button" id="pbRestore">
Restore Visual Page Draft
</button>

<button type="button" id="pbSave">
Save Visual Page Draft
</button>

<button type="button" id="pbCheck">
Check Page Layout
</button>

<button type="button" id="pbPrint">
Print / Save Page Proof
</button>

<label>
<input type="checkbox" id="pbAuto">
Enable automatic draft saving
</label>

<p id="pbStatus" role="status"></p>

<div id="pbCompare">
  <div>
    <h3>Approved Reference</h3>
    <div id="pbReference"></div>
  </div>
  <div>
    <h3>Assembled Specimen Page</h3>
    <div id="pbScroll"></div>
  </div>
</div>
`;

$('templateStudio').append(workspace);

let active = null;
let timer = null;
let saving = false;
let dirty = false;

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function message(text) {
  $('pbStatus').textContent = text;
}

function field(name) {
  return $('editor').elements.namedItem(name)?.value || '';
}

async function owner() {
  const data = check(await db.auth.getUser());
  if (!data.user) throw Error('Sign in first.');
  return data.user.id;
}

function selection() {
  const input = $('editor').elements.namedItem('id');
  const id = input?.value || '';

  if (!input?.readOnly ||
      !/^[A-Z]+(?:-[A-Z]+)+-\d{3,}$/.test(id)) {
    throw Error('Select a saved specimen first.');
  }

  return {
    id,
    family: $('nsFamily').value,
    name: field('name')
  };
}

function run(fn) {
  return async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await fn();
    } catch (error) {
      message(error.message || String(error));
    } finally {
      button.disabled = false;
    }
  };
}

function verifySelection() {
  const current = selection();

  if (!active ||
      current.id !== active.id ||
      current.family !== active.family) {
    throw Error(
      'The selected specimen or template changed. ' +
      'Build the selected page again.'
    );
  }
}

async function url(path) {
  return check(
    await bucket.createSignedUrl(path, 3600)
  ).signedUrl;
}

async function list(path) {
  return check(await bucket.list(path, {
    limit:100
  }));
}

function draftPath() {
  return active.uid + '/pages/' +
    active.id + '/' +
    active.family + '/visual-draft.json';
}

async function showReference() {
  const view = $('pbReference');
  view.replaceChildren();

  const base = active.uid + '/templates/' +
    active.family;

  const files = await list(base);

  if (!files.some(f => f.name === 'reference.json')) {
    view.textContent = 'No saved reference for this family.';
    return;
  }

  const blob = check(
    await bucket.download(base + '/reference.json')
  );

  const meta = JSON.parse(await blob.text());

  const source = await url(base + '/reference');

  if (meta.type.startsWith('image/')) {
    const img = document.createElement('img');
    img.src = source;
    img.alt = 'Saved reference design';
    view.append(img);
  } else {
    const link = document.createElement('a');
    link.href = source;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Open saved reference PDF';
    view.append(link);
  }
}

async function placeArtwork() {
  const page = $('pbPage');

  const base = active.uid + '/pages/' +
    active.id + '/' + active.family;

  const files = await list(base);

  const slots = page.querySelectorAll(
    '.ns-slots .ns-art'
  );

  let count = 0;

  for (const file of files) {
    const match = file.name.match(/^slot-(\d+)$/);

    if (!match) continue;

    const i = Number(match[1]);
    const box = slots[i];

    if (!box) continue;

    const label = box.querySelector('strong')
      ?.textContent || 'Illustration';

    const img = document.createElement('img');
    img.src = await url(base + '/' + file.name);
    img.alt = label;

    await img.decode();

    const caption = document.createElement('small');
    caption.textContent = label;

    box.replaceChildren(img, caption);

    count++;
  }

  const entry = check(await db
    .from('studio_entries')
    .select('artwork_path')
    .eq('owner_id', active.uid)
    .eq('id', active.id)
    .single());

  const hero = page.querySelector('.ns-hero');

  if (entry.artwork_path && hero) {
    const img = document.createElement('img');
    img.src = await url(entry.artwork_path);
    img.alt = active.name;
    await img.decode();
    hero.replaceChildren(img);
    count++;
  }

  return count;
}

function checkLayout() {
  const page = $('pbPage');

  if (!page) throw Error('Build a page first.');

  const overflow =
    page.scrollHeight > page.clientHeight + 2 ||
    page.scrollWidth > page.clientWidth + 2;

  message(overflow
    ? 'WARNING: Content exceeds the page. ' +
      'Shorten text or adjust the layout before export.'
    : 'Page fits the 8.5 × 11 working layout.');

  return !overflow;
}

function enableEditing(page) {
  page.querySelectorAll('.ns-panel p')
    .forEach((p, i) => {
      p.contentEditable = 'true';
      p.dataset.panelIndex = i;
      p.spellcheck = true;

      p.addEventListener('paste', event => {
        event.preventDefault();

        document.execCommand(
          'insertText',
          false,
          event.clipboardData.getData('text/plain')
        );
      });

      p.addEventListener('input', () => {
        dirty = true;

        if (!$('pbAuto').checked) {
          message('Unsaved page edits.');
          return;
        }

        clearTimeout(timer);

        timer = setTimeout(() => {
          saveDraft().catch(error =>
            message(error.message)
          );
        }, 2000);
      });
    });
}

async function buildPage() {
  if (saving) throw Error('Wait for saving to finish.');

  if (dirty && !confirm(
    'Discard unsaved visual page edits?'
  )) return false;

  clearTimeout(timer);

  const chosen = selection();
  const uid = await owner();

  active = {...chosen, uid};

  $('nsPopulate').click();

  const original = $('nsPreview')
    .querySelector('.ns-page');

  if (!original) {
    throw Error('Template preview could not be created.');
  }

  const page = original.cloneNode(true);
  page.id = 'pbPage';

  // Do not reuse temporary artwork from another entry.
  const hero = page.querySelector('.ns-hero');

  if (hero) {
    hero.replaceChildren();
    const label = document.createElement('strong');
    label.textContent = 'Main specimen artwork pending';
    hero.append(label);
  }

  $('pbScroll').replaceChildren(page);

  enableEditing(page);

  dirty = false;

  await showReference();

  const count = await placeArtwork();

  verifySelection();

  message(
    'Page assembled with ' + count +
    ' saved illustrations. Tap any information panel to edit.'
  );

  return true;
}

async function saveDraft() {
  if (saving) throw Error('Save already in progress.');

  verifySelection();

  const page = $('pbPage');

  if (!page) throw Error('Build a page first.');

  saving = true;

  const path = draftPath();

  const draft = {
    id: active.id,
    family: active.family,
    savedAt: new Date().toISOString(),
    panels: Array.from(
      page.querySelectorAll('.ns-panel p')
    ).map(p => p.textContent)
  };

  try {
    const blob = new Blob([
      JSON.stringify(draft)
    ], {type:'application/json'});

    check(await bucket.upload(path, blob, {
      upsert:true,
      contentType:'application/json'
    }));

    const current = Array.from(
      page.querySelectorAll('.ns-panel p')
    ).map(p => p.textContent);

    dirty = JSON.stringify(current) !==
      JSON.stringify(draft.panels);

    message('Visual page draft saved to private storage.');
  } finally {
    saving = false;
  }
}

$('pbBuild').onclick = run(buildPage);

$('pbSave').onclick = run(async () => {
  clearTimeout(timer);
  await saveDraft();
});

$('pbRestore').onclick = run(async () => {
  const built = await buildPage();

  if (!built) return;

  const blob = check(
    await bucket.download(draftPath())
  );

  const draft = JSON.parse(await blob.text());

  verifySelection();

  if (draft.id !== active.id ||
      draft.family !== active.family ||
      !Array.isArray(draft.panels)) {
    throw Error('Saved draft does not match this page.');
  }

  $('pbPage').querySelectorAll('.ns-panel p')
    .forEach((p, i) => {
      if (typeof draft.panels[i] === 'string') {
        p.textContent = draft.panels[i];
      }
    });

  dirty = false;

  message('Saved visual page restored.');
});

$('pbAuto').onchange = () => {
  clearTimeout(timer);

  if ($('pbAuto').checked) {
    message(
      'Automatic saving enabled for this session. ' +
      'Edits will replace the current visual draft.'
    );
  } else {
    message('Automatic saving disabled.');
  }
};

$('pbCheck').onclick = run(async () => {
  verifySelection();
  checkLayout();
});

$('pbPrint').onclick = run(async () => {
  verifySelection();

  if (!checkLayout()) return;

  document.body.classList.add('pb-printing');

  window.addEventListener('afterprint', () => {
    document.body.classList.remove('pb-printing');
  }, {once:true});

  try {
    window.print();
  } finally {
    document.body.classList.remove('pb-printing');
  }
});

window.addEventListener('beforeunload', event => {
  if (dirty || saving) {
    event.preventDefault();
    event.returnValue = '';
  }
});
