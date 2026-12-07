import glob
import re
import sys

V = sys.argv[1] if len(sys.argv) > 1 else '20261207a'
pat = re.compile(r'((?:\.\./)*assets/(?:app\.js|data\.js|style\.css|chat\.js|chat-knowledge\.js))(\?v=[^"\']*)?(["\'])')
n = 0
files = 0
for f in glob.glob('**/*.html', recursive=True):
    s = open(f, encoding='utf-8').read()
    s2, c = pat.subn(lambda m: m.group(1) + '?v=' + V + m.group(3), s)
    if c:
        open(f, 'w', encoding='utf-8').write(s2)
        n += c
        files += 1
print('refs', n, 'files', files)
