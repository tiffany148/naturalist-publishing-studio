import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {config} from './config.js';

const db = createClient(config.url, config.key);
const editor = document.getElementById('editor');
const panel = document.createElement('section');

panel.innerHTML = `
<h3>AI Artwork Generator</h3>
<p>Paid request. Review scientific accuracy before saving.</p>
<button type="button">Generate AI artwork</button>
<p role="status"></p>
<img alt="Generated specimen preview" hidden style="max-width:100%;width:400px">
<button type="button" hidden>Use preview in artwork upload</button>
`;

editor.after(panel);

const [generate, use] = panel.querySelectorAll('button');
const status = panel.querySelector('[role=status]');
const img = panel.querySelector('img');

let file, id;

generate.onclick = async () => {
    const name = editor.elements.namedItem('name').value;
    const scientific = editor.elements.namedItem('scientific').value;
    id = editor.elements.namedItem('id').value;

    if (!name || !id || !editor.elements.namedItem('id').readOnly) {
        status.textContent = 'Select a saved specimen first.';
        return;
    }

    if (!confirm('Generate one paid AI illustration for ' + name + '?')) return;

    generate.disabled = true;
    use.hidden = true;
    img.hidden = true;
    file = null;

    status.textContent = 'Generating artwork. Please wait...';

    try {
        const {data} = await db.auth.getSession();

        const r = await fetch('/api/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + data.session.access_token
            },
            body: JSON.stringify({name, scientific})
        });

        const j = await r.json();

        if (!r.ok) throw Error(j.error || 'Generation failed');

        const bytes = Uint8Array.from(atob(j.image), c => c.charCodeAt(0));

        file = new File([bytes], id + '.jpg', {
            type: 'image/jpeg'
        });

        if (img.src.startsWith('blob:')) {
            URL.revokeObjectURL(img.src);
        }

        img.src = URL.createObjectURL(file);
        img.hidden = false;
        use.hidden = false;

        status.textContent = 'Review preview for ' + name + '.';

    } catch (e) {
        status.textContent = e.message;
    } finally {
        generate.disabled = false;
    }
};

use.onclick = () => {
    if (!file || editor.elements.namedItem('id').value !== id) {
        status.textContent = 'Select the original specimen again.';
        return;
    }

    const dt = new DataTransfer();
    dt.items.add(file);

    document.getElementById('art').files = dt.files;

    status.textContent = 'Preview selected. Use the existing Upload artwork button to save; this replaces the current artwork reference.';
};
