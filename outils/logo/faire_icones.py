"""Nouvelle icône Yousfi Academy : l'emblème du logo (Y + engrenage + toque + livre),
sans le texte, agrandi et posé sur un fond bleu nuit dégradé."""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math, sys
SRC = sys.argv[1]           # academy-logo.jpg (512x512)
N = 1024

def fond(n):
    """Dégradé radial bleu nuit, plus clair en haut au centre."""
    g = Image.new('RGB', (n, n))
    px = g.load()
    c1, c2 = (16, 44, 96), (3, 9, 22)
    cx, cy, r = n * 0.5, n * 0.42, n * 0.75
    for y in range(n):
        for x in range(n):
            t = min(1, math.hypot(x - cx, y - cy) / r) ** 1.3
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return g

def embleme(largeur):
    im = Image.open(SRC).convert('RGB').crop((50, 6, 462, 312))      # sans le texte
    im = im.resize((largeur, round(largeur * im.height / im.width)), Image.LANCZOS)
    # masque elliptique doux : l'emblème se fond dans le fond, sans bord carré
    m = Image.new('L', im.size, 0)
    d = ImageDraw.Draw(m)
    w, h = im.size
    d.ellipse((w * 0.02, h * 0.0, w * 0.98, h * 1.02), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(w * 0.045))
    # couper aussi les éléments sombres du fond d'origine (garder la lumière de l'emblème)
    lum = im.convert('L').point(lambda v: 255 if v > 38 else int(v * 255 / 38))
    m = ImageChops.multiply(m, lum.filter(ImageFilter.GaussianBlur(2)))
    im.putalpha(m)
    return im

def icone(n, part, fond_plein=True, decal=0.0):
    """part = largeur de l'emblème / côté de l'icône."""
    base = fond(n).convert('RGBA') if fond_plein else Image.new('RGBA', (n, n), (0, 0, 0, 0))
    e = embleme(round(n * part))
    x = (n - e.width) // 2
    y = (n - e.height) // 2 + round(n * decal)
    base.alpha_composite(e, (x, y))
    return base

grande = icone(N, 0.92)
grande.convert('RGB').save('icone-1024.png')
icone(N, 0.70).convert('RGB').save('icone-maskable-1024.png')          # zone sûre 80 %
icone(N, 0.66, fond_plein=False).save('adaptive-avant-plan-1024.png')  # Android 8+ : 66 % visible
fond(N).save('adaptive-fond-1024.png')
print('ok')
