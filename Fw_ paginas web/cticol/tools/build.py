#!/usr/bin/env python3
"""Genera el sitio estático de CTICOL a partir de datos/*.json.

    python3 tools/build.py                       # usa el modo de datos/sitio.json
    python3 tools/build.py --modo publicacion    # fuerza un modo sin editar el JSON

Escribe en la raíz del proyecto: las páginas .html, assets/js/config.js, sitemap.xml y robots.txt.
NO edite los .html generados: edite datos/ o este archivo y vuelva a ejecutarlo.

Modo 'revision'    → muestra todo; lo no confirmado lleva la marca «Por confirmar» o «Texto provisional».
Modo 'publicacion' → omite lo no confirmado (confirmado/aprobado/enFlota en false, campos vacíos).

Requiere Python 3.8+ y Pillow (solo para leer el tamaño de las imágenes).
"""
import datetime
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / 'datos'
IMG = RAIZ / 'assets' / 'img'

S = json.loads((DATOS / 'sitio.json').read_text(encoding='utf-8'))
SERVICIOS = json.loads((DATOS / 'servicios.json').read_text(encoding='utf-8'))['servicios']
FLOTA = json.loads((DATOS / 'flota.json').read_text(encoding='utf-8'))
PROYECTOS = json.loads((DATOS / 'proyectos.json').read_text(encoding='utf-8'))
MAPA = json.loads((DATOS / 'mapa.json').read_text(encoding='utf-8'))

if '--modo' in sys.argv:
    S['modo'] = sys.argv[sys.argv.index('--modo') + 1]
REVISION = S['modo'] != 'publicacion'
MARCA = S['marca']
C = S['contacto']
DOMINIO = MARCA['dominio'].rstrip('/')
ANIO = datetime.date.today().year
ANIOS = ANIO - MARCA['fundacion'] if MARCA.get('fundacion') else None
VERSION = '29'  # súbalo al cambiar CSS/JS para invalidar la caché del navegador
FLOTA_INICIO = False     # sección «Nuestra flota y respaldo» del inicio (comentada en el HTML desde 2026-11-30)
SECTORES_INICIO = False  # sección «A quién atendemos» + «Sectores que atendemos» del inicio (comentada desde 2026-11-30)
COBERTURA_INICIO = False # sección «Cobertura y operaciones» del inicio (comentada desde 2026-11-30)
FOOTER_LEGAL = False     # franja inferior del footer (©, privacidad, tratamiento de datos, términos), comentada desde 2026-11-30
FOOTER_COMPLETO = False  # footer con columnas Empresa/Servicios/Contacto (desde 2026-11-30: solo logo, redes y correo)

CDN = {
    'leafletcss': ('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
                   'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='),
    'leaflet': ('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
                'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='),
    'bootstrap': ('https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
                  'sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH'),
    'icons': ('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
              'sha384-XGjxtQfXaH2tnPFa9x+ruJTuLE3Aa6LhHSWRr1XeTyhezb4abCG4ccI5AkVDxqC+'),
    'swipercss': ('https://cdn.jsdelivr.net/npm/swiper@11.1.14/swiper-bundle.min.css',
                  'sha384-IFb872aCXZQb6BKRUHmGn0YHKnFl4ylZjkgVRRyMTEQ5bjo/H6xFUiLJm6opOO66'),
    'swiper': ('https://cdn.jsdelivr.net/npm/swiper@11.1.14/swiper-bundle.min.js',
               'sha384-JiF4eFN9V3I2Fry7TzFM3XKdq0P3abiVxpOeHjGz4cwvas+uNg6pFWVmuD6MKXqG'),
    'gsap': ('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js',
             'sha384-HOvlOYPIs/zjoIkWUGXkVmXsjr8GuZLV+Q+rcPwmJOVZVpvTSXQChiN4t9Euv9Vc'),
    'scrolltrigger': ('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js',
                      'sha384-P8VzCVnT9NBUkMrpcIZrJbA7EBjJvh/fJS6PmP+4nLIM284DtsImIv8D0fFjIkeh'),
}


# ---------------------------------------------------------------- utilidades

def e(texto):
    return html.escape(str(texto), quote=True)


def visible(item, campo='confirmado'):
    """Un elemento se muestra en revisión siempre; al publicar solo si está confirmado."""
    if isinstance(item, str):
        return True
    return REVISION or item.get(campo, True)


def texto_de(item):
    return item if isinstance(item, str) else item['texto']


def pendiente(item, campo='confirmado'):
    return isinstance(item, dict) and not item.get(campo, True)


def tag(etiqueta='Por confirmar'):
    return f'<span class="tag-pend">{e(etiqueta)}</span>' if REVISION else ''


def wa_link(mensaje=None, numero=None):
    linea = next((w for w in C['whatsapp'] if w.get('cotizaciones')), C['whatsapp'][0] if C['whatsapp'] else None)
    numero = numero or (linea['numero'] if linea else '')
    if not numero:
        return ''
    return f"https://wa.me/{numero}?text={quote(mensaje or S['whatsappMensaje'])}"


_tamanos = {}


def variantes(base):
    """Anchos disponibles de assets/img/<base>-<ancho>.webp, de menor a mayor."""
    archivos = sorted(IMG.glob(f'{base}-*.webp'), key=lambda p: int(p.stem.rsplit('-', 1)[1]))
    if not archivos:
        raise SystemExit(f'Falta la imagen {base}: ejecute python3 tools/imagenes.py')
    return [(int(p.stem.rsplit('-', 1)[1]), p) for p in archivos]


def tamano(path):
    if path not in _tamanos:
        with Image.open(path) as im:
            _tamanos[path] = im.size
    return _tamanos[path]


def img(base, alt, sizes='100vw', cls='', carga='lazy', extra=''):
    vs = variantes(base)
    ancho, mayor = vs[-1]
    w, h = tamano(mayor)
    media = next((v for v in vs if v[0] >= 960), vs[-1])
    srcset = ', '.join(f'assets/img/{base}-{a}.webp {a}w' for a, _ in vs)
    prioridad = ' fetchpriority="high"' if carga == 'eager' else ''
    clase = f' class="{cls}"' if cls else ''
    return (f'<img{clase} src="assets/img/{base}-{media[0]}.webp" srcset="{srcset}" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(alt)}" loading="{carga}" decoding="async"{prioridad}{extra}>')


def ancho_alto(base):
    """Proporción real de la foto («1600 / 1200»): el marco del banner la usa para mostrarla completa, sin recortes."""
    w, h = tamano(variantes(base)[-1][1])
    return f'{w} / {h}'


def img_src(base, minimo=960):
    vs = variantes(base)
    return f"assets/img/{base}-{next((a for a, _ in vs if a >= minimo), vs[-1][0])}.webp"


def lista(items, cls='check-list'):
    lis = []
    for it in items:
        if not visible(it):
            continue
        marca = tag() if pendiente(it) else ''
        lis.append(f'<li>{e(texto_de(it))}{marca}</li>')
    return f'<ul class="{cls}">' + ''.join(lis) + '</ul>' if lis else ''


def linea_cotiz():
    return next((w for w in C['whatsapp'] if w.get('cotizaciones')), C['whatsapp'][0] if C['whatsapp'] else None)


# Tipo de carga sugerido en la encuesta: los tipos de la encuesta son los mismos servicios (campo «corto»).
CARGA_DE = {s['id']: s['corto'] for s in SERVICIOS}


def cotizar(cls='btn-cta', texto='Solicitar cotización', carga=''):
    """Única forma de cotizar: abre la encuesta de «Contáctanos» (tipo de carga y ciudad) que termina en WhatsApp.
    `carga` es el id de un servicio. Sin JavaScript el enlace abre WhatsApp directamente con el mensaje inicial."""
    tipo = CARGA_DE.get(carga, '')
    attr = f' data-carga="{e(tipo)}"' if tipo else ''
    return (f'<a class="{cls}" href="{e(wa_link())}" target="_blank" rel="noopener" data-quote-open{attr}>{e(texto)}'
            '<span class="visually-hidden"> (abre el asistente de WhatsApp)</span></a>')


# ---------------------------------------------------------------- piezas comunes

AC_PAGE = ' aria-current="page"'
AC_TRUE = ' aria-current="true"'

# «Nuestra flota» y «Contacto» salieron del menú por pedido del cliente (2026-11-25): el contacto es el botón
# «Contáctanos» de WhatsApp y las fotos de la flota pasaron a las páginas de Misión y Visión.
NAV = [
    ('index.html', 'Inicio'),
    ('nosotros.html', 'Quiénes somos'),
    ('servicios.html', 'Servicios'),
    ('proyectos.html', 'Proyectos'),
    ('cobertura.html', 'Cobertura'),
]

# Páginas de Misión y Visión (una por página): clave en institucional, archivo, título, subtítulo, icono, banner.
MV_PAGINAS = [
    ('mision', 'mision.html', 'Misión', 'Para qué existimos', 'bullseye', 'company/estacion',
     'Tractomula azul de CTICOL con semirremolque carpado en una estación de servicio'),
    ('vision', 'vision.html', 'Visión', 'Hacia dónde vamos', 'binoculars', 'company/en-ruta',
     'Tractomula de CTICOL con plataforma carpada cruzando un puente sobre un río'),
]
# Fotos de cada página (foto del cliente para la página + vehículos y tipos de carga distintos), en assets/img/mv/.
MV_FOTOS = {
    'mision': [('mv/mision', 'Tractomula azul entre contenedores apilados en un patio portuario de noche'),
               ('mv/xid909-carga-01', 'Tractomula de placa XID909 con carrocería de estacas cargada y carpada'),
               ('mv/cargue-granel', 'Tractomula de CTICOL durante el cargue de granel bajo techo'),
               ('mv/uan016-05', 'Tractomula de placa UAN016 con semirremolque carpado en una vía destapada'),
               ('mv/terc-carpada', 'Tractomula Kenworth con semirremolque carpado en una bodega'),
               ('mv/xid909-volteo', 'Tractomula de placa XID909 en la plataforma de volteo de noche'),
               ('mv/tractomula-01', 'Tractomula azul con semirremolque carpado en una carretera bajo cielo despejado')],
    'vision': [('mv/vision', 'Tractomula azul con carrotanque en una carretera al atardecer'),
               ('mv/descargue-02', 'Tractomulas de CTICOL en la plataforma de descargue de granel'),
               ('mv/tractomula-bodega', 'Tractomula de CTICOL con semirremolque carpado frente a una bodega'),
               ('mv/terc-maquinaria', 'Camión de plataforma transportando una retroexcavadora amarilla'),
               ('mv/noche-estacion', 'Tractomula de CTICOL con semirremolque carpado en una estación de servicio de noche'),
               ('mv/uan016-06', 'Tractomula de placa UAN016 con semirremolque carpado en un patio'),
               ('mv/uan016-03', 'Tractomula azul de placa UAN016 con semirremolque carpado en un patio destapado')],
}

def anios(texto):
    return texto.replace('{anios}', str(ANIOS)) if ANIOS is not None else texto


def linea_wa(area):
    return next((w for w in C['whatsapp'] if w['area'].lower() == area.lower()), None)


def rastreo_link(cls, contenido):
    """Enlace «Rastrear envío»: a la plataforma si tiene URL; si no, a rastreo.html (consulta por WhatsApp)."""
    url = S.get('rastreo', {}).get('url', '')
    if url.startswith('https://'):
        return (f'<a class="{cls}" href="{e(url)}" target="_blank" rel="noopener">{contenido}'
                '<span class="visually-hidden"> (se abre en una pestaña nueva)</span></a>')
    return f'<a class="{cls}" href="rastreo.html">{contenido}</a>'


def respaldo_html(cls=''):
    items = [r for r in S.get('respaldo', {}).get('items', []) if visible(r)]
    if not items:
        return ''
    lis = ''.join(f'<li data-reveal-item><i class="bi bi-{r["icono"]}" aria-hidden="true"></i>'
                  f'<h3>{e(r["nombre"])}{tag() if pendiente(r) else ""}</h3><p>{e(r["texto"])}</p></li>' for r in items)
    return f'<ul class="backing {cls}">{lis}</ul>'


def mv_visible(clave=None):
    inst = S['institucional']
    return any(visible(inst[k], 'aprobado') for k in ((clave,) if clave else ('mision', 'vision')))


def submenu(href):
    """Entradas (activo, nombre, icono) del submenú de un elemento del menú principal."""
    # Servicios ya no despliega submenú (pedido del cliente): los servicios se recorren en la misma página.
    if href == 'nosotros.html' and mv_visible():
        return [('nosotros.html', 'Quiénes somos', 'building')] + [
            (archivo, titulo, icono) for clave, archivo, titulo, _, icono, _, _ in MV_PAGINAS if mv_visible(clave)]
    return []


LOGO = ('<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">'
        '<rect width="40" height="40" rx="7" fill="#F36B21"/>'
        '<path d="M5 17h8l3 7h12l2-4h5" fill="none" stroke="#0B1928" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'
        '<rect x="17" y="11" width="10" height="9" rx="1.2" fill="#0B1928"/>'
        '<circle cx="10" cy="29" r="3" fill="#0B1928"/><circle cx="31" cy="29" r="3" fill="#0B1928"/>'
        '</svg>')


def marca_html(pie=False):
    """Marca del header y del footer. Con `marca.logo` (archivo en assets/img/logo/) se muestra el logo de la empresa
    en lugar del símbolo y la palabra. En el footer se usa `marca.logoPie` (logo completo con razón social y «Transfer»),
    que en el header no se leería a 50 px de alto."""
    logo = MARCA.get('logoPie') if pie and MARCA.get('logoPie') else MARCA.get('logo', '')
    if logo and (IMG / 'logo' / logo).is_file():
        w, h = tamano(IMG / 'logo' / logo)
        alto = 132 if pie else 50
        return (f'<a class="brand brand--logo{" brand--pie" if pie else ""}" href="index.html"><img class="brand-logo" src="assets/img/logo/{e(logo)}" '
                f'alt="{e(MARCA["nombre"])}, ir al inicio" width="{round(w * alto / h)}" height="{alto}"></a>')
    return (f'<a class="brand" href="index.html" aria-label="{e(MARCA["nombre"])}, ir al inicio">{LOGO}<span class="brand-text">'
            f'<strong>{e(MARCA["nombre"])}</strong><small>{e(MARCA["descriptor"])}</small></span></a>')


def header(activo):
    items = []
    for href, nombre in NAV:
        subs = submenu(href)
        actual = AC_PAGE if href == activo or any(activo == a for a, _, _ in subs) else ''
        if subs:
            clave = href.replace('.html', '')
            lis = ''.join(f'<li><a href="{a}"{AC_PAGE if activo == a else ""}><i class="bi bi-{i}" aria-hidden="true"></i>{e(n)}</a></li>'
                          for a, n, i in subs)
            items.append(
                f'<li class="has-sub"><a href="{href}"{actual}>{nombre}</a>'
                f'<button class="sub-toggle" type="button" aria-expanded="false" aria-controls="sub-{clave}">'
                f'<i class="bi bi-chevron-down" aria-hidden="true"></i><span class="visually-hidden">Ver las páginas de {e(nombre)}</span></button>'
                f'<ul class="sub" id="sub-{clave}">{lis}</ul></li>')
        else:
            items.append(f'<li><a href="{href}"{actual}>{nombre}</a></li>')
    # La barra amarilla «Modo revisión» se quitó por pedido del cliente (2026-11-26); el modo revisión sigue
    # mostrando las etiquetas «Por confirmar» / «Texto provisional» y bloqueando buscadores.
    # El WhatsApp de logística y el correo salieron de la barra superior por pedido del cliente (2026-11-25).
    info = []
    if ANIOS:
        info.append(f'<li class="topbar-exp"><i class="bi bi-award" aria-hidden="true"></i>Desde {MARCA["fundacion"]} en el mercado</li>')
    topbar = (f'<div class="topbar"><div class="container topbar-row"><ul class="topbar-info">{"".join(info)}</ul>'
              + rastreo_link('topbar-track', '<i class="bi bi-geo-alt-fill" aria-hidden="true"></i>Rastrear envío')
              + '</div></div>')
    return f'''<a class="skip-link" href="#contenido">Saltar al contenido</a>
{topbar}
<header class="site-header" data-header>
  <div class="container header-row">
    {marca_html()}
    <nav class="main-nav" id="menu-principal" aria-label="Principal" data-nav>
      <ul class="nav-list">{''.join(items)}</ul>
      <div class="nav-extra">
        {rastreo_link('btn-line', '<i class="bi bi-geo-alt-fill" aria-hidden="true"></i>Rastrear envío')}
        {redes_html('social--menu')}
      </div>
    </nav>
    <div class="header-actions">
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="menu-principal" data-nav-toggle>
        <span class="nav-toggle-bars" aria-hidden="true"></span><span class="visually-hidden">Abrir menú</span>
      </button>
    </div>
  </div>
  <div class="hazard" aria-hidden="true"></div>
</header>'''


REDES = [('facebook', 'Facebook'), ('instagram', 'Instagram'), ('linkedin', 'LinkedIn'),
         ('youtube', 'YouTube'), ('tiktok', 'TikTok'), ('twitter-x', 'X')]


def redes_html(cls=''):
    """Fila de iconos de redes sociales.

    Red con URL https → enlace. Red vacía → en revisión, icono atenuado «Por configurar» (sin enlace);
    al publicar se omite. WhatsApp (línea de cotizaciones) se añade siempre que exista.
    """
    items, configuradas = [], 0
    for clave, nombre in REDES:
        url = S['redes'].get(clave, '')
        if url.startswith('https://'):
            configuradas += 1
            items.append(f'<li><a class="social-btn social-btn--{clave}" href="{e(url)}" target="_blank" rel="noopener" title="{nombre}">'
                         f'<i class="bi bi-{clave}" aria-hidden="true"></i><span class="visually-hidden">{nombre} de {e(MARCA["nombre"])} (se abre en una pestaña nueva)</span></a></li>')
        elif REVISION:
            items.append(f'<li><span class="social-btn social-btn--off" title="{nombre}: por configurar">'
                         f'<i class="bi bi-{clave}" aria-hidden="true"></i><span class="visually-hidden">{nombre}: por configurar</span></span></li>')
    wa = wa_link()
    if wa:
        items.append(f'<li><a class="social-btn social-btn--whatsapp" href="{e(wa)}" target="_blank" rel="noopener" title="WhatsApp">'
                     f'<i class="bi bi-whatsapp" aria-hidden="true"></i><span class="visually-hidden">WhatsApp de {e(MARCA["nombre"])} (se abre en una pestaña nueva)</span></a></li>')
    if not items:
        return ''
    # La nota «Los iconos atenuados se activan…» se quitó por pedido del cliente (2026-11-26).
    return f'<ul class="social {cls}" aria-label="Redes sociales">{"".join(items)}</ul>'


def contacto_lineas(cls='foot-contact'):
    filas = []
    for w in C['whatsapp']:
        quien = f' · {e(w["contacto"])}' if w.get('contacto') else ''
        filas.append(f'<li><i class="bi bi-whatsapp" aria-hidden="true"></i><span><small>{e(w["area"])}{quien}</small>'
                     f'<a href="{e(wa_link(saludo(w), w["numero"]))}" target="_blank" rel="noopener">{e(w["mostrar"])}</a></span></li>')
    if C['correo']:
        filas.append(f'<li><i class="bi bi-envelope" aria-hidden="true"></i><span><small>Correo</small>'
                     f'<a href="mailto:{e(C["correo"])}">{e(C["correo"])}</a></span></li>')
    if C['direccion']:
        filas.append(f'<li><i class="bi bi-geo-alt" aria-hidden="true"></i><span><small>Dirección</small>{e(C["direccion"])}'
                     f'{", " + e(C["ciudad"]) if C["ciudad"] else ""}</span></li>')
    elif REVISION and C['direccionNota']:
        filas.append(f'<li><i class="bi bi-geo-alt" aria-hidden="true"></i><span><small>Dirección</small>{e(C["direccionNota"])}</span></li>')
    if C['horario']:
        filas.append(f'<li><i class="bi bi-clock" aria-hidden="true"></i><span><small>Horario</small>{e(C["horario"])}</span></li>')
    elif REVISION:
        filas.append(f'<li><i class="bi bi-clock" aria-hidden="true"></i><span><small>Horario</small>Por confirmar</span></li>')
    return f'<ul class="{cls}">' + ''.join(filas) + '</ul>'


def footer():
    serv = ''.join(f'<li><a href="servicios.html#{s["id"]}">{e(s["nombre"])}</a></li>' for s in SERVICIOS)
    enlaces = list(NAV)
    enlaces[2:2] = [(archivo, titulo) for clave, archivo, titulo, *_ in MV_PAGINAS if mv_visible(clave)]
    if not S.get('rastreo', {}).get('url', '').startswith('https://'):
        enlaces.append(('rastreo.html', 'Rastrear envío'))
    emp = ''.join(f'<li><a href="{h}">{n}</a></li>' for h, n in enlaces)
    legal_id = ' · '.join(x for x in [MARCA['razonSocial'], f"NIT {MARCA['nit']}" if MARCA['nit'] else ''] if x)
    redes = redes_html('social--foot')
    col_redes = f'<div class="foot-col"><h2 class="foot-h">Síganos</h2>{redes}</div>' if redes else ''
    if FOOTER_COMPLETO:
        cuerpo = f'''<div class="container foot-grid">
    <div class="foot-col foot-brand">
      {marca_html(pie=True)}
      {f'<p class="foot-lema">{e(MARCA["lema"])}</p>' if MARCA.get('lema') else ''}
      <p>{e(MARCA['resumen'])}</p>
      {f'<p class="foot-muted">{e(legal_id)}</p>' if legal_id else ''}
    </div>
    <div class="foot-col"><h2 class="foot-h">Empresa</h2><ul class="foot-links">{emp}</ul></div>
    <div class="foot-col"><h2 class="foot-h">Servicios</h2><ul class="foot-links">{serv}</ul></div>
    <div class="foot-col"><h2 class="foot-h">Contacto</h2>{contacto_lineas()}</div>
    {col_redes}
  </div>'''
    else:
        # Pedido del cliente (2026-11-30): solo el logo centrado y las redes sociales con el correo.
        correo = (f'<p class="foot-mail"><i class="bi bi-envelope" aria-hidden="true"></i>'
                  f'<a href="mailto:{e(C["correo"])}">{e(C["correo"])}</a></p>') if C['correo'] else ''
        cuerpo = f'''<div class="container foot-simple">
    {marca_html(pie=True)}
    {f'<div class="foot-follow"><h2 class="visually-hidden">Síganos</h2>{redes}{correo}</div>' if redes or correo else ''}
  </div>'''
    legal = f'''<div class="foot-bottom">
    <div class="container foot-bottom-row">
      <p>© {ANIO} {e((MARCA['razonSocial'] or MARCA['nombre']).rstrip('.'))}. Todos los derechos reservados.</p>
      <ul class="foot-legal">
        <li><a href="privacidad.html">Política de privacidad</a></li>
        <li><a href="privacidad.html#tratamiento">Tratamiento de datos personales</a></li>
        <li><a href="terminos.html">Términos y condiciones</a></li>
      </ul>
    </div>
  </div>'''
    if not FOOTER_LEGAL:
        # Pedido del cliente (2026-11-30): la franja queda comentada en el HTML, no se borra.
        legal = ('<!-- Franja inferior (©, privacidad, términos) oculta por pedido del cliente (2026-11-30). '
                 'Para mostrarla: FOOTER_LEGAL = True en tools/build.py\n  ' + legal + '\n  -->')
    return f'''<footer class="site-footer">
  <div class="hazard" aria-hidden="true"></div>
  {cuerpo}
  {legal}
</footer>
{wa_float()}'''


def saludo(w):
    return f"Hola, CTICOL. Me comunico con {w['area']}."


def encuesta(pre, inline=False):
    """Encuesta breve de cotización: tipo de carga y ciudad. assets/js/contact.js arma el mensaje y abre WhatsApp."""
    linea = linea_cotiz()
    if not linea:
        return ''
    opciones = ''.join(f'<label class="wa-opt"><input type="radio" name="carga" value="{e(x)}" required><span>{e(x)}</span></label>'
                       for x in S.get('tiposCarga', []))
    volver = '' if inline else '<button type="button" class="wa-back" data-wa-go="menu"><i class="bi bi-arrow-left" aria-hidden="true"></i>Volver a las dependencias</button>'
    return f'''<form class="wa-quote-form{' wa-quote-form--inline' if inline else ''}" novalidate data-wa-form data-wa="{linea['numero']}" aria-label="Solicitud de cotización">
      <p class="wa-bubble">¡Hola! Gracias por contactar a {e(MARCA['nombre'])}. Para darle una información más personalizada, responda dos preguntas rápidas.</p>
      <fieldset class="field wa-field" aria-describedby="{pre}-e-carga">
        <legend>1. ¿Qué tipo de carga necesita transportar? *</legend>
        <div class="wa-opts">{opciones}</div>
        <p class="field-err" id="{pre}-e-carga" data-err="carga"></p>
      </fieldset>
      <div class="field wa-field">
        <label for="{pre}-ciudad">2. ¿En qué ciudad se encuentra? *</label>
        <input id="{pre}-ciudad" name="ciudad" required maxlength="80" autocomplete="address-level2">
        <p class="field-err" id="{pre}-e-ciudad" data-err="ciudad"></p>
      </div>
      <button class="btn-wa w-100" type="submit"><i class="bi bi-whatsapp" aria-hidden="true"></i>Continuar en WhatsApp</button>
      <p class="form-send-hint"><i class="bi bi-info-circle" aria-hidden="true"></i>Se abre WhatsApp de {e(linea['area'])} ({e(linea['mostrar'])}) con su solicitud escrita: presione «Enviar».</p>
      {volver}
    </form>'''


def form_area(w, i):
    """Paso del panel para escribir a una dependencia: mensaje de bienvenida del cliente (datos/sitio.json →
    mensajesWhatsapp) y los datos que pide. assets/js/contact.js arma el mensaje y abre WhatsApp de esa línea."""
    msj = S.get('mensajesWhatsapp', {})
    pqrs = w.get('pqrs')
    bienvenida = msj.get('pqrs' if pqrs else 'general', [])
    burbuja = '<br>'.join(e(x.replace('{area}', w.get('areaMensaje', w['area'].lower()))) for x in bienvenida)
    cierre = e('\n'.join(msj.get('pqrsCierre', []))) if pqrs else ''
    pre = f'a{i}'
    campos = []
    if pqrs:
        campos += [('manifiesto', 'Número de manifiesto', 'input', 40, 'Escriba el número de manifiesto.'),
                   ('placa', 'Placa del vehículo', 'input', 10, 'Escriba la placa del vehículo.')]
    campos.append(('detalle', 'Cuéntenos su caso' if pqrs else 'Su solicitud', 'textarea', 1000,
                   'Describa su caso.' if pqrs else 'Escriba su solicitud.'))
    html_campos = ''
    for nombre, etiqueta, tipo, maximo, error in campos:
        control = (f'<textarea id="{pre}-{nombre}" name="{nombre}" rows="3" required maxlength="{maximo}"></textarea>' if tipo == 'textarea'
                   else f'<input id="{pre}-{nombre}" name="{nombre}" required maxlength="{maximo}" autocomplete="off"'
                        f'{" autocapitalize=characters" if nombre == "placa" else ""}>')
        html_campos += (f'<div class="field wa-field"><label for="{pre}-{nombre}">{e(etiqueta)} *</label>{control}'
                        f'<p class="field-err" id="{pre}-e-{nombre}" data-err="{nombre}" data-msg="{e(error)}"></p></div>')
    return f'''<form class="wa-area-form" novalidate data-wa-area-form data-wa="{w['numero']}" data-area="{e(w['area'])}"{' data-pqrs' if pqrs else ''} aria-label="Mensaje para {e(w['area'])}">
      <p class="wa-bubble">{burbuja}</p>
      {html_campos}
      <button class="btn-wa w-100" type="submit"><i class="bi bi-whatsapp" aria-hidden="true"></i>Continuar en WhatsApp</button>
      <p class="form-send-hint"><i class="bi bi-info-circle" aria-hidden="true"></i>Se abre WhatsApp de {e(w['area'])} ({e(w['mostrar'])}) con su mensaje escrito: presione «Enviar».</p>
      <div class="wa-done" role="status" aria-live="polite" data-wa-done{f' data-cierre="{cierre}"' if cierre else ''}></div>
      <button type="button" class="wa-back" data-wa-go="menu"><i class="bi bi-arrow-left" aria-hidden="true"></i>Volver a las dependencias</button>
    </form>'''


def wa_float():
    """Botón «Contáctanos»: despliega las dependencias (WhatsApp) y la encuesta de cotización."""
    if not C['whatsapp']:
        return ''
    # Sin JavaScript cada línea abre WhatsApp directamente; con JavaScript muestra antes el mensaje de bienvenida del área.
    lineas = ''.join(
        f'<li><a class="wa-line" href="{e(wa_link(saludo(w), w["numero"]))}" target="_blank" rel="noopener" data-wa-area="{i}">'
        f'<i class="bi bi-{w.get("icono", "whatsapp")}" aria-hidden="true"></i><span><strong>{e(w["area"])}</strong>'
        f'<small>{e(w["mostrar"])}</small></span>'
        f'<i class="bi bi-chevron-right wa-line-go" aria-hidden="true"></i></a></li>'
        for i, w in enumerate(C['whatsapp']))
    pasos_area = ''.join(f'<div class="wa-step" data-wa-step="area-{i}" hidden>{form_area(w, i)}</div>' for i, w in enumerate(C['whatsapp']))
    linea = linea_cotiz()
    return f'''<div class="wa-widget" data-wa-widget>
  <div class="wa-panel" id="wa-panel" role="dialog" aria-modal="false" aria-labelledby="wa-panel-t" hidden data-wa-panel>
    <div class="wa-head">
      <span class="wa-head-ico" aria-hidden="true"><i class="bi bi-whatsapp"></i></span>
      <div><p class="wa-head-t" id="wa-panel-t">Contáctanos</p><p class="wa-head-s">Le atendemos por WhatsApp</p></div>
      <button type="button" class="wa-close" data-wa-close aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    </div>
    <div class="wa-body">
      <div class="wa-step" data-wa-step="menu">
        <button type="button" class="wa-cta" data-wa-go="quote"><i class="bi bi-clipboard-check" aria-hidden="true"></i><span><strong>Solicitar cotización</strong><small>Dos preguntas rápidas · {e(linea['area'])}</small></span><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
        <p class="wa-sub">O escriba a la dependencia que necesita</p>
        <ul class="wa-lines">{lineas}</ul>
      </div>
      <div class="wa-step" data-wa-step="quote" hidden>{encuesta('w')}</div>
      {pasos_area}
    </div>
  </div>
  <button class="wa-float" type="button" aria-expanded="false" aria-controls="wa-panel" data-wa-toggle>
    <i class="bi bi-whatsapp" aria-hidden="true"></i><span class="wa-float-label">Contáctanos</span>
  </button>
</div>'''


def jsonld_org():
    org = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        'name': MARCA['razonSocial'] or MARCA['nombre'],
        'alternateName': MARCA['nombre'],
        'description': MARCA['resumen'],
        'email': C['correo'] or None,
        'areaServed': {'@type': 'Country', 'name': 'Colombia'},
        'contactPoint': [{'@type': 'ContactPoint', 'telephone': '+' + w['numero'],
                          'contactType': 'sales' if w.get('cotizaciones') else w['area'],
                          'availableLanguage': 'es', 'areaServed': 'CO'} for w in C['whatsapp']],
    }
    if DOMINIO:
        org['url'] = DOMINIO + '/'
        org['logo'] = DOMINIO + ('/assets/img/logo/cticol-original.png' if (IMG / 'logo' / 'cticol-original.png').is_file() else '/assets/img/logo/cticol.svg')
    if MARCA['nit']:
        org['taxID'] = MARCA['nit']
    if MARCA['razonSocial']:
        org['legalName'] = MARCA['razonSocial']
    if MARCA.get('fundacion'):
        org['foundingDate'] = str(MARCA['fundacion'])
    redes = [u for u in S['redes'].values() if u.startswith('https://')]
    if redes:
        org['sameAs'] = redes
    return {k: v for k, v in org.items() if v}


def head(archivo, titulo, descripcion, og_img, extra_css='', extra_head='', jsonld=None):
    url = f'{DOMINIO}/{"" if archivo == "index.html" else archivo}' if DOMINIO else ''
    canon = f'<link rel="canonical" href="{url}">\n  <meta property="og:url" content="{url}">' if url else ''
    og_imagen = f'<meta property="og:image" content="{DOMINIO}/{og_img}">' if DOMINIO and og_img else ''
    ga = ''
    if S['analitica']['ga4']:
        gid = e(S['analitica']['ga4'])
        ga = (f'<script async src="https://www.googletagmanager.com/gtag/js?id={gid}"></script>\n'
              f'  <script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}'
              f'gtag("js",new Date());gtag("config","{gid}");</script>')
    gsc = f'<meta name="google-site-verification" content="{e(S["analitica"]["searchConsole"])}">' if S['analitica']['searchConsole'] else ''
    robots = '<meta name="robots" content="noindex">' if REVISION else ''
    datos = [jsonld_org()] + (jsonld or [])
    ld = '\n  '.join(f'<script type="application/ld+json">{json.dumps(d, ensure_ascii=False)}</script>' for d in datos)
    return f'''<!doctype html>
<html lang="es-CO" data-modo="{S['modo']}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{e(titulo)}</title>
  <script>document.documentElement.classList.add('js')</script>
  <meta name="description" content="{e(descripcion)}">
  {robots}
  {canon}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="es_CO">
  <meta property="og:site_name" content="{e(MARCA['nombre'])}">
  <meta property="og:title" content="{e(titulo)}">
  <meta property="og:description" content="{e(descripcion)}">
  {og_imagen}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0B1928">
  {gsc}
  <link rel="icon" href="assets/img/logo/favicon.ico" sizes="48x48">
  <link rel="icon" href="assets/img/logo/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/img/logo/favicon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="assets/img/logo/apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  {extra_head}
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@500;600;700;800&display=swap">
  <link rel="stylesheet" href="{CDN['bootstrap'][0]}" integrity="{CDN['bootstrap'][1]}" crossorigin="anonymous">
  <link rel="stylesheet" href="{CDN['icons'][0]}" integrity="{CDN['icons'][1]}" crossorigin="anonymous">
  {extra_css}
  <link rel="stylesheet" href="assets/css/styles.css?v={VERSION}">
  <link rel="stylesheet" href="assets/css/responsive.css?v={VERSION}">
  <link rel="stylesheet" href="assets/css/animations.css?v={VERSION}">
  {ga}
  {ld}
</head>'''


def scripts(extra=()):
    base = [f'<script defer src="{CDN["gsap"][0]}" integrity="{CDN["gsap"][1]}" crossorigin="anonymous"></script>',
            f'<script defer src="{CDN["scrolltrigger"][0]}" integrity="{CDN["scrolltrigger"][1]}" crossorigin="anonymous"></script>']
    if 'swiper' in extra:
        base.append(f'<script defer src="{CDN["swiper"][0]}" integrity="{CDN["swiper"][1]}" crossorigin="anonymous"></script>')
    base.append(f'<script defer src="assets/js/config.js?v={VERSION}"></script>')
    base.append(f'<script defer src="assets/js/main.js?v={VERSION}"></script>')
    base.append(f'<script defer src="assets/js/contact.js?v={VERSION}"></script>')
    for nombre in ('slider', 'cargas', 'gallery', 'tracking'):
        if nombre in extra:
            base.append(f'<script defer src="assets/js/{nombre}.js?v={VERSION}"></script>')
    if 'portal' in extra:  # portal de seguimiento de demostración (cticol-mvp/)
        base.append(f'<script defer src="{CDN["leaflet"][0]}" integrity="{CDN["leaflet"][1]}" crossorigin=""></script>')
        for nombre in ('data', 'storage', 'simulacion', 'mapa', 'tracking'):
            base.append(f'<script defer src="cticol-mvp/js/{nombre}.js?v={VERSION}"></script>')
    base.append(f'<script defer src="assets/js/animations.js?v={VERSION}"></script>')
    return '\n'.join(base)


def pagina(archivo, titulo, descripcion, activo, cuerpo, og_img='assets/img/hero/carga-general-1440.webp',
           js=(), extra_css='', extra_head='', jsonld=None, body_cls=''):
    doc = f'''{head(archivo, titulo, descripcion, og_img, extra_css, extra_head, jsonld)}
<body class="{body_cls}">
{header(activo)}
<main id="contenido" tabindex="-1">
{cuerpo}
</main>
{footer()}
{scripts(js)}
</body>
</html>
'''
    doc = re.sub(r'\n\s*\n+', '\n', doc)
    (RAIZ / archivo).write_text(doc, encoding='utf-8')
    return archivo


def banner(titulo, lede, foto, alt, migas, pos='center'):
    """Banner de las páginas internas (2026-11-26, a pedido del cliente): la foto llena el banner de borde a borde
    (arriba, abajo y derecha) y se funde con el navy a la izquierda, donde va el título. Ocupa ~70 % del ancho para
    que el vehículo se vea completo sin un banner gigante. En móvil la foto va arriba a todo el ancho, completa,
    y el título debajo. `pos` = object-position (centrada por defecto)."""
    rastro = ''.join(f'<li><a href="{h}">{e(n)}</a></li>' for h, n in migas)
    return f'''<section class="page-banner" style="--ar: {ancho_alto(foto)}">
  <figure class="page-banner-photo">{img(foto, alt, sizes='(min-width: 992px) 72vw, 100vw', carga='eager', extra=f' style="object-position:{pos}"')}</figure>
  <div class="container page-banner-inner">
    <div class="page-banner-text">
      <nav class="crumbs" aria-label="Ruta de navegación"><ol><li><a href="index.html">Inicio</a></li>{rastro}<li aria-current="page">{e(titulo)}</li></ol></nav>
      <h1 class="page-title">{e(titulo)}</h1>
      {f'<p class="page-lede">{e(lede)}</p>' if lede else ''}
    </div>
  </div>
</section>'''


def cta_band():
    """Franja final de todas las páginas: solo la frase del cliente, sin párrafo ni botón (pedido del 2026-11-25).
    Para cotizar queda el botón «Contáctanos» de WhatsApp."""
    return f'''<section class="cta-band" aria-labelledby="cta-titulo">
  <div class="hazard" aria-hidden="true"></div>
  <div class="container cta-row">
    <div class="cta-copy"><h2 id="cta-titulo">{e(S['lemas'][4])}</h2></div>
  </div>
</section>'''


def sec_head(titulo, texto='', id_=None, cls='', extra=''):
    ident = f' id="{id_}"' if id_ else ''
    return (f'<div class="sec-head {cls}" data-reveal><h2{ident}>{titulo}</h2>'
            f'{f"<p>{e(texto)}</p>" if texto else ""}{extra}</div>')


# ---------------------------------------------------------------- mapa

def mapa_svg(con_ciudades, cls='co-map', vecinos=True):
    p = MAPA['proyeccion']

    def xy(lat, lon):
        return ((lon - p['lonMin']) * p['cos'] * p['escala'], (p['latMax'] - lat) * p['escala'])

    puntos = ''
    if con_ciudades:
        for c in S['cobertura']['ciudades']:
            x, y = xy(c['lat'], c['lon'])
            puntos += (f'<g class="co-city" tabindex="0" role="img" aria-label="{e(c["nombre"])}, {e(c["departamento"])}">'
                       f'<circle class="co-ring" cx="{x:.1f}" cy="{y:.1f}" r="9"/><circle class="co-dot" cx="{x:.1f}" cy="{y:.1f}" r="4.5"/></g>')
        etiquetas = {'Cartagena', 'Bucaramanga', 'Medellín', 'Bogotá', 'Cali', 'Cúcuta', 'Buenaventura', 'Puerto Gaitán', 'Barrancabermeja', 'Puerto Bolívar'}
        izquierda = {'Medellín', 'Cali', 'Buenaventura', 'Cartagena', 'Barrancabermeja'}
        for c in S['cobertura']['ciudades']:
            if c['nombre'] in etiquetas:
                x, y = xy(c['lat'], c['lon'])
                if c['nombre'] in izquierda:
                    puntos += f'<text class="co-label" x="{x - 12:.1f}" y="{y + 5:.1f}" text-anchor="end">{e(c["nombre"])}</text>'
                else:
                    puntos += f'<text class="co-label" x="{x + 12:.1f}" y="{y + 5:.1f}">{e(c["nombre"])}</text>'
    capa_vecinos = f'<path class="co-vecinos" d="{MAPA["vecinos"]}"/>' if vecinos else ''
    desc = ('Mapa de Colombia con las ciudades de la lista de cobertura.' if con_ciudades
            else 'Mapa de Colombia.')
    return (f'<svg class="{cls}" viewBox="0 0 {MAPA["ancho"]} {MAPA["alto"]}" role="img" aria-label="{desc}">'
            f'{capa_vecinos}<path class="co-pais" d="{MAPA["colombia"]}"/>{puntos}</svg>')


def cobertura_visible():
    return REVISION or S['cobertura']['confirmado']


def departamentos():
    deps = {}
    for c in S['cobertura']['ciudades']:
        deps.setdefault(c['departamento'], []).append(c['nombre'])
    return deps


# ---------------------------------------------------------------- páginas

# Portada: mismos títulos; sin párrafo, botones ni pestañas (pedido del cliente 2026-11-25). Fotos del cliente.
# «pos» (object-position) se ajusta mirando cada foto para que el vehículo quede completo pese al recorte vertical
# que impone el alto máximo del slider (2026-11-30): más peso hacia el lado con más margen de cielo/piso.
HERO = [
    {'foto': 'hero/portada', 'alt': 'Tractomula Kenworth azul con semirremolque de estacas frente a silos iluminados de noche',
     'tag': 'Soluciones de transporte terrestre', 'titulo': 'Transportamos confianza,', 'hl': 'conectamos oportunidades.',
     'nombre': 'Transporte terrestre', 'pos': 'center 35%'},
    {'foto': 'company/flota-propia', 'alt': 'Tractomula Kenworth azul de CTICOL con carrocería de estacas al atardecer',
     'tag': 'Especialistas en transporte especializado', 'titulo': 'Movemos tu carga,', 'hl': 'respaldamos tus proyectos.',
     'nombre': 'Transporte especializado', 'pos': '62% 58%'},
    {'foto': 'hero/principal-3', 'alt': 'Tractomula roja con contenedor en un patio de contenedores',
     'tag': 'Capacidad para operaciones especiales', 'titulo': 'Seguridad, compromiso y confianza', 'hl': 'en cada kilómetro.',
     'nombre': 'Operaciones especiales', 'pos': '40% 20%'},
]


def hero():
    slides = []
    for i, h in enumerate(HERO):
        carga = 'eager' if i == 0 else 'lazy'
        slides.append(f'''<div class="swiper-slide hero-slide" style="--ar:{ancho_alto(h['foto'])}" role="group" aria-roledescription="diapositiva" aria-label="{i + 1} de {len(HERO)}: {e(h['nombre'])}">
        <figure class="hero-photo">
          {img(h['foto'], h['alt'], cls='hero-img', carga=carga, extra=f' style="object-position:{h["pos"]}"')}
        </figure>
        <div class="container hero-content">
          <p class="hero-tag" data-hero="tag">{e(h['tag'])}</p>
          <h2 class="hero-title" data-hero="title">{e(h['titulo'])} <span class="hl">{e(h['hl'])}</span></h2>
        </div>
      </div>''')
    return f'''<section class="hero hero--solo-titulo" aria-roledescription="carrusel" aria-label="Portada de {e(MARCA['nombre'])}">
  <h1 class="visually-hidden">{e(MARCA['nombre'])} — {e(MARCA['razonSocial'])}: {e(MARCA.get('lema', 'transporte de carga en Colombia'))}</h1>
  <div class="swiper hero-swiper" data-hero-swiper>
    <div class="swiper-wrapper">
      {''.join(slides)}
    </div>
  </div>
  <div class="hero-nav">
    <div class="container hero-nav-row">
      <div class="hero-ctrl">
        <button class="hero-btn" type="button" data-hero-prev aria-label="Diapositiva anterior"><i class="bi bi-arrow-left" aria-hidden="true"></i></button>
        <button class="hero-btn" type="button" data-hero-pause aria-label="Pausar el carrusel" aria-pressed="false"><i class="bi bi-pause-fill" aria-hidden="true"></i></button>
        <button class="hero-btn" type="button" data-hero-next aria-label="Diapositiva siguiente"><i class="bi bi-arrow-right" aria-hidden="true"></i></button>
      </div>
    </div>
  </div>
</section>'''


def flota_visibles():
    return [v for v in FLOTA['vehiculos'] if visible(v, 'enFlota')]


def exp_line():
    if not (ANIOS and MARCA.get('razonAnterior') and MARCA['razonSocial']):
        return ''
    return (f'<p class="exp-line"><i class="bi bi-award" aria-hidden="true"></i><span><strong>{ANIOS} años en el mercado.</strong> '
            f'Iniciamos en {MARCA["fundacion"]} como {e(MARCA["razonAnterior"])} y desde 2025 somos {e(MARCA["razonSocial"].rstrip("."))}.</span></p>')


def pag_inicio():
    # «Nuestros servicios» salió del inicio (pedido del cliente): queda «Movemos lo que impulsa tu negocio».
    intro = f'''<section class="section intro" aria-labelledby="t-intro">
  <div class="container">
    <div class="row gx-4 gy-4 gx-xl-5 align-items-end">
      <div class="col-lg-6"><h2 class="display-h" id="t-intro" data-reveal>Somos tu aliado estratégico en transporte y logística.</h2></div>
      <div class="col-lg-6" data-reveal>
        <p class="lead-p">En {e(MARCA['nombre'])} movilizamos carga general, mercancía seca, carga pesada y sobredimensionada por carretera. Revisamos cada carga antes de cotizarla para asignar el vehículo adecuado y planear el viaje con usted.</p>
        {exp_line()}
        <p>Desde la solicitud hasta la entrega tiene un contacto directo de operaciones que le informa la salida, el avance y la llegada de su mercancía.</p>
      </div>
    </div>
    <ul class="load-strip" aria-label="Tipos de carga que transportamos">
      <li><i class="bi bi-box-seam" aria-hidden="true"></i><span>Carga general</span></li>
      <li><i class="bi bi-boxes" aria-hidden="true"></i><span>Mercancía seca</span></li>
      <li><i class="bi bi-truck-flatbed" aria-hidden="true"></i><span>Carga pesada</span></li>
      <li><i class="bi bi-arrows-angle-expand" aria-hidden="true"></i><span>Carga sobredimensionada</span></li>
      <li><i class="bi bi-droplet" aria-hidden="true"></i><span>Carga líquida</span></li>
    </ul>
  </div>
</section>'''

    empresa = f'''<section class="section section--tight" aria-labelledby="t-empresa">
  <div class="container">
    <div class="row gx-4 gy-5 gx-xl-5 align-items-center">
      <div class="col-lg-6">
        <figure class="photo-frame" data-reveal="img">{img('company/inicio-nosotros', 'Dos tractomulas Kenworth de CTICOL, una gris y una roja, estacionadas en un patio', sizes='(min-width: 992px) 45vw, 100vw')}</figure>
      </div>
      <div class="col-lg-6">
        <div data-reveal>
          <h2 id="t-empresa">Una operación pensada desde la carga</h2>
          <p>Cada carga es distinta. Antes de asignar un vehículo revisamos el peso, las medidas, el tipo de empaque y las condiciones del cargue y de la entrega. Con esa información definimos el equipo, la ruta y los tiempos del viaje.</p>
          <ul class="check-list">
            <li>Revisión de la carga antes de cotizar</li>
            <li>Vehículo según el peso y las medidas</li>
            <li>Información del viaje de principio a fin</li>
          </ul>
          <a class="link-arrow" href="nosotros.html">Conocer {e(MARCA['nombre'])}</a>
        </div>
      </div>
    </div>
  </div>
</section>'''

    porque_items = ''.join(f'<li data-reveal-item><i class="bi bi-{p["icono"]}" aria-hidden="true"></i><div><h3>{e(p["nombre"])}</h3><p>{e(p["texto"])}</p></div></li>' for p in S['porQue'])
    porque = f'''<section class="section section--gray" aria-labelledby="t-porque">
  <div class="container">
    <div class="row gx-4 gy-5 gx-xl-5">
      <div class="col-lg-5">
        <div class="porque-aside">
          {sec_head('¿Por qué elegirnos?', 'Lo que puede esperar de nosotros en cada viaje, sin promesas que no podamos demostrar.', 't-porque')}
          <figure class="photo-frame photo-frame--short d-none d-lg-block" data-reveal="img">{img('company/porque-elegirnos', 'Dos tractomulas azules con semirremolque carpado en una carretera junto a un separador con jardín', sizes='40vw')}</figure>
        </div>
      </div>
      <div class="col-lg-7"><ul class="reasons">{porque_items}</ul></div>
    </div>
  </div>
</section>'''

    flota_sec = ''
    vis = flota_visibles()
    if vis:
        vistos, slides = set(), []
        for v in vis:
            if v['categoria'] in vistos:
                continue
            vistos.add(v['categoria'])
            cat = next(c['nombre'] for c in FLOTA['categorias'] if c['id'] == v['categoria'])
            slides.append(f'''<div class="swiper-slide"><div class="fleet-card">
          <div class="fleet-media">{img(v['foto'], v['fotoAlt'], sizes='(min-width: 1200px) 30vw, (min-width: 768px) 45vw, 85vw')}</div>
          <div class="fleet-cap"><h3>{e(cat)}</h3><p>{e(v['descripcion'])}</p>{tag() if pendiente(v, 'enFlota') else ''}</div></div></div>''')
        flota_sec = f'''<section class="section section--navy" aria-labelledby="t-flota">
  <div class="container">
    <div class="sec-head sec-head--split" data-reveal>
      <div><h2 id="t-flota">Nuestra flota y respaldo</h2><p>{e(FLOTA.get('propiedad', 'Flota'))} de turbos, camiones sencillos y tractomulas, con el respaldo que su carga necesita.</p></div>
      <div class="swiper-ctrl"><button class="round-btn" type="button" data-fleet-prev aria-label="Vehículos anteriores"><i class="bi bi-arrow-left" aria-hidden="true"></i></button><button class="round-btn" type="button" data-fleet-next aria-label="Vehículos siguientes"><i class="bi bi-arrow-right" aria-hidden="true"></i></button></div>
    </div>
    {respaldo_html('backing--dark')}
    <div class="swiper fleet-swiper" data-fleet-swiper aria-label="Tipos de vehículos">
      <div class="swiper-wrapper">{''.join(slides)}</div>
    </div>
  </div>
</section>'''

    sectores = ''.join(f'<li data-reveal-item><i class="bi bi-{x["icono"]}" aria-hidden="true"></i><h3>{e(x["nombre"])}</h3><p>{e(x["texto"])}</p></li>' for x in S['sectores'])
    clientes = ''.join(f'<li data-reveal-item><i class="bi bi-{x["icono"]}" aria-hidden="true"></i><div><h3>{e(x["nombre"])}</h3><p>{e(x["texto"])}</p></div></li>'
                       for x in S.get('clientes', {}).get('items', []))
    lista_clientes = f'<ul class="clients">{clientes}</ul>' if clientes else ''
    sectores_sec = f'''<section class="section" aria-labelledby="t-sectores">
  <div class="container">
    {sec_head('A quién atendemos', 'Empresas comerciales, industrias, distribuidores y personas naturales que necesitan mover carga por carretera.', 't-sectores')}
    {lista_clientes}
    <h3 class="h-small sectors-title">Sectores que atendemos</h3>
    <ul class="sectors">{sectores}</ul>
  </div>
</section>'''

    cobertura_sec = ''
    if cobertura_visible():
        deps = departamentos()
        cobertura_sec = f'''<section class="section section--gray section--tight" aria-labelledby="t-cobertura">
  <div class="container">
    <div class="row gx-4 gy-4 gx-xl-5 align-items-center">
      <div class="col-lg-7" data-reveal>
        <h2 id="t-cobertura">Cobertura y operaciones {'' if S['cobertura']['confirmado'] else tag()}</h2>
        <p>{e(S['cobertura']['texto'])}</p>
        <ul class="chip-list">{''.join(f'<li>{e(d)}</li>' for d in deps)}</ul>
        {'' if S['cobertura']['confirmado'] else '<p class="note-pend">Ciudades tomadas del mapa recibido. Falta que la empresa confirme su cobertura y sus rutas.</p>'}
        <a class="link-arrow" href="cobertura.html">Ver la cobertura</a>
      </div>
      <div class="col-lg-5"><div class="map-mini">{mapa_svg(True, vecinos=False)}</div></div>
    </div>
  </div>
</section>'''

    # Flota, «A quién atendemos» y cobertura quedan comentadas en el HTML por pedido del cliente (2026-11-30):
    # no se borran. Para mostrar una de nuevo, ponga su opción (FLOTA_INICIO, SECTORES_INICIO, COBERTURA_INICIO) en True.
    def comentar(html, nombre, opcion):
        return (f'<!-- Sección «{nombre}» oculta por pedido del cliente (2026-11-30). '
                f'Para mostrarla: {opcion} = True en tools/build.py\n' + html.replace('-->', '-- >') + '\n-->') if html else ''
    if not FLOTA_INICIO:
        flota_sec = comentar(flota_sec, 'Nuestra flota y respaldo', 'FLOTA_INICIO')
    if not SECTORES_INICIO:
        sectores_sec = comentar(sectores_sec, 'A quién atendemos', 'SECTORES_INICIO')
    if not COBERTURA_INICIO:
        cobertura_sec = comentar(cobertura_sec, 'Cobertura y operaciones', 'COBERTURA_INICIO')
    cuerpo = '\n'.join([hero(), cargas_html(), intro, empresa, porque, flota_sec, sectores_sec, cobertura_sec, cta_band()])
    portada = HERO[0]['foto']
    precarga = (f'<link rel="preload" as="image" href="{img_src(portada)}" '
                f'imagesrcset="{", ".join(f"assets/img/{portada}-{a}.webp {a}w" for a, _ in variantes(portada))}" imagesizes="100vw" fetchpriority="high">')
    swiper_css = f'<link rel="stylesheet" href="{CDN["swipercss"][0]}" integrity="{CDN["swipercss"][1]}" crossorigin="anonymous">'
    return pagina('index.html', f"{MARCA['nombre']} | Transporte de carga general, pesada y sobredimensionada",
                  'Transporte terrestre de carga general, mercancía seca, carga pesada, maquinaria amarilla y carga sobredimensionada en Colombia. Solicite su cotización.',
                  'index.html', cuerpo, js=('swiper', 'slider', 'cargas'), extra_css=swiper_css, extra_head=precarga, body_cls='page-home')


def cargas_html():
    """Inicio: una foto del cliente por tipo de carga («Movemos lo que impulsa tu negocio»).
    Las fotos de las tarjetas van en lienzo 4:3 con el vehículo completo (tools/imagenes.py, opción lienzo).
    Al hacer clic en la foto se abre el visor (assets/js/cargas.js): foto completa sin lienzo (tipos/completa/),
    descripción, resumen del servicio, «Cotizar esta carga» y enlace al servicio. Sin JavaScript, el enlace abre la foto."""
    cargas = S.get('cargas', [])
    if not cargas:
        return ''
    sv = {x['id']: x for x in SERVICIOS}
    tarjetas = []
    for i, c in enumerate(cargas):
        full = variantes('tipos/completa/' + c['id'])
        servicio = sv.get(c.get('servicio', ''), {})
        srcset = ', '.join(f'assets/img/tipos/completa/{c["id"]}-{a}.webp {a}w' for a, _ in full)
        ancho, alto = tamano(full[-1][1])
        url = f'servicios.html#{servicio["id"]}' if servicio else ''
        datos = (f' data-cargo-view="{i}" data-titulo="{e(c["nombre"])}" data-texto="{e(c["texto"])}"'
                 f' data-resumen="{e(servicio.get("resumen", ""))}" data-servicio="{e(servicio.get("nombre", ""))}"'
                 f' data-url="{e(url)}"'
                 f' data-carga="{e(CARGA_DE.get(c.get("servicio", ""), ""))}" data-alt="{e(c["alt"])}"'
                 f' data-srcset="{srcset}" data-w="{ancho}" data-h="{alto}"')
        tarjetas.append(f'''<li class="cargo" data-reveal-item>
      <a class="cargo-media" href="assets/img/tipos/completa/{c['id']}-{full[-1][0]}.webp"{datos}>{img('tipos/' + c['id'], c['alt'], sizes='(min-width: 1200px) 24vw, (min-width: 768px) 45vw, 100vw')}<span class="visually-hidden">Ver la foto completa: {e(c['nombre'])}</span></a>
      <div class="cargo-body"><h3>{e(c['nombre'])}</h3><p>{e(c['texto'])}</p>
        {cotizar('cargo-link', 'Cotizar esta carga', c.get('servicio', ''))}</div>
    </li>''')
    return f'''<section class="section section--tight cargo-sec" aria-labelledby="t-cargas">
  <div class="container">
    <div class="sec-head" data-reveal>
      <p class="kicker">{e(MARCA['razonSocial'])}</p><h2 id="t-cargas">Movemos lo que impulsa tu negocio</h2>
      <p>Transporte terrestre de carga por carretera a nivel nacional, con el vehículo adecuado para cada tipo de mercancía.</p>
    </div>
    <ul class="cargo-grid">{''.join(tarjetas)}</ul>
  </div>
</section>
<dialog class="cargo-viewer" aria-labelledby="cv-titulo" data-cargo-dialog>
  <div class="cv-shell">
    <figure class="cv-stage"><img class="cv-img" alt="" sizes="(min-width: 992px) 64vw, 100vw" data-cv-img></figure>
    <div class="cv-info">
      <button type="button" class="cv-close" data-cv-close aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      <p class="cv-servicio" data-cv-servicio></p>
      <h2 class="cv-titulo" id="cv-titulo" data-cv-titulo></h2>
      <p class="cv-texto" data-cv-texto></p>
      <p class="cv-resumen" data-cv-resumen></p>
      <div class="cv-acciones">
        <a class="btn-cta" href="{e(wa_link())}" target="_blank" rel="noopener" data-quote-open data-cv-cotizar>Cotizar esta carga<span class="visually-hidden"> (abre el asistente de WhatsApp)</span></a>
        <a class="cv-link" href="servicios.html" data-cv-url>Ver el servicio</a>
      </div>
      <div class="cv-nav">
        <button type="button" class="cv-btn" data-cv-prev aria-label="Tipo de carga anterior"><i class="bi bi-arrow-left" aria-hidden="true"></i></button>
        <span class="cv-count" aria-live="polite" data-cv-count></span>
        <button type="button" class="cv-btn" data-cv-next aria-label="Tipo de carga siguiente"><i class="bi bi-arrow-right" aria-hidden="true"></i></button>
      </div>
    </div>
  </div>
</dialog>'''


def bloque_pend(titulo, aprobado):
    return '' if aprobado else tag('Texto provisional')


def pag_nosotros():
    inst = S['institucional']
    qs = inst['quienesSomos']
    # Banner con la foto de las tres tractomulas en el puerto (pedido del cliente 2026-11-26)
    partes = [banner('Quiénes somos', S['lemas'][3], 'company/quienes-somos-puerto',
                     'Tres tractocamiones Kenworth de CTICOL, amarillo, rojo y verde, estacionados frente a contenedores en un puerto', [])]
    partes.append(f'''<section class="section" aria-labelledby="t-quienes">
  <div class="container"><div class="row gx-4 gy-5 gx-xl-5 align-items-center">
    <div class="col-lg-6" data-reveal><h2 id="t-quienes">{e(qs.get('lema') or 'Quiénes somos')}</h2>{''.join(f'<p>{e(p)}</p>' for p in qs['texto'])}</div>
    <div class="col-lg-6"><figure class="photo-frame" data-reveal="img">{img('company/flota-propia', 'Tractomula Kenworth azul de CTICOL con carrocería de estacas al atardecer', sizes='(min-width: 992px) 45vw, 100vw')}</figure></div>
  </div></div>
</section>''')
    resp = respaldo_html()
    if resp:
        partes.append(f'''<section class="section section--tight" aria-labelledby="t-respaldo"><div class="container">
  {sec_head('Nuestro respaldo', 'Lo que acompaña a cada despacho, desde el cargue hasta la entrega.', 't-respaldo')}
  {resp}
</div></section>''')
    hist = inst['historia']
    if hist['aprobado'] and hist['texto']:
        parrafos = ''.join(f'<p>{e(anios(x))}</p>' for x in hist['texto'])
        hitos = ''.join(f'<li data-reveal-item><span class="tl-year">{e(h["anio"])}</span><p>{e(anios(h["texto"]))}</p></li>' for h in hist.get('hitos', []))
        linea = f'<ol class="timeline">{hitos}</ol>' if hitos else ''
        partes.append(f'''<section class="section section--gray" aria-labelledby="t-historia"><div class="container">
  <div class="row gx-4 gy-5 gx-xl-5 align-items-center">
    <div class="col-lg-5" data-reveal><h2 id="t-historia">Nuestra historia</h2>{parrafos}</div>
    <div class="col-lg-7">{linea}</div>
  </div>
</div></section>''')
    elif REVISION:
        partes.append('''<section class="section section--gray section--tight" aria-labelledby="t-historia"><div class="container narrow">
  <h2 id="t-historia">Nuestra historia <span class="tag-pend">Pendiente</span></h2>
  <div class="placeholder-box"><i class="bi bi-hourglass-split" aria-hidden="true"></i><p>La empresa debe suministrar su historia: año de fundación, cómo empezó y hechos importantes. No se redacta una historia inventada. Esta sección no aparece al publicar mientras esté vacía.</p></div>
</div></section>''')

    if mv_visible():
        partes.append(f'''<section class="section section--tight" aria-labelledby="t-mv"><div class="container">
  <a class="mv-teaser" href="{MV_PAGINAS[0][1] if mv_visible('mision') else MV_PAGINAS[1][1]}" data-reveal>
    <span class="mv-teaser-icons" aria-hidden="true"><i class="bi bi-bullseye"></i><i class="bi bi-binoculars"></i></span>
    <span class="mv-teaser-text"><span class="h2-like" id="t-mv">Misión y visión</span><span>Para qué existimos y hacia dónde vamos como empresa de transporte.</span></span>
    <span class="mv-teaser-go">Leer misión y visión <i class="bi bi-arrow-right" aria-hidden="true"></i></span>
  </a>
</div></section>''')

    val = inst['valores']
    if visible(val, 'aprobado'):
        items = ''.join(f'<li data-reveal-item><i class="bi bi-{v["icono"]}" aria-hidden="true"></i><h3>{e(v["nombre"])}</h3><p>{e(v["texto"])}</p></li>' for v in val['lista'])
        partes.append(f'''<section class="section section--gray" aria-labelledby="t-valores"><div class="container">
  {sec_head('Valores corporativos ' + bloque_pend('', val['aprobado']), '', 't-valores')}
  <ul class="sectors sectors--values">{items}</ul>
</div></section>''')

    com = inst['compromiso']
    if visible(com, 'aprobado'):
        partes.append(f'''<section class="section section--navy commit" aria-labelledby="t-compromiso"><div class="container narrow" data-reveal>
  <h2 id="t-compromiso">Nuestro compromiso {bloque_pend('', com['aprobado'])}</h2>
  <p class="commit-text">{e(com['texto'])}</p>
</div></section>''')

    fil = inst['filosofia']
    if visible(fil, 'aprobado'):
        pasos = ''.join(f'<li data-reveal-item><span class="step-n" aria-hidden="true">{i + 1}</span><h3>{e(p["nombre"])}</h3><p>{e(p["texto"])}</p></li>' for i, p in enumerate(fil['pasos']))
        partes.append(f'''<section class="section" aria-labelledby="t-filosofia"><div class="container">
  {sec_head('Nuestra filosofía de servicio ' + bloque_pend('', fil['aprobado']), 'Cinco pasos que seguimos en cada solicitud, de la primera llamada a la entrega.', 't-filosofia')}
  <ol class="steps">{pasos}</ol>
</div></section>''')
    partes.append(cta_band())
    return pagina('nosotros.html', f"Quiénes somos | {MARCA['nombre']}",
                  f"Conozca a {MARCA['nombre']}: empresa colombiana de transporte terrestre de carga general, mercancía seca, carga pesada y sobredimensionada.",
                  'nosotros.html', '\n'.join(partes), og_img='assets/img/company/quienes-somos-puerto-983.webp')


def pag_mv(clave, archivo, titulo, sub, icono, foto, alt):
    """Misión o Visión en su propia página (pedido del cliente 2026-11-25): banner, texto a todo el ancho y debajo
    una cuadrícula de fotos de vehículos y tipos de carga (reemplaza las fotos de la antigua página «Nuestra flota»)."""
    b = S['institucional'][clave]
    nota = '' if b['aprobado'] else ('<p class="note-pend">Texto de prueba pendiente de aprobación de la empresa. '
                                     f'Edítelo en <code>datos/sitio.json</code> → <code>institucional.{clave}</code> y ponga <code>aprobado: true</code>.</p>')
    parrafos = ''.join(f'<p>{e(x)}</p>' for x in (b['texto'] if isinstance(b['texto'], list) else [b['texto']]))
    lista_fotos = MV_FOTOS.get(clave, [])
    principal = lista_fotos[0] if lista_fotos else None  # foto de la página entregada por el cliente (2026-11-26)
    fotos = ''.join(f'<li data-reveal-item><figure class="photo-frame">{img(f, a, sizes="(min-width: 992px) 31vw, (min-width: 576px) 46vw, 100vw")}</figure></li>'
                    for f, a in lista_fotos[1:])
    destacada = (f'<figure class="mv-feature photo-frame" data-reveal="img">{img(principal[0], principal[1], sizes="(min-width: 992px) 30vw, 100vw")}</figure>'
                 if principal else '')
    otra = next(((a, t) for k, a, t, *_ in MV_PAGINAS if k != clave and mv_visible(k)), None)
    enlaces = [('nosotros.html', 'building', 'Quiénes somos')]
    if otra:
        enlaces.append((otra[0], 'binoculars' if clave == 'mision' else 'bullseye', f'Nuestra {otra[1].lower()}'))
    enlaces.append(('servicios.html', 'truck', 'Nuestros servicios de transporte'))
    puente = f'''<section class="section section--gray section--tight" aria-labelledby="t-mv-mas"><div class="container">
  <h2 id="t-mv-mas" class="h-small">Siga conociendo {e(MARCA['nombre'])}</h2>
  <ul class="other-svc other-svc--3">{''.join(f'<li><a href="{h}"><i class="bi bi-{i}" aria-hidden="true"></i>{e(n)}</a></li>' for h, i, n in enlaces)}</ul>
</div></section>'''
    cuerpo = f'''{banner(titulo, sub + '.', foto, alt, [('nosotros.html', 'Quiénes somos')], pos='center 62%' if clave == 'mision' else 'center')}
<section class="section" aria-labelledby="t-{clave}"><div class="container">
  <div class="mv-front{' mv-front--foto' if destacada else ''}">
    <div class="mv-text" data-reveal>
      <h2 id="t-{clave}" class="visually-hidden">{titulo}</h2>
      {bloque_pend(titulo, b['aprobado'])}
      {parrafos}
      {nota}
    </div>
    {destacada}
  </div>
  {f'<ul class="mv-photos" aria-label="Nuestros vehículos en operación">{fotos}</ul>' if fotos else ''}
</div></section>
{puente}
{cta_band()}'''
    return pagina(archivo, f"{titulo} | {MARCA['nombre']}",
                  f"{titulo} de {MARCA['razonSocial'] or MARCA['nombre']}, empresa colombiana de transporte terrestre de carga.",
                  archivo, cuerpo, og_img=img_src(foto))


def completa(base):
    # Foto original sin lienzo (tipos/completa/): el difuminado lo pone .svc-stage, así no hay doble difuminado.
    return base.replace('tipos/', 'tipos/completa/', 1)


def pag_servicios():
    chips = ''.join(f'<li><a href="#{s["id"]}"><i class="bi bi-{s["icono"]}" aria-hidden="true"></i>{e(s["corto"])}</a></li>' for s in SERVICIOS)
    filas = []
    for i, s in enumerate(SERVICIOS):
        filas.append(f'''<article class="svc-row{' svc-row--rev' if i % 2 else ''}" id="{s['id']}" aria-labelledby="t-{s['id']}">
    <figure class="svc-row-media svc-stage photo-frame" data-reveal="img" style="background-image: url('{img_src(completa(s['foto']), 400)}')">{img(completa(s['foto']), s['fotoAlt'], sizes='(min-width: 992px) 50vw, 100vw')}</figure>
    <div class="svc-row-body" data-reveal>
      <h2 id="t-{s['id']}"><i class="bi bi-{s['icono']}" aria-hidden="true"></i>{e(s['nombre'])}</h2>
      <p class="lead-p">{e(s['resumen'])}</p>
      <div class="btn-row">{cotizar('btn-cta', carga=s['id'])}</div>
    </div>
  </article>''')
    cuerpo = f'''{banner('Servicios', 'Transporte terrestre de contenedores, granel, carga líquida, carga suelta, maquinaria y carga extra dimensionada.', 'company/servicios', 'Tractomula Kenworth azul de placa XID909 con remolque carpado en un muelle de cargue', [], pos='center')}
<nav class="svc-jump" aria-label="Servicios en esta página"><div class="container"><ul>{chips}</ul></div></nav>
<section class="section" aria-label="Catálogo de servicios"><div class="container svc-rows">{''.join(filas)}</div></section>
{cta_band()}'''
    return pagina('servicios.html', f"Servicios de transporte de carga | {MARCA['nombre']}",
                  'Transporte de contenedores, carga a granel, carga líquida, carga suelta y mercancía seca, maquinaria y carga pesada, y carga extra dimensionada.',
                  'servicios.html', cuerpo, og_img=img_src('tipos/suelta', 800))


def filtros(categorias, nombre_grupo):
    botones = [f'<button type="button" class="filter is-active" data-filter="*" aria-pressed="true">Todos</button>']
    botones += [f'<button type="button" class="filter" data-filter="{c["id"]}" aria-pressed="false">{e(c["nombre"])}</button>' for c in categorias]
    return f'<div class="filters" role="group" aria-label="{e(nombre_grupo)}">{"".join(botones)}</div>'


def pag_proyectos():
    cats = PROYECTOS['categorias']
    items = []
    for i, p in enumerate(PROYECTOS['items']):
        cat = next(c['nombre'] for c in cats if c['id'] == p['categoria'])
        grande = img_src(p['foto'], 1200)
        items.append(f'''<figure class="gal-item" data-cat="{p['categoria']}" data-reveal-item>
      <button type="button" class="gal-open" data-lightbox="{i}" data-full="{grande}" data-caption="{e(p['titulo'])}" data-alt="{e(p['alt'])}" aria-label="Ampliar: {e(p['titulo'])}">
        {img(p['foto'], p['alt'], sizes='(min-width: 1200px) 30vw, (min-width: 768px) 45vw, 100vw')}
      </button>
      <figcaption><span>{e(cat)}</span>{e(p['titulo'])}</figcaption>
    </figure>''')
    aviso = ''
    if PROYECTOS['demostracion']:
        aviso = ('<div class="demo-note" role="note"><i class="bi bi-info-circle" aria-hidden="true"></i><p><strong>Galería de referencia.</strong> '
                 f'Estas fotografías son de demostración y no corresponden a operaciones realizadas por {e(MARCA["nombre"])}. '
                 'Se reemplazarán por fotografías propias de la empresa.</p></div>')
    cuerpo = f'''{banner('Proyectos y galería', 'Nuestros vehículos en operación: cargue, descargue y viajes por las carreteras del país.', 'company/en-ruta', 'Tractomula de CTICOL con plataforma carpada cruzando un puente sobre un río', [])}
<section class="section" aria-labelledby="t-galeria"><div class="container">
  {sec_head('Galería', S['lemas'][3] + ' Fotos de nuestra flota propia; seleccione una para verla en tamaño completo.', 't-galeria')}
  {aviso}
  {filtros(cats, 'Filtrar la galería')}
  <p class="filter-count" aria-live="polite" data-filter-count></p>
  <div class="gal-grid" data-filter-grid>{''.join(items)}</div>
</div></section>
<dialog class="lightbox" data-lightbox-dialog aria-label="Foto ampliada">
  <div class="lb-inner">
    <img class="lb-img" alt="" data-lb-img>
    <p class="lb-cap" data-lb-cap></p>
    <button type="button" class="lb-btn lb-close" data-lb-close aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    <button type="button" class="lb-btn lb-prev" data-lb-prev aria-label="Foto anterior"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
    <button type="button" class="lb-btn lb-next" data-lb-next aria-label="Foto siguiente"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
  </div>
</dialog>
{cta_band()}'''
    return pagina('proyectos.html', f"Proyectos y galería | {MARCA['nombre']}",
                  'Galería de operaciones de transporte de carga, maquinaria pesada y proyectos industriales.',
                  'proyectos.html', cuerpo, js=('gallery',), og_img='assets/img/company/en-ruta-960.webp')


def pag_cobertura():
    cob = S['cobertura']
    con = cobertura_visible()
    deps = departamentos()
    if con:
        listado = ''.join(f'<li><h3>{e(d)}</h3><p>{e(", ".join(cs))}</p></li>' for d, cs in deps.items())
        bloque = f'''<h2 id="t-zonas">Departamentos y ciudades {'' if cob['confirmado'] else tag()}</h2>
        {'' if cob['confirmado'] else '<p class="note-pend">Ciudades tomadas del mapa recibido junto con las fotos. Falta que la empresa confirme dónde opera; al publicar, esta lista y los puntos del mapa se ocultan hasta confirmarla.</p>'}
        <ul class="dep-list">{listado}</ul>'''
    else:
        bloque = '<h2 id="t-zonas">Consulte su ruta</h2><p>Indíquenos la ciudad de origen y de destino y le confirmamos la disponibilidad de vehículo para su carga.</p>'
    rutas = ''
    if cob['rutas']:
        rutas = '<div class="detail-block"><h2>Rutas principales</h2><ul class="check-list">' + ''.join(f'<li>{e(r)}</li>' for r in cob['rutas']) + '</ul></div>'
    elif REVISION:
        rutas = '<div class="detail-block"><h2>Rutas principales <span class="tag-pend">Por confirmar</span></h2><p class="note-pend">La empresa no ha indicado sus rutas principales. No se dibujan rutas en el mapa hasta tenerlas.</p></div>'
    cuerpo = f'''{banner('Cobertura', 'Transporte de carga por carretera en Colombia.', 'hero/carga-general', 'Tractocamión en una carretera de montaña', [])}
<section class="section" aria-labelledby="t-zonas"><div class="container">
  <div class="row gx-4 gy-5 gx-xl-5">
    <div class="col-lg-6"><div class="map-panel" data-reveal>{mapa_svg(con, vecinos=False)}<p class="map-src">Contorno: Natural Earth (dominio público).</p></div></div>
    <div class="col-lg-6">
      <p class="lead-p" data-reveal>{e(cob['texto'])}</p>
      <div class="detail-block detail-block--first" data-reveal>{bloque}</div>
      {rutas}
      <div class="detail-block" data-reveal><h2>Información sobre operaciones</h2>
        <ul class="check-list">
          <li>Confirmamos la disponibilidad del vehículo en la ciudad de origen</li>
          <li>Le informamos el tiempo estimado de viaje para su ruta</li>
          <li>Revisamos las restricciones de la vía para cargas pesadas y sobredimensionadas</li>
        </ul>
      </div>
    </div>
  </div>
</div></section>
{cta_band()}'''
    return pagina('cobertura.html', f"Cobertura | {MARCA['nombre']}",
                  'Cobertura de transporte de carga por carretera en Colombia. Consulte la disponibilidad para su ruta.',
                  'cobertura.html', cuerpo)


def banda_respaldo(ident):
    resp = respaldo_html('backing--dark')
    if not resp:
        return ''
    return (f'<section class="section section--navy section--tight" aria-labelledby="{ident}"><div class="container">'
            f'{sec_head("Respaldo en cada viaje", "", ident)}{resp}</div></section>')


def portal_demo():
    """Portal de seguimiento de DEMOSTRACIÓN (2026-11-28): el MVP de cticol-mvp/ dentro de rastreo.html, con el header,
    el logo y la línea amarilla del sitio. Datos ficticios en el navegador (LocalStorage); el panel administrativo de
    prueba es cticol-mvp/admin.html. Solo en modo revisión y con rastreo.demo = true (ver README)."""
    # La url() de --trk-foto se resuelve desde cticol-mvp/css/portal.css (donde se usa), no desde la página
    foto = '../../' + img_src('company/porque-elegirnos', 1280)
    return f'''<div class="trk" style="--trk-foto: url('{foto}'); --trk-foto-pos: 80% 58%">
  <div class="trk-demo-bar"><div class="container">
    <p><i class="bi bi-info-circle" aria-hidden="true"></i>Versión de demostración de la plataforma de rastreo: los envíos, clientes y vehículos son ficticios.</p>
    <a class="trk-admin-btn" href="cticol-mvp/admin.html"><i class="bi bi-person-lock" aria-hidden="true"></i>Panel administrativo de prueba</a>
  </div></div>

  <section class="trk-hero" id="consulta" aria-labelledby="titulo">
    <div class="hero-banner">
      <div class="container">
        <h1 id="titulo" class="trk-title">Seguimiento de carga</h1>
        <p class="hero-lede">Consulta el estado de tu mercancía de manera fácil y segura.</p>
        <span class="hero-rule" aria-hidden="true"></span>
      </div>
    </div>
    <div class="container">
      <form class="search-card" id="form-consulta" novalidate>
        <div class="search-card-body">
          <div class="search-row">
            <label for="remesa" class="search-label">Número de remesa o manifiesto:</label>
            <div class="search-input-wrap">
              <i class="bi bi-upc-scan" aria-hidden="true"></i>
              <input id="remesa" name="remesa" class="form-control search-input" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="24" placeholder="CTI-2026-00125" aria-describedby="remesa-ayuda remesa-error" required>
            </div>
            <button class="btn btn-brand btn-lg" type="submit" id="btn-consultar">
              <i class="bi bi-search" aria-hidden="true"></i>
              <span class="btn-label">Consultar envío</span>
              <span class="spinner-border spinner-border-sm d-none" aria-hidden="true"></span>
            </button>
          </div>
          <p class="search-error" id="remesa-error" role="alert"></p>
          <div class="search-foot">
            <p class="search-help" id="remesa-ayuda">Lo encuentras en la parte superior de la remesa o del manifiesto de carga.</p>
            <div class="demo-codes">
              <p class="demo-codes-title">Remesas de prueba:</p>
              <ul class="demo-codes-list" id="codigos-demo" aria-label="Remesas de prueba"></ul>
            </div>
          </div>
        </div>
      </form>
    </div>
  </section>

  <section class="result" id="resultado" aria-live="polite" hidden>
    <div class="container" id="resultado-contenido"></div>
  </section>

  <section class="how" id="como-funciona" aria-labelledby="t-como">
    <div class="container">
      <div class="how-head">
        <h2 id="t-como">Cómo funciona el seguimiento</h2>
        <p>Cada vez que tu carga avanza, el equipo de despachos registra el movimiento y queda visible aquí.</p>
      </div>
      <ol class="trk-steps">
        <li><h3>Ubica tu número</h3><p>Está en la remesa o el manifiesto que recibes al despachar, con el formato CTI-2026-00125.</p></li>
        <li><h3>Consulta el envío</h3><p>Escríbelo en el buscador. No necesitas usuario ni contraseña.</p></li>
        <li><h3>Revisa el recorrido</h3><p>Verás el estado actual, el vehículo asignado y el historial de movimientos con fecha y hora.</p></li>
        <li><h3>Recibe tu carga</h3><p>Si se presenta una novedad en la vía te la mostramos de inmediato; al entregar, queda la confirmación.</p></li>
      </ol>
      <div class="states-legend">
        <h3>Los estados de tu envío</h3>
        <ul id="leyenda-estados"></ul>
      </div>
    </div>
  </section>

  <section class="trk-admin" aria-labelledby="t-admin">
    <div class="container trk-admin-row">
      <div>
        <h2 id="t-admin">Así lo actualiza el equipo de despachos</h2>
        <p>En el panel administrativo se crean los despachos, se cambia el estado, se registran novedades y se ve la flota en el mapa. Lo que se guarda allí aparece en esta página al instante.</p>
        <p class="trk-admin-cred">Acceso de prueba: <strong>admin@cticoldemo.com</strong> · contraseña <strong>CTICOL2026</strong></p>
      </div>
      <a class="btn btn-brand btn-lg" href="cticol-mvp/admin.html"><i class="bi bi-person-lock" aria-hidden="true"></i>Abrir el panel administrativo</a>
    </div>
  </section>

  <div class="toast-container position-fixed bottom-0 start-0 p-3">
    <div id="toast-sync" class="toast toast-sync" role="status" aria-live="polite" aria-atomic="true">
      <div class="toast-body"><i class="bi bi-arrow-repeat" aria-hidden="true"></i><span id="toast-sync-text">La información del envío se actualizó.</span></div>
    </div>
  </div>
</div>'''


def pag_rastreo():
    if REVISION and S.get('rastreo', {}).get('demo'):
        css = (f'<link rel="stylesheet" href="{CDN["leafletcss"][0]}" integrity="{CDN["leafletcss"][1]}" crossorigin="">\n'
               f'  <link rel="stylesheet" href="cticol-mvp/css/portal.css?v={VERSION}">')
        return pagina('rastreo.html', f"Rastrear envío | {MARCA['nombre']}",
                      f"Consulte el estado de su envío con {MARCA['nombre']} con el número de remesa o manifiesto. Versión de demostración.",
                      'rastreo.html', portal_demo(), js=('portal',), extra_css=css, body_cls='page-portal')
    desp = linea_wa(S.get('rastreo', {}).get('lineaWhatsapp', 'Despachos'))
    url = S.get('rastreo', {}).get('url', '')
    if url.startswith('https://'):
        principal = (f'<div class="track-box" data-reveal><h2>Plataforma de rastreo</h2><p>Consulte el estado de su envío en nuestra plataforma.</p>'
                     f'<a class="btn-cta btn-lg" href="{e(url)}" target="_blank" rel="noopener"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i>'
                     'Ir a la plataforma de rastreo</a></div>')
    else:
        formulario = ''
        if desp:
            formulario = f'''<form class="track-form" data-track-form novalidate data-wa="{desp['numero']}">
    <div class="field"><label for="t-guia">Número de remesa, manifiesto o guía *</label><input id="t-guia" name="guia" required maxlength="60" autocomplete="off" aria-describedby="t-guia-h"><p class="field-hint" id="t-guia-h">Aparece en los documentos del despacho. Si no lo tiene, escriba la placa del vehículo o la fecha de cargue.</p><p class="field-err" id="e-guia"></p></div>
    <div class="field"><label for="t-nombre">Su nombre o empresa *</label><input id="t-nombre" name="nombre" required maxlength="120" autocomplete="organization"><p class="field-err" id="e-nombre"></p></div>
    <button class="btn-wa btn-lg" type="submit"><i class="bi bi-whatsapp" aria-hidden="true"></i>Consultar por WhatsApp</button>
    <p class="form-send-hint"><i class="bi bi-whatsapp" aria-hidden="true"></i>Se abre WhatsApp de {e(desp['area'])} ({e(desp['mostrar'])}) con su consulta escrita: presione «Enviar».</p>
    <div class="form-status" role="status" aria-live="polite" data-track-status></div>
  </form>'''
        principal = f'''<div class="track-box" data-reveal>
  <p class="track-status"><i class="bi bi-tools" aria-hidden="true"></i>Plataforma de rastreo en desarrollo</p>
  <h2>Consulte su envío con nuestro equipo de despachos</h2>
  <p>Estamos construyendo la plataforma para rastrear envíos en línea. Mientras tanto, escríbanos el número de su remesa o manifiesto y le informamos dónde va su carga: nuestros vehículos tienen rastreo GPS 24/7.</p>
  {formulario}
</div>'''
    cuerpo = f'''{banner('Rastrear envío', 'Sepa dónde va su carga.', 'hero/carga-general', 'Tractocamión con furgón en una carretera de montaña', [])}
<section class="section" aria-label="Consulta de envíos"><div class="container">
  <div class="row gx-4 gy-5 gx-xl-5">
    <div class="col-lg-7">{principal}</div>
    <div class="col-lg-5"><div class="contact-panel" data-reveal><h2>Otros canales</h2>{contacto_lineas('contact-list')}</div></div>
  </div>
</div></section>
{banda_respaldo('t-respaldo-r')}'''
    return pagina('rastreo.html', f"Rastrear envío | {MARCA['nombre']}",
                  f"Consulte el estado de su envío con {MARCA['nombre']}. Vehículos con rastreo GPS 24/7.",
                  'rastreo.html', cuerpo, js=('tracking',))


def pag_legal(archivo, titulo, secciones, lede):
    cuerpo_secs = ''.join(f'<section aria-labelledby="t-{sid}" id="{sid}"><h2 id="t-{sid}">{e(t)}</h2>{contenido}</section>' for sid, t, contenido in secciones)
    nota = '<p class="note-pend">Texto base pendiente de revisión jurídica y de completar la razón social, el NIT y la dirección del responsable.</p>' if REVISION else ''
    cuerpo = f'''<section class="legal-head"><div class="container narrow"><nav class="crumbs crumbs--dark" aria-label="Ruta de navegación"><ol><li><a href="index.html">Inicio</a></li><li aria-current="page">{e(titulo)}</li></ol></nav><h1>{e(titulo)}</h1><p>{e(lede)}</p>{nota}</div></section>
<section class="section section--tight"><div class="container narrow legal">{cuerpo_secs}</div></section>'''
    return pagina(archivo, f"{titulo} | {MARCA['nombre']}", lede, archivo, cuerpo)


def responsable():
    partes = [MARCA['razonSocial'] or MARCA['nombre']]
    if MARCA['nit']:
        partes.append(f"NIT {MARCA['nit']}")
    if C['direccion']:
        partes.append(C['direccion'])
    contacto = f"correo {C['correo']}" if C['correo'] else ''
    return e(', '.join(partes)), e(contacto)


def pag_privacidad():
    resp, cont = responsable()
    secs = [
        ('privacidad', 'Política de privacidad', f'''<p>Este sitio web pertenece a {resp}. Solo recogemos los datos personales que usted nos envía por WhatsApp o correo, incluida la solicitud de cotización que el sitio prepara para WhatsApp (tipo de carga y ciudad).</p>
<p>El sitio no usa cookies propias de seguimiento. Si se activa Google Analytics, se informará en esta página y se usará solo para medir visitas de forma agregada.</p>'''),
        ('tratamiento', 'Tratamiento de datos personales', f'''<p>En cumplimiento de la Ley 1581 de 2012 y sus decretos reglamentarios, informamos:</p>
<ul class="check-list">
<li><strong>Responsable:</strong> {resp}{f", {cont}" if cont else ""}.</li>
<li><strong>Datos que tratamos:</strong> nombre, empresa, teléfono, correo electrónico, ciudades de origen y destino, y la descripción de la carga.</li>
<li><strong>Finalidad:</strong> responder su solicitud, preparar y enviar la cotización, coordinar el servicio contratado y comunicarnos con usted sobre él.</li>
<li><strong>Sus derechos:</strong> conocer, actualizar, rectificar y suprimir sus datos, revocar la autorización y presentar quejas ante la Superintendencia de Industria y Comercio.</li>
<li><strong>Cómo ejercerlos:</strong> escriba {f"al {cont}" if cont else "a los canales de contacto de este sitio"} indicando su nombre, su solicitud y un dato de contacto para responderle.</li>
<li><strong>Conservación:</strong> guardamos los datos mientras sean necesarios para la finalidad indicada y para cumplir obligaciones legales.</li>
</ul>
<p>No vendemos ni cedemos sus datos a terceros. Solo los compartimos con quienes participan en la prestación del servicio que usted solicite, cuando sea necesario.</p>'''),
    ]
    return pag_legal('privacidad.html', 'Política de privacidad y tratamiento de datos', secs,
                     'Cómo tratamos los datos personales que usted nos entrega a través de este sitio.')


def pag_terminos():
    resp, _ = responsable()
    secs = [
        ('uso', 'Uso del sitio', f'<p>Este sitio informa sobre los servicios de transporte de carga de {resp}. Al usarlo, usted acepta estos términos.</p>'),
        ('cotizaciones', 'Cotizaciones', '<p>Las solicitudes enviadas desde el sitio no constituyen un contrato de transporte. La cotización, las condiciones del servicio y la tarifa se confirman por escrito antes de cada operación.</p>'),
        ('contenido', 'Contenido e imágenes', '<p>Los textos, el logotipo y el diseño del sitio son de la empresa. Algunas fotografías son de referencia y pueden no corresponder a vehículos u operaciones propias.</p>'),
        ('enlaces', 'Enlaces a terceros', '<p>Los enlaces a WhatsApp, redes sociales u otros sitios llevan a servicios de terceros con sus propias condiciones.</p>'),
        ('ley', 'Ley aplicable', '<p>Estos términos se rigen por las leyes de la República de Colombia.</p>'),
    ]
    return pag_legal('terminos.html', 'Términos y condiciones', secs, 'Condiciones de uso de este sitio web.')


def pag_404():
    cuerpo = f'''<section class="notfound"><div class="container narrow">
  <p class="nf-code" aria-hidden="true">404</p>
  <h1>Esta página no existe</h1>
  <p>La dirección puede estar mal escrita o la página cambió de lugar. Use el menú o vaya a una de estas secciones:</p>
  <div class="btn-row"><a class="btn-cta" href="index.html">Ir al inicio</a><a class="btn-dark" href="servicios.html">Ver servicios</a><a class="btn-dark" href="nosotros.html">Quiénes somos</a></div>
</div></section>'''
    return pagina('404.html', f"Página no encontrada | {MARCA['nombre']}", 'La página que busca no existe.', '404.html', cuerpo)


# ---------------------------------------------------------------- salidas auxiliares

def config_js():
    linea = next((w for w in C['whatsapp'] if w.get('cotizaciones')), None)
    datos = {
        'modo': S['modo'],
        'marca': MARCA['nombre'],
        'whatsapp': {'numero': linea['numero'] if linea else '', 'mostrar': linea['mostrar'] if linea else '',
                     'area': linea['area'] if linea else '', 'mensaje': S['whatsappMensaje']},
        'correo': C['correo'],
        'servicios': {s['id']: s['nombre'] for s in SERVICIOS},
    }
    texto = ('/* Generado por tools/build.py desde datos/sitio.json. No editar a mano. */\n'
             f'window.CT = {json.dumps(datos, ensure_ascii=False, indent=2)};\n')
    (RAIZ / 'assets' / 'js' / 'config.js').write_text(texto, encoding='utf-8')


def sitemap(paginas):
    base = DOMINIO or 'https://DOMINIO-POR-CONFIGURAR'
    hoy = datetime.date.today().isoformat()
    urls = ''.join(f'  <url><loc>{base}/{"" if p == "index.html" else p}</loc><lastmod>{hoy}</lastmod></url>\n'
                   for p in paginas if p != '404.html')
    aviso = '' if DOMINIO else '<!-- Configure marca.dominio en datos/sitio.json y ejecute tools/build.py: las URL deben ser absolutas. -->\n'
    (RAIZ / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n{aviso}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n', encoding='utf-8')
    robots = 'User-agent: *\n' + ('Disallow: /\n' if REVISION else 'Allow: /\n')
    robots += f'Sitemap: {base}/sitemap.xml\n'
    (RAIZ / 'robots.txt').write_text(robots, encoding='utf-8')


def favicon():
    """El favicon sale del logo de la empresa (tools/imagenes.py → favicon.ico, favicon-32/192.png, apple-touch-icon.png).
    Aquí solo se guarda cticol.svg (símbolo del camión), respaldo del JSON-LD si falta el logo."""
    destino = IMG / 'logo'
    destino.mkdir(parents=True, exist_ok=True)
    svg = LOGO.replace(' class="brand-mark"', ' xmlns="http://www.w3.org/2000/svg"').replace(' aria-hidden="true" focusable="false"', '')
    (destino / 'cticol.svg').write_text(svg, encoding='utf-8')


# Páginas que ya no se generan (pedido del cliente 2026-11-25): se borran para no dejar copias viejas publicadas.
RETIRADAS = ['flota.html', 'contacto.html', 'mision-vision.html', 'carga-general.html', 'mercancia-seca.html', 'carga-pesada.html',
             'carga-sobredimensionada.html', 'maquinaria-pesada.html', 'transporte-especializado.html']


def main():
    favicon()
    config_js()
    hechas = [pag_inicio(), pag_nosotros()]
    hechas += [pag_mv(*m) for m in MV_PAGINAS if mv_visible(m[0])]
    hechas += [pag_servicios(), pag_proyectos(), pag_cobertura(), pag_rastreo(), pag_privacidad(), pag_terminos(), pag_404()]
    for archivo in RETIRADAS + [m[1] for m in MV_PAGINAS if not mv_visible(m[0])]:
        (RAIZ / archivo).unlink(missing_ok=True)
    sitemap(hechas)
    print(f"Modo {S['modo']}: {len(hechas)} páginas →", ', '.join(hechas))


if __name__ == '__main__':
    main()
