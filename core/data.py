"""Contenido de la página, centralizado aquí para no repetirlo entre vistas y
context processors. No hay CMS ni modelos todavía: esto es lo más cercano a
una única fuente de verdad para el contenido estático del sitio.
"""

SERVICIOS = [
    {
        "slug": "desarrollo-web",
        # Apunta a la ficha de servicio más cercana en /servicios/<slug>/ (ver
        # PLANES). No hay una ficha "desarrollo-web" propia: esta tarjeta cubre
        # tanto landing pages como sitios corporativos, así que enlaza a la más
        # general de las dos.
        "detalle_slug": "paginas-web-corporativas",
        "titulo": "Desarrollo Web",
        "descripcion": (
            "Sitios corporativos, landing pages y portales rápidos, responsivos y "
            "optimizados para aparecer en Google. Diseño propio, nada de plantillas genéricas."
        ),
        "icono": (
            '<rect x="2" y="4" width="20" height="16" rx="2"></rect>'
            '<path d="M2 9h20M6 6.5h.01M9 6.5h.01"></path>'
        ),
        "entregables": ["Diseño UI/UX", "Sitio responsivo", "SEO técnico", "Certificado SSL"],
    },
    {
        "slug": "software-a-medida",
        "detalle_slug": "software-a-la-medida",
        "titulo": "Software a tu Medida",
        "descripcion": (
            "Sistemas de gestión hechos para tu operación real: inventario, facturación, "
            "citas, reportes. Automatizamos lo que hoy haces en papel o en Excel."
        ),
        "icono": '<path d="M8 17l-5-5 5-5M16 7l5 5-5 5M14 4l-4 16"></path>',
        "entregables": ["Análisis de procesos", "Módulos a medida", "Roles y permisos", "Reportes"],
    },
    {
        "slug": "ai-automatizacion",
        "detalle_slug": "agentes-ia-automatizacion",
        "titulo": "AI Automatización",
        "descripcion": (
            "Automatizamos tareas repetitivas y flujos de trabajo con inteligencia artificial: "
            "chatbots, procesamiento de documentos y agentes que trabajan por ti."
        ),
        "icono": (
            '<rect x="4" y="8" width="16" height="12" rx="2"></rect>'
            '<path d="M12 8V4M9 4h6M8 13h.01M16 13h.01"></path><path d="M2 14h2M20 14h2"></path>'
        ),
        "entregables": ["Chatbots con IA", "Automatización de procesos", "Análisis de datos", "Agentes personalizados"],
    },
    {
        "slug": "integracion-apis",
        "detalle_slug": "desarrollo-apis",
        "titulo": "Integración con APIs",
        "descripcion": (
            "Conectamos tu sistema con pasarelas de pago, CRMs, facturación electrónica y "
            "cualquier servicio externo que tu operación necesite."
        ),
        "icono": '<path d="M9 3v4M15 3v4M9 17v4M15 17v4"></path><rect x="6" y="7" width="12" height="10" rx="2"></rect>',
        "entregables": ["Conexión con terceros", "Facturación electrónica", "Webhooks", "Sincronización de datos"],
    },
    {
        "slug": "tiendas-online",
        "detalle_slug": "tiendas-online",
        "titulo": "E-commerce",
        "descripcion": (
            "Tiendas en línea con catálogo, carrito, pasarela de pagos y control de stock, "
            "integradas con tus redes sociales."
        ),
        "icono": (
            '<path d="M2 3h2.5l2.2 11.2a2 2 0 002 1.6h8.7a2 2 0 002-1.6L21 7H6"></path>'
            '<circle cx="9" cy="20" r="1.4"></circle><circle cx="18" cy="20" r="1.4"></circle>'
        ),
        "entregables": ["Catálogo", "Pasarela de pagos", "Control de stock", "Envíos"],
    },
    {
        "slug": "catalogo-digital",
        "detalle_slug": "catalogo-digital",
        "titulo": "Catálogo Digital",
        "descripcion": (
            "Cartas y catálogos de producto en formato revista: se hojean desde el celular o el "
            "computador con efecto de pasar página, se descargan en PDF y permiten pedir directo "
            "por WhatsApp."
        ),
        "icono": (
            '<path d="M3 5a2 2 0 0 1 2-2h5v18H5a2 2 0 0 1-2-2z"></path>'
            '<path d="M21 5a2 2 0 0 0-2-2h-5v18h5a2 2 0 0 0 2-2z"></path>'
        ),
        "entregables": ["Catálogo tipo revista", "Descarga en PDF", "Pedidos por WhatsApp", "Código QR"],
    },
]

PROCESO = [
    {
        "numero": "01",
        "etiqueta": "Diagnóstico",
        "titulo": "Conversamos sobre tu proyecto",
        "descripcion": "Entiendo tu necesidad, objetivos, usuarios y presupuesto aproximado.",
        "foto": "descubrimiento",
    },
    {
        "numero": "02",
        "etiqueta": "Alcance y precio",
        "titulo": "Definimos la solución",
        "descripcion": "Acordamos funcionalidades, entregables, tiempos, costos y condiciones.",
        "foto": "propuesta",
    },
    {
        "numero": "03",
        "etiqueta": "Construcción",
        "titulo": "Desarrollo y validación",
        "descripcion": "Construyo la solución y revisamos el funcionamiento conforme al alcance acordado.",
        "foto": "desarrollo",
    },
    {
        "numero": "04",
        "etiqueta": "Puesta en marcha",
        "titulo": "Entrega y publicación",
        "descripcion": "Realizo la puesta en marcha, entrego la documentación acordada y explico cómo utilizar la solución.",
        "foto": "pruebas",
    },
]

# Categorías del portafolio: agrupan los proyectos por sector/industria. Cada
# proyecto apunta a una de estas por "categoria_slug"; "imagen" es la foto de
# portada que se usa como ilustración de la categoría (la reutilizamos de uno
# de sus proyectos en vez de generar un activo aparte).
CATEGORIAS_PORTAFOLIO = [
    {
        "slug": "transporte-movilidad",
        "nombre": "Transporte y Movilidad",
        "descripcion": "Cooperativas de transporte, carga, autoescuelas, mudanzas y parqueaderos.",
        "imagen": "core/img/portafolio/vertice-carga.webp",
        "imagen_w": 906,
        "imagen_h": 487,
    },
    {
        "slug": "turismo-alojamiento",
        "nombre": "Turismo y Alojamiento",
        "descripcion": "Agencias de viaje, hoteles, cabañas y plataformas de arriendo vacacional.",
        "imagen": "core/img/portafolio/hotel-aurea.webp",
        "imagen_w": 906,
        "imagen_h": 487,
    },
    {
        "slug": "salud-bienestar",
        "nombre": "Salud y Bienestar",
        "descripcion": "Consultorios médicos y odontológicos, spas, gimnasios y veterinarias.",
        "imagen": "core/img/portafolio/clinica-aurora-medicina-estetica.webp",
        "imagen_w": 906,
        "imagen_h": 487,
    },
    {
        "slug": "psicologia",
        "nombre": "Psicología",
        "descripcion": "Consultorios de psicología, neurodesarrollo infantil y neurorehabilitación.",
        "imagen": "core/img/portafolio/neuroavanzar-neurodesarrollo.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
    },
    {
        "slug": "construccion-industria",
        "nombre": "Construcción e Industria",
        "descripcion": "Constructoras, energía solar y producción industrial.",
        "imagen": "core/img/portafolio/solar-ingenieria-construcciones.webp",
        "imagen_w": 906,
        "imagen_h": 487,
    },
    {
        "slug": "alquiler-maquinaria",
        "nombre": "Alquiler de Maquinaria",
        "descripcion": "Alquiler de maquinaria pesada, vehículos de carga y equipos para obra.",
        "imagen": "core/img/portafolio/rasante-alquiler-maquinaria.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
    },
    {
        "slug": "comercio-consumo",
        "nombre": "Comercio y Consumo",
        "descripcion": "Tiendas en línea, restaurantes y marcas de belleza directas al consumidor.",
        "imagen": "core/img/portafolio/essence-time-perfumes-relojes.webp",
        "imagen_w": 906,
        "imagen_h": 487,
    },
    {
        "slug": "abogados",
        "nombre": "Abogados",
        "descripcion": "Abogados independientes y firmas de consultoría jurídica.",
        "imagen": "core/img/portafolio/blanco-asociados-firma-juridica.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
    },
    {
        "slug": "seguros-tecnologia",
        "nombre": "Seguros y Tecnología",
        "descripcion": "Aseguradoras y desarrollo de software.",
        "imagen": "core/img/portafolio/devcraft-desarrollo-software.webp",
        "imagen_w": 906,
        "imagen_h": 487,
    },
    {
        "slug": "inmobiliario-bienes-raices",
        "nombre": "Inmobiliario y Bienes Raíces",
        "descripcion": "Inmobiliarias de venta, arriendo y administración de propiedades.",
        "imagen": "core/img/portafolio/inmobiliaria-prestige.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
    },
    {
        "slug": "eventos-celebraciones",
        "nombre": "Eventos y Celebraciones",
        "descripcion": "Fincas y espacios para bodas y celebraciones, y alquiler de carpas y mobiliario para eventos.",
        "imagen": "core/img/portafolio/villa-jardin-fincas-eventos.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
    },
    {
        "slug": "hogar-servicios",
        "nombre": "Hogar y Servicios",
        "descripcion": "Lavado de muebles y colchones, y limpieza general del hogar.",
        "imagen": "core/img/portafolio/hogar-claro-limpieza.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
    },
    {
        "slug": "catalogos-menus-digitales",
        "nombre": "Catálogos y Menús Digitales",
        "descripcion": "Cartas de restaurante y catálogos de producto en formato revista interactiva.",
        "imagen": "core/img/portafolio/casona-del-sabor.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "para_quien": (
            "Restaurantes, cafés y bares que quieren mostrar su carta, y tiendas o negocios con "
            "catálogo de productos que hoy se muestran en un PDF plano o en fotos sueltas de WhatsApp."
        ),
        "beneficios": [
            "Se hojea como una revista, con efecto de pasar página, desde el celular o el computador",
            "Botón de pedido por WhatsApp en cada producto",
            "Se descarga en PDF para imprimir o compartir por WhatsApp o correo",
            "Código QR para catálogos impresos o en el punto de venta",
            "Se actualiza por completo —precios, productos, fotos— sin rehacer el diseño",
        ],
    },
]

PROYECTOS = [
    # Landing pages propias: proyectos realmente construidos, servidos desde este mismo sitio.
    # "sitio_estatico": True → el proyecto es un sitio multi-página con assets propios
    # (css/js/imágenes), servido tal cual desde static/core/portafolio_sitios/<slug>/ en
    # vez de por la vista portafolio_detalle (que solo sirve un .html autocontenido).
    {
        "slug": "bufete-ramirez-asociados",
        "categoria": "Abogados",
        "categoria_slug": "abogados",
        "imagen": "core/img/portafolio/bufete-ramirez-asociados.webp",
        "imagen_w": 960,
        "imagen_h": 516,
        "nombre": "Ramírez & Asociados — Derecho Corporativo",
        "resumen": "Landing page corporativa para un bufete de derecho empresarial: áreas de práctica, equipo y formulario de consulta.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "colombia-viva-viajes",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/colombia-viva-viajes.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Colombia Viva — Turismo Nacional",
        "resumen": "Landing page para una agencia de turismo nacional, con destinos destacados y paquetes de viaje.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "altavista-constructora",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/altavista-constructora.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Altavista — Constructora de Proyectos Premium",
        "resumen": "Landing page para una constructora de proyectos residenciales premium, con catálogo de apartamentos y casas.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "dentalsmile-consultorio",
        "categoria": "Salud y Bienestar",
        "categoria_slug": "salud-bienestar",
        "imagen": "core/img/portafolio/dentalsmile-consultorio.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "DentalSmile — Consultorio Odontológico",
        "resumen": "Landing page para un consultorio odontológico: servicios de blanqueamiento, ortodoncia e implantes, y agendamiento de citas.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "portafolio-desarrollador-freelance",
        "categoria": "Seguros y Tecnología",
        "categoria_slug": "seguros-tecnologia",
        "imagen": "core/img/portafolio/portafolio-desarrollador-freelance.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Portafolio — Desarrollador Web Freelance",
        "resumen": "Sitio de presentación personal para un desarrollador freelance especializado en Django, Python, PHP e IA.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "devcraft-desarrollo-software",
        "categoria": "Seguros y Tecnología",
        "categoria_slug": "seguros-tecnologia",
        "imagen": "core/img/portafolio/devcraft-desarrollo-software.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "DevCraft — Desarrollo Web y Software",
        "resumen": "Landing page para una marca de desarrollo de software, bots inteligentes y soluciones en AWS.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "ironforge-gym",
        "categoria": "Salud y Bienestar",
        "categoria_slug": "salud-bienestar",
        "imagen": "core/img/portafolio/ironforge-gym.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Ironforge Gym",
        "resumen": "Landing page para un gimnasio: disciplinas (musculación, CrossFit, boxeo, spinning) y planes de membresía.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "brasakfire-hamburgueseria",
        "categoria": "Comercio y Consumo",
        "categoria_slug": "comercio-consumo",
        "imagen": "core/img/portafolio/brasakfire-hamburgueseria.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "BrasakFire — Hamburguesería",
        "resumen": "Landing page para una hamburguesería, con menú destacado y pedidos por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "lumiere-botanica-serum",
        "categoria": "Comercio y Consumo",
        "categoria_slug": "comercio-consumo",
        "imagen": "core/img/portafolio/lumiere-botanica-serum.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Lumière Botanica — Sérum Facial",
        "resumen": "Landing page de lanzamiento para un sérum facial natural, orientada a preventa y captura de interesados.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "mente-plena-psicologia",
        "categoria": "Psicología",
        "categoria_slug": "psicologia",
        "imagen": "core/img/portafolio/mente-plena-psicologia.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Mente Plena — Consultorio de Psicología",
        "resumen": "Landing page para un consultorio de psicología con atención presencial y virtual para adultos, niños y familias.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "muvit-mudanzas-logistica",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/muvit-mudanzas-logistica.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Muvit — Mudanzas & Logística",
        "resumen": "Landing page para una empresa de mudanzas y logística, con cotización de fletes y transporte.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "patitas-vet-clinica",
        "categoria": "Salud y Bienestar",
        "categoria_slug": "salud-bienestar",
        "imagen": "core/img/portafolio/patitas-vet-clinica.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Patitas Vet — Clínica Veterinaria & Pet Shop",
        "resumen": "Landing page para una clínica veterinaria con pet shop y peluquería, mostrando servicios y agendamiento.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "seguros-com-digital",
        "categoria": "Seguros y Tecnología",
        "categoria_slug": "seguros-tecnologia",
        "imagen": "core/img/portafolio/seguros-com-digital.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Seguros.com — Seguridad Digital",
        "resumen": "Landing page para una plataforma digital de seguros, enfocada en cotización rápida en línea.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "bella-spa-centro-belleza",
        "categoria": "Salud y Bienestar",
        "categoria_slug": "salud-bienestar",
        "imagen": "core/img/portafolio/bella-spa-centro-belleza.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Bella Spa — Centro de Belleza & Bienestar",
        "resumen": "Landing page para un spa de bienestar: masajes, tratamientos faciales y reserva de citas.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "clinica-aurora-medicina-estetica",
        "categoria": "Salud y Bienestar",
        "categoria_slug": "salud-bienestar",
        "imagen": "core/img/portafolio/clinica-aurora-medicina-estetica.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Clínica Aurora — Medicina Estética",
        "resumen": "Landing page para una clínica de medicina estética y cirugía plástica en Medellín, con paquetes de turismo médico.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "structura-construccion-industrial",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/structura-construccion-industrial.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Structura — Construcción Comercial & Industrial",
        "resumen": "Landing page para una constructora especializada en proyectos comerciales e industriales de gran escala.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "vialidad-centro-automovilistico",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/vialidad-centro-automovilistico.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Vialidad — Centro Automovilístico",
        "resumen": "Landing page para una autoescuela: cursos de conducción para carros y motos, y trámite de licencias.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "wanderlust-agencia-viajes",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/wanderlust-agencia-viajes.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Wanderlust — Agencia de Viajes",
        "resumen": "Landing page para una agencia de viajes con destinos nacionales e internacionales y paquetes a medida.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "refugio-natural-cabana",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/refugio-natural-cabana.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Refugio Natural — Cabaña Campestre",
        "resumen": "Landing page para el alquiler de una cabaña campestre, con tarifas, disponibilidad y consulta de reserva directa por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "hotel-aurea",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/hotel-aurea.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Hotel Aurea",
        "resumen": "Landing page para un hotel boutique, con habitaciones y suites, buscador de disponibilidad por fechas y consulta de reserva por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "alquilaya-arriendos-vacacionales",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/alquilaya-arriendos-vacacionales.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "AlquilaYa — Arriendo Vacacional",
        "resumen": "Plataforma de arriendo vacacional con catálogo de propiedades, favoritos, simulación de reservas y publicación de inmuebles.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
    },
    {
        "slug": "cooperativa-transportadores-santander",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/cooperativa-transportadores-santander.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Cooperativa Santandereana de Transportadores",
        "resumen": "Sitio institucional para una cooperativa de transporte intermunicipal: rutas, flota, seguridad y solicitud de información.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "vertice-carga",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/vertice-carga.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Vértice Carga — Transporte Terrestre de Carga",
        "resumen": "Landing page para una empresa de transporte de carga: tractomulas, camiones rígidos y furgones, con cotización de envíos.",
        "stack": ["HTML5", "CSS3", "JavaScript"],
    },
    {
        "slug": "easypark-colombia",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/easypark-colombia.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Easypark de Colombia — Tecnología para Parqueaderos",
        "resumen": "Sitio de servicios para administración de parqueaderos: control de acceso, cobro y disponibilidad de cupos en tiempo real.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "solar-ingenieria-construcciones",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/solar-ingenieria-construcciones.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Solar Ingeniería Diseño y Construcciones",
        "resumen": "Sitio para una empresa de ingeniería solar: diseño, cálculo y construcción de sistemas fotovoltaicos, con carta solar interactiva.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "glaciar-andino-hielo",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/glaciar-andino-hielo.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Glaciar Andino — Hielo para Negocios",
        "resumen": "Landing page para una planta de hielo: catálogo de presentaciones, proceso de producción y cotización para restaurantes y hoteles.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "essence-time-perfumes-relojes",
        "categoria": "Comercio y Consumo",
        "categoria_slug": "comercio-consumo",
        "imagen": "core/img/portafolio/essence-time-perfumes-relojes.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Essence & Time — Perfumes, Lociones y Relojes",
        "resumen": "Tienda en línea multimarca de perfumes, lociones y relojes, con catálogo, favoritos, carrito y checkout.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "basalto-constructora",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/basalto-constructora.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Basalto Constructora",
        "resumen": "Sitio para una constructora de obra residencial, comercial e institucional: portafolio filtrable por tipología de obra, metodología por etapas y formulario de cotización.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "estrato-geotecnia",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/estrato-geotecnia.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Estrato Geotecnia",
        "resumen": "Sitio para una consultora de estudios de suelos, taludes y cimentaciones, con casos ilustrativos, guía de información previa a la consulta y formulario para describir el proyecto.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "obra-fina-remodelaciones",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/obra-fina-remodelaciones.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Obra Fina Remodelaciones",
        "resumen": "Sitio para una empresa de remodelación, mantenimiento locativo y acabados, con WhatsApp de mensaje predefinido, comparador de antes y después y servicios por categoría.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "cota-cero-topografia",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/cota-cero-topografia.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Cota Cero Topografía",
        "resumen": "Sitio para una firma de topografía que acompaña obras, predios e infraestructura: panel de capas por servicio, galería de equipos y flujo de trabajo según el alcance.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "nodo-ingenieria-integral",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/nodo-ingenieria-integral.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Nodo Ingeniería Integral",
        "resumen": "Sitio para una firma de ingeniería civil, estructural, eléctrica e industrial: matriz interactiva de disciplinas y etapas, sectores atendidos y contacto comercial para empresas.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "ortogonal-ingenieria-estanterias",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/ortogonal-ingenieria-estanterias.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Ortogonal — Ingeniería de Estanterías Industriales",
        "resumen": "Sitio para una empresa de estanterías y racks industriales enfocada en cálculo e ingeniería de proyecto, con fichas técnicas por sistema y formulario de cotización.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "estiba-sistemas-almacenamiento",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/estiba-sistemas-almacenamiento.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Estiba — Sistemas de Almacenamiento",
        "resumen": "Catálogo comercial de estanterías y racks industriales: selector de sistema por necesidad, filtros con conteo en vivo y cotización rápida por producto.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "nave-estanterias-a-medida",
        "categoria": "Construcción e Industria",
        "categoria_slug": "construccion-industria",
        "imagen": "core/img/portafolio/nave-estanterias-a-medida.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Nave — Proyectos de Estantería a la Medida",
        "resumen": "Sitio de estudio de proyectos para estanterías y naves industriales: casos de diagnóstico a medida, línea de tiempo del montaje y formulario de levantamiento.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "inmobiliaria-prestige",
        "categoria": "Inmobiliario y Bienes Raíces",
        "categoria_slug": "inmobiliario-bienes-raices",
        "imagen": "core/img/portafolio/inmobiliaria-prestige.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Inmobiliaria Prestige",
        "resumen": "Landing editorial para una inmobiliaria de propiedades premium: colección privada de inmuebles, ficha de detalle y formulario para compradores e inversionistas.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "hogar-urbano",
        "categoria": "Inmobiliario y Bienes Raíces",
        "categoria_slug": "inmobiliario-bienes-raices",
        "imagen": "core/img/portafolio/hogar-urbano.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Hogar Urbano — Inmobiliaria",
        "resumen": "Sitio para una inmobiliaria de arriendos y venta de barrio: buscador con conteo de resultados en vivo, catálogo filtrable y formulario para publicar un inmueble.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "inmobiliaria-360",
        "categoria": "Inmobiliario y Bienes Raíces",
        "categoria_slug": "inmobiliario-bienes-raices",
        "imagen": "core/img/portafolio/inmobiliaria-360.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Inmobiliaria 360",
        "resumen": "Sitio corporativo para una inmobiliaria con varias líneas de negocio: compraventa, arriendos, administración, proyectos e inversión, con fichas residenciales y comerciales.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        # Proyecto propio (no es un mockup): backend Django REST + frontend React
        # con base de datos real. "caso_estudio" → se sirve con su propia página
        # (portafolio_caso) con galería de capturas en vez del .html autocontenido
        # de los demás, porque todavía no está publicado en un dominio propio.
        "slug": "rumbo-colombia-agencia-viajes",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/rumbo-colombia-agencia-viajes.webp",
        "imagen_w": 906,
        "imagen_h": 487,
        "nombre": "Rumbo Colombia — Plataforma de Agencia de Viajes",
        "resumen": "Plataforma propia para una agencia de viajes: sitio público con destinos y paquetes, y panel administrativo para gestionar todo el contenido en tiempo real.",
        "stack": ["Django REST Framework", "React", "Redux Toolkit", "MUI", "MySQL"],
        "caso_estudio": True,
        "nota_caso": (
            "Proyecto propio con backend y base de datos reales: estas capturas son de la "
            "versión actual, corriendo en un entorno local. Todavía no está publicado en un "
            "dominio propio; en cuanto esté en línea, esta ficha enlazará directo al sitio."
        ),
        "galeria": [
            {"imagen": "core/img/portafolio/rumbo-colombia-agencia-viajes.webp", "titulo": "Sitio público — Inicio"},
            {"imagen": "core/img/portafolio/rumbo-colombia-destinos.webp", "titulo": "Sitio público — Destinos"},
            {"imagen": "core/img/portafolio/rumbo-colombia-panel-admin.webp", "titulo": "Panel administrativo — Inicio de sesión"},
        ],
    },
    {
        "slug": "vitalia-bienestar",
        "categoria": "Comercio y Consumo",
        "categoria_slug": "comercio-consumo",
        "imagen": "core/img/portafolio/vitalia-bienestar.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "VITALIA — Bienestar que se Siente",
        "resumen": "Tienda en línea de bienestar, nutrición y cuidado personal: catálogo filtrable, fichas de producto con comparador antes/después, carrito persistente y checkout de demostración.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "villa-jardin-fincas-eventos",
        "categoria": "Eventos y Celebraciones",
        "categoria_slug": "eventos-celebraciones",
        "imagen": "core/img/portafolio/villa-jardin-fincas-eventos.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Villa Jardín — Finca para Bodas y Celebraciones",
        "resumen": "Landing editorial para una finca de bodas y celebraciones en jardín, con galería de espacios y contacto directo por llamada o WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "finca-la-cruz-eventos",
        "categoria": "Eventos y Celebraciones",
        "categoria_slug": "eventos-celebraciones",
        "imagen": "core/img/portafolio/finca-la-cruz-eventos.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Finca La Cruz — Espacio Campestre para Eventos",
        "resumen": "Landing page para un espacio campestre social y empresarial, con modalidades de evento y formulario que arma el mensaje de cotización por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "alquieventos-mobiliario",
        "categoria": "Eventos y Celebraciones",
        "categoria_slug": "eventos-celebraciones",
        "imagen": "core/img/portafolio/alquieventos-mobiliario.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Alquieventos — Alquiler de Carpas y Mobiliario",
        "resumen": "Catálogo comercial de alquiler de carpas, mesas, sillas, tarimas y mobiliario para eventos, con selección de cantidades y solicitud por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "renueva-hogar-lavado-muebles",
        "categoria": "Hogar y Servicios",
        "categoria_slug": "hogar-servicios",
        "imagen": "core/img/portafolio/renueva-hogar-lavado-muebles.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Renueva Hogar — Lavado de Muebles y Tapicería",
        "resumen": "Landing page para lavado de sofás, salas, poltronas y sillas tapizadas, con muestrario interactivo y comparador antes/después.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "descanso-fresco-lavado-colchones",
        "categoria": "Hogar y Servicios",
        "categoria_slug": "hogar-servicios",
        "imagen": "core/img/portafolio/descanso-fresco-lavado-colchones.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Descanso Fresco — Limpieza de Colchones",
        "resumen": "Landing page para limpieza de colchones, cabeceros y almohadones, con selector de tamaño a escala que arma el mensaje de cotización.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "hogar-claro-limpieza",
        "categoria": "Hogar y Servicios",
        "categoria_slug": "hogar-servicios",
        "imagen": "core/img/portafolio/hogar-claro-limpieza.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Hogar Claro — Aseo y Limpieza General",
        "resumen": "Landing page para aseo general, limpieza profunda, cocinas, baños y oficinas pequeñas, con plano interactivo de lo que incluye cada servicio.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "ruta-cargo-transporte",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/ruta-cargo-transporte.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Ruta Cargo — Transporte de Carga",
        "resumen": "Landing page para transporte de carga terrestre dirigida a distribuidoras y comercios con despachos frecuentes, con cobertura por municipio y cotización por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "mudanza-pro-acarreos",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/mudanza-pro-acarreos.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Mudanza Pro — Mudanzas y Acarreos",
        "resumen": "Landing page para mudanzas de familias, oficinas y comercios, con cotizador y galería de servicios de embalaje y descargue.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "carga-segura-360",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/carga-segura-360.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Carga Segura 360 — Transporte en Furgón Cerrado",
        "resumen": "Landing page para transporte de mercancía en furgón cerrado, con protocolo de buenas prácticas interactivo y cotización por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "cticol",
        "categoria": "Transporte y Movilidad",
        "categoria_slug": "transporte-movilidad",
        "imagen": "core/img/portafolio/cticol.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "CTICOL — Transporte de Carga",
        "resumen": "Sitio corporativo para transporte de carga general, pesada y sobredimensionada, con misión y visión, servicios, proyectos, cobertura por ciudad, rastreo de envíos y cotización por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "Swiper", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "cabana-tres-marias",
        "categoria": "Turismo y Alojamiento",
        "categoria_slug": "turismo-alojamiento",
        "imagen": "core/img/portafolio/cabana-tres-marias.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Cabaña Las Tres Marías",
        "resumen": "Sitio para un alojamiento rural en Berlín, corregimiento de Tona (Santander), con galería filtrable y formulario de reserva que arma el mensaje de WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "fabian-blanco-abogado",
        "categoria": "Abogados",
        "categoria_slug": "abogados",
        "imagen": "core/img/portafolio/fabian-blanco-abogado.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Fabián Blanco — Abogado Independiente",
        "resumen": "Landing page de perfil profesional para un abogado independiente, con ficha de datos, áreas de práctica y monograma propio.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "blanco-asociados-firma-juridica",
        "categoria": "Abogados",
        "categoria_slug": "abogados",
        "imagen": "core/img/portafolio/blanco-asociados-firma-juridica.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Blanco & Asociados — Consultoría Jurídica Empresarial",
        "resumen": "Landing page para una firma de consultoría jurídica empresarial, con directorio de servicios por pestañas y línea de tiempo del proceso.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "tu-derecho-servicios-juridicos",
        "categoria": "Abogados",
        "categoria_slug": "abogados",
        "imagen": "core/img/portafolio/tu-derecho-servicios-juridicos.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Tu Derecho, Nuestra Orientación",
        "resumen": "Landing page para servicios jurídicos en asuntos de familia, laborales y civiles, con tarjetas de situación y preguntas frecuentes por área.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "neuroavanzar-neurodesarrollo",
        "categoria": "Psicología",
        "categoria_slug": "psicologia",
        "imagen": "core/img/portafolio/neuroavanzar-neurodesarrollo.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Neuroavanzar — Neurodesarrollo Infantil",
        "resumen": "Landing page para un centro de neurodesarrollo infantil en Bucaramanga, con especialidades presentadas como índice editorial.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "aprehender-centro-terapeutico",
        "categoria": "Psicología",
        "categoria_slug": "psicologia",
        "imagen": "core/img/portafolio/aprehender-centro-terapeutico.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Aprehender Centro Terapéutico",
        "resumen": "Landing page para un centro terapéutico infantil en Floridablanca, con proceso por pestañas y galería de servicios.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "integra-neurorehabilitacion",
        "categoria": "Psicología",
        "categoria_slug": "psicologia",
        "imagen": "core/img/portafolio/integra-neurorehabilitacion.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Integra Neurorehabilitación",
        "resumen": "Landing page para un centro de neurorehabilitación en Santander, con servicios presentados como ficha técnica y diagrama del proceso.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "rasante-alquiler-maquinaria",
        "categoria": "Alquiler de Maquinaria",
        "categoria_slug": "alquiler-maquinaria",
        "imagen": "core/img/portafolio/rasante-alquiler-maquinaria.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Rasante — Alquiler de Maquinaria y Equipos",
        "resumen": "Sitio corporativo para alquiler de maquinaria pesada, vehículos de carga y equipos para obra, con catálogo filtrable por tipo de equipo y cotización por WhatsApp.",
        "stack": ["HTML5", "CSS3", "Bootstrap 5", "GSAP", "JavaScript"],
        "sitio_estatico": True,
    },
    {
        "slug": "humo-pan",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/humo-pan.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Humo & Pan — Menú Digital",
        "resumen": "Carta digital tipo revista para una hamburguesería, con efecto de pasar página, pedido por WhatsApp y descarga en PDF.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/humo-pan/dist/menu.pdf",
        "sitio_web": "core/portafolio_sitios/humo-pan/sitio.html",
    },
    {
        "slug": "mesa-dorada",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/mesa-dorada.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Mesa Dorada — Carta Digital",
        "resumen": "Carta digital tipo revista para un bistró, con diseño editorial por categorías y pedido directo por WhatsApp.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/mesa-dorada/dist/menu.pdf",
        "sitio_web": "core/portafolio_sitios/mesa-dorada/sitio.html",
    },
    {
        "slug": "fogon-naranja",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/fogon-naranja.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Fogón Naranja — Menú Digital",
        "resumen": "Carta digital tipo revista para un restaurante de parrilla y cocina internacional, con índice por categoría y código QR.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/fogon-naranja/dist/menu.pdf",
    },
    {
        "slug": "casona-del-sabor",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/casona-del-sabor.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "La Casona del Sabor — Catálogo Digital",
        "resumen": "Catálogo digital tipo revista para un restaurante de cocina tradicional colombiana, con pedido por WhatsApp y exportable en PDF para imprenta o para compartir.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/casona-del-sabor/dist/catalogo.pdf",
        "sitio_web": "core/portafolio_sitios/casona-del-sabor/tienda.html",
    },
    {
        "slug": "maquiandes-alquiler-maquinaria",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/maquiandes-alquiler-maquinaria.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "MaquiAndes — Catálogo de Maquinaria",
        "resumen": "Catálogo digital tipo revista para una empresa de alquiler de maquinaria pesada, con fichas técnicas, tarifas por hora/día/mes y cotización por WhatsApp.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/maquiandes-alquiler-maquinaria/dist/catalogo.pdf",
        "sitio_web": "core/portafolio_sitios/maquiandes-alquiler-maquinaria/sitio.html",
    },
    {
        "slug": "pidelibre-kids-vehiculos",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/pidelibre-kids-vehiculos.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Pidelibre Kids — Revista de Vehículos Infantiles",
        "resumen": "Revista digital y tienda en línea para una distribuidora de vehículos infantiles, con ficha técnica por producto y cotización por WhatsApp.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/pidelibre-kids-vehiculos/dist/catalogo.pdf",
        "sitio_web": "core/portafolio_sitios/pidelibre-kids-vehiculos/sitio.html",
    },
    {
        "slug": "revista-digitar-boutique",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/revista-digitar-boutique.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Revista Digitar — Boutique",
        "resumen": "Catálogo digital tipo revista y tienda en línea para una boutique, con fichas de producto, modo de uso y pedido por WhatsApp.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/revista-digitar-boutique/dist/catalogo.pdf",
        "sitio_web": "core/portafolio_sitios/revista-digitar-boutique/tienda.html",
    },
    {
        "slug": "oxi-smart-ingenieria",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/oxi-smart-ingenieria.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "Oxi Smart Ingeniería — Catálogo de Equipos",
        "resumen": "Catálogo digital tipo revista y sitio corporativo para una empresa de ingeniería acuícola, con fichas técnicas por equipo y cotización por WhatsApp.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/oxi-smart-ingenieria/dist/catalogo.pdf",
        "sitio_web": "core/portafolio_sitios/oxi-smart-ingenieria/sitio/index.html",
    },
    {
        "slug": "vitalia-skincare-catalogo",
        "categoria": "Catálogos y Menús Digitales",
        "categoria_slug": "catalogos-menus-digitales",
        "imagen": "core/img/portafolio/vitalia-skincare-catalogo.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "nombre": "VITALIA — Catálogo de Skincare",
        "resumen": "Catálogo digital tipo revista para una tienda de skincare, con ficha de producto, comparador antes/después y pedido por WhatsApp.",
        "sitio_estatico": True,
        "pdf": "core/portafolio_sitios/vitalia-skincare-catalogo/dist/catalogo.pdf",
        "sitio_web": "core/portafolio_sitios/vitalia-skincare-catalogo/sitio/index.html",
    },
]

PLANES = [
    {
        "slug": "landing-pages",
        "titulo": "Landing pages",
        "descripcion": "Para captar clientes y promocionar servicios, productos o campañas.",
        "cta": "Crear mi landing page",
        "imagen": "core/img/servicios/landing-pages.webp",
        "imagen_w": 680,
        "imagen_h": 680,
        "problema": (
            "Necesitas una página enfocada en un solo objetivo —vender un producto, captar "
            "contactos de una campaña o promocionar un servicio puntual— sin la distracción de "
            "un sitio completo con varias secciones."
        ),
        "para_quien": (
            "Para negocios que lanzan una campaña, un producto específico o una promoción y "
            "necesitan convertir visitas en contactos lo más rápido posible."
        ),
        "funcionalidades": [
            "Página de una sola sección, enfocada en conversión",
            "Formulario de contacto y enlace directo a WhatsApp",
            "Diseño adaptable a celular, tablet y computador",
            "Optimización básica para buscadores",
            "Certificado de seguridad SSL",
            "Integración con Google Analytics",
        ],
        "que_necesito": [
            "Textos e imágenes del producto o servicio a promocionar (o los armamos juntos)",
            "Identidad visual: logo y colores, si ya los tienes",
            "Claridad sobre el objetivo de la página: vender, agendar citas, captar contactos, etc.",
        ],
        "factores_costo": [
            "Número de secciones dentro de la página (hero, beneficios, testimonios, FAQ, etc.)",
            "Si el formulario debe conectarse a un sistema externo o solo a WhatsApp/correo",
            "Diseño desde cero frente a adaptación de una plantilla",
        ],
        "faq": [
            {
                "pregunta": "¿En cuánto tiempo puedo tener mi landing page lista?",
                "respuesta": "Normalmente entre 3 y 7 días hábiles, dependiendo de qué tan definido tengas el contenido.",
            },
            {
                "pregunta": "¿Puedo usarla para varias campañas distintas?",
                "respuesta": "Lo ideal es una landing por campaña u oferta, así cada una mantiene un mensaje enfocado. Se pueden crear nuevas reutilizando el mismo diseño base.",
            },
            {
                "pregunta": "¿Incluye dominio y alojamiento?",
                "respuesta": "No vienen incluidos, pero te oriento en la elección y configuración, o me encargo de todo el proceso si lo prefieres.",
            },
        ],
    },
    {
        "slug": "paginas-web-corporativas",
        "titulo": "Páginas web corporativas",
        "descripcion": "Para presentar la empresa, sus servicios y su propuesta de valor.",
        "cta": "Crear mi página web",
        "imagen": "core/img/servicios/paginas-corporativas.webp",
        "imagen_w": 900,
        "imagen_h": 900,
        "problema": (
            "Tu negocio no tiene una presencia digital que refleje lo que realmente ofrece: te "
            "buscan en Google y no encuentran nada propio, solo redes sociales."
        ),
        "para_quien": (
            "Para empresas que necesitan presentar su marca, sus servicios y su trayectoria de "
            "forma profesional, con varias secciones independientes (inicio, servicios, "
            "nosotros, contacto)."
        ),
        "funcionalidades": [
            "Sitio de varias secciones independientes (inicio, servicios, nosotros, contacto)",
            "Catálogo de servicios o productos con fichas detalladas",
            "Galería de proyectos o trabajos realizados",
            "Formulario de contacto y enlace directo a WhatsApp",
            "Optimización básica para buscadores",
            "Diseño adaptable a celular, tablet y computador",
        ],
        "que_necesito": [
            "Información de la empresa: historia, servicios, equipo, si aplica",
            "Fotos o material gráfico propio (o te oriento en cómo conseguirlo)",
            "Identidad visual: logo y colores",
        ],
        "factores_costo": [
            "Número de secciones y páginas independientes",
            "Cantidad de servicios o productos a presentar con ficha propia",
            "Si necesita contenido en más de un idioma",
        ],
        "faq": [
            {
                "pregunta": "¿Cuántas páginas incluye?",
                "respuesta": "Depende del alcance que definamos: desde un sitio de una sola página con varias secciones, hasta uno con páginas independientes por servicio.",
            },
            {
                "pregunta": "¿Puedo actualizar el contenido yo mismo después?",
                "respuesta": "Podemos conversar si necesitas un panel para editar textos e imágenes, o si prefieres que yo haga los cambios cuando los necesites.",
            },
            {
                "pregunta": "¿Aparecerá mi negocio en Google?",
                "respuesta": "Se entrega con optimización técnica básica (SEO on-page). Posicionar en los primeros resultados es un trabajo continuo que se cotiza aparte si lo necesitas.",
            },
        ],
    },
    {
        "slug": "tiendas-online",
        "titulo": "Tiendas e-commerce",
        "descripcion": "Para vender productos, administrar pedidos y recibir pagos en línea.",
        "cta": "Crear mi tienda online",
        "imagen": "core/img/servicios/tiendas-ecommerce.webp",
        "imagen_w": 900,
        "imagen_h": 900,
        "problema": (
            "Vendes por redes sociales o WhatsApp y cada vez es más difícil controlar "
            "inventario, pedidos y pagos a medida que creces."
        ),
        "para_quien": (
            "Para negocios que quieren vender en línea con catálogo, carrito de compras y "
            "pagos, sin depender solo de mensajes directos."
        ),
        "funcionalidades": [
            "Catálogo de productos con categorías y buscador",
            "Carrito de compras y pasarela de pagos",
            "Control de inventario y pedidos",
            "Diseño adaptable a celular, tablet y computador",
            "Certificado de seguridad SSL",
        ],
        "que_necesito": [
            "Listado de productos con fotos, precios y variantes (talla, color, etc.)",
            "La pasarela de pagos que quieres usar, o te oriento en cuál elegir",
            "Política de envíos y devoluciones, si ya la tienes definida",
        ],
        "factores_costo": [
            "Número de productos y variantes a cargar",
            "Pasarelas de pago a integrar",
            "Si necesita sincronización con un sistema de inventario o facturación existente",
        ],
        "faq": [
            {
                "pregunta": "¿Qué pasarelas de pago puedo usar?",
                "respuesta": "Las que ya operan en Colombia (Wompi, PayU, Mercado Pago, entre otras). Evaluamos juntos cuál conviene según tu operación.",
            },
            {
                "pregunta": "¿Quién carga los productos al catálogo?",
                "respuesta": "Hago la carga inicial con la información que me compartas. Después puedes administrar el catálogo tú mismo o pedirme que lo haga.",
            },
            {
                "pregunta": "¿Se integra con facturación electrónica?",
                "respuesta": "Se puede integrar, pero no viene incluido por defecto: se evalúa según el sistema de facturación que ya uses o quieras usar.",
            },
        ],
    },
    {
        "slug": "software-a-la-medida",
        "titulo": "Software a la medida",
        "descripcion": "Para digitalizar operaciones y desarrollar sistemas adaptados a cada empresa.",
        "cta": "Desarrollar mi software",
        "imagen": "core/img/servicios/software-medida.webp",
        "imagen_w": 900,
        "imagen_h": 675,
        "problema": (
            "Tu operación depende de hojas de cálculo, cuadernos o sistemas genéricos que no se "
            "ajustan a cómo realmente trabajas, y eso te hace perder tiempo y cometer errores."
        ),
        "para_quien": (
            "Para organizaciones que necesitan un sistema propio que resuelva un proceso "
            "específico: inventario, citas, facturación interna, gestión de clientes, reportes, "
            "entre otros."
        ),
        "funcionalidades": [
            "Levantamiento de requerimientos y análisis de procesos",
            "Desarrollo a la medida en web",
            "Integración con los sistemas que ya utilizas",
            "Gestión de usuarios, roles y permisos",
            "Documentación técnica y capacitación al equipo",
        ],
        "que_necesito": [
            "Una descripción de cómo funciona hoy el proceso que quieres digitalizar",
            "Acceso o información de los sistemas existentes que deba integrar",
            "Disponibilidad para dos o tres reuniones cortas de validación durante el desarrollo",
        ],
        "factores_costo": [
            "Número de módulos y procesos a digitalizar",
            "Complejidad de las integraciones con sistemas existentes",
            "Cantidad de usuarios, roles y permisos distintos",
        ],
        "faq": [
            {
                "pregunta": "¿Cómo empieza el proceso?",
                "respuesta": "Con una conversación donde entiendo tu operación actual y qué problema específico quieres resolver, antes de proponer cualquier solución.",
            },
            {
                "pregunta": "¿Qué pasa si mi negocio crece y necesito más funciones?",
                "respuesta": "El sistema se construye por módulos, así que se le pueden agregar funcionalidades nuevas más adelante sin rehacer lo existente.",
            },
            {
                "pregunta": "¿Me entregan el código?",
                "respuesta": "Sí, al finalizar recibes el código fuente, los accesos y la documentación técnica necesaria para operarlo.",
            },
        ],
    },
    {
        "slug": "agentes-ia-automatizacion",
        "titulo": "Agentes de IA y automatización",
        "descripcion": "Para automatizar tareas, conectar herramientas y trabajar con información.",
        "cta": "Automatizar mi negocio",
        "imagen": "core/img/servicios/agentes-ia.webp",
        "imagen_w": 900,
        "imagen_h": 900,
        "problema": (
            "Tu equipo pierde horas en tareas repetitivas —responder las mismas preguntas, "
            "copiar datos entre sistemas, revisar documentos— que podrían resolverse solas."
        ),
        "para_quien": (
            "Para empresas que quieren automatizar tareas repetitivas, conectar sus "
            "herramientas entre sí o dar respuesta inmediata a sus clientes con un agente "
            "conectado a su operación real."
        ),
        "funcionalidades": [
            "Chatbots y agentes conectados a tu operación (WhatsApp, web, correo)",
            "Automatización de procesos y flujos de trabajo entre herramientas",
            "Procesamiento y extracción de datos de documentos",
            "Integración con los sistemas que ya utilizas",
            "Documentación técnica y capacitación al equipo",
        ],
        "que_necesito": [
            "Una descripción clara de la tarea o conversación que quieres automatizar",
            "Acceso a las herramientas o sistemas que el agente debe consultar o actualizar",
            "Ejemplos reales de casos: preguntas frecuentes, documentos tipo, flujos actuales",
        ],
        "factores_costo": [
            "Cantidad de sistemas y herramientas a conectar",
            "Complejidad de las tareas que el agente debe resolver por sí solo",
            "Volumen de conversaciones o documentos a procesar",
        ],
        "faq": [
            {
                "pregunta": "¿El agente reemplaza a mi equipo?",
                "respuesta": "No. Se encarga de tareas repetitivas y de primer nivel, y deriva a una persona los casos que realmente lo necesitan.",
            },
            {
                "pregunta": "¿Funciona con WhatsApp?",
                "respuesta": "Sí, se puede conectar a WhatsApp Business, a tu sitio web o a ambos, según lo que necesites.",
            },
            {
                "pregunta": "¿Qué pasa si el agente no sabe responder algo?",
                "respuesta": "Se define un comportamiento claro para esos casos: deriva la conversación a una persona o pide la información que le falta, nunca inventa una respuesta.",
            },
        ],
    },
    {
        "slug": "desarrollo-apis",
        "titulo": "Desarrollo e integración de APIs",
        "descripcion": "Para conectar aplicaciones, pasarelas de pago y servicios externos.",
        "cta": "Conectar mis sistemas",
        "imagen": "core/img/servicios/apis.webp",
        "imagen_w": 900,
        "imagen_h": 600,
        "problema": (
            "Tus sistemas no se hablan entre sí: cargas los mismos datos en varias plataformas "
            "a mano, o necesitas conectar tu sitio con una pasarela de pagos, un CRM o un "
            "sistema de facturación."
        ),
        "para_quien": (
            "Para empresas que ya tienen sistemas en funcionamiento y necesitan que se "
            "comuniquen entre sí, o que quieren conectar su plataforma con servicios externos."
        ),
        "funcionalidades": [
            "Conexión con pasarelas de pago, CRMs y facturación electrónica",
            "Desarrollo de APIs propias para que otros sistemas consuman tu información",
            "Webhooks y sincronización de datos en tiempo real",
            "Documentación técnica de la integración",
        ],
        "que_necesito": [
            "Acceso o credenciales de los sistemas a integrar (o a quien los administre)",
            "Documentación de las APIs externas, si ya la tienes",
            "Claridad sobre qué datos deben viajar entre cada sistema y con qué frecuencia",
        ],
        "factores_costo": [
            "Número de sistemas a integrar",
            "Si las APIs externas ya existen o hay que construir alguna desde cero",
            "Volumen y frecuencia de los datos que se sincronizan",
        ],
        "faq": [
            {
                "pregunta": "¿Pueden integrar cualquier sistema?",
                "respuesta": "La mayoría de sistemas modernos exponen una API. Si el que usas no tiene una, evaluamos alternativas, como exportación e importación automatizada.",
            },
            {
                "pregunta": "¿Qué pasa si una de las plataformas cambia su API?",
                "respuesta": "Es un riesgo propio de depender de terceros. Si ocurre, se ajusta la integración; las condiciones de ese soporte se acuerdan por escrito.",
            },
            {
                "pregunta": "¿Necesito conocimientos técnicos para pedir esto?",
                "respuesta": "No. Cuéntame qué sistemas usas y qué te gustaría que hicieran juntos, y yo evalúo la mejor forma de conectarlos.",
            },
        ],
    },
    {
        "slug": "catalogo-digital",
        "titulo": "Catálogo Digital",
        "descripcion": "Para mostrar tu carta o catálogo de productos como una revista interactiva.",
        "cta": "Crear mi catálogo digital",
        "imagen": "core/img/portafolio/mesa-dorada.webp",
        "imagen_w": 1200,
        "imagen_h": 750,
        "problema": (
            "Tu carta o catálogo de productos está solo en PDF plano o en fotos sueltas de "
            "WhatsApp: es difícil de hojear, no luce profesional y no deja pedir directo desde ahí."
        ),
        "para_quien": (
            "Para restaurantes, tiendas y negocios con catálogo de productos que quieren "
            "mostrarlo como una revista interactiva, en vez de un PDF plano o fotos sueltas."
        ),
        "funcionalidades": [
            "Catálogo tipo revista, con efecto de pasar página",
            "Funciona en celular y computador, sin instalar nada",
            "Botón de pedido por WhatsApp en cada producto",
            "Descarga en PDF para imprimir o compartir",
            "Código QR para catálogos impresos o en punto de venta",
            "Índice y categorías para encontrar productos rápido",
        ],
        "que_necesito": [
            "Listado de productos con nombre, descripción y precio",
            "Fotos de los productos (o te oriento en cómo conseguirlas)",
            "Identidad visual: logo y colores, si ya los tienes",
        ],
        "factores_costo": [
            "Número de productos y categorías a incluir",
            "Si necesita quedar embebido en un sitio web propio o solo como catálogo independiente",
            "Diseño desde cero frente a adaptación de una plantilla existente",
        ],
        "faq": [
            {
                "pregunta": "¿Reemplaza mi carta o catálogo en PDF?",
                "respuesta": "Sí: se entrega también en PDF para imprimir o enviar, además de la versión tipo revista para compartir por enlace.",
            },
            {
                "pregunta": "¿Puedo actualizar precios y productos después?",
                "respuesta": "Sí. El catálogo se arma desde un solo archivo de datos, así que actualizar precios o agregar productos no implica rehacer el diseño.",
            },
            {
                "pregunta": "¿Se puede integrar a mi página web?",
                "respuesta": "Sí, se puede embeber dentro de tu sitio web o entregarse como una página independiente con su propio enlace.",
            },
        ],
        "combo": {
            "titulo": "Combo: Catálogo Digital + Sitio Web",
            "descripcion": (
                "El catálogo digital también se ofrece como parte de un paquete combo para "
                "negocios que además necesitan presencia web completa, como los ejemplos de "
                "restaurantes del portafolio."
            ),
            "incluye": [
                "Catálogo digital tipo revista, con efecto de pasar página",
                "Descarga en PDF del catálogo, para imprimir o compartir",
                "Página principal del sitio (inicio, servicios, nosotros, contacto)",
                "Página propia del negocio con el catálogo incrustado y pedido por WhatsApp",
            ],
        },
    },
]

FAQ = [
    {
        "pregunta": "¿Cuánto cuesta desarrollar una página web?",
        "respuesta": (
            "El precio depende del tipo de sitio, las funcionalidades, el contenido, las "
            "integraciones y el alcance. Después de conocer tus necesidades, te presento una "
            "propuesta con el valor y los entregables definidos."
        ),
    },
    {
        "pregunta": "¿Cuánto tiempo tarda un proyecto?",
        "respuesta": (
            "Depende del alcance: una landing page puede estar lista en una a dos semanas, "
            "mientras un sistema de gestión o un agente de IA conectado a varias plataformas "
            "toma más tiempo. El cronograma queda definido por escrito en la propuesta."
        ),
    },
    {
        "pregunta": "¿Puedo solicitar cambios durante el desarrollo?",
        "respuesta": (
            "Sí. Revisamos los avances juntos durante todo el proceso y ajusto lo que sea "
            "necesario dentro del alcance acordado. Cambios que amplíen ese alcance se cotizan "
            "aparte."
        ),
    },
    {
        "pregunta": "¿El dominio y el alojamiento están incluidos?",
        "respuesta": (
            "No vienen incluidos en el desarrollo, pero te oriento en la elección y "
            "configuración del dominio y el alojamiento, o me encargo de todo el proceso si lo "
            "prefieres."
        ),
    },
    {
        "pregunta": "¿Mi página funcionará en celulares?",
        "respuesta": "Sí, todo lo que desarrollo es responsivo: se adapta a celular, tablet y computador desde el diseño.",
    },
    {
        "pregunta": "¿Ofreces mantenimiento y soporte?",
        "respuesta": (
            "Sí, quedo disponible después de la entrega para soporte, ajustes y mejoras. Las "
            "condiciones de cobertura se acuerdan por escrito junto con la propuesta."
        ),
    },
    {
        "pregunta": "¿Puedo solicitar una funcionalidad que no aparece en la lista?",
        "respuesta": (
            "Sí. Cada proyecto se cotiza según lo que realmente necesitas, así que cuéntame qué "
            "función buscas y evaluamos cómo incluirla en el alcance."
        ),
    },
    {
        "pregunta": "¿Cómo se realizan los pagos?",
        "respuesta": (
            "Normalmente con un anticipo para iniciar el desarrollo y el saldo contra entrega. "
            "Para proyectos más largos se puede acordar un pago por etapas, siempre definido "
            "por escrito antes de empezar."
        ),
    },
]

TESTIMONIOS = [
    {
        "texto": "Llevábamos años con el inventario en cuadernos. El sistema que nos hicieron nos ordenó la bodega en un mes y ahora sé exactamente qué tengo.",
        "avatar": "M",
        "nombre": "María Fernanda Vera",
        "cargo": "Gerente General · Distribuidora Andina",
    },
    {
        "texto": "Lo que más valoro es que me explicaron todo sin tecnicismos y cumplieron la fecha. La página ya me trajo clientes que llegaron buscando en Google.",
        "avatar": "C",
        "nombre": "Carlos Zambrano",
        "cargo": "Propietario · Taller Industrial Zambrano",
    },
    {
        "texto": "El acompañamiento después de la entrega fue lo que marcó la diferencia. Cada vez que hemos necesitado un ajuste, responden el mismo día.",
        "avatar": "A",
        "nombre": "Andrea Loor",
        "cargo": "Coordinadora Administrativa · Grupo Comercial del Litoral",
    },
    {
        "texto": "La app para controlar los despachos nos quitó horas de papeleo cada día. Los turnos cuadran solos y el cierre de caja dejó de ser un dolor de cabeza.",
        "avatar": "R",
        "nombre": "Ricardo Cedeño",
        "cargo": "Administrador · Estación Norte",
    },
    {
        "texto": "Vendía solo por WhatsApp y me perdía pedidos. Con la tienda en línea ahora los clientes compran de madrugada y yo despacho en la mañana.",
        "avatar": "G",
        "nombre": "Gabriela Mendoza",
        "cargo": "Dueña · Boutique Aurora",
    },
    {
        "texto": "Nos hicieron el sistema de avance de obra a la medida, no una plantilla. Se nota que primero entendieron cómo trabajamos y después programaron.",
        "avatar": "L",
        "nombre": "Luis Alberto Párraga",
        "cargo": "Jefe de Operaciones · Constructora Manabí",
    },
    {
        "texto": "Pedí cambios a mitad del proyecto y en vez de cobrarme aparte me explicaron qué convenía y qué no. Terminamos con algo mejor de lo que yo había pedido.",
        "avatar": "P",
        "nombre": "Patricia Solórzano",
        "cargo": "Contadora · Agroservicios del Valle",
    },
    {
        "texto": "Tres presupuestos pedí. Ellos fueron los únicos que me dieron el precio cerrado por escrito desde el principio, y ese fue exactamente el que pagué.",
        "avatar": "J",
        "nombre": "Jorge Intriago",
        "cargo": "Gerente · Ferretería El Constructor",
    },
]

CLIENTES = [
    {"nombre": "Distribuidora Andina", "sector": "Comercio"},
    {"nombre": "Taller Industrial Zambrano", "sector": "Metalmecánica"},
    {"nombre": "Grupo Comercial del Litoral", "sector": "Retail"},
    {"nombre": "Estación Norte", "sector": "Combustibles"},
    {"nombre": "Constructora Manabí", "sector": "Construcción"},
    {"nombre": "Agroservicios del Valle", "sector": "Agroindustria"},
]

SERVICIOS_INTERES = [
    "Desarrollo Web",
    "Software a tu Medida",
    "AI Automatización",
    "Integración con APIs",
    "E-commerce",
    "Catálogo Digital",
]

PRESUPUESTOS = [
    "Aún no lo he definido",
    "Menos de $1 millón COP",
    "$1 a $3 millones COP",
    "$3 a $6 millones COP",
    "Más de $6 millones COP",
]

WHATSAPP_NUMERO = "573506240534"
WHATSAPP_TEXTO = "Hola+sruedadev.com%2C+quiero+informaci%C3%B3n+sobre+sus+servicios+de+desarrollo."
