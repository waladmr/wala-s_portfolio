import json
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE = 'https://wqgnwbhwopzlwxnydgti.supabase.co/storage/v1/object/authenticated/'
CLE = 'sb_publishable_VaRKFcubLuArZeloJopz_g_WJdj8wLZ'


def telecharger(objet, dossier):
    racine = dossier.resolve()
    cible = (racine / objet['seau'] / objet['nom']).resolve()
    if racine not in cible.parents:
        return 'chemin refusé'
    adresse = BASE + objet['seau'] + '/' + urllib.parse.quote(objet['nom'])
    erreur = ''
    for essai in range(3):
        try:
            demande = urllib.request.Request(adresse, headers={'apikey': CLE, 'x-sauvegarde': os.environ['JETON']})
            with urllib.request.urlopen(demande, timeout=60) as reponse:
                contenu = reponse.read()
            if objet['taille'] is not None and len(contenu) != objet['taille']:
                raise ValueError('taille différente')
            cible.parent.mkdir(parents=True, exist_ok=True)
            cible.write_bytes(contenu)
            return ''
        except Exception as e:
            erreur = f'{type(e).__name__} {getattr(e, "code", "")}'.strip()
            time.sleep(essai + 1)
    return erreur


def principal():
    objets = json.loads(Path(sys.argv[1]).read_text())
    dossier = Path(sys.argv[2])
    with ThreadPoolExecutor(4) as groupe:
        resultats = list(groupe.map(lambda o: telecharger(o, dossier), objets))
    for seau in sorted({o['seau'] for o in objets}):
        paires = [r for o, r in zip(objets, resultats) if o['seau'] == seau]
        print(f'{seau} : {paires.count("")}/{len(paires)} fichiers')
    echecs = sorted({r for r in resultats if r})
    if echecs:
        print('échecs : ' + ', '.join(echecs))
    sys.exit(1 if echecs or not objets else 0)


principal()
