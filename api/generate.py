from http.server import BaseHTTPRequestHandler
import os, json, urllib.request, urllib.error

def request(url, headers, data=None):
    with urllib.request.urlopen(
        urllib.request.Request(url, headers=headers, data=data),
        timeout=150
    ) as r:
        return json.load(r)

class handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def do_POST(self):
        try:
            owner = os.environ.get('STUDIO_OWNER_ID')
            key = os.environ.get('OPENAI_API_KEY')

            if not owner or not key:
                return self.reply(503, {
                    'error': 'Server configuration missing'
                })

            token = self.headers.get('Authorization', '')

            if not token.startswith('Bearer '):
                return self.reply(401, {
                    'error': 'Sign in required'
                })

            headers = {
                'Authorization': token,
                'apikey': 'sb_publishable_nDWDQlOtsFr8Z-DIzyUqEw_WlBSW2Ed'
            }

            try:
                user = request(
                    'https://nvdcqfqxkoqgimevfdsv.supabase.co/auth/v1/user',
                    headers
                )
            except Exception:
                return self.reply(401, {
                    'error': 'Session invalid'
                })

            if user.get('id') != owner:
                return self.reply(403, {
                    'error': 'Owner only'
                })

            n = int(self.headers.get('Content-Length', '0'))

            if not 0 < n <= 4096:
                return self.reply(400, {
                    'error': 'Invalid request size'
                })

            body = json.loads(self.rfile.read(n))
            name = str(body.get('name', ''))[:200]
            scientific = str(body.get('scientific', ''))[:200]

            if not name.strip():
                return self.reply(400, {
                    'error': 'Specimen required'
                })

            prompt = (
                f'Create one scientifically accurate natural history '
                f'specimen illustration of {name} ({scientific}). '
                'Realistic morphology and proportions, neutral ivory '
                'background, complete specimen, fine diagnostic detail. '
                'No text, labels, borders, maps or other species. '
                'Illustration for review, not documentary evidence.'
            )

            result = request(
                'https://api.openai.com/v1/images/generations',
                {
                    'Authorization': 'Bearer ' + key,
                    'Content-Type': 'application/json'
                },
                json.dumps({
                    'model': 'gpt-image-1',
                    'prompt': prompt,
                    'size': '1024x1024',
                    'quality': 'medium',
                    'n': 1,
                    'output_format': 'jpeg',
                    'output_compression': 85
                }).encode()
            )

            self.reply(200, {
                'image': result['data'][0]['b64_json']
            })

        except urllib.error.HTTPError as e:
            self.reply(502, {
                'error': f'Image provider returned HTTP {e.code}. Check API billing and model access.'
            })

        except Exception:
            self.reply(500, {
                'error': 'Generation failed or timed out. Check provider usage before retrying.'
            })
