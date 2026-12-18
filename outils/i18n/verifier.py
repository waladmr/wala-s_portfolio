"""Vérifie que chaque texte affiché par l'Académie a sa traduction (anglais, espagnol, arabe).
Usage : python3 outils/i18n/verifier.py   → liste les textes sans traduction (code de sortie 1 s'il en manque).
Repère les textes passés à T('…') / t('…'), les titres de head('…', '…', '…'), les libellés des badges et des grades."""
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
                s = re.sub(r'\\(.)', r'\1', s)          # échappements JavaScript (\' \" \\) → texte affiché
                if f.name == 'academy-tableau.js' and m.startswith(r"\b(?:titre"):
                    continue                     # clés internes du tableau blanc (k: 'espace'…), pas du texte affiché
                if s and len(s) > 6 and not re.fullmatch(r"[\W\d_]*", s) and '${' not in s:
                    textes.setdefault(s, f.name)
manque = sorted((s, f) for s, f in textes.items() if s not in dico)
for s, f in manque:
    print(f'{f}\t{s}')
print(f'\n{len(textes)} textes, {len(manque)} sans traduction', file=sys.stderr)
sys.exit(1 if manque else 0)
