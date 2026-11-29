import sqlite3,json,os,io,csv,html,uuid,shutil
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlparse,parse_qs
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,PageBreak,Image,KeepTogether
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.utils import ImageReader
from xml.sax.saxutils import escape
ROOT=Path(__file__).resolve().parent; DATA=Path(os.environ.get('NATURALIST_DATA',ROOT/'data'));DATA.mkdir(parents=True,exist_ok=True);(DATA/'art').mkdir(exist_ok=True)
def db():
 c=sqlite3.connect(DATA/'studio.sqlite');c.row_factory=sqlite3.Row;return c
with db() as c:
 c.executescript('CREATE TABLE IF NOT EXISTS volumes(id INTEGER PRIMARY KEY,title TEXT); CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY, name TEXT NOT NULL, scientific TEXT, volume INTEGER, section TEXT, status TEXT, description TEXT, identification TEXT, habitat TEXT, lifecycle TEXT, safety TEXT, sources TEXT, artwork TEXT); CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY);')
 if not c.execute('SELECT 1 FROM meta WHERE key="seed"').fetchone():
  s=json.loads((ROOT/'seed.json').read_text());c.executemany('INSERT INTO volumes VALUES (?,?)',[(r[0],r[1]) for r in s['Volumes'][1:] if r[0]])
  for r in s['Specimen Inventory'][1:]:
   if r[0]:c.execute('INSERT OR IGNORE INTO entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',(r[0],r[1],r[2] or '',r[3],r[4] or 'Unassigned','Candidate','','','','',r[10] or '',r[7] or '',''))
  c.execute('INSERT INTO meta VALUES ("seed")')
FIELDS=['id','name','scientific','volume','section','status','description','identification','habitat','lifecycle','safety','sources','artwork']
def export(v):
 with db() as c:
  title=c.execute('SELECT title FROM volumes WHERE id=?',(v,)).fetchone()[0]; rows=c.execute('SELECT * FROM entries WHERE volume=? ORDER BY section,name,id',(v,)).fetchall()
 out=io.BytesIO(); styles=getSampleStyleSheet();styles.add(ParagraphStyle(name='Forest',fontName='Times-Bold',fontSize=26,leading=30,textColor=colors.HexColor('#254b37'),spaceAfter=12));styles.add(ParagraphStyle(name='BodyN',fontName='Times-Roman',fontSize=11,leading=15,spaceAfter=8));story=[]
 def p(t,style='BodyN'):return Paragraph(escape(str(t or 'Not yet documented')).replace('\n','<br/>'),styles[style])
 story.extend([Spacer(1,100),p('THE NATURAL STATE NATURALIST','Forest'),p(f'Volume {v} — {title}','Forest'),p('Tiffany Stark'),p('WORKING PROOF • Unverified entries may be incomplete. AI artwork, if present, is illustrative and not a sole basis for identification.'),PageBreak()]);
 for r in rows:
  story.extend([p(r['section']),p(r['name'],'Forest'),p(r['scientific']),p(r['id']+' | '+r['status'])]);a=DATA/'art'/Path(r['artwork'] or '_').name
  if a.is_file():
   im=ImageReader(str(a));w,h=im.getSize();scale=min(450/w,220/h);story.append(Image(str(a),width=w*scale,height=h*scale))
  else:story.append(p('Illustration pending'))
  for key,label in [('description','Overview'),('identification','Identification'),('habitat','Habitat & distribution'),('lifecycle','Life history'),('safety','Safety & conservation'),('sources','Sources')]:story.extend([p(label,'Heading3'),p(r[key])])
  story.append(PageBreak())
 story.append(p('Alphabetical inventory','Forest'))
 for r in sorted(rows,key=lambda r:r['name'].lower()):story.append(p(r['name']+' — '+r['id']))
 def footer(c,d):
  c.setStrokeColor(colors.HexColor('#b69b65'));c.line(36,36,576,36);c.setFont('Times-Roman',9);c.drawString(36,23,'WORKING PROOF | Stay Wild, Stay Curious');c.drawRightString(576,23,str(d.page))
 SimpleDocTemplate(out,pagesize=(612,792),leftMargin=42,rightMargin=42,topMargin=42,bottomMargin=48).build(story,onFirstPage=footer,onLaterPages=footer);return out.getvalue()
class Handler(BaseHTTPRequestHandler):
 def send(self,b,typ='application/json',status=200):
  if not isinstance(b,bytes):b=json.dumps(b).encode() if typ=='application/json' else b.encode()
  self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def do_GET(self):
  u=urlparse(self.path);q=parse_qs(u.query)
  try:
   with db() as c:
    if u.path=='/':return self.send((ROOT/'index.html').read_text(),'text/html; charset=utf-8')
    if u.path=='/api/volumes':return self.send([dict(r) for r in c.execute('SELECT v.*,count(e.id) count FROM volumes v LEFT JOIN entries e ON e.volume=v.id GROUP BY v.id')])
    if u.path=='/api/entries':return self.send([dict(r) for r in c.execute('SELECT * FROM entries WHERE volume=? ORDER BY name',(int(q['v'][0]),))])
    if u.path=='/export':return self.send(export(int(q['v'][0])),'application/pdf')
    if u.path=='/backup':return self.send([dict(r) for r in c.execute('SELECT * FROM entries')])
   self.send({'error':'Not found'},status=404)
  except Exception as e:self.send({'error':str(e)},status=400)
 def do_POST(self):
  try:
   n=int(self.headers.get('Content-Length',0));assert n<=25_000_000,'File too large';b=self.rfile.read(n)
   if self.path=='/api/art':
    from PIL import Image as PILImage
    im=PILImage.open(io.BytesIO(b));im.load();name=uuid.uuid4().hex+'.png';im.convert('RGB').save(DATA/'art'/name);return self.send({'artwork':name})
   d=json.loads(b)
   with db() as c:
    if self.path=='/api/save':
     assert d['id'].strip() and d['name'].strip();assert c.execute('SELECT 1 FROM volumes WHERE id=?',(d['volume'],)).fetchone();c.execute('INSERT INTO entries VALUES ('+','.join('?'*len(FIELDS))+') ON CONFLICT(id) DO UPDATE SET '+','.join(f'{k}=excluded.{k}' for k in FIELDS[1:]),[d.get(k,'') for k in FIELDS]);return self.send({'ok':True})
    if self.path=='/api/import':
     rows=list(csv.DictReader(io.StringIO(d['csv'].lstrip('\ufeff'))));count=0
     for r in rows:
      assert r.get('id') and r.get('name') and c.execute('SELECT 1 FROM volumes WHERE id=?',(int(r['volume']),)).fetchone(),'Invalid ID, name or volume';cur=c.execute('INSERT OR IGNORE INTO entries VALUES ('+','.join('?'*len(FIELDS))+')',[r.get(k,'Candidate' if k=='status' else '') for k in FIELDS]);count+=cur.rowcount
     return self.send({'added':count,'skipped':len(rows)-count})
   self.send({'error':'Not found'},status=404)
  except Exception as e:self.send({'error':str(e)},status=400)
if __name__=='__main__':
 print('Open http://127.0.0.1:8765');ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
