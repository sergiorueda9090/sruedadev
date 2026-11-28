#!/usr/bin/env python3
"""Genera cticol-mvp/css/portal.css: los estilos del portal de seguimiento del MVP (cticol-mvp/css/styles.css)
limitados al contenedor .trk de rastreo.html, para que no choquen con los del sitio.

    python3 tools/portal_css.py      # ejecútelo después de cambiar cticol-mvp/css/styles.css

- Las variables de :root pasan a .trk.
- Se omiten la base (html, body, skip-link), la barra de demostración, el encabezado y el pie del MVP:
  rastreo.html usa el header y el footer del sitio.
- Clases que el sitio también usa se renombran en la copia: .hero → .trk-hero, .hero-title → .trk-title,
  .steps → .trk-steps (build.py usa esos nombres en el marcado).
"""
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'cticol-mvp' / 'css' / 'styles.css'
DESTINO = RAIZ / 'cticol-mvp' / 'css' / 'portal.css'

OMITIR = ('Barra de demostración', 'Encabezado', 'Pie')        # secciones «/* ---------- X ---------- */»
# Piezas propias de rastreo.html (no existen en el MVP): barra de demostración, acceso al panel y aviso
EXTRA = """
/* ---- Propio de rastreo.html ---- */
.trk { font-family: var(--f-texto); color: var(--tinta); }
.trk .trk-demo-bar { background: var(--gris); border-bottom: 1px solid var(--linea); font-size: .86rem; color: var(--texto); }
.trk .trk-demo-bar .container { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; padding-block: .55rem; }
.trk .trk-demo-bar p { margin: 0; }
.trk .trk-demo-bar p i { color: var(--azul); margin-right: .4rem; }
.trk .trk-admin-btn { display: inline-flex; align-items: center; gap: .45rem; font-weight: 600; color: var(--navy); text-decoration: none;
  border: 1.5px solid var(--navy); border-radius: var(--radio-s); padding: .35rem .8rem; background: var(--blanco); }
.trk .trk-admin-btn:hover, .trk .trk-admin-btn:focus-visible { background: var(--navy); color: var(--blanco); }
.trk .trk-admin { background: var(--navy); color: #D5DDE4; padding: clamp(2.25rem, 5vw, 3.5rem) 0; border-top: 5px solid var(--amarillo); }
.trk .trk-admin h2 { color: var(--blanco); font-size: clamp(1.4rem, 1rem + 1.5vw, 1.9rem); font-weight: 800; margin-bottom: .6rem; }
.trk .trk-admin p { max-width: 60ch; margin-bottom: .6rem; line-height: 1.6; }
.trk .trk-admin-cred { font-size: .92rem; color: #A9B6C2; }
.trk .trk-admin-cred strong { color: var(--blanco); font-weight: 600; }
.trk .trk-admin-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.5rem 3rem; }
.trk .trk-admin .btn-lg { padding: .85rem 1.5rem; }
@media (max-width: 575.98px) { .trk .trk-admin .btn-lg, .trk .trk-admin-btn { width: 100%; justify-content: center; } }
"""
RENOMBRAR = [(r'\.hero(?![\w-])', '.trk-hero'), (r'\.hero-title(?![\w-])', '.trk-title'), (r'\.steps(?![\w-])', '.trk-steps')]


def bloques(css):
    """Divide en reglas de primer nivel: (prelude, cuerpo) respetando llaves anidadas."""
    i, n, out = 0, len(css), []
    while i < n:
        j = css.find('{', i)
        if j < 0:
            break
        prelude, prof, k = css[i:j].strip(), 1, j + 1
        while prof:
            prof += {'{': 1, '}': -1}.get(css[k], 0)
            k += 1
        out.append((prelude, css[j + 1:k - 1]))
        i = k
    return out


def prefijar(sel):
    partes = []
    for s in sel.split(','):
        s = s.strip()
        if s in (':root', 'html', 'body'):
            partes.append('.trk')
        else:
            partes.append('.trk ' + s)
    return ', '.join(partes)


def procesar(css):
    salida = []
    for prelude, cuerpo in bloques(css):
        if prelude.startswith('@keyframes'):
            salida.append(f'{prelude} {{{cuerpo}}}')
        elif prelude.startswith('@media'):
            salida.append(f'{prelude} {{\n' + '\n'.join('  ' + r for r in procesar(cuerpo)) + '\n}')
        else:
            salida.append(f'{prefijar(prelude)} {{{cuerpo}}}')
    return salida


def main():
    css = ORIGEN.read_text(encoding='utf-8')
    css = re.sub(r'/\*\s*=+.*?=+\s*\*/', '', css, count=1, flags=re.S)  # cabecera del archivo
    # Quitar secciones que no aplican
    trozos = re.split(r'(/\* -{5,} .*? -{5,}.*?\*/)', css, flags=re.S)
    limpio, saltar = [], False
    for t in trozos:
        m = re.match(r'/\* -{5,} (.*?) -{5,}', t)
        if m:
            saltar = any(m.group(1).startswith(o) for o in OMITIR)
            continue
        if not saltar:
            limpio.append(t)
    css = re.sub(r'/\*.*?\*/', '', ''.join(limpio), flags=re.S)
    # Base: solo se conservan :root y los títulos
    reglas = []
    for prelude, cuerpo in bloques(css):
        if prelude in ('html', 'body', 'main:focus', ':focus-visible') or prelude.startswith('.skip-link'):
            continue
        reglas.append(f'{prelude} {{{cuerpo}}}')
    css = '\n'.join(reglas)
    for patron, nuevo in RENOMBRAR:
        css = re.sub(patron, nuevo, css)
    texto = ('/* GENERADO por tools/portal_css.py desde cticol-mvp/css/styles.css: no editar a mano.\n'
             '   Portal de seguimiento (demostración) dentro de rastreo.html, limitado a .trk. */\n'
             + '\n'.join(procesar(css)) + '\n' + EXTRA)
    # Foto del banner configurable desde rastreo.html (--trk-foto); la del MVP queda de respaldo
    texto = texto.replace("url('../img/hero-carretera.jpg') 70% 62%",
                          "var(--trk-foto, url('../img/hero-carretera.jpg')) var(--trk-foto-pos, 70% 62%)")
    assert '--trk-foto' in texto, 'cambió el fondo del banner en styles.css: revise portal_css.py'
    DESTINO.write_text(texto, encoding='utf-8')
    print(f'{DESTINO.relative_to(RAIZ)}: {len(texto.splitlines())} líneas')


if __name__ == '__main__':
    main()
