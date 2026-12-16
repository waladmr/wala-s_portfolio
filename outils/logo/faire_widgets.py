"""Images des widgets Android de Yousfi Academy (écran d'accueil du téléphone).

Usage :  python3 faire_widgets.py <dossier assets/branding> <dossier res de l'application>

Fichiers produits (dans res/drawable-nodpi/) :
    w_cadran.png        cadran de l'horloge spéciale : bleu marine, graduations dorées, logo au centre
    w_aiguille_h.png    aiguille des heures (dorée)        — même taille que le cadran, pointée vers 12 h
    w_aiguille_m.png    aiguille des minutes (ivoire)
    w_logo.png          le « Y » de l'académie (en-têtes des widgets)
    w_apercu_*.png      aperçus montrés dans la liste des widgets du téléphone
"""
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BRANDING, RES = sys.argv[1], sys.argv[2]
SORTIE = os.path.join(RES, 'drawable-nodpi')
os.makedirs(SORTIE, exist_ok=True)
MARINE, MARINE2 = (3, 29, 58), (10, 38, 71)
OR, OR_CLAIR, IVOIRE = (226, 174, 79), (247, 215, 138), (245, 240, 230)
N = 480                     # cadran et aiguilles : carrés de même taille (l'horloge les superpose)
S = 4                       # suréchantillonnage pour des bords lisses

marque = Image.open(os.path.join(BRANDING, 'mark-fond-sombre-1456.png')).convert('RGBA')


def police(taille, gras=True):
    for nom in (['DejaVuSans-Bold.ttf', 'LiberationSans-Bold.ttf'] if gras else ['DejaVuSans.ttf', 'LiberationSans-Regular.ttf']):
        for dossier in ('/usr/share/fonts/truetype/dejavu', '/usr/share/fonts/truetype/liberation'):
            p = os.path.join(dossier, nom)
            if os.path.exists(p):
                return ImageFont.truetype(p, taille)
    return ImageFont.load_default()


def poser(calque, image, largeur, cx, cy):
    w = round(largeur)
    h = round(image.height * w / image.width)
    calque.alpha_composite(image.resize((w, h), Image.LANCZOS), (round(cx - w / 2), round(cy - h / 2)))


# --- cadran ---
G = N * S
c = Image.new('RGBA', (G, G), (0, 0, 0, 0))
d = ImageDraw.Draw(c)
r = G / 2
d.ellipse((0, 0, G - 1, G - 1), fill=MARINE + (255,))
halo = Image.new('RGBA', (G, G), (0, 0, 0, 0))            # léger éclat au centre du cadran
ImageDraw.Draw(halo).ellipse((r * .35, r * .35, G - r * .35, G - r * .35), fill=MARINE2 + (255,))
c.alpha_composite(halo.filter(ImageFilter.GaussianBlur(G * .08)))
d = ImageDraw.Draw(c)
d.ellipse((G * .02, G * .02, G * .98, G * .98), outline=OR + (255,), width=round(G * .012))
d.ellipse((G * .055, G * .055, G * .945, G * .945), outline=OR + (110,), width=round(G * .004))
for k in range(60):
    ang = math.radians(k * 6)
    grand = k % 5 == 0
    r1, r2 = r * (0.80 if grand else 0.86), r * 0.90
    w = round(G * (0.012 if grand else 0.005))
    x1, y1 = r + r1 * math.sin(ang), r - r1 * math.cos(ang)
    x2, y2 = r + r2 * math.sin(ang), r - r2 * math.cos(ang)
    d.line((x1, y1, x2, y2), fill=(OR if grand else IVOIRE) + (255 if grand else 150,), width=w)
f = police(round(G * .07))
for h, lib in ((12, '12'), (3, '3'), (6, '6'), (9, '9')):
    ang = math.radians(h * 30)
    rx, ry = r + r * .68 * math.sin(ang), r - r * .68 * math.cos(ang)
    d.text((rx, ry), lib, font=f, fill=IVOIRE + (235,), anchor='mm')
poser(c, marque, G * .30, r, r * 0.72)
f2 = police(round(G * .036))
d.text((r, r * 1.33), 'YOUSFI ACADEMY', font=f2, fill=OR + (230,), anchor='mm')
c.resize((N, N), Image.LANCZOS).save(os.path.join(SORTIE, 'w_cadran.png'), optimize=True)


# --- aiguilles (pointées vers 12 h, pivot au centre) ---
def aiguille(nom, longueur, largeur, couleur, contrepoids):
    a = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    dd = ImageDraw.Draw(a)
    cx = cy = G / 2
    L, l = r * longueur, G * largeur
    dd.polygon([(cx - l, cy + r * contrepoids), (cx + l, cy + r * contrepoids), (cx + l * .35, cy - L), (cx - l * .35, cy - L)], fill=couleur + (255,))
    dd.ellipse((cx - l * 1.6, cy - l * 1.6, cx + l * 1.6, cy + l * 1.6), fill=couleur + (255,))
    ombre = Image.new('RGBA', (G, G), (0, 0, 0, 0))                # ombre portée légère sous l'aiguille
    ombre.putalpha(a.split()[3].point(lambda v: round(v * 0.45)))
    ombre = ombre.filter(ImageFilter.GaussianBlur(G * .006))
    fond = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    fond.alpha_composite(ombre, (round(G * .004), round(G * .006)))
    fond.alpha_composite(a)
    fond.resize((N, N), Image.LANCZOS).save(os.path.join(SORTIE, nom), optimize=True)


aiguille('w_aiguille_h.png', 0.48, 0.016, OR, 0.10)
aiguille('w_aiguille_m.png', 0.74, 0.011, IVOIRE, 0.12)

# --- logo des en-têtes ---
lg = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
poser(lg, marque, 230, 128, 128)
lg.save(os.path.join(SORTIE, 'w_logo.png'), optimize=True)


# --- aperçus pour la liste des widgets ---
def carte(w, h):
    im = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, w * S - 1, h * S - 1), radius=26 * S, fill=MARINE + (255,), outline=OR + (160,), width=2 * S)
    return im


def finir(im, nom):
    im.resize((im.width // S, im.height // S), Image.LANCZOS).save(os.path.join(SORTIE, nom), optimize=True)


ap = carte(420, 200)
cad = Image.open(os.path.join(SORTIE, 'w_cadran.png'))
poser(ap, cad, 170 * S, 100 * S, 100 * S)
dp = ImageDraw.Draw(ap)
dp.text((205 * S, 92 * S), '10:08', font=police(62 * S), fill=IVOIRE, anchor='lm')
dp.text((208 * S, 140 * S), 'mercredi 16 décembre', font=police(17 * S, False), fill=OR, anchor='lm')
finir(ap, 'w_apercu_horloge.png')

ap = carte(360, 300)
dp = ImageDraw.Draw(ap)
dp.text((24 * S, 30 * S), 'Décembre 2026', font=police(22 * S), fill=IVOIRE, anchor='lm')
for i, j in enumerate('LMMJVSD'):
    dp.text(((34 + i * 46) * S, 66 * S), j, font=police(13 * S, False), fill=OR, anchor='mm')
for k in range(31):
    col, lig = (k + 1) % 7, (k + 1) // 7
    x, y = (34 + col * 46) * S, (96 + lig * 38) * S
    if k + 1 == 16:
        dp.ellipse((x - 16 * S, y - 16 * S, x + 16 * S, y + 16 * S), fill=OR)
    dp.text((x, y), str(k + 1), font=police(14 * S, k + 1 == 16), fill=MARINE if k + 1 == 16 else IVOIRE, anchor='mm')
finir(ap, 'w_apercu_calendrier.png')

ap = carte(300, 240)
dp = ImageDraw.Draw(ap)
dp.text((150 * S, 40 * S), 'POMODORO', font=police(15 * S), fill=OR, anchor='mm')
dp.ellipse((70 * S, 62 * S, 230 * S, 222 * S), outline=OR, width=6 * S)
dp.text((150 * S, 132 * S), '25:00', font=police(44 * S), fill=IVOIRE, anchor='mm')
dp.text((150 * S, 172 * S), 'Concentration', font=police(14 * S, False), fill=(201, 211, 227), anchor='mm')
finir(ap, 'w_apercu_pomodoro.png')
print('Images des widgets prêtes')
