const editor = document.getElementById('editor');

const templates = {
  mammals: {
    title: 'Mammals of Arkansas',
    tab: 'Mammals',
    color: '#24462c',
    sample: 'White-tailed Deer',
    scientific: 'Odocoileus virginianus',
    slots: [
      'Adult male', 'Adult female', 'Young',
      'Front track', 'Hind track', 'Seasonal features'
    ],
    panels: [
      'Identification', 'Key Differences',
      'At a Glance', 'Diet', 'Habitat',
      'Predators & Prey', 'Reproduction'
    ]
  },
  birds: {
    title: 'Birds of Arkansas',
    tab: 'Birds',
    color: '#24462c',
    sample: 'Northern Cardinal',
    scientific: 'Cardinalis cardinalis',
    slots: [
      'Adult male', 'Adult female', 'Juvenile',
      'Nestlings', 'Eggs', 'Feathers',
      'Spread upperwing', 'Spread underwing', 'Nest'
    ],
    panels: [
      'Identification', 'Key Differences',
      'At a Glance', 'Diet', 'Habitat',
      'Predators & Prey', 'Reproduction',
      'Migration & Calls'
    ]
  },
  wildflowers: {
    title: 'Wildflowers of Arkansas',
    tab: 'Wildflowers',
    color: '#a67c36',
    sample: 'Common Dandelion',
    scientific: 'Taraxacum officinale',
    slots: [
      'Whole plant', 'Leaf', 'Stem',
      'Flower', 'Seed', 'Root',
      'Early growth', 'Mature plant', 'Seasonal view'
    ],
    panels: [
      'Identification', 'Life Cycle',
      'Quick Facts', 'Habitat',
      'Pollinators & Wildlife',
      'Edible & Medicinal Notes',
      'Similar Species'
    ]
  },
  reptiles: {
    title: 'Reptiles of Arkansas',
    tab: 'Reptiles',
    color: '#84703e',
    sample: 'Eastern Copperhead',
    scientific: 'Agkistrodon contortrix',
    slots: [
      'Adult male', 'Adult female', 'Juvenile',
      'Head detail', 'Scale texture', 'Markings',
      'Tail detail', 'Reproductive stage'
    ],
    panels: [
      'Identification', 'Key Differences',
      'At a Glance', 'Behavior & Ecology',
      'Habitat', 'Reproduction',
      'Similar Species', 'Safety'
    ]
  },
  tropical: {
    title: 'Tropical Plants & Houseplants',
    tab: 'Aroids',
    color: '#286b57',
    sample: 'Swiss Cheese Plant',
    scientific: 'Monstera deliciosa',
    slots: [
      'Mature plant', 'Mature leaf', 'Juvenile leaf',
      'Flower', 'Developing fruit', 'Mature fruit',
      'Seeds', 'Roots', 'Stem node'
    ],
    panels: [
      'Overview', 'Identification Features',
      'Quick Facts', 'Care & Cultivation',
      'Habitat & Origin', 'Toxicity',
      'Uses', 'Similar Species'
    ]
  },
  minerals: {
    title: 'Rocks, Minerals & Crystals',
    tab: 'Minerals',
    color: '#52653b',
    sample: 'Quartz',
    scientific: 'SiO₂ — Silicon Dioxide',
    slots: [
      'Main specimen', 'Variety 1', 'Variety 2',
      'Variety 3', 'Crystal termination',
      'Fracture', 'Crystal face',
      'Inclusions', 'Host rock'
    ],
    panels: [
      'Identification & Diagnostic Features',
      'Quick Facts', 'Formation & Geologic Setting',
      'Occurrence in Arkansas', 'Uses',
      'Associated Minerals', 'Field Notes'
    ]
  }
};

const style = document.createElement('style');

style.textContent = `
#templateStudio {
  margin-top:24px;
  padding:16px;
  border:1px solid #b49b65;
  border-radius:8px;
}
#templateStudio button,
#templateStudio select {
  margin:5px 0;
}
#nsPreview {
  overflow:auto;
  margin-top:16px;
  background:#dedbd3;
  padding:12px;
}
.ns-page {
  box-sizing:border-box;
  width:100%;
  max-width:816px;
  min-height:1056px;
  margin:auto;
  padding:24px;
  position:relative;
  color:#203623;
  background:#f7efd9;
  border:5px double #ac904c;
  font-family:Georgia,serif;
}
.ns-banner {
  background:#173b27;
  color:#f5dfa0;
  padding:12px 5px;
  text-align:center;
  border:3px double #c5a35c;
  letter-spacing:1px;
  font-weight:bold;
}
.ns-subtitle {
  font-size:11px;
  text-align:center;
}
.ns-heading {
  display:grid;
  grid-template-columns:2fr 1fr;
  gap:10px;
  margin-top:12px;
}
.ns-page h1 {
  font-family:Georgia,serif;
  font-size:30px;
  line-height:1.1;
  margin:10px 0 4px;
}
.ns-category {
  background:var(--section-color);
  color:#fff3d4;
  padding:6px;
  font-size:12px;
  text-align:center;
  border:1px solid #a68a43;
}
.ns-tab {
  position:absolute;
  top:100px;
  right:0;
  writing-mode:vertical-rl;
  padding:10px 5px;
  height:110px;
  text-align:center;
  background:var(--section-color);
  color:#fff3d4;
  border:1px solid #b49b65;
}
.ns-map {
  border:1px solid #ac904c;
  min-height:120px;
  margin-right:16px;
  padding:8px;
  text-align:center;
  font-size:11px;
}
.ns-map-space {
  min-height:75px;
  display:grid;
  place-items:center;
  color:#7d795f;
}
.ns-art {
  min-height:100px;
  background:#e5e5d3;
  border:1px solid #b49b65;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  overflow:hidden;
  text-align:center;
  font-size:12px;
  padding:5px;
}
.ns-art img {
  width:100%;
  height:100%;
  max-height:320px;
  object-fit:contain;
}
.ns-hero {
  min-height:230px;
  margin-top:12px;
}
.ns-slots {
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:5px;
  margin:8px 0;
}
.ns-panels {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:7px;
}
.ns-panel {
  border:1px solid #b49b65;
  border-radius:4px;
  overflow:hidden;
  background:#fff8e7;
}
.ns-panel h3 {
  margin:0;
  padding:5px 8px;
  background:#24462c;
  color:#fff3d4;
  font-size:14px;
}
.ns-panel p {
  padding:8px;
  margin:0;
  font-size:12px;
  white-space:pre-wrap;
  overflow-wrap:anywhere;
}
.ns-footer {
  margin-top:12px;
  border-top:1px solid #ac904c;
  padding-top:8px;
  font-style:italic;
  text-align:center;
}
.ns-safety {
  color:#8e211c;
  border:1px solid #8e211c;
  padding:8px;
  margin-top:10px;
  font-size:12px;
}
.ns-proof {
  text-align:center;
  font-size:10px;
  color:#795d32;
}
@media(max-width:600px) {
  .ns-page {padding:12px;}
  .ns-page h1 {font-size:24px;}
  .ns-panels {grid-template-columns:1fr;}
}
`;

document.head.append(style);

const studio = document.createElement('section');
studio.id = 'templateStudio';

studio.innerHTML = `
<h2>Template Studio</h2>
<p>Reusable field guide layouts — free preview mode.</p>

<label>Master template
<select id="nsFamily">
<option value="mammals">Mammals</option>
<option value="birds">Birds</option>
<option value="wildflowers">Wildflowers</option>
<option value="reptiles">Reptiles</option>
<option value="tropical">Tropical Plants</option>
<option value="minerals">Minerals</option>
</select>
</label>

<label>Reference design
<input id="nsReference" type="file"
accept="image/png,image/jpeg,image/webp,application/pdf">
</label>

<div id="nsReferencePreview"></div>

<label>Optional main specimen artwork
<input id="nsHero" type="file" accept="image/*">
</label>

<button type="button" id="nsTest">
Test Template — Free
</button>

<button type="button" id="nsPopulate">
Preview Selected Specimen
</button>

<p id="nsStatus" role="status"></p>
<div id="nsPreview"></div>
`;

editor.after(studio);

const $ = id => document.getElementById(id);

let heroUrl = '';
let referenceUrl = '';

function element(tag, text, parent, cls) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.textContent = text || '';
  if (parent) parent.append(n);
  return n;
}

function field(name) {
  return editor.elements.namedItem(name)?.value || '';
}

function panelContent(heading) {
  if (/identification|key differences/i.test(heading))
    return field('identification');
  if (/habitat|occurrence/i.test(heading))
    return field('habitat');
  if (/life cycle|reproduction/i.test(heading))
    return field('lifecycle');
  if (/safety|toxicity|medicinal/i.test(heading))
    return field('safety');
  if (/overview/i.test(heading))
    return field('description');
  return '';
}

function renderPage(test) {
  const t = templates[$('nsFamily').value];

  if (!test && !field('name')) {
    $('nsStatus').textContent =
      'Select a specimen from the inventory first.';
    return;
  }

  const preview = $('nsPreview');
  preview.replaceChildren();

  const page = element('article', '', preview, 'ns-page');

  page.style.setProperty('--section-color', t.color);

  const banner = element(
    'div',
    'THE NATURAL STATE NATURALIST',
    page,
    'ns-banner'
  );

  element(
    'div',
    'The Complete Arkansas Field Guide Collection',
    banner,
    'ns-subtitle'
  );

  element('div', t.tab, page, 'ns-tab');

  const heading = element('div', '', page, 'ns-heading');
  const title = element('div', '', heading);

  element('div', t.title, title, 'ns-category');

  element('h1', test ? t.sample : field('name'), title);

  element(
    'i',
    test ? t.scientific :
      field('scientific') || 'Scientific name pending',
    title
  );

  element(
    'p',
    test ? 'SAMPLE — REVIEW REQUIRED' :
      field('status') || 'Candidate',
    title
  );

  const map = element('div', '', heading, 'ns-map');

  element('strong', 'Arkansas Distribution', map);

  element(
    'div',
    'Verified county map reserved',
    map,
    'ns-map-space'
  );

  element('small', 'County data pending', map);

  const hero = element('div', '', page, 'ns-art ns-hero');

  if (heroUrl) {
    const img = element('img', '', hero);
    img.src = heroUrl;
    img.alt = 'User supplied artwork — review required';
  } else {
    element('strong', 'MAIN SPECIMEN ARTWORK', hero);
    element('small', 'Illustration placeholder', hero);
  }

  const slots = element('div', '', page, 'ns-slots');

  for (const slot of t.slots) {
    const box = element('div', '', slots, 'ns-art');
    element('strong', slot, box);
    element('small', 'Artwork pending', box);
  }

  const panels = element('div', '', page, 'ns-panels');

  for (const name of t.panels) {
    const panel = element('div', '', panels, 'ns-panel');
    element('h3', name, panel);
    element(
      'p',
      test ? 'Sample text area. Scientific review required.' :
        panelContent(name) || 'Research pending.',
      panel
    );
  }

  if (test || field('safety')) {
    element(
      'div',
      test ? 'Safety information reserved for verified guidance.' :
        field('safety'),
      page,
      'ns-safety'
    );
  }

  element('div', 'Stay Wild, Stay Curious.', page, 'ns-footer');

  element(
    'div',
    'WORKING PROOF — NOT PRINT READY',
    page,
    'ns-proof'
  );

  $('nsStatus').textContent =
    'Preview created. No paid API request was made.';
}

$('nsTest').onclick = () => renderPage(true);

$('nsPopulate').onclick = () => renderPage(false);

$('nsReference').onchange = () => {
  const f = $('nsReference').files[0];
  const target = $('nsReferencePreview');
  target.replaceChildren();

  if (referenceUrl) URL.revokeObjectURL(referenceUrl);
  referenceUrl = '';

  if (!f) return;

  referenceUrl = URL.createObjectURL(f);

  if (f.type.startsWith('image/')) {
    const img = element('img', '', target);
    img.src = referenceUrl;
    img.style.maxWidth = '100%';
    img.style.maxHeight = '420px';
    img.alt = 'Reference design';
  } else {
    const a = element('a', 'View reference PDF', target);
    a.href = referenceUrl;
    a.target = '_blank';
    a.rel = 'noopener';
  }

  $('nsStatus').textContent =
    'Reference loaded for this session.';
};

$('nsHero').onchange = () => {
  if (heroUrl) URL.revokeObjectURL(heroUrl);

  const f = $('nsHero').files[0];
  heroUrl = f ? URL.createObjectURL(f) : '';

  $('nsStatus').textContent =
    'Artwork selected. Generate a preview to view it.';
};
