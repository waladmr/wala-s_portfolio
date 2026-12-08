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

# ---------------------------------------------------------------------
# Variante « Yousfi Admin » : même emblème + bandeau doré « ADMIN »
#   python3 faire_icones.py academy-logo.jpg --admin
# ---------------------------------------------------------------------
if '--admin' in sys.argv:
    from PIL import ImageFont
    POLICE = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

    def bandeau(im, cy, largeur):
        """Pastille dorée « ADMIN » centrée horizontalement, à la hauteur cy (fraction)."""
        n = im.width
        w, h = int(n * largeur), int(n * largeur * 0.30)
        x, y = (n - w) // 2, int(n * cy - h / 2)
        calque = Image.new('RGBA', im.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(calque)
        d.rounded_rectangle((x + 6, y + 10, x + w + 6, y + h + 10), h // 2, fill=(0, 0, 0, 110))   # ombre
        calque = calque.filter(ImageFilter.GaussianBlur(8))
        d = ImageDraw.Draw(calque)
        d.rounded_rectangle((x, y, x + w, y + h), h // 2, fill=(211, 167, 92, 255), outline=(255, 236, 190, 255), width=max(2, n // 220))
        f = ImageFont.truetype(POLICE, int(h * 0.58))
        t = 'ADMIN'
        b = d.textbbox((0, 0), t, font=f)
        d.text((x + (w - (b[2] - b[0])) / 2 - b[0], y + (h - (b[3] - b[1])) / 2 - b[1]), t, font=f, fill=(20, 16, 8, 255))
        out = im.convert('RGBA'); out.alpha_composite(calque); return out

    bandeau(Image.open('icone-1024.png'), 0.83, 0.56).convert('RGB').save('admin-icone-1024.png')
    bandeau(Image.open('adaptive-avant-plan-1024.png'), 0.70, 0.40).save('admin-adaptive-avant-plan-1024.png')
    print('admin ok')
