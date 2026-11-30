# CTICOL — sitio corporativo (transporte de carga general, pesada y sobredimensionada)

Sitio multipágina estático: 8 páginas de contenido (inicio, quiénes somos, misión, visión, servicios, proyectos,
cobertura, rastrear envío) más privacidad, términos y 404. Hasta el 2026-11-25 tuvo además flota, contacto, una página
de misión y visión y 6 fichas de servicio: el cliente pidió quitarlas (ver «Cambios pedidos por el cliente (2026-11-25)»). Versión corporativa ampliada del
one-page de `../cticol/`; usa los mismos datos de contacto confirmados.

**Las páginas `.html` se generan**: no se editan a mano. Se editan los datos en `datos/` (o las plantillas
de `tools/build.py`) y se ejecuta el generador. Así el header, el footer y el botón de WhatsApp están en un
solo lugar y son iguales en todas las páginas.

## Tecnologías

| Pieza | Versión | Uso |
|---|---|---|
| HTML5 + CSS3 + JavaScript vanilla (ES6, scripts clásicos con `defer`) | — | Todo el sitio; funciona también abriendo los archivos con `file://` |
| Bootstrap (solo CSS) | 5.3.3 | Rejilla y utilidades. El menú y los componentes son propios, sin el JS de Bootstrap |
| Bootstrap Icons | 1.11.3 | Iconografía |
| Swiper | 11.1.14 | Slider principal y carrusel de flota (solo en `index.html`) |
| GSAP + ScrollTrigger | 3.13.0 | Entrada del slider y apariciones al hacer scroll (sin zoom sobre la foto: ver más abajo) |
| Google Fonts | — | Sora (títulos) e Inter (texto) |

Todas las dependencias se cargan desde jsDelivr con versión fija y hash SRI (`integrity`), definidos en
`CDN` dentro de `tools/build.py`: si cambia una versión, actualice también su hash.
Sin internet el contenido se ve igual (sin animaciones, el slider muestra la primera foto fija).

## Ejecutar y generar

```bash
cd cticol2
python3 tools/build.py                      # genera los .html, config.js, sitemap.xml y robots.txt
python3 -m http.server 8080                 # abrir http://localhost:8080
python3 tools/build.py --modo publicacion   # prueba el modo publicación sin editar el JSON
```

Requiere Python 3.10+ y Pillow (`pip install pillow`).

## Estructura

```
cticol2/
├── index.html, nosotros.html (Quiénes somos), mision.html, vision.html, servicios.html, proyectos.html, cobertura.html, rastreo.html
├── privacidad.html, terminos.html, 404.html
├── sitemap.xml, robots.txt                                       ← generados
├── datos/
│   ├── sitio.json        ← empresa, contacto, WhatsApp, redes, GA4, textos institucionales, cobertura
│   ├── servicios.json    ← los 6 servicios (todos en servicios.html, ancla #<id>)
│   ├── flota.json        ← categorías y vehículos
│   ├── proyectos.json    ← galería
│   └── mapa.json         ← contorno de Colombia (generado por tools/mapa.py)
├── assets/
│   ├── css/styles.css (tokens y componentes), responsive.css, animations.css
│   ├── js/config.js (generado), main.js, slider.js, animations.js, forms.js, gallery.js, tracking.js
│   └── img/hero/, tipos/, mv/, company/, proyectos/, fleet/, logo/…   ← WebP generados
├── img/                  ← fotos originales del cliente que usa el sitio (no se editan); las que no se usan están en ../cticol2_imagenes_sin_uso/
└── tools/build.py, imagenes.py (fotos, logo y favicon), mapa.py
```

## Modo revisión / publicación

`"modo"` en `datos/sitio.json`:

- `revision` (actual): etiquetas «Por confirmar» / «Texto provisional» / «Pendiente»,
  notas sobre lo que falta, `noindex` y `robots.txt` bloqueando buscadores. La barra amarilla «Modo revisión» se quitó por pedido del cliente (2026-11-26).
- `publicacion`: se omite todo lo que tenga `confirmado: false`, `aprobado: false` o `enFlota: false`, y los
  campos vacíos. Las secciones que quedan sin contenido desaparecen (p. ej. la flota muestra un aviso para
  escribir; Nosotros queda solo con «Quiénes somos» mientras la misión, la visión, etc. no estén aprobadas).

## Configurar datos de la empresa (`datos/sitio.json`)

### Datos entregados por el cliente (2026-11-18)

| Dato | Dónde está en `datos/` | Dónde se ve |
|---|---|---|
| Razón social actual: Compañía Transportadora e Inversiones de Colombia (sin tipo societario) | `sitio.json` → `marca.razonSocial` | Footer, © y JSON-LD (`legalName`) |
| Inicio en 2019 como Logística y Transportes TRANSFER; cambio de razón social en 2025; 7 años | `marca.fundacion`, `marca.razonAnterior`, `institucional.historia` (con `hitos`) | Barra superior, introducción del inicio, «Nuestra historia» con línea de tiempo en Nosotros. Los años se calculan con el año actual (`{anios}`) |
| Flota propia y tercerizada: turbos, sencillos, tractomulas | `flota.json` (`enFlota: true` en esos tres) | Flota, carrusel del inicio. Sin cantidades ni capacidades |
| GPS 24/7, pólizas de seguro de mercancía, conductores capacitados | `sitio.json` → `respaldo` | Inicio («Nuestra flota y respaldo»), Nosotros, Flota, Rastrear envío, «¿Por qué elegirnos?» |
| Clientes: empresas comerciales, industrias, distribuidores, personas naturales | `sitio.json` → `clientes` | Inicio («A quién atendemos», junto a los sectores) |

Ojo: la flota confirmada no incluye camas bajas, plataformas ni remolques modulares, pero el sitio (por el brief) ofrece
carga pesada, sobredimensionada y maquinaria amarilla. Confirmar si esos servicios se prestan con flota tercerizada.

### Cambios pedidos por el cliente (2026-11-19, `PAGINA WEB CTICOL.docx`)

| Pedido | Cómo quedó |
|---|---|
| Botón de WhatsApp que diga «Contáctanos» y despliegue las dependencias | `wa_float()` en `tools/build.py` + `assets/js/contact.js`: panel con Logística o despachos (José David, 316 473 2031), Contabilidad (Helena, 320 210 4726), PQRS (Fredy, 315 059 6460) y Tesorería (Nora, 316 010 2957). Datos en `sitio.json` → `contacto.whatsapp` |
| «Solicitar cotización» con mensaje inicial y encuesta breve (tipo de carga y ciudad) | Encuesta en el panel; al continuar abre WhatsApp de la línea con `cotizaciones: true` con el mensaje y las respuestas. Opciones en `sitio.json` → `tiposCarga` |
| Unificar una sola opción de cotización | Todos los botones «Solicitar cotización» (header, slider, franjas, servicios, tarjetas) abren la misma encuesta (`cotizar()` en `build.py`, atributo `data-quote-open`). El formulario largo de Contacto se reemplazó por la misma encuesta; se eliminó `forms.js` y `formEndpoint` |
| Quitar el número telefónico | Se quitó el 311 573 4776 de header, menú, franjas, servicios, footer, rastreo y JSON-LD. También salió la línea de Despachos 317 300 4381, que no aparece en la lista nueva del cliente |
| Frases del sitio | `sitio.json` → `lemas` (la primera es `marca.lema`): slider, banners de Nosotros/Flota/Contacto/Proyectos, franja final y footer |
| Inicio global con una foto por servicio y Flota propia / tercerizada | Sección «Lo que transportamos» (`sitio.json` → `cargas`, fotos en `assets/img/cargas/`) |
| Misión y visión modificadas | `institucional.mision` / `vision` con `aprobado: true` y razón social con S.A.S. |
| Fotos de los vehículos XID909, UAN016, XIC300, SVA354, XLC494 en Flota | Sección «Nuestra flota propia» (`flota.json` → `propia`). SVA354 y XLC494 no se leen en ninguna foto (`placasSinFoto`, aviso solo en revisión) |
| Fotos de la flota propia operando en Proyectos | `proyectos.json` con 18 fotos propias (cargue, descargue, en ruta), `demostracion: false` |

Las fotos del cliente están en `img/cliente/` con nombres cortos (placa o contenido; `terc-*` = flota tercerizada).

### Cambios pedidos por el cliente (2026-11-25, `pagina web cticol 2.docx`)

| Pedido | Cómo quedó |
|---|---|
| Portada: mismo texto, otra foto, sin lo del recuadro | 3 diapositivas con los mismos títulos, sin párrafo, botones ni pestañas (quedan flechas y pausa). Fotos: «FOTO PORTADA PRINCIPAL», la Kenworth XID909 y «PAGINA PRINCIPAL 3» (`HERO` en `build.py`) |
| Quitar WhatsApp de logística y correo de la barra superior, y el botón «Solicitar cotización» del header | Quitados (header y menú móvil). Para cotizar queda el botón «Contáctanos» |
| Logo en lugar de la palabra CTICOL; «Transporte de carga» → «Confianza y respaldo» | Logo puesto el 2026-11-26 (ver abajo); con logo, el descriptor ya no se muestra en el header |
| Quitar «Flota propia / tercerizada» de las tarjetas; incluir carga líquida | Sin insignias ni leyenda; «Carga líquida» agregada a la franja de tipos de carga |
| «Lo que transportamos» → «Movemos lo que impulsa tu negocio», con las fotos nuevas | 8 tarjetas con las fotos `T *.png` (`sitio.json` → `cargas`, fotos en `assets/img/tipos/`). Se quitó la cuadrícula «Nuestros servicios» del inicio |
| WhatsApp: quitar los nombres; mensajes para PQRS y para las demás áreas | Sin nombres en el panel ni en el footer. Al elegir una dependencia el panel muestra el mensaje de bienvenida del cliente y pide la solicitud (PQRS: manifiesto, placa y caso); al continuar abre WhatsApp con todo escrito y, en PQRS, muestra el mensaje de cierre. Textos en `sitio.json` → `mensajesWhatsapp`. **Para que WhatsApp los envíe solo** hay que configurarlos en WhatsApp Business (mensaje de bienvenida / respuestas rápidas) de cada número: un sitio estático no puede |
| Franja final: quitar texto y botón, en todas las páginas | `cta_band()` deja solo la frase «Llevamos tu carga a su destino, con respaldo y confianza.» |
| «Nosotros» → «Quiénes somos», con el texto nuevo | Menú, banner y título cambiados; texto del cliente en `institucional.quienesSomos` (la frase de cierre es el título de la sección); foto «QUINES SOMOS» |
| Misión y visión, una por página, texto de frente y más fotos de vehículos y cargas | `mision.html` y `vision.html` (`MV_PAGINAS`/`MV_FOTOS` en `build.py`): texto a todo el ancho y 6 fotos debajo (la foto del cliente + vehículos y cargas distintos). `mision-vision.html` se borra al generar |
| Servicios: quitar el submenú, mismos tipos de carga que los servicios, los 6 servicios nuevos | `servicios.json` con contenedores, granel, líquida, suelta y mercancía seca, maquinaria y carga pesada, extra dimensionada (textos del cliente). Sin submenú ni fichas individuales (se borran al generar); la encuesta de cotización ofrece esos mismos 6 tipos. Banner «SEERVICIOS PRINCIPAL» |
| Quitar «Nuestra flota» y «Contacto» del menú; quitar cotizar en Proyectos y al final de Servicios | Páginas `flota.html` y `contacto.html` retiradas (`RETIRADAS` en `build.py`); el inicio conserva el carrusel de tipos de vehículo sin enlace a Flota |

Las fotos nuevas son pequeñas (412 a 1217 px de ancho): en la portada a 1920 px y en el banner de Servicios se ven algo
suaves detrás del sombreado. Conviene pedir los originales en mayor tamaño. En el banner de Misión se difuminó el
surtidor con la marca de la estación (`tapar` en `tools/imagenes.py`).

### Cambios pedidos por el cliente (2026-11-26)

| Pedido | Cómo quedó |
|---|---|
| Fotos de los banners: completas y ocupando todo el banner (Misión, Servicios, Visión; capturas de referencia en la raíz) | `banner()` en `build.py`: la foto llena el banner de borde a borde (arriba, abajo y derecha) y se funde con el navy a la izquierda, bajo el título. Su ancho sale de la altura del banner y de la proporción real de la foto (`--ar`): `min(80 %, alto × proporción × 1,3)`, así se ve ~77 % del alto y el vehículo queda completo en cualquier pantalla. En móvil la foto va arriba a todo el ancho, completa, con el título debajo. Misión: foto recortada por la derecha (surtidor Terpel) y aviso «Mobil» pintado con el gris del surtidor (`pintar` en `imagenes.py`) |
| Foto de «¿Por qué elegirnos?» | `img/cliente/porque_elegirnos.jpeg` → `company/porque-elegirnos` |
| Foto de Quiénes somos | `img/quienes_somos.jpeg` (tres tractocamiones en el puerto) → `company/quienes-somos-puerto`, usada como **banner** de Quiénes somos (reemplaza las tractomulas blancas de referencia). Al lado del texto va `company/flota-propia` (Kenworth XID909 de estacas) para no repetir foto |
| Fotos de Misión y Visión | Son las mismas «FOTO MISION/VISION» ya entregadas: ahora van destacadas al lado del texto (no en la cuadrícula); la cuadrícula conserva 6 fotos con `tractomula-01` y `uan016-03` |
| Foto de Carga general | `img/cliente/carga_general.jpeg` → `tipos/carga-general` (tarjeta del inicio) |
| Logo nuevo, «validar cuál se ve mejor» | Se usa `img/cliente/LogoCTICOL.png` (transparencia real). `LogotipoCTICOLenblancoynaranja.png` **no sirve**: el cuadriculado gris de «transparente» está pegado en la imagen y se vería en el sitio. `tools/imagenes.py` (`logo()`) pasa a blanco lo negro para el fondo navy y genera: `cticol-marca.png` (arco + CTICOL, header: a 50 px la razón social y «Transfer» no se leen), `cticol-completo.png` (footer) y `cticol-original.png` (naranja y negro, JSON-LD). Configurado en `sitio.json` → `marca.logo` / `marca.logoPie` |
| Favicon con el logo | `tools/imagenes.py` (`favicon()`): «CTI» naranja sobre «COL» blanco, apilados en un cuadro navy (a 16–32 px el logo completo no se lee). Genera `favicon.ico` (16/32/48), `favicon-32.png`, `favicon-192.png` y `apple-touch-icon.png` en `assets/img/logo/`; el `<head>` de todas las páginas los enlaza. Se retiró el `favicon.svg` del camión |
| Eliminar las imágenes que no se usan | Se borraron de `assets/img/` las WebP que ninguna página usa (en revisión ni en publicación) y se quitaron sus entradas de `tools/imagenes.py`, para que no se regeneren. Se conservan las que nombran los vehículos de `datos/flota.json`, aunque estén ocultos (`enFlota: false`): si se activa uno, el generador las necesita. Se quitó de `flota.json` la lista `propia` de la antigua página de flota. Los originales del cliente que ya no se usan y las capturas de referencia **no se borraron**: se movieron fuera del sitio a `../cticol2_imagenes_sin_uso/` (no hay git y son archivos del cliente); esa carpeta se puede borrar cuando se confirme que no hacen falta |
| Nueva foto del banner de Servicios | `img/servicios.jpeg` (tractomula Kenworth azul en carretera de montaña; es el antiguo `k-lAr….jpeg` renombrado por el cliente, una imagen **generada con IA**) → `company/servicios`, recortada por la derecha para quitar la marca de agua ✦. La misma foto sigue alimentando `services/carga-general` |
| Originales borrados por el cliente el 2026-11-26 | `U2_fKbg….jpeg` (patio) y `unsplash-turbo-yFXmbinYr0Y.jpg` (camión turbo del carrusel del inicio). Sus WebP ya generados se conservan y el sitio funciona; `tools/imagenes.py` ahora avisa («AVISO: falta el original…») y sigue, en vez de detenerse. El turbo ya no depende de ese original: ver la fila siguiente |
| Nueva foto del camión turbo (2026-11-28) | `img/images_nuevas_cliente/turbo.jpeg` (Foton Aumark blanco con furgón de aluminio, vertical 1200×1600) → `fleet/turbo` (1200/800/560). El cliente la pidió **completa**: va entera, centrada en un lienzo 4:3 (proporción de `.fleet-media`) sobre la misma foto difuminada a los lados (opción `lienzo` de `tools/imagenes.py`; se probó sin difuminado, con la foto vertical sobre el fondo de la sección, y el cliente prefirió el difuminado). Los avisos del parabrisas («Transfer Logistics», «Logística D.C.», «Fercho») se dejan visibles por pedido del cliente (Transfer es el nombre anterior de CTICOL). Se borró el `turbo-928.webp` antiguo (otra proporción) y se quitó el crédito de Unsplash |
| Fotos de Servicios sin color de fondo (2026-11-28) | Las filas de `servicios.html` usan la foto original `tipos/completa/*` (función `completa()` de `tools/build.py`) y un único difuminado CSS de esa misma foto (`.svc-stage::before`, blur 34px, sin fondo petróleo, sin oscurecer fuerte y sin la franja amarilla). Antes se veía doble difuminado: el lienzo 4:3 ya traía los lados difuminados y oscurecidos, y el CSS ponía otro encima sobre color sólido |
| Fotos de «Movemos lo que impulsa tu negocio» (2026-11-28) | El cliente pidió ver **todo el vehículo**: las 8 fotos de `tipos/` se generan enteras en un lienzo 4:3 con la misma foto difuminada a los lados (opción `lienzo` de `tools/imagenes.py`, igual que el camión turbo), y `.cargo-media` es 4:3. Se probó antes un recuadro cuadrado con `object-position`, pero seguía recortando |
| Visor de tipos de carga (2026-11-28) | Al hacer clic en la foto de una tarjeta de «Movemos lo que impulsa tu negocio» se abre un `<dialog>` (`assets/js/cargas.js`, solo en el inicio): foto **completa sin lienzo** (`assets/img/tipos/completa/`, generadas por `tools/imagenes.py`; se amplían como máximo 1,35× porque los originales son pequeños), nombre del servicio, descripción de la tarjeta, resumen del servicio (`servicios.json`), «Cotizar esta carga» (cierra el visor y abre la encuesta de `contact.js` con el tipo de carga marcado), «Ver el servicio» y flechas/teclado para pasar entre los 8 tipos. Sin JavaScript, la foto es un enlace a la imagen completa |
| Servicios: fotos centradas, con el vehículo completo (2026-11-28) | `pag_servicios()` en `build.py` + `.svc-stage` en `styles.css`: marco igual para las seis (3:2), la foto con `object-fit: contain` (sin recorte, centrada) y los márgenes rellenos con la misma foto difuminada y oscurecida (`background-image` en línea, heredado por `::before`). Las columnas alternas tienen ahora el mismo ancho para la foto |
| Nueva foto del banner de Servicios (2026-11-28) | `img/images_nuevas_cliente/mula.jpeg` (Kenworth azul XID909 de frente en un muelle de cargue, vertical 960×1280) → `company/servicios` (1536/1024/640). Reemplaza la tractomula generada con IA. Como el banner es horizontal, la foto va completa pegada a la derecha de un lienzo 3:2, con el borde izquierdo fundido sobre la misma foto difuminada (opciones `lienzo` + `alinear: 'derecha'` de `tools/imagenes.py`): el camión queda fuera del sombreado del título. Se quita una franja de piso abajo y se difumina el aviso del edificio (borde izquierdo). `services/carga-general` sigue saliendo de `img/servicios.jpeg` |
| Limpieza de lo que no se usa (2026-11-28) | Se quitaron de `flota.json` los 3 vehículos que nunca se mostraban (el carrusel del inicio muestra uno por categoría y estos repetían categoría): «Tractomula con semirremolque cerrado» (`company/patio`), «Cama baja de varios ejes» (`services/carga-pesada`) y «Remolque extensible» (`services/maquinaria-pesada`). Se borraron sus WebP y sus entradas de `tools/imagenes.py`, y también `tools/_revision/` y `tools/__pycache__/`. Se movieron a `../cticol2_imagenes_sin_uso/` los originales `img10.jpeg` e `img8.jpeg`, y las dos capturas de referencia de la raíz. Las notas de acceso al hosting (`servidor.md`) salieron de la carpeta del sitio para que no se suban al servidor: ahora están en `../cticol2_servidor.md`. Quedan a propósito en `assets/img/`: `logo/cticol-original.png` (logo del JSON-LD cuando se configure `marca.dominio`), `logo/cticol.svg` (respaldo que genera `build.py`) y `CREDITOS.md` |
| Inicio sin «Nuestra flota y respaldo», «A quién atendemos» (con sectores) ni «Cobertura y operaciones»; footer solo con logo centrado, redes y correo (2026-11-30) | Las tres secciones **no se borraron**: `tools/build.py` las deja dentro de comentarios HTML en `index.html` (`FLOTA_INICIO`, `SECTORES_INICIO`, `COBERTURA_INICIO` en `False`; en `True` vuelven a mostrarse). La página `cobertura.html` sigue igual. El footer quita lema, resumen y las columnas Empresa, Servicios y Contacto; la franja inferior (©, privacidad, tratamiento de datos, términos) queda comentada en el HTML (`FOOTER_LEGAL = False`); las páginas `privacidad.html` y `terminos.html` siguen existiendo. Las columnas siguen en el código con `FOOTER_COMPLETO = True`. Estilos en `.foot-simple` / `.foot-follow` / `.foot-mail` |
| Portada: cada foto de borde a borde, sin recortar los lados, nunca más alta que la pantalla y sin zoom sobre la foto (2026-11-30) | `hero()` en `build.py` pone la proporción real de cada foto en línea (`style="--ar:…"`, de `ancho_alto()`) y envuelve la imagen en `<figure class="hero-photo">`. En escritorio (`styles.css`) la diapositiva mide `aspect-ratio: var(--ar)` con un tope `--alto: clamp(520px, calc(100svh - 130px), 980px)`: si la foto es más alta que ese espacio se recorta solo arriba y abajo (nunca los lados), y el velo oscuro pasa de un `div.hero-shade` a un `::after` de `.hero-photo`. El `object-position` de cada foto (`HERO` en `build.py`) se ajustó mirando dónde queda el margen de cielo/piso en cada una, para que la cabina y las llantas no se corten. En tablet/móvil (`responsive.css`, <992 px) la foto va arriba a todo el ancho y completa (`aspect-ratio` sin recorte) y el título debajo. Se quitó el zoom lento (Ken Burns) de GSAP sobre la foto (`assets/js/slider.js`); el Swiper usa `autoHeight: true` para tomar el alto de cada diapositiva. Se probó difuminar los logos de Hapag-Lloyd y Textainer que quedaron visibles al fondo en `hero/principal-3`, pero el cliente pidió mostrar la foto tal cual, sin ocultar nada (2026-11-30): sin `tapar` en `tools/imagenes.py` |

### Rastrear envío

**Demostración de la plataforma (2026-11-28).** Con `rastreo.demo: true` en `datos/sitio.json` y en **modo revisión**,
`rastreo.html` muestra el portal de seguimiento del MVP (`cticol-mvp/`) con el header, el logo y la línea amarilla
del sitio: buscador por remesa, 7 remesas de prueba, recorrido, vehículo, mapa con ubicación simulada y «Cómo funciona».
Una franja final y el botón de la barra de demostración llevan al **panel administrativo de prueba**
(`cticol-mvp/admin.html`, acceso `admin@cticoldemo.com` / `CTICOL2026`, con el logo real). Lo que se cambia en el panel
aparece en `rastreo.html` al instante (mismo LocalStorage del navegador). Todos los datos son ficticios.
- En **modo publicación** (o con `demo: false`) `rastreo.html` vuelve a la consulta por WhatsApp descrita abajo.
- Estilos: `cticol-mvp/css/portal.css` es **generado** por `python3 tools/portal_css.py` desde `cticol-mvp/css/styles.css`
  (limitado a `.trk`; renombra `.hero`, `.hero-title` y `.steps`, que el sitio también usa). Ejecútelo si cambia esa hoja.
- Scripts del MVP: `data → storage → simulacion → mapa → tracking` (`js=('portal',)` en `pag_rastreo()`), más Leaflet 1.9.4 con SRI.
- La foto del banner es `company/porque-elegirnos` (flota real): la de stock del MVP tenía el letrero de otra empresa.
- `cticol-mvp/index.html` ahora redirige a `../rastreo.html` (conserva `?remesa=`); los enlaces del panel abren `../rastreo.html`.
- Detalle del MVP, recorrido sugerido para la presentación y lo que haría falta para un sistema real: `cticol-mvp/README.md`.

Botón amarillo en la barra superior (todas las páginas), en el menú móvil y en el footer. La plataforma de rastreo
está en desarrollo, así que `rastreo.url` está vacío y el botón lleva a `rastreo.html`: ahí el cliente escribe su
número de remesa/manifiesto y su nombre, y se abre WhatsApp de Despachos (317 300 4381) con la consulta escrita.
Cuando la plataforma esté lista, ponga su URL (`https://…`) en `rastreo.url` y ejecute `tools/build.py`: todos los
botones abrirán la plataforma directamente (`rastreo.html` queda con un botón hacia ella).

- **Teléfono del header**: `contacto.telefonoPrincipal` (`numero` con indicativo 57, solo dígitos; `mostrar` es el texto visible).
- **WhatsApp**: `contacto.whatsapp`. La línea con `"cotizaciones": true` recibe el botón flotante, los botones
  «Cotizar por WhatsApp» y el formulario. El mensaje inicial está en `whatsappMensaje`.
- **Correo, dirección, ciudad, horario**: vacíos se ocultan. Con `direccion` y `mapaUrl` (URL `https://` de
  inserción de Google Maps) aparece el mapa en Contacto.
- **Redes sociales**: `redes` → `facebook`, `instagram`, `linkedin`, `youtube`, `tiktok`, `twitter-x` (URL completa
  `https://…`). Los iconos salen en el footer («Síganos»), en Contacto y al final del menú móvil, junto con el de
  WhatsApp (línea de cotizaciones). Con URL son enlaces que abren en pestaña nueva; vacías, en modo revisión se ven
  atenuadas («Por configurar») y al publicar se omiten.
- **Razón social, NIT, dominio**: `marca`. Con `dominio` (p. ej. `https://www.ejemplo.com`, sin barra final) se
  generan canonical, `og:url`, `og:image`, el logo del JSON-LD y un `sitemap.xml` válido. **Sin dominio, el
  sitemap lleva `https://DOMINIO-POR-CONFIGURAR`**: configúrelo antes de publicar.
- **Misión y visión** tienen página propia (`mision-vision.html`, en el submenú de Nosotros y en el footer);
  Nosotros enlaza a ella. Si ninguna de las dos está aprobada, al publicar la página no se genera y desaparece
  del menú.
- **Mapa de Google (Contacto, sección «Dónde estamos»)**: hoy muestra una **ubicación de prueba**
  (`contacto.mapaPrueba`: Parque Santander, Bucaramanga) con un aviso de que no es la dirección de la empresa;
  solo aparece en modo revisión. Para la dirección real: llene `direccion`, `ciudad` y `mapaUrl` (en Google Maps:
  Compartir → Insertar un mapa → copiar solo la URL del `src`, o `https://maps.google.com/maps?q=<dirección>&z=16&output=embed`)
  y ponga `mapaPrueba.activo` en `false`. La política de privacidad ya menciona las cookies de Google Maps.
- **Textos institucionales**: `institucional.*`. Misión, visión, valores, compromiso y filosofía son
  **textos provisionales** escritos para la demo (`aprobado: false`); la historia está vacía porque no se
  inventa. Al aprobarlos, ponga `aprobado: true`.
- **Cobertura**: las 16 ciudades vienen del mapa que llegó con las fotos (`img/gh4v3C7…jpeg`); no se sabe si
  son de CTICOL, por eso `confirmado: false`. `rutas` está vacío: no se dibujan rutas hasta tenerlas.
- **Google Analytics 4 / Search Console**: `analitica.ga4` (`G-XXXXXXX`) y `analitica.searchConsole` (código de
  la meta de verificación). Vacíos no se inserta nada.

Servicios (`datos/servicios.json`): cada elemento de `caracteristicas` o `soluciones` puede ser texto o
`{"texto": …, "confirmado": false}`. Las modalidades concretas que la empresa no ha confirmado (carga
consolidada, permisos, escoltas, remolques modulares, puertos…) están marcadas así.

Flota (`datos/flota.json`): `capacidad` y `ficha` (lista `"Dato: valor"`) solo se muestran si se llenan.
Hoy todos los vehículos tienen `enFlota: false`.

## Formulario de cotización

`contacto.html#cotizar` (sección anterior, ya reemplazada por la encuesta de WhatsApp) validaba en el navegador (errores junto a cada campo, resumen con enlaces y foco en el
primer error) y **no simula envíos**:

- **WhatsApp (siempre, con `formWhatsapp: true`)**: al presionar «Solicitar cotización» se abre WhatsApp con
  la solicitud escrita (nombre, empresa, teléfono, correo, servicio, origen, destino, carga y mensaje) dirigida a
  la línea con `cotizaciones: true` (hoy Comercial 316 473 2031). Debajo del botón se avisa que esto ocurrirá.
  Un sitio estático **no puede enviar el mensaje solo**: el cliente presiona «Enviar» en WhatsApp. Para que llegue
  sin intervención haría falta un backend con la API de WhatsApp Business.
- **Servidor (`formEndpoint`, `https://…`)**: si se configura, además se hace un POST JSON y solo se confirma
  «Recibimos su solicitud» si responde 2xx; si falla, se dice y la copia por WhatsApp sigue disponible.
- Sin WhatsApp ni endpoint: dice que no se envió y ofrece copiar el resumen.

Los enlaces `contacto.html?servicio=<id>#cotizar` preseleccionan el servicio.

## Imágenes

`python3 tools/imagenes.py` convierte las fotos de `img/` en WebP de varios anchos (`assets/img/<carpeta>/<nombre>-<ancho>.webp`)
según el `MANIFIESTO`. Para cambiar una foto: ponga el original en `img/`, edite su entrada y ejecute el
script y luego `tools/build.py` (que lee los anchos disponibles para `srcset`, `width` y `height`).
`tapar` desenfoca zonas (en fracciones del original): se usó para ocultar nombres de otras transportadoras
visibles en tres fotos (`--ver` guarda las fotos tapadas en `tools/_revision/` para revisarlas).

Sobre las fotos entregadas:
- **Son de referencia**, no de CTICOL; la galería lo dice explícitamente (`demostracion: true` en
  `proyectos.json`). Confirme los derechos de uso antes de publicar y reemplácelas por fotos propias.
- No se usaron `img7.jpeg` (marca de agua de otra empresa de logística) ni `img9.jpeg` (camión rotulado de
  otra transportadora); `img11.jpeg` se usa con los logotipos desenfocados.
- Siguen visibles marcas de fabricantes de los equipos (Caterpillar, John Deere, Scania, Kenworth).
- Varias fotos parecen generadas con IA (`img2/img3`, `img4`, `k-lAr…`); a la de `k-lAr…` se le recortó la marca de agua.
- El hero usa fotos de 1200 a 2048 px: a 1920 px la de carga sobredimensionada (1200 px) se ve algo suave; conviene una foto propia de 2000 px o más.

El mapa de Colombia sale de Natural Earth (dominio público) con `tools/mapa.py` (instrucciones en el script).

## Publicar

1. Completar en `datos/sitio.json`: `dominio`, razón social, NIT, dirección, horario, redes; aprobar o
   reemplazar los textos institucionales; confirmar servicios, flota y cobertura.
2. Poner `"modo": "publicacion"` y ejecutar `python3 tools/build.py`.
3. Subir la carpeta a cualquier hosting estático (sin `datos/`, `tools/` ni `img/` si no se quiere exponer los
   originales). Configurar `404.html` como página de error.
4. Dar de alta el sitio en Search Console y enviar `sitemap.xml`.
5. Al cambiar CSS o JS, subir `VERSION` en `tools/build.py` para invalidar la caché.

## Verificación hecha

Playwright + Chrome headless en 1920, 1440, 1024, 768, 390 y 360 px, en las 18 páginas, en ambos modos:
sin errores ni advertencias de consola, sin respuestas 4xx/5xx, sin desbordamiento horizontal y sin
elementos que queden ocultos tras el scroll. Probados también: autoplay del slider (cambia a los 6 s),
filtros y visor de la galería (teclado y Escape con retorno del foco), validación del formulario con foco en
el primer error, preselección del servicio y apertura de WhatsApp, y el menú móvil con submenú.
