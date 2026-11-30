import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {config} from './config.js';

const db = createClient(config.url, config.key);
const $ = id => document.getElementById(id);

const panel = document.createElement('section');

panel.style.cssText =
  'padding:16px;margin:16px 0;border:1px solid #b49b65;border-radius:8px';

panel.innerHTML = `
<h2>Reference Crop Studio</h2>

<p>Separate individual pages from combined reference images.</p>

<label>Original reference image
<input id="rcFile" type="file"
accept="image/png,image/jpeg,image/webp">
</label>

<div>
<button type="button" id="rcFull">Full Image</button>
<button type="button" id="rcLeft">Left Page</button>
<button type="button" id="rcRight">Right Page</button>
</div>

<div id="rcControls">
<label>Left edge (%)
<input id="rcX" type="range" min="0" max="99" value="0">
</label>

<label>Top edge (%)
<input id="rcY" type="range" min="0" max="99" value="0">
</label>

<label>Width (%)
<input id="rcW" type="range" min="1" max="100" value="100">
</label>

<label>Height (%)
<input id="rcH" type="range" min="1" max="100" value="100">
</label>
</div>

<h3>Original & Crop Selection</h3>

<canvas id="rcOriginal"
style="width:100%;height:auto;display:block">
</canvas>

<h3>Individual Page Preview</h3>

<canvas id="rcPreview"
style="width:100%;max-width:600px;height:auto;display:block">
</canvas>

<button type="button" id="rcPreserve">
Save Original Reference
</button>

<button type="button" id="rcUse">
Use Cropped Page as Reference
</button>

<h3>Saved Original Images</h3>

<button type="button" id="rcLibrary">
Load Original Image Library
</button>

<div id="rcSaved"></div>

<p id="rcStatus" role="status"></p>
`;

$('templateStudio').prepend(panel);

let original = null;
let sourceFile = null;

function status(text) {
  $('rcStatus').textContent = text;
}

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

async function owner() {
  const result = check(await db.auth.getUser());
  if (!result.user) throw Error('Sign in first.');
  return result.user.id;
}

function run(fn) {
  return async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await fn();
    } catch (error) {
      status(error.message || String(error));
    } finally {
      button.disabled = false;
    }
  };
}

function validate(file) {
  if (!file) throw Error('Choose an image first.');

  if (!['image/png','image/jpeg','image/webp']
    .includes(file.type)) {
    throw Error('Choose a PNG, JPEG or WebP image.');
  }

  if (file.size > 10000000) {
    throw Error('Choose an image under 10 MB.');
  }
}

async function loadImage(file) {
  validate(file);

  const url = URL.createObjectURL(file);

  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    original = img;
    sourceFile = file;

    setCrop(0, 0, 100, 100);

    status(
      'Image loaded: ' +
      img.naturalWidth + ' × ' +
      img.naturalHeight + ' pixels.'
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

function setCrop(x, y, w, h) {
  $('rcX').value = x;
  $('rcY').value = y;
  $('rcW').value = w;
  $('rcH').value = h;
  render();
}

function cropRect() {
  const x = Number($('rcX').value);
  const y = Number($('rcY').value);

  const w = Math.min(
    Number($('rcW').value), 100 - x
  );

  const h = Math.min(
    Number($('rcH').value), 100 - y
  );

  const iw = original.naturalWidth;
  const ih = original.naturalHeight;

  const sx = Math.floor(iw * x / 100);
  const sy = Math.floor(ih * y / 100);

  return {
    x: sx,
    y: sy,
    w: Math.max(1, Math.floor(iw * w / 100)),
    h: Math.max(1, Math.floor(ih * h / 100))
  };
}

function render() {
  if (!original) return;

  const r = cropRect();
  const canvas = $('rcOriginal');

  const scale = Math.min(
    1, 1200 / original.naturalWidth
  );

  canvas.width = Math.max(
    1, Math.round(original.naturalWidth * scale)
  );

  canvas.height = Math.max(
    1, Math.round(original.naturalHeight * scale)
  );

  const ctx = canvas.getContext('2d');

  ctx.drawImage(
    original, 0, 0, canvas.width, canvas.height
  );

  const xs = canvas.width / original.naturalWidth;
  const ys = canvas.height / original.naturalHeight;

  const x = r.x * xs;
  const y = r.y * ys;
  const w = r.w * xs;
  const h = r.h * ys;

  ctx.fillStyle = 'rgba(0,0,0,0.55)';

  ctx.fillRect(0, 0, canvas.width, y);
  ctx.fillRect(0, y+h, canvas.width, canvas.height-y-h);
  ctx.fillRect(0, y, x, h);
  ctx.fillRect(x+w, y, canvas.width-x-w, h);

  ctx.strokeStyle = '#00d5bd';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  const preview = $('rcPreview');

  const ps = Math.min(1, 1200 / Math.max(r.w,r.h));

  preview.width = Math.max(1, Math.round(r.w * ps));
  preview.height = Math.max(1, Math.round(r.h * ps));

  preview.getContext('2d').drawImage(
    original,
    r.x, r.y, r.w, r.h,
    0, 0, preview.width, preview.height
  );

  status(
    'Crop: ' + r.w + ' × ' + r.h +
    ' original pixels.'
  );
}

$('rcFile').onchange = async () => {
  try {
    const file = $('rcFile').files[0];
    if (file) await loadImage(file);
  } catch (error) {
    status(error.message);
  }
};

$('rcFull').onclick = () => setCrop(0,0,100,100);
$('rcLeft').onclick = () => setCrop(0,0,50,100);
$('rcRight').onclick = () => setCrop(50,0,50,100);

for (const id of ['rcX','rcY','rcW','rcH']) {
  $(id).oninput = render;
}

$('rcPreserve').onclick = run(async () => {
  validate(sourceFile);

  const uid = await owner();

  const ext = {
    'image/png':'png',
    'image/jpeg':'jpg',
    'image/webp':'webp'
  }[sourceFile.type];

  const path = uid + '/reference-originals/' +
    crypto.randomUUID() + '.' + ext;

  check(await db.storage.from('studio-art')
    .upload(path, sourceFile, {
      contentType: sourceFile.type,
      upsert: false
    }));

  status('Original reference saved without cropping.');
});

$('rcLibrary').onclick = run(async () => {
  const uid = await owner();
  const base = uid + '/reference-originals';

  const bucket = db.storage.from('studio-art');

  const files = check(await bucket.list(base, {
    limit: 100,
    sortBy: {
      column: 'created_at',
      order: 'desc'
    }
  }));

  const library = $('rcSaved');
  library.replaceChildren();

  for (const file of files) {
    if (!/\.(png|jpg|webp)$/i.test(file.name))
      continue;

    const path = base + '/' + file.name;

    const url = check(
      await bucket.createSignedUrl(path, 600)
    ).signedUrl;

    const button = document.createElement('button');
    button.type = 'button';

    const img = document.createElement('img');
    img.src = url;
    img.alt = 'Saved original reference';
    img.style.cssText =
      'width:140px;height:100px;object-fit:contain';

    button.append(img);

    button.onclick = run(async () => {
      const blob = check(await bucket.download(path));

      const type = file.name.endsWith('.png')
        ? 'image/png'
        : file.name.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';

      await loadImage(new File(
        [blob], file.name, {type}
      ));
    });

    library.append(button);
  }

  status('Original reference library loaded.');
});

$('rcUse').onclick = run(async () => {
  if (!original) throw Error('Load an image first.');

  const r = cropRect();

  const canvas = document.createElement('canvas');

  canvas.width = r.w;
  canvas.height = r.h;

  canvas.getContext('2d').drawImage(
    original,
    r.x, r.y, r.w, r.h,
    0, 0, r.w, r.h
  );

  const blob = await new Promise(resolve =>
    canvas.toBlob(resolve, 'image/png')
  );

  if (!blob) throw Error('Crop could not be created.');

  if (blob.size > 10000000) {
    throw Error('Cropped image exceeds 10 MB.');
  }

  const file = new File(
    [blob],
    $('nsFamily').value + '-reference.png',
    {type:'image/png'}
  );

  const transfer = new DataTransfer();
  transfer.items.add(file);

  $('nsReference').files = transfer.files;

  $('nsReference').dispatchEvent(
    new Event('change', {bubbles:true})
  );

  status(
    'Cropped page selected. Tap Save Reference Template ' +
    'to store it under the chosen template family.'
  );
});
