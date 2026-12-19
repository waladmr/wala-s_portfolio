import json, re, sys, pathlib
racine = pathlib.Path(__file__).resolve().parents[2]
dico = set()
for f in ['js/i18n-dict.js', 'js/academy/academy-dict.js']:
    for k in re.findall(r'^\s*("(?:[^"\\]|\\.)*")\s*:\s*\[', (racine / f).read_text(), re.M):
        dico.add(json.loads(k))
textes = {}
motifs = [r"\bT\(\s*'((?:[^'\\]|\\.)+)'\s*\)", r'\bT\(\s*"((?:[^"\\]|\\.)+)"\s*\)', r"\bt\(\s*'((?:[^'\\]|\\.)+)'\s*\)", r'\bt\(\s*"((?:[^"\\]|\\.)+)"\s*\)',
          r"\bhead\(\s*'((?:[^'\\]|\\.)+)'\s*,\s*'((?:[^'\\]|\\.)+)'\s*,\s*'((?:[^'\\]|\\.)+)'",
          r'\bhead\(\s*\'((?:[^\'\\]|\\.)+)\'\s*,\s*\'((?:[^\'\\]|\\.)+)\'\s*,\s*"((?:[^"\\]|\\.)+)"',
          r"\b(?:titre|desc|k): '((?:[^'\\]|\\.)+)'", r"\b(?:titre|desc|k): \"((?:[^\"\\]|\\.)+)\""]
for f in sorted((racine / 'js/academy').glob('*.js')):
    if f.name == 'academy-dict.js':
        continue
    src = f.read_text()
    for m in motifs:
        for g in re.findall(m, src):
            for s in (g if isinstance(g, tuple) else (g,)):
                s = re.sub(r'\\(.)', r'\1', s)
                if f.name == 'academy-tableau.js' and m.startswith(r"\b(?:titre"):
                    continue
                if s and len(s) > 6 and not re.fullmatch(r"[\W\d_]*", s) and '${' not in s:
                    textes.setdefault(s, f.name)
manque = sorted((s, f) for s, f in textes.items() if s not in dico)
for s, f in manque:
    print(f'{f}\t{s}')
print(f'\n{len(textes)} textes, {len(manque)} sans traduction', file=sys.stderr)
sys.exit(1 if manque else 0)
