#!/usr/bin/env python3
"""Convierte las fotos originales de img/ en WebP optimizados dentro de assets/img/.

    python3 tools/imagenes.py          # procesa todo el manifiesto
    python3 tools/imagenes.py --ver    # además genera hojas de revisión en tools/_revision/

Cada entrada del MANIFIESTO define:
  origen  archivo dentro de img/ (las fotos que entregó el cliente; no se modifican)
  destino ruta sin extensión dentro de assets/img/ (se crea <destino>-<ancho>.webp)
  anchos  anchos de salida; los que superan el ancho original se omiten
  recorte (izq, arriba, der, abajo) en fracciones del original, opcional
  tapar   lista de cajas (izq, arriba, der, abajo) en fracciones que se desenfocan:
          se usa para ocultar nombres y logotipos de otras empresas de transporte.

Requiere Pillow.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter, ImageDraw, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'img'
SALIDA = RAIZ / 'assets' / 'img'

JJR = 'sobredimensionada.jpeg'
KLAR = 'carga-general-ia.jpeg'
U2 = 'patio.jpeg'

# Cajas a desenfocar (marcas de otras empresas visibles en la foto).
TAPAR_SIRIUS = [(0.555, 0.52, 0.745, 0.635)]
TAPAR_COL1 = [(0.325, 0.555, 0.44, 0.597), (0.13, 0.55, 0.24, 0.61)]

MANIFIESTO = [
    # Slider principal
    {'origen': 'img4.jpeg', 'destino': 'hero/carga-general', 'anchos': [2048, 1440, 960, 640]},
    {'origen': 'img3.jpeg', 'destino': 'hero/carga-pesada', 'anchos': [1470, 960, 640]},
    {'origen': JJR, 'destino': 'hero/sobredimensionada', 'anchos': [1200, 960, 640], 'tapar': TAPAR_SIRIUS},
    # Servicios
    {'origen': KLAR, 'destino': 'services/carga-general', 'anchos': [960, 640], 'recorte': (0, 0, 0.95, 0.94)},
    {'origen': 'img6.jpeg', 'destino': 'services/mercancia-seca', 'anchos': [1200, 960, 640]},
    {'origen': 'img10.jpeg', 'destino': 'services/carga-pesada', 'anchos': [972, 640]},
    {'origen': 'col_1.jpeg', 'destino': 'services/carga-sobredimensionada', 'anchos': [1280, 960, 640], 'tapar': TAPAR_COL1},
    {'origen': 'img8.jpeg', 'destino': 'services/maquinaria-pesada', 'anchos': [1188, 960, 640]},
    {'origen': 'img5.jpeg', 'destino': 'services/transporte-especializado', 'anchos': [880, 640]},
    # Empresa
    {'origen': U2, 'destino': 'company/patio', 'anchos': [1536, 960, 640]},
    {'origen': 'col_3.jpeg', 'destino': 'company/municipio', 'anchos': [835, 640]},
    {'origen': 'img2.jpeg', 'destino': 'company/ruta', 'anchos': [1290, 960, 640]},
    # Flota
    {'origen': 'col_4.jpeg', 'destino': 'fleet/tractocamion', 'anchos': [800, 560]},
    {'origen': 'img1.jpeg', 'destino': 'fleet/camion', 'anchos': [850, 560]},
    # Única foto que no es del cliente: Eirik Skarstein, Unsplash (yFXmbinYr0Y), ver assets/img/CREDITOS.md
    {'origen': 'unsplash-turbo-yFXmbinYr0Y.jpg', 'destino': 'fleet/turbo', 'anchos': [1200, 800, 560], 'recorte': (0.42, 0.14, 1.0, 0.94)},
    {'origen': 'col_2.jpeg', 'destino': 'fleet/cama-baja', 'anchos': [600]},
    {'origen': 'img11.jpeg', 'destino': 'fleet/remolque-modular', 'anchos': [800, 560],
     'tapar': [(0.095, 0.63, 0.18, 0.675), (0.42, 0.595, 0.515, 0.655)]},
]

# Fotos propias entregadas por el cliente el 2026-11-19 (img/cliente/, nombres cortos: placa o contenido).
# 'cargas/*' = tarjetas «Lo que transportamos» del inicio (flota propia / tercerizada, según el documento del cliente).
CARGAS = [('contenedor', 'contenedor'), ('granel', 'descargue-02'), ('liquida', 'liquida-tanque'), ('estacas', 'xic300-puerto'),
          ('maquinaria', 'terc-maquinaria'), ('plataforma', 'terc-plataforma'), ('carpada', 'terc-carpada'), ('acero', 'terc-estacas')]
MANIFIESTO += [{'origen': f'cliente/{o}.jpeg', 'destino': f'cargas/{d}', 'anchos': [800, 560]} for d, o in CARGAS]
# Flota propia (placas UAN016, XIC300, XID909) y banners de Flota y Proyectos
FLOTA_PROPIA = ['xid909-patio', 'uan016-02', 'xic300-01', 'grupo-02', 'uan016-01', 'tractomula-03', 'xid909-carga-01', 'uan016-05', 'grupo-01']
MANIFIESTO += [{'origen': f'cliente/{o}.jpeg', 'destino': f'propia/{o}', 'anchos': [800, 560]} for o in FLOTA_PROPIA]
MANIFIESTO += [
    {'origen': 'cliente/xid909-carga-02.jpeg', 'destino': 'company/flota-propia', 'anchos': [1600, 960, 640]},
    {'origen': 'cliente/xid909-puente.jpeg', 'destino': 'company/en-ruta', 'anchos': [1600, 960, 640]},
]
# Galería de Proyectos: vehículos propios operando (cargue, descargue, en ruta)
OPERACIONES = ['cargue-granel', 'xid909-cargue', 'contenedor', 'xic300-puerto', 'descargue-01', 'descargue-02', 'descargue-03',
               'descargue-04', 'descargue-05', 'xid909-volteo', 'xid909-carga-01', 'xid909-carga-02', 'liquida-tanque',
               'xid909-puente', 'noche-estacion', 'xid909-estacion', 'tractomula-bodega', 'tractomula-04']
MANIFIESTO += [{'origen': f'cliente/{o}.jpeg', 'destino': f'proyectos/{o}', 'anchos': [1200, 640]} for o in OPERACIONES]

# Fotos nuevas del cliente (2026-11-25, «pagina web cticol 2.docx»), en img/images_nuevas_cliente/ con su nombre original.
NUEVAS = 'images_nuevas_cliente/'
MANIFIESTO += [
    # Portada del inicio (slider): la foto de portada es vertical, se recorta a la franja del vehículo
    {'origen': NUEVAS + 'FOTO PORTADA PRINCIPAL .png', 'destino': 'hero/portada', 'anchos': [1217, 960, 640], 'recorte': (0, 0.3, 1, 0.92)},
    {'origen': NUEVAS + 'PAGINA PRINCIPAL 3.png', 'destino': 'hero/principal-3', 'anchos': [1120, 960, 640]},
    # Inicio («Una operación pensada desde la carga»), Quiénes somos, banner de Servicios, Misión y Visión
    {'origen': NUEVAS + 'NOSOTROS PAGINA PRINCIPAL.png', 'destino': 'company/inicio-nosotros', 'anchos': [552]},
    {'origen': NUEVAS + 'QUINES SOMOS .png', 'destino': 'company/quienes-somos', 'anchos': [492]},
    {'origen': NUEVAS + 'SEERVICIOS PRINCIPAL .png', 'destino': 'company/servicios', 'anchos': [550], 'recorte': (0, 0.1, 1, 0.75)},
    {'origen': NUEVAS + 'FOTO MISION.png', 'destino': 'mv/mision', 'anchos': [465]},
    {'origen': NUEVAS + 'FOTO VISION .png', 'destino': 'mv/vision', 'anchos': [573]},
    {'origen': 'cliente/xid909-estacion.jpeg', 'destino': 'company/estacion', 'anchos': [1600, 960, 640],
     'tapar': [(0.835, 0.37, 1.0, 0.72)]},  # surtidor y aviso de la estación (marca de terceros)
]
# «Movemos lo que impulsa tu negocio» (inicio) y filas de Servicios: una foto por tipo de carga
TIPOS = [('carga-general', 'T CARGA GENERAL.png'), ('contenedores', 'T CONTENEDORES O.png'), ('granel', 'T GRANEL.png'),
         ('liquida', 'T. LIQUIDA.png'), ('suelta', 'T. SUELTA.png'), ('mercancia-seca', 'T MERCANCIA SECA .png'),
         ('maquinaria', 'T MAQUINARIA Y CARGA PESADA .png'), ('extradimensionada', 'T EXTRADIMENSIONADA.png')]
MANIFIESTO += [{'origen': NUEVAS + o, 'destino': f'tipos/{d}', 'anchos': [800, 560]} for d, o in TIPOS]
# Cuadrículas de fotos de Misión y Visión: vehículos y tipos de carga distintos (reemplazan las fotos de «Nuestra flota»)
MV_FOTOS = ['xid909-carga-01', 'cargue-granel', 'uan016-05', 'terc-carpada', 'xid909-volteo',
            'descargue-02', 'tractomula-bodega', 'terc-maquinaria', 'noche-estacion', 'uan016-06']
MANIFIESTO += [{'origen': f'cliente/{o}.jpeg', 'destino': f'mv/{o}', 'anchos': [800, 560]} for o in MV_FOTOS]


def procesar(item, ver=False):
    src = ORIGEN / item['origen']
    im = Image.open(src)
    if item['origen'].startswith('cliente/'):
        im = ImageOps.exif_transpose(im)  # fotos de celular: respetar la orientación EXIF
    im = im.convert('RGB')
    w, h = im.size
    for (l, t, r, b) in item.get('tapar', []):
        caja = (int(l * w), int(t * h), int(r * w), int(b * h))
        zona = im.crop(caja).filter(ImageFilter.GaussianBlur(radius=max(6, (caja[2] - caja[0]) // 10)))
        im.paste(zona, caja)
    if 'recorte' in item:
        l, t, r, b = item['recorte']
        im = im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))
        w, h = im.size
    destino = SALIDA / item['destino']
    destino.parent.mkdir(parents=True, exist_ok=True)
    hechos = []
    for ancho in item['anchos']:
        if ancho > w:
            continue
        alto = round(h * ancho / w)
        im.resize((ancho, alto), Image.LANCZOS).save(f'{destino}-{ancho}.webp', 'WEBP', quality=80, method=6)
        hechos.append(ancho)
    if not hechos or (w < max(item['anchos']) and w not in hechos and w > max(hechos) * 1.15):
        # Original más angosto que los anchos pedidos: se guarda también a su ancho real (sin ampliar).
        im.save(f'{destino}-{w}.webp', 'WEBP', quality=82, method=6)
        hechos.append(w)
    print(f"{item['destino']:40} {w}x{h} -> {hechos}")
    if ver and item.get('tapar'):
        rev = RAIZ / 'tools' / '_revision'
        rev.mkdir(exist_ok=True)
        im.save(rev / (Path(item['destino']).name + '.jpg'), quality=85)


if __name__ == '__main__':
    ver = '--ver' in sys.argv
    for item in MANIFIESTO:
        procesar(item, ver)
