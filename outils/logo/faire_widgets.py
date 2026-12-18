"""Images des widgets Android de Yousfi Academy (écran d'accueil du téléphone).
Style : « verre » (comme les widgets iOS récents) et motif géométrique islamique (étoiles à huit branches).

Usage :  python3 faire_widgets.py <dossier assets/branding> <dossier res de l'application>

Fichiers produits (dans res/drawable-nodpi/) :
    w_cadran.png        cadran : disque de verre bleu marine, motif d'étoiles en filigrane, étoiles dorées aux heures,
                        logo au centre dans une étoile à huit branches, auréole dorée, devise en arabe
    w_aiguille_h.png    aiguille des heures (dorée)        — même taille que le cadran, pointée vers 12 h
    w_aiguille_m.png    aiguille des minutes (ivoire), étoile dorée au pivot
    w_logo.png          le logo de l'académie, inchangé, mis en valeur (auréole dorée, étoile en filigrane)
    w_apercu_*.png      aperçus montrés dans la liste des widgets du téléphone
"""
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BRANDING, RES = sys.argv[1], sys.argv[2]
SORTIE = os.path.join(RES, 'drawable-nodpi')
os.makedirs(SORTIE, exist_ok=True)
MARINE, MARINE3 = (3, 29, 58), (18, 58, 107)
OR, OR_CLAIR, IVOIRE = (226, 174, 79), (247, 215, 138), (245, 240, 230)
N = 480                     # cadran et aiguilles : carrés de même taille (l'horloge les superpose)
S = 4                       # suréchantillonnage pour des bords lisses

marque = Image.open(os.path.join(BRANDING, 'mark-fond-sombre-1456.png')).convert('RGBA')


def police(taille, gras=True, arabe=False):
    noms = (['NotoNaskhArabic-Bold.ttf', 'NotoNaskhArabic-Regular.ttf', 'NotoSansArabic-Bold.ttf'] if arabe else
            ['DejaVuSans-Bold.ttf', 'LiberationSans-Bold.ttf'] if gras else ['DejaVuSans.ttf', 'LiberationSans-Regular.ttf'])
    for nom in noms:
        for racine, _, fichiers in os.walk('/usr/share/fonts'):
            if nom in fichiers:
                return ImageFont.truetype(os.path.join(racine, nom), taille)
    return ImageFont.load_default()


def poser(calque, image, largeur, cx, cy):
    w = round(largeur)
    h = round(image.height * w / image.width)
    calque.alpha_composite(image.resize((w, h), Image.LANCZOS), (round(cx - w / 2), round(cy - h / 2)))


def etoile(d, cx, cy, s, **kw):
    """Étoile à huit branches (deux carrés croisés), le « khatam » de l'art islamique."""
    t = s * math.sqrt(2)
    d.polygon([(cx - s, cy - s), (cx + s, cy - s), (cx + s, cy + s), (cx - s, cy + s)], **kw)
    d.polygon([(cx, cy - t), (cx + t, cy), (cx, cy + t), (cx - t, cy)], **kw)


def etoile_pleine(d, cx, cy, s, couleur):
    t = s * math.sqrt(2)
    pts = []
    for k in range(16):                       # contour de l'étoile : 8 pointes, 8 creux
        a = math.pi / 8 * k - math.pi / 2
        rr = t if k % 2 == 0 else s * 1.0824
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=couleur)


def motif(taille, pas, couleur, trait):
    """Réseau d'étoiles à huit branches reliées par des losanges (même dessin que dans l'application)."""
    w, h = taille
    m = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(m)
    s = pas * 0.30
    ligne, y = 0, -pas
    while y < h + pas:
        x = -pas / 2 if ligne % 2 else 0
        while x < w + pas:
            etoile(d, x, y, s, outline=couleur, width=trait)
            d.line([(x + s, y), (x + pas / 2 - s * .6, y + pas / 2 - s * .6)], fill=couleur, width=trait)
            d.line([(x - s, y), (x - pas / 2 + s * .6, y + pas / 2 - s * .6)], fill=couleur, width=trait)
            x += pas
        y += pas
        ligne += 1
    return m


def degrade(w, h, a, b, diagonale=False):
    """Dégradé de a vers b (RGBA), vertical ou diagonal, calculé en petit puis agrandi."""
    pw, ph = max(2, w // 8), max(2, h // 8)
    g = Image.new('RGBA', (pw, ph))
    px = g.load()
    for y in range(ph):
        for x in range(pw):
            t = (x / (pw - 1) + y / (ph - 1)) / 2 if diagonale else y / (ph - 1)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(4))
    return g.resize((w, h), Image.BILINEAR)


def verre(w, h, rayon):
    """Plaque de verre : bleu marine translucide, voile givré, motif doré, reflets, bord lumineux."""
    masque = Image.new('L', (w, h), 0)
    ImageDraw.Draw(masque).rounded_rectangle((0, 0, w - 1, h - 1), radius=rayon, fill=255)
    fond = degrade(w, h, MARINE3 + (150,), MARINE + (195,), True)
    fond.alpha_composite(degrade(w, h, (255, 255, 255, 34), (255, 255, 255, 6)))
    fond.alpha_composite(motif((w, h), 34 * S, OR + (30,), max(1, S)))
    reflet = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(reflet).ellipse((-w * .3, -h * .6, w * .55, h * .45), fill=(255, 255, 255, 40))
    fond.alpha_composite(reflet.filter(ImageFilter.GaussianBlur(w * .08)))
    lueur = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(lueur).ellipse((w * .6, h * .55, w * 1.3, h * 1.5), fill=OR + (40,))
    fond.alpha_composite(lueur.filter(ImageFilter.GaussianBlur(w * .1)))
    plaque = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    plaque.paste(fond, (0, 0), masque)
    # bord lumineux : blanc en haut, doré en bas
    trait = Image.new('L', (w, h), 0)
    ImageDraw.Draw(trait).rounded_rectangle((1, 1, w - 2, h - 2), radius=rayon, outline=150, width=round(1.4 * S))
    bord = degrade(w, h, (255, 255, 255, 255), OR + (255,))
    bord.putalpha(trait)
    plaque.alpha_composite(bord)
    return plaque


# --- cadran ---
G = N * S
r = G / 2
c = Image.new('RGBA', (G, G), (0, 0, 0, 0))
disque = Image.new('L', (G, G), 0)
ImageDraw.Draw(disque).ellipse((0, 0, G - 1, G - 1), fill=255)
# disque de verre : bleu marine plus clair au centre, motif d'étoiles en filigrane, reflet en haut à gauche
fond = Image.new('RGBA', (G, G), MARINE + (238,))
centre = Image.new('RGBA', (G, G), (0, 0, 0, 0))
ImageDraw.Draw(centre).ellipse((r * .25, r * .25, G - r * .25, G - r * .25), fill=MARINE3 + (230,))
fond.alpha_composite(centre.filter(ImageFilter.GaussianBlur(G * .10)))
fond.alpha_composite(motif((G, G), G * .085, OR + (26,), max(2, round(G * .0022))))
reflet = Image.new('RGBA', (G, G), (0, 0, 0, 0))
ImageDraw.Draw(reflet).ellipse((G * .05, G * .02, G * .75, G * .45), fill=(255, 255, 255, 34))
fond.alpha_composite(reflet.filter(ImageFilter.GaussianBlur(G * .05)))
c.paste(fond, (0, 0), disque)
d = ImageDraw.Draw(c)
d.ellipse((G * .012, G * .012, G * .988, G * .988), outline=OR + (255,), width=round(G * .014))
d.ellipse((G * .045, G * .045, G * .955, G * .955), outline=OR_CLAIR + (90,), width=round(G * .003))
d.arc((G * .03, G * .03, G * .97, G * .97), 200, 290, fill=(255, 255, 255, 120), width=round(G * .006))
# minutes : traits ivoire discrets ; heures : étoiles dorées (plus grandes aux quarts)
for k in range(60):
    if k % 5 == 0:
        continue
    a = math.radians(k * 6)
    r1, r2 = r * .86, r * .90
    d.line((r + r1 * math.sin(a), r - r1 * math.cos(a), r + r2 * math.sin(a), r - r2 * math.cos(a)), fill=IVOIRE + (110,), width=round(G * .004))
for h in range(12):
    a = math.radians(h * 30)
    cx, cy = r + r * .84 * math.sin(a), r - r * .84 * math.cos(a)
    s = G * (.030 if h % 3 == 0 else .018)
    etoile_pleine(d, cx, cy, s, OR + (255,))
    if h % 3 == 0:
        etoile_pleine(d, cx, cy, s * .45, MARINE + (255,))
# centre : auréole dorée, étoile à huit branches en filet doré, logo inchangé
aureole = Image.new('RGBA', (G, G), (0, 0, 0, 0))
ImageDraw.Draw(aureole).ellipse((r - r * .40, r * .72 - r * .40, r + r * .40, r * .72 + r * .40), fill=OR + (70,))
c.alpha_composite(aureole.filter(ImageFilter.GaussianBlur(G * .05)))
d = ImageDraw.Draw(c)
etoile(d, r, r * .72, r * .30, outline=OR + (200,), width=round(G * .004))
etoile(d, r, r * .72, r * .27, outline=OR_CLAIR + (90,), width=round(G * .002))
poser(c, marque, G * .27, r, r * .72)
d.text((r, r * 1.30), 'YOUSFI ACADEMY', font=police(round(G * .036)), fill=OR + (235,), anchor='mm')
try:
    d.text((r, r * 1.44), 'عِلْمٌ يُنْتَفَعُ بِهِ', font=police(round(G * .046), arabe=True), fill=OR_CLAIR + (215,), anchor='mm', direction='rtl', language='ar')
except Exception:
    pass
c.resize((N, N), Image.LANCZOS).save(os.path.join(SORTIE, 'w_cadran.png'), optimize=True)


# --- aiguilles (pointées vers 12 h, pivot au centre) ---
def aiguille(nom, longueur, largeur, couleur, contrepoids, chapeau):
    a = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    dd = ImageDraw.Draw(a)
    cx = cy = G / 2
    L, l = r * longueur, G * largeur
    dd.polygon([(cx - l, cy + r * contrepoids), (cx + l, cy + r * contrepoids), (cx + l * .35, cy - L), (cx - l * .35, cy - L)], fill=couleur + (255,))
    dd.ellipse((cx - l * 1.6, cy - l * 1.6, cx + l * 1.6, cy + l * 1.6), fill=couleur + (255,))
    if chapeau:                                   # petite étoile dorée au pivot
        etoile_pleine(dd, cx, cy, l * 1.5, OR + (255,))
        dd.ellipse((cx - l * .55, cy - l * .55, cx + l * .55, cy + l * .55), fill=MARINE + (255,))
    ombre = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    ombre.putalpha(a.split()[3].point(lambda v: round(v * 0.45)))
    ombre = ombre.filter(ImageFilter.GaussianBlur(G * .006))
    fond = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    fond.alpha_composite(ombre, (round(G * .004), round(G * .006)))
    fond.alpha_composite(a)
    fond.resize((N, N), Image.LANCZOS).save(os.path.join(SORTIE, nom), optimize=True)


aiguille('w_aiguille_h.png', 0.48, 0.016, OR, 0.10, False)
aiguille('w_aiguille_m.png', 0.74, 0.011, IVOIRE, 0.12, True)

# --- logo des en-têtes : le logo inchangé, mis en valeur par une auréole dorée et une étoile en filigrane ---
L = 256 * S
lg = Image.new('RGBA', (L, L), (0, 0, 0, 0))
halo = Image.new('RGBA', (L, L), (0, 0, 0, 0))
ImageDraw.Draw(halo).ellipse((L * .12, L * .12, L * .88, L * .88), fill=OR + (95,))
lg.alpha_composite(halo.filter(ImageFilter.GaussianBlur(L * .07)))
etoile(ImageDraw.Draw(lg), L / 2, L / 2, L * .30, outline=OR + (190,), width=round(L * .012))
poser(lg, marque, L * .80, L / 2, L / 2)
lg.resize((256, 256), Image.LANCZOS).save(os.path.join(SORTIE, 'w_logo.png'), optimize=True)


# --- aperçus pour la liste des widgets : sur un fond d'écran coloré, pour montrer le verre ---
def apercu(w, h):
    W2, H2 = w * S, h * S
    fond = degrade(W2, H2, (44, 92, 140, 255), (120, 70, 110, 255), True)
    tache = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
    ImageDraw.Draw(tache).ellipse((W2 * .5, -H2 * .3, W2 * 1.2, H2 * .6), fill=(240, 180, 90, 160))
    fond.alpha_composite(tache.filter(ImageFilter.GaussianBlur(W2 * .12)))
    marge = 10 * S
    fond.alpha_composite(verre(W2 - 2 * marge, H2 - 2 * marge, 26 * S), (marge, marge))
    return fond


def finir(im, nom):
    im.resize((im.width // S, im.height // S), Image.LANCZOS).save(os.path.join(SORTIE, nom), optimize=True)


ap = apercu(440, 210)
poser(ap, Image.open(os.path.join(SORTIE, 'w_cadran.png')), 165 * S, 105 * S, 105 * S)
dp = ImageDraw.Draw(ap)
dp.text((210 * S, 82 * S), '10:08', font=police(60 * S, False), fill=IVOIRE, anchor='lm')
dp.text((213 * S, 128 * S), 'vendredi 18 décembre', font=police(16 * S, False), fill=OR, anchor='lm')
dp.text((213 * S, 152 * S), '8 Rajab 1448 H', font=police(14 * S, False), fill=OR_CLAIR, anchor='lm')
finir(ap, 'w_apercu_horloge.png')

ap = apercu(380, 320)
dp = ImageDraw.Draw(ap)
dp.text((34 * S, 44 * S), 'Décembre 2026', font=police(21 * S), fill=IVOIRE, anchor='lm')
dp.text((346 * S, 44 * S), '8 Rajab 1448 H', font=police(12 * S, False), fill=OR_CLAIR, anchor='rm')
for i, j in enumerate('LMMJVSD'):
    dp.text(((50 + i * 46) * S, 82 * S), j, font=police(13 * S, False), fill=OR, anchor='mm')
for k in range(31):
    col, lig = (k + 1) % 7, (k + 1) // 7
    x, y = (50 + col * 46) * S, (112 + lig * 38) * S
    if k + 1 == 18:
        etoile_pleine(dp, x, y, 12 * S, OR)
    dp.text((x, y), str(k + 1), font=police(14 * S, k + 1 == 18), fill=MARINE if k + 1 == 18 else IVOIRE, anchor='mm')
finir(ap, 'w_apercu_calendrier.png')

ap = apercu(310, 260)
dp = ImageDraw.Draw(ap)
poser(ap, Image.open(os.path.join(SORTIE, 'w_logo.png')), 30 * S, 40 * S, 38 * S)
dp.text((62 * S, 38 * S), 'POMODORO', font=police(13 * S), fill=OR, anchor='lm')
etoile(dp, 155 * S, 141 * S, 40 * S, outline=OR_CLAIR + (55,), width=2 * S)
dp.ellipse((80 * S, 66 * S, 230 * S, 216 * S), outline=(255, 255, 255, 60), width=8 * S)
dp.arc((80 * S, 66 * S, 230 * S, 216 * S), -90, 150, fill=OR, width=8 * S)
dp.text((155 * S, 136 * S), '25:00', font=police(40 * S, False), fill=IVOIRE, anchor='mm')
dp.text((155 * S, 172 * S), 'Concentration', font=police(13 * S, False), fill=(201, 211, 227), anchor='mm')
finir(ap, 'w_apercu_pomodoro.png')
print('Images des widgets prêtes')
