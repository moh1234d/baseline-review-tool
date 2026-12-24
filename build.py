"""Builds dist/index.html (and dist/Baseline_Review_Tool_v<VERSION>.html) from src/ and the npm libraries."""
import os, gzip, base64, json
root = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(root, 'src') + os.sep
FILES = ['engine1','engine2','engine3','engine4','engine5','engine6','engine7','xerfields','engine8','engine9','engine10','engine11','engine12','engine13','engine14','engine15','engine16','engine17','engine18','engine19','engine20','engine21','engine22','engine23','engine24'] + ['app%d' % i for i in range(1, 57)]
EFILES = [f for f in FILES if not f.startswith('app')]
js = ''.join(open(src + f + '.js', encoding='utf-8').read() + '\n' for f in FILES)
esrc = ''.join(open(src + f + '.js', encoding='utf-8').read() + '\n' for f in EFILES)
NM = os.path.join(root, 'node_modules') + os.sep
LIBF = {'xlsx':'xlsx/dist/xlsx.full.min.js','exceljs':'exceljs/dist/exceljs.min.js','docx':'docx/build/index.umd.js','jszip':'jszip/dist/jszip.min.js','pdfjs':'pdfjs-dist/build/pdf.min.js','pdfworker':'pdfjs-dist/build/pdf.worker.min.js'}
LD = {k: base64.b64encode(gzip.compress(open(NM + v, 'rb').read(), 9)).decode() for k, v in LIBF.items()}
VER = open(src + 'VERSION').read().strip()
# user guide (v9.92): one JPEG per page + the page list of each tool; the in-tool viewer and the PDF downloads are made from these
GD = os.path.join(src, 'guide') + os.sep
gj = lambda f: json.load(open(GD + f, encoding='utf-8'))
GUIDE = 'const GUIDE=' + json.dumps({'ver': open(GD + 'VERSION').read().strip(), 'order': gj('order.json'), 'pages': gj('pages.json'), 'img': {s: base64.b64encode(open(GD + s + '.jpg', 'rb').read()).decode() for s in gj('order.json')}}) + ';\n'
esrc = esrc.replace("E.VERSION = '1.0'", "E.VERSION = '" + VER + "'")
js = GUIDE + 'const LIBDATA=' + json.dumps(LD) + ';\nconst ENGINE_SRC=' + json.dumps(esrc) + ';\n' + js
# Schedule recovery and revision (src/srrt): styles (scoped to #srrt) and markup (IDs rr-*) go into the page – a native section from v9.51, the engine runs in a Web Worker,
# the UI runs inside srrtBoot(root, BRT) so none of its names are global.
SR = os.path.join(src, 'srrt') + os.sep; rd = lambda f: open(SR + f, encoding='utf-8').read()
js = ('const SRRT_CSS=' + json.dumps(rd('style.css')) + ';\nconst SRRT_HTML=' + json.dumps(rd('body.html')) + ';\nfunction srrtBoot(root, BRT) {\n' + rd('ui.js') + '\n' + rd('dash.js') + '\n}\n') + js
html = open(src + 'shell.html', encoding='utf-8').read().replace('/*__JS__*/', js.replace('</script>', '<\\/script>').replace("E.VERSION = '1.0'", "E.VERSION = '" + VER + "'")).replace('__VERSION__', VER)
out = os.path.join(root, 'dist'); os.makedirs(out, exist_ok=True)
for name in ('index.html', 'Baseline_Review_Tool_v' + VER + '.html'):
    open(os.path.join(out, name), 'w', encoding='utf-8').write(html)
open(os.path.join(out, '_headers'), 'w').write(open(os.path.join(root, '_headers')).read())
# app icon, manifest and service worker (v9.77): installable app
import shutil; os.makedirs(os.path.join(out, 'icons'), exist_ok=True); PW = os.path.join(src, 'pwa')
for f in os.listdir(PW): shutil.copy(os.path.join(PW, f), os.path.join(out, f) if f in ('manifest.webmanifest', 'sw.js') else os.path.join(out, 'icons', f))
shutil.copy(os.path.join(PW, 'favicon-32.png'), os.path.join(out, 'favicon.ico'))
print(len(html) // 1024, 'KB -> dist/index.html  v' + VER)
# Offline check copies: python3 build.py --offline-rev N  ->  dist/Baseline_Review_Tool_v<VER>_OFFLINE_R<NN>.html
# The revision shows in the version badge; index.html (the published file) never carries it.
import sys
if '--offline-rev' in sys.argv:
    rev = 'R%02d' % int(sys.argv[sys.argv.index('--offline-rev') + 1]); shown = VER + ' · OFFLINE ' + rev; tag = VER + '_OFFLINE_' + rev
    off = open(src + 'shell.html', encoding='utf-8').read().replace('/*__JS__*/', js.replace('</script>', '<\\/script>').replace("E.VERSION = '" + VER + "'", "E.VERSION = '" + tag + "'").replace("E.VERSION = '1.0'", "E.VERSION = '" + tag + "'")).replace('__VERSION__', shown)
    name = 'Baseline_Review_Tool_v' + VER + '_OFFLINE_' + rev + '.html'; open(os.path.join(out, name), 'w', encoding='utf-8').write(off); print('offline copy ->', name)
