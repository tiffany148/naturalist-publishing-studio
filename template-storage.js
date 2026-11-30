import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {config} from './config.js';

const db = createClient(config.url, config.key);
const $ = id => document.getElementById(id);

const slots = {
  mammals: [
    'Adult male', 'Adult female', 'Young',
    'Front track', 'Hind track', 'Seasonal features'
  ],
  birds: [
    'Adult male', 'Adult female', 'Juvenile',
    'Nestlings', 'Eggs', 'Feathers',
    'Spread upperwing', 'Spread underwing', 'Nest'
  ],
  wildflowers: [
    'Whole plant', 'Leaf', 'Stem', 'Flower',
    'Seed', 'Root', 'Early growth',
    'Mature plant', 'Seasonal view'
  ],
  reptiles: [
    'Adult male', 'Adult female', 'Juvenile',
    'Head detail', 'Scale texture',
    'Markings', 'Tail detail', 'Reproductive stage'
  ],
  tropical: [
    'Mature plant', 'Mature leaf', 'Juvenile leaf',
    'Flower', 'Developing fruit', 'Mature fruit',
    'Seeds', 'Roots', 'Stem node'
  ],
  minerals: [
    'Main specimen', 'Variety 1', 'Variety 2',
    'Variety 3', 'Crystal termination',
    'Fracture', 'Crystal face', 'Inclusions',
    'Host rock'
  ]
};

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

async function owner() {
  const data = check(await db.auth.getUser());
  if (!data.user) throw Error('Sign in first.');
  return data.user.id;
}

function field(name) {
  return $('editor').elements.namedItem(name)?.value || '';
}

function specimenId() {
  const input = $('editor').elements.namedItem('id');
  const id = input?.value || '';

  if (!input?.readOnly ||
      !/^[A-Z]+(?:-[A-Z]+)+-\d{3,}$/.test(id)) {
    throw Error('Select a saved specimen first.');
  }

  return id;
}

function family() {
  const f = $('nsFamily').value;
  if (!slots[f]) throw Error('Select a template family.');
  return f;
}

function validate(file, allowPDF = false) {
  if (!file) throw Error('Choose a file first.');

  const types = [
    'image/png', 'image/jpeg', 'image/webp'
  ];

  if (allowPDF) types.push('application/pdf');

  if (!types.includes(file.type)) {
    throw Error('Unsupported file format.');
  }

  if (file.size > 10000000) {
    throw Error('Choose a file under 10 MB.');
  }
}

const bucket = db.storage.from('studio-art');

async function upload(path, file) {
  check(await bucket.upload(path, file, {
    upsert: true,
    contentType: file.type
  }));
}

async function signed(path) {
  return check(
    await bucket.createSignedUrl(path, 600)
  ).signedUrl;
}

function setup() {
  const parent = $('templateStudio');

  if (!parent) {
    throw Error('Template Studio is not installed.');
  }

  const panel = document.createElement('section');

  panel.style.cssText =
    'padding:16px;margin:16px 0;border:1px solid #b49b65;border-radius:8px';

  panel.innerHTML = `
    <h2>Saved Templates & Artwork</h2>

    <h3>Permanent Reference Library</h3>

    <button type="button" id="tsSaveRef">
      Save Reference Template
    </button>

    <button type="button" id="tsLoadRef">
      Load Saved Reference
    </button>

    <div id="tsRefView"></div>

    <h3>Specimen Artwork Library</h3>

    <button type="button" id="tsAuto">
      Match Template to Selected Specimen
    </button>

    <label>Illustration slot
      <select id="tsSlot"></select>
    </label>

    <label>Illustration file
      <input type="file" id="tsFile"
        accept="image/png,image/jpeg,image/webp">
    </label>

    <button type="button" id="tsSaveArt">
      Save Illustration
    </button>

    <button type="button" id="tsLoadArt">
      Load Saved Illustrations
    </button>

    <div id="tsGallery"></div>

    <h3>Page Draft</h3>

    <button type="button" id="tsSaveDraft">
      Save Page Draft
    </button>

    <button type="button" id="tsLoadDraft">
      Restore Page Draft
    </button>

    <p id="tsStatus" role="status"></p>
  `;

  parent.append(panel);

  function message(text) {
    $('tsStatus').textContent = text;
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

  function refreshSlots() {
    $('tsSlot').replaceChildren();
    $('tsGallery').replaceChildren();
    $('tsRefView').replaceChildren();

    slots[family()].forEach((label, i) => {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = label;
      $('tsSlot').append(option);
    });
  }

  $('nsFamily').addEventListener(
    'change', refreshSlots
  );

  refreshSlots();

  $('tsAuto').onclick = run(async () => {
    const id = specimenId();

    const mapping = {
      'A-M': 'mammals',
      'A-B': 'birds',
      'A-R': 'reptiles',
      'P-W': 'wildflowers',
      'P-H': 'tropical',
      'G-M': 'minerals'
    };

    const prefix = id.replace(/-\d+$/, '');
    const match = mapping[prefix];

    if (!match) {
      throw Error(
        'A dedicated template for this category is not installed yet.'
      );
    }

    $('nsFamily').value = match;
    refreshSlots();
    message('Template matched to ' + id);
  });

  $('tsSaveRef').onclick = run(async () => {
    const f = $('nsReference').files[0];
    validate(f, true);

    const selected = family();
    const uid = await owner();

    if (!confirm(
      'Save or replace the reference for ' + selected + '?'
    )) return;

    const base = uid + '/templates/' + selected;

    await upload(base + '/reference', f);

    const meta = new Blob([
      JSON.stringify({
        name: f.name,
        type: f.type
      })
    ], {type: 'application/json'});

    await upload(base + '/reference.json', meta);

    message('Reference saved permanently.');
  });

  $('tsLoadRef').onclick = run(async () => {
    const selected = family();
    const uid = await owner();
    const base = uid + '/templates/' + selected;

    const metadata = check(
      await bucket.download(base + '/reference.json')
    );

    const meta = JSON.parse(await metadata.text());
    const url = await signed(base + '/reference');

    const view = $('tsRefView');
    view.replaceChildren();

    if (meta.type.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = meta.name;
      img.style.maxWidth = '100%';
      view.append(img);
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Open saved reference PDF';
      view.append(link);
    }

    message('Saved reference loaded.');
  });

  $('tsSaveArt').onclick = run(async () => {
    const id = specimenId();
    const selected = family();
    const slot = $('tsSlot').value;
    const f = $('tsFile').files[0];

    validate(f);

    const uid = await owner();

    if (!confirm(
      'Save or replace ' +
      slots[selected][Number(slot)] +
      ' for ' + id + '?'
    )) return;

    const path = uid + '/pages/' + id +
      '/' + selected + '/slot-' + slot;

    await upload(path, f);

    message('Illustration saved for ' + id);
  });

  $('tsLoadArt').onclick = run(async () => {
    const id = specimenId();
    const selected = family();
    const uid = await owner();

    const base = uid + '/pages/' +
      id + '/' + selected;

    const files = check(await bucket.list(base));

    const gallery = $('tsGallery');
    gallery.replaceChildren();

    const preview = document.querySelectorAll(
      '#nsPreview .ns-slots .ns-art'
    );

    let count = 0;

    for (const file of files) {
      const match = file.name.match(/^slot-(\d+)$/);
      if (!match) continue;

      const i = Number(match[1]);
      if (!slots[selected][i]) continue;

      const url = await signed(base + '/' + file.name);

      const box = document.createElement('div');
      const img = document.createElement('img');
      const label = document.createElement('p');

      img.src = url;
      img.style.maxWidth = '180px';
      img.alt = slots[selected][i];
      label.textContent = slots[selected][i];

      box.append(img, label);
      gallery.append(box);

      count++;
    }

    message(
      count + ' saved illustrations loaded for ' + id +
      '. Gallery preview only.'
    );
  });

  $('tsSaveDraft').onclick = run(async () => {
    const id = specimenId();
    const selected = family();
    const uid = await owner();

    const fields = Object.fromEntries(
      new FormData($('editor'))
    );

    const draft = {
      id,
      family: selected,
      fields,
      savedAt: new Date().toISOString()
    };

    if (!confirm('Save or replace draft for ' + id + '?'))
      return;

    const blob = new Blob([
      JSON.stringify(draft)
    ], {type: 'application/json'});

    await upload(
      uid + '/pages/' + id + '/draft.json',
      blob
    );

    message('Page draft saved permanently.');
  });

  $('tsLoadDraft').onclick = run(async () => {
    const id = specimenId();
    const uid = await owner();

    const blob = check(await bucket.download(
      uid + '/pages/' + id + '/draft.json'
    ));

    const draft = JSON.parse(await blob.text());

    if (draft.id !== id || !slots[draft.family]) {
      throw Error('Invalid saved draft.');
    }

    if (specimenId() !== id) {
      throw Error('Selected specimen changed.');
    }

    if (!confirm('Restore saved draft for ' + id + '?'))
      return;

    for (const [name, value] of
      Object.entries(draft.fields)) {

      if (name === 'id') continue;

      const input = $('editor').elements.namedItem(name);
      if (input) input.value = value;
    }

    $('nsFamily').value = draft.family;
    refreshSlots();

    $('nsPopulate').click();

    message(
      'Draft restored. Inventory remains unchanged ' +
      'until you choose Save entry.'
    );
  });
}

setup();
