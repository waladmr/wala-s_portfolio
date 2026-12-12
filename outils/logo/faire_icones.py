"""Icônes de Yousfi Academy à partir du kit de logos officiel (assets/branding/).

Usage (les fichiers sont créés dans le dossier courant) :
    python3 faire_icones.py <dossier assets/branding> [--admin]

Fichiers produits :
    icone-1024.png                 icône carrée (bleu marine + Y), = icône App Store / Google Play
    icone-maskable-1024.png        même logo réduit dans la zone sûre (icône « maskable » des PWA)
    adaptive-fond-1024.png         fond des icônes adaptatives Android 8+ (bleu marine uni)
    adaptive-avant-plan-1024.png   avant-plan transparent (le « Y » seul) pour Android 8+
    avec --admin : admin-icone-1024.png et admin-adaptive-avant-plan-1024.png (bandeau doré « ADMIN »)

Couleurs du kit : bleu marine #031D3A, ivoire #F5F0E6, or #E2AE4F.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BRANDING = sys.argv[1]
N = 1024
MARINE = (3, 29, 58)
OR = (226, 174, 79)
OR_CLAIR = (247, 215, 138)


def ouvrir(nom):
    return Image.open(os.path.join(BRANDING, nom)).convert('RGBA')


def centrer(calque, image, largeur_rel, decal_y=0.0):
    """Pose « image » centrée sur « calque », à la largeur relative donnée."""
    w = round(calque.width * largeur_rel)
    h = round(image.height * w / image.width)
    im = image.resize((w, h), Image.LANCZOS)
    calque.alpha_composite(im, ((calque.width - w) // 2, (calque.height - h) // 2 + round(calque.height * decal_y)))
    return calque


icone = ouvrir('app-icon-1024.png').resize((N, N), Image.LANCZOS)
marque = ouvrir('mark-fond-sombre-1456.png')            # le « Y » ivoire, toque et orbite dorées, fond transparent

icone.convert('RGB').save('icone-1024.png')
Image.new('RGB', (N, N), MARINE).save('adaptive-fond-1024.png')
# Android découpe l'icône adaptative dans le cercle central (66 % du côté) : marque à 50 %
centrer(Image.new('RGBA', (N, N), (0, 0, 0, 0)), marque, 0.50).save('adaptive-avant-plan-1024.png')
# « maskable » (PWA) : zone sûre = cercle de 80 % → marque à 64 % sur fond marine
centrer(Image.new('RGBA', (N, N), MARINE + (255,)), marque, 0.64).convert('RGB').save('icone-maskable-1024.png')
print('ok')

if '--admin' in sys.argv:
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
        d.rounded_rectangle((x, y, x + w, y + h), h // 2, fill=OR + (255,), outline=OR_CLAIR + (255,), width=max(2, n // 220))
        f = ImageFont.truetype(POLICE, int(h * 0.58))
        t = 'ADMIN'
        b = d.textbbox((0, 0), t, font=f)
        d.text((x + (w - (b[2] - b[0])) / 2 - b[0], y + (h - (b[3] - b[1])) / 2 - b[1]), t, font=f, fill=MARINE + (255,))
        out = im.convert('RGBA')
        out.alpha_composite(calque)
        return out

    # le « Y » remonte un peu pour laisser la place au bandeau
    base = centrer(Image.new('RGBA', (N, N), MARINE + (255,)), marque, 0.70, -0.06)
    bandeau(base, 0.83, 0.56).convert('RGB').save('admin-icone-1024.png')
    avant = centrer(Image.new('RGBA', (N, N), (0, 0, 0, 0)), marque, 0.42, -0.07)
    bandeau(avant, 0.70, 0.36).save('admin-adaptive-avant-plan-1024.png')
    print('admin ok')
