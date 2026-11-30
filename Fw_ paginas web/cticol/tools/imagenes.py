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
  lienzo  (ancho, alto) proporción final: la foto va completa, centrada sobre ella misma difuminada (sin recortar)
  alinear con lienzo: 'derecha' pega la foto al borde derecho (banners: la izquierda queda bajo el título)
  pintar  cajas pequeñas que se rellenan con el color promedio de su borde (avisos sobre superficies lisas):
          queda menos visible que un desenfoque cuando la foto se muestra grande.

Requiere Pillow.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter, ImageDraw, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'img'
SALIDA = RAIZ / 'assets' / 'img'


# Limpieza 2026-11-26: se quitaron del manifiesto (y de assets/img/) las fotos que ya no usa ninguna página.
# Solo quedan las del sitio actual y las que nombran los vehículos de datos/flota.json (aunque estén ocultos).
NUEVAS = 'images_nuevas_cliente/'  # fotos del cliente con su nombre original
MANIFIESTO = [
    # Portada y banners de Cobertura / Rastrear envío
    {'origen': 'img4.jpeg', 'destino': 'hero/carga-general', 'anchos': [2048, 1440, 960, 640]},
    # Servicios
    # Mismo original que el banner de Servicios (el cliente renombró k-lAr….jpeg a servicios.jpeg el 2026-11-26)
    {'origen': 'servicios.jpeg', 'destino': 'services/carga-general', 'anchos': [960, 640], 'recorte': (0, 0, 0.95, 0.94)},
    # Empresa
    # Flota
    # Camión turbo: foto del cliente del 2026-11-28 (vertical 1200x1600, reemplaza la de Unsplash). El cliente la pidió
    # completa con la misma foto difuminada a los lados (2026-11-28): va entera en un lienzo 4:3 (proporción de .fleet-media).
    # Los avisos del parabrisas («Transfer Logistics», «Logística D.C.», «Fercho») NO se difuminan: el cliente pidió
    # mostrarlos (2026-11-28); Transfer es el nombre anterior de la empresa.
    {'origen': NUEVAS + 'turbo.jpeg', 'destino': 'fleet/turbo', 'anchos': [1200, 800, 560], 'lienzo': (4, 3)},
    {'origen': 'col_2.jpeg', 'destino': 'fleet/cama-baja', 'anchos': [600]},
    {'origen': 'img11.jpeg', 'destino': 'fleet/remolque-modular', 'anchos': [800, 560],
     'tapar': [(0.095, 0.63, 0.18, 0.675), (0.42, 0.595, 0.515, 0.655)]},
]

# Fotos propias entregadas por el cliente el 2026-11-19 (img/cliente/, nombres cortos: placa o contenido).
# 'cargas/*' = tarjetas «Lo que transportamos» del inicio (flota propia / tercerizada, según el documento del cliente).
CARGAS = [('acero', 'terc-estacas')]  # «Camión sencillo» en datos/flota.json
MANIFIESTO += [{'origen': f'cliente/{o}.jpeg', 'destino': f'cargas/{d}', 'anchos': [800, 560]} for d, o in CARGAS]
# Flota propia (placas UAN016, XIC300, XID909) y banners de Flota y Proyectos
FLOTA_PROPIA = ['grupo-02']  # «Tractomula» en datos/flota.json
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
MANIFIESTO += [
    # Portada del inicio (slider): la foto de portada es vertical, se recorta a la franja del vehículo
    {'origen': NUEVAS + 'FOTO PORTADA PRINCIPAL .png', 'destino': 'hero/portada', 'anchos': [1217, 960, 640], 'recorte': (0, 0.3, 1, 0.92)},
    # Foto completa, sin difuminar nada (pedido del cliente 2026-11-30): se ve tal cual la entregó.
    {'origen': NUEVAS + 'PAGINA PRINCIPAL 3.png', 'destino': 'hero/principal-3', 'anchos': [1120, 960, 640]},
    # Inicio («Una operación pensada desde la carga»), Quiénes somos, banner de Servicios, Misión y Visión
    {'origen': NUEVAS + 'NOSOTROS PAGINA PRINCIPAL.png', 'destino': 'company/inicio-nosotros', 'anchos': [552]},
    # Quiénes somos: reemplazada el 2026-11-26 por la foto de las tres tractomulas en el puerto (img/quienes_somos.jpeg)
    {'origen': 'quienes_somos.jpeg', 'destino': 'company/quienes-somos-puerto', 'anchos': [983, 640]},
    # Banner de Servicios (2026-11-28): Kenworth XID909 en el muelle de cargue (foto del cliente, vertical 960x1280).
    # Se quita la franja de piso de abajo y va completa pegada a la derecha de un lienzo 3:2 sobre ella misma
    # difuminada: el camión queda a la derecha, fuera del sombreado del título. Se difumina el aviso del edificio.
    {'origen': NUEVAS + 'mula.jpeg', 'destino': 'company/servicios', 'anchos': [1536, 1024, 640],
     'tapar': [(0, 0.3, 0.06, 0.43)], 'recorte': (0, 0.12, 1, 0.92), 'lienzo': (3, 2), 'alinear': 'derecha'},
    {'origen': NUEVAS + 'FOTO MISION.png', 'destino': 'mv/mision', 'anchos': [465]},
    {'origen': NUEVAS + 'FOTO VISION .png', 'destino': 'mv/vision', 'anchos': [573]},
    # «¿Por qué elegirnos?» del inicio (2026-11-26): dos tractomulas carpadas en carretera
    {'origen': 'cliente/porque_elegirnos.jpeg', 'destino': 'company/porque-elegirnos', 'anchos': [1280, 960, 640]},
    # Banner de Misión: se recorta el borde derecho (surtidores con marcas de la estación) en vez de difuminarlo,
    # porque el banner muestra la foto completa (2026-11-26); el aviso pequeño sobre el surtidor se difumina.
    {'origen': 'cliente/xid909-estacion.jpeg', 'destino': 'company/estacion', 'anchos': [1344, 960, 640],
     'pintar': [(0.758, 0.384, 0.808, 0.416)], 'recorte': (0, 0.02, 0.835, 0.86)},  # aviso «Mobil» del surtidor
]
# «Movemos lo que impulsa tu negocio» (inicio) y filas de Servicios: una foto por tipo de carga
TIPOS = [('contenedores', 'T CONTENEDORES O.png'), ('granel', 'T GRANEL.png'),
         ('liquida', 'T. LIQUIDA.png'), ('suelta', 'T. SUELTA.png'), ('mercancia-seca', 'T MERCANCIA SECA .png'),
         ('maquinaria', 'T MAQUINARIA Y CARGA PESADA .png'), ('extradimensionada', 'T EXTRADIMENSIONADA.png')]
# Vehículo completo (2026-11-28): cada foto va entera en un lienzo 4:3 con la misma foto difuminada a los lados,
# como el camión turbo; así .cargo-media (4:3, object-fit: cover) no recorta nada.
MANIFIESTO += [{'origen': NUEVAS + o, 'destino': f'tipos/{d}', 'anchos': [800, 560], 'lienzo': (4, 3)} for d, o in TIPOS]
# Carga general: foto entregada el 2026-11-26 (tractomula UAN016 carpada en vía mojada), reemplaza «T CARGA GENERAL.png»
MANIFIESTO += [{'origen': 'cliente/carga_general.jpeg', 'destino': 'tipos/carga-general', 'anchos': [800, 560], 'lienzo': (4, 3)}]
# Visor de «Movemos lo que impulsa tu negocio» (2026-11-28): las mismas fotos sin lienzo ni recorte, a su tamaño real
MANIFIESTO += [{'origen': NUEVAS + o, 'destino': f'tipos/completa/{d}', 'anchos': [1280, 800]} for d, o in TIPOS]
MANIFIESTO += [{'origen': 'cliente/carga_general.jpeg', 'destino': 'tipos/completa/carga-general', 'anchos': [1280, 800]}]
# Cuadrículas de fotos de Misión y Visión: vehículos y tipos de carga distintos (reemplazan las fotos de «Nuestra flota»)
MV_FOTOS = ['xid909-carga-01', 'cargue-granel', 'uan016-05', 'terc-carpada', 'xid909-volteo', 'tractomula-01',
            'descargue-02', 'tractomula-bodega', 'terc-maquinaria', 'noche-estacion', 'uan016-06', 'uan016-03']
MANIFIESTO += [{'origen': f'cliente/{o}.jpeg', 'destino': f'mv/{o}', 'anchos': [800, 560]} for o in MV_FOTOS]


def procesar(item, ver=False):
    src = ORIGEN / item['origen']
    if not src.is_file():  # original borrado: se avisa y se conservan los WebP que ya existan
        existentes = sorted(p.name for p in (SALIDA / item['destino']).parent.glob(Path(item['destino']).name + '-*.webp'))
        print(f"AVISO: falta el original img/{item['origen']} -> se conservan {existentes or 'NINGÚN WebP'} de {item['destino']}")
        return
    im = Image.open(src)
    if item['origen'].startswith('cliente/'):
        im = ImageOps.exif_transpose(im)  # fotos de celular: respetar la orientación EXIF
    im = im.convert('RGB')
    w, h = im.size
    for (l, t, r, b) in item.get('tapar', []):
        caja = (int(l * w), int(t * h), int(r * w), int(b * h))
        zona = im.crop(caja).filter(ImageFilter.GaussianBlur(radius=max(6, (caja[2] - caja[0]) // 10)))
        im.paste(zona, caja)
    for (l, t, r, b) in item.get('pintar', []):
        caja = (int(l * w), int(t * h), int(r * w), int(b * h))
        borde = [im.getpixel((x, y)) for x in range(caja[0] - 4, caja[2] + 4) for y in (caja[1] - 4, caja[3] + 3)]
        color = tuple(sorted(c[i] for c in borde)[len(borde) // 2] for i in range(3))  # mediana del borde
        ImageDraw.Draw(im).rectangle(caja, fill=color)
        zona = (caja[0] - 6, caja[1] - 6, caja[2] + 6, caja[3] + 6)
        im.paste(im.crop(zona).filter(ImageFilter.GaussianBlur(2)), zona)
    if 'recorte' in item:
        l, t, r, b = item['recorte']
        im = im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))
        w, h = im.size
    if 'lienzo' in item:  # foto completa centrada sobre una copia ampliada, difuminada y oscurecida
        pw, ph = item['lienzo']
        W, H = (w, round(w * ph / pw)) if w / h >= pw / ph else (round(h * pw / ph), h)
        fondo = ImageOps.fit(im, (W, H)).filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * 0.55))
        frente = im.resize((round(w * H / h), H), Image.LANCZOS) if w / h < pw / ph else im.resize((W, round(h * W / w)), Image.LANCZOS)
        x = W - frente.width if item.get('alinear') == 'derecha' else (W - frente.width) // 2
        mascara = None
        if item.get('alinear') == 'derecha':  # borde izquierdo fundido con el fondo (sin corte visible)
            fw = round(frente.width * 0.3)
            mascara = Image.new('L', frente.size, 255)
            mascara.paste(Image.linear_gradient('L').rotate(90, expand=True).resize((fw, frente.height)), (0, 0))
        fondo.paste(frente, (x, (H - frente.height) // 2), mascara)
        im, (w, h) = fondo, fondo.size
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


def logo():
    """Logo del cliente (img/cliente/LogoCTICOL.png, 2026-11-26): naranja y negro con transparencia real.
    Se usa esa versión y no «LogotipoCTICOLenblancoynaranja.png», que trae el cuadriculado gris de «transparente»
    pegado en la imagen. Para el header y el footer (fondo navy) se pasa a blanco todo lo negro y se conserva el naranja.
    Salidas en assets/img/logo/:
      cticol-marca.png        arco + CTICOL en blanco y naranja (header): a 50 px de alto el resto no se lee
      cticol-completo.png     logo completo en blanco y naranja (footer)
      cticol-original.png     logo completo original naranja y negro (fondos claros, JSON-LD)"""
    src = Image.open(ORIGEN / 'cliente' / 'LogoCTICOL.png').convert('RGBA')
    px = src.load()
    blanco = src.copy()
    bp = blanco.load()
    w, h = src.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and max(r, g, b) - min(r, g, b) < 60 and max(r, g, b) < 140:  # negro / gris oscuro sin color
                bp[x, y] = (255, 255, 255, a)
    destino = SALIDA / 'logo'
    destino.mkdir(parents=True, exist_ok=True)

    def guardar(im, nombre, alto):
        im = im.crop(im.getbbox())
        im = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
        im.save(destino / nombre, optimize=True)
        print(f'logo/{nombre:34} {im.width}x{im.height}')

    franja_marca = (0, 0, w, round(h * 0.53))  # arco + palabra CTICOL (debajo empiezan la razón social y «Transfer»)
    guardar(blanco.crop(franja_marca), 'cticol-marca.png', 132)
    guardar(blanco, 'cticol-completo.png', 300)
    guardar(src, 'cticol-original.png', 400)
    favicon(blanco.crop(franja_marca), destino)


def favicon(marca, destino):
    """Favicon desde el logo (2026-11-26): a 16-32 px el logo completo no se lee, así que se apilan las dos
    palabras del logo, «CTI» naranja arriba y «COL» blanco abajo, en un cuadro navy redondeado.
    Las palabras se separan por color (la «C» en cursiva de COL se mete bajo la «I»).
    Genera favicon.ico (16/32/48), favicon-32.png, favicon-192.png y apple-touch-icon.png (180)."""
    W, H = marca.size
    palabra = marca.crop((0, int(H * .58), W, H))  # sin el arco (su punta derecha baja hasta ~55 %)

    def caja(im):  # bbox de los píxeles casi opacos: el antialias y los restos sueltos no cuentan
        return im.getchannel('A').point(lambda a: 255 if a > 160 else 0).getbbox()

    def solo(es_color):
        im = palabra.copy()
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if a and not es_color(r, g, b):
                    px[x, y] = (r, g, b, 0)
        return im.crop(caja(im))

    cti = solo(lambda r, g, b: r - b > 90)          # naranja
    col = solo(lambda r, g, b: r - b <= 90)         # blanco
    navy = (11, 25, 40, 255)

    def icono(lado):
        g = lado * 4
        c = Image.new('RGBA', (g, g), (0, 0, 0, 0))
        ImageDraw.Draw(c).rounded_rectangle((0, 0, g - 1, g - 1), radius=int(g * .22), fill=navy)
        ancho = int(g * .84)
        a = cti.resize((ancho, round(cti.height * ancho / cti.width)), Image.LANCZOS)
        b = col.resize((ancho, round(col.height * ancho / col.width)), Image.LANCZOS)
        sep = int(g * .05)
        y0 = (g - a.height - sep - b.height) // 2
        c.alpha_composite(a, ((g - a.width) // 2, y0))
        c.alpha_composite(b, ((g - b.width) // 2, y0 + a.height + sep))
        return c.resize((lado, lado), Image.LANCZOS)

    icono(256).save(destino / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    for nombre, lado in (('favicon-32.png', 32), ('favicon-192.png', 192), ('apple-touch-icon.png', 180)):
        icono(lado).save(destino / nombre, optimize=True)
    print('logo/favicon.ico, favicon-32.png, favicon-192.png, apple-touch-icon.png')


if __name__ == '__main__':
    ver = '--ver' in sys.argv
    for item in MANIFIESTO:
        procesar(item, ver)
    logo()
