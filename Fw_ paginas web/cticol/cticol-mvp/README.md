# CTICOL · Seguimiento de carga (MVP de demostración)

Prototipo funcional de una plataforma de seguimiento de carga para la
**Compañía Transportadora e Inversiones de Colombia S.A.S. (CTICOL)**.
Su propósito es comercial: mostrar cómo un cliente consulta su envío con el número
de remesa y cómo el equipo de despachos lo actualiza.

> Todos los datos (clientes, conductores, placas, novedades) son **ficticios**.

## Integración con el sitio cticol2 (2026-11-28)

El portal público ya no se abre aparte: está dentro de **`../rastreo.html`** (generado por `../tools/build.py` en modo
revisión con `rastreo.demo: true`), con el header, el logo real y la línea amarilla continua del sitio.
`index.html` solo redirige ahí (conserva `?remesa=`). El panel sigue siendo `admin.html`, ahora con el logo real
(`../assets/img/logo/`) y enlaces a `../rastreo.html`. Los estilos del portal dentro del sitio salen de
`css/portal.css`, **generado** desde `css/styles.css` con `python3 ../tools/portal_css.py`: si cambia `styles.css`,
vuelva a generarlo. Abra `../rastreo.html` para la presentación (o `cd .. && python3 -m http.server 8080`).

## Cómo ejecutarlo (MVP independiente, histórico)

1. Descomprime o copia la carpeta `cticol-mvp/`.
2. Abre `index.html` con doble clic en Chrome, Edge o Firefox.
3. Se necesita conexión a internet para cargar Bootstrap, las fuentes, los íconos y el mapa (CDN).

Opcional, con un servidor local (recomendado para presentaciones):

```bash
cd cticol-mvp
python3 -m http.server 8080
# abrir http://localhost:8080
```

## Estructura

```
cticol-mvp/
├── index.html        Redirige al portal integrado (../rastreo.html)
├── admin.html        Panel administrativo (Módulo B)
├── css/styles.css    Identidad visual, portal y estilos compartidos
├── css/portal.css    GENERADO: estilos del portal limitados a .trk para ../rastreo.html
├── css/admin.css     Estilos propios del panel
├── js/data.js        Datos de demostración, estados, ciudades y catálogos
├── js/storage.js     Única capa de acceso a LocalStorage + formato de fechas
├── js/simulacion.js  Ubicación SIMULADA de los vehículos (reloj y cálculo de posición)
├── js/mapa.js        Mapa compartido: pines, ruta, camión y vista de flota
├── js/reportes.js    Indicadores: cálculos, gráficos, hoja de vida, CSV e impresión
├── js/tracking.js    Lógica del portal público
├── js/admin.js       Lógica del panel administrativo
├── js/fleet-calc.js  FleetCare: cálculos puros (vencimientos, rendimiento, costos, km, línea de tiempo)
├── js/fleet-data.js  FleetCare: catálogos y datos de DEMOSTRACIÓN del expediente
├── js/fleet-store.js FleetCare: capa de datos (LocalStorage + IndexedDB para adjuntos), reemplazable por API
├── js/fleet-ui.js    FleetCare: formulario, tabla, gráficos y modales reutilizables
├── js/fleetcare.js   FleetCare: tablero de la flota y expediente de cada vehículo
├── css/fleetcare.css FleetCare: estilos del expediente
├── img/              Fotografía del portal
├── tests/            Pruebas automáticas (node --test tests/)
└── README.md
```

Tecnologías: HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, JavaScript Vanilla,
LocalStorage y Leaflet + OpenStreetMap (solo para el mapa referencial).
No hay backend ni frameworks.

## Funcionalidades

### Portal público (`index.html`)
- Consulta por número de remesa o manifiesto. Acepta variaciones (`cti 2026 125` → `CTI-2026-00125`).
- Accesos rápidos a las remesas de prueba.
- Tarjeta con forma de remesa: número, estado, origen, destino, tipo de carga, fechas y última actualización.
- Línea de tiempo vertical con forma de carretera: lo recorrido se ve pavimentado, el estado actual resaltado y lo pendiente en gris.
- Confirmación de entrega y alerta visible cuando hay una novedad.
- Vehículo asignado (placa, tipo, conductor) y lista de novedades.
- **Ubicación en el mapa**: pin verde de origen, pin rojo de destino, ruta azul (más oscura en el tramo recorrido) y el camión en su ubicación simulada. Junto al mapa se muestran el avance (%), los kilómetros, la velocidad y el último reporte. Se actualiza cada 5 segundos.
- Mensaje amigable cuando la remesa no existe.
- Enlace directo: `index.html?remesa=CTI-2026-00125`.
- **Actualización en vivo**: si el panel cambia el envío en otra pestaña, el portal se actualiza solo y lo avisa.

### Panel administrativo (`admin.html`)
- Acceso simulado con credenciales de demostración.
- Indicadores: total, en tránsito, pendientes, entregados y con novedades. Al hacer clic filtran la tabla.
- Tabla de despachos con buscador (remesa, cliente, ciudad, placa) y filtro por estado. En celulares se muestra como tarjetas.
- Crear, editar, ver detalle y eliminar despachos (con confirmación).
- Cambiar el estado: registra fecha y hora y agrega el movimiento al historial.
- Registrar novedades (opcionalmente cambia el estado a «Presenta novedad») y marcarlas como resueltas.
- **Monitoreo de flota**: mapa con todos los camiones y su placa, más una lista lateral con el estado de cada uno (en movimiento, detenido por novedad, en origen, en destino, sin despacho o en mantenimiento). Al elegir un vehículo se ve su ruta con el mismo diseño del portal.
- Control **Velocidad de la simulación** (tiempo real, 1 h por minuto, 1 h por segundo) para ver avanzar los camiones durante la presentación. El portal usa el mismo reloj.
- El detalle de cada despacho incluye su mapa de ubicación.
- Gestión de vehículos: agregar, editar, eliminar, ver en el mapa, consultar su **hoja de vida** (botón o clic en la placa) y asignar a despachos. La columna «Historial» resume entregas, % a tiempo y fallas mecánicas.

### CTICOL FleetCare: historia clínica vehicular (pestaña «Vehículos»)

El módulo de Vehículos ahora es la puerta a la **historia clínica digital de cada vehículo**.

**Tablero de la flota** (encima y debajo de la tabla de vehículos):
- Indicadores: total, disponibles, en operación, en mantenimiento, fuera de servicio, documentos por vencer, documentos vencidos, mantenimientos pendientes e incidentes abiertos. Los de documentos, mantenimiento e incidentes filtran las alertas.
- **Alertas y novedades de la flota**, de lo más urgente a lo menos urgente, con enlace al expediente.
- Gráficos: gastos mensuales de la flota, estado operativo, consumo de combustible, mantenimientos por categoría y costos por vehículo.
- La tabla de vehículos suma la columna «Alertas del expediente» y el botón **Historia clínica** (también al hacer clic en la placa).

**Expediente del vehículo** (enlace directo: `admin.html#expediente/TKM%20482/documentos`):
- **Cabecera**: fotografía (se puede subir), placa, marca, modelo, año, tipo, chasis, motor, capacidad, combustible, conductor asignado, estado operativo (se cambia desde ahí) y **odómetro** con el kilometraje actual.
- **Indicadores superiores**: próximo mantenimiento, documentos por vencer, consumo promedio, gastos acumulados y último kilometraje registrado.
- Pestañas:
  - **Resumen**: alertas del vehículo, información general, últimos acontecimientos y desempeño en despachos (enlaza con la hoja de vida existente).
  - **Línea de tiempo**: todos los acontecimientos (documentos, mantenimientos, combustible, inspecciones, incidentes, llantas, conductores, kilometraje, gastos, entregas y novedades de despachos) en orden cronológico, con filtros por tipo, búsqueda, orden, detalle con adjuntos y exportación.
  - **Documentos**: SOAT, revisión técnico-mecánica, licencia de tránsito, pólizas, tarjeta de operación y otros. Estado automático (vigente, próximo a vencer, vence hoy, vencido) con alertas a 30, 15 y 5 días y el día del vencimiento. **Renovar** guarda el historial de renovaciones.
  - **Mantenimiento**: preventivos y correctivos por categoría, con costos de mano de obra y repuestos, adjuntos y vínculo opcional con el incidente que atienden. **Programación** por km, por fecha o ambas, con alerta a 1.000 km o 15 días.
  - **Combustible**: cada abastecimiento calcula km recorridos, rendimiento (km/gal), costo por km, precio promedio, consumo mensual y acumulado. Gráfico mensual, comparación con la flota y alerta de **variación de consumo** (±20 % frente a la mediana del propio vehículo), redactada sin asumir fraude ni falla.
  - **Daños e incidentes**: tipo, gravedad, ubicación, costos estimado y final, aseguradora, reclamación, responsable, estado y fotografías.
  - **Llantas**: diagrama del vehículo por posición (color según labrado), inventario, instalación, rotación (intercambia posiciones), reparación, medición y retiro. Calcula km recorridos, vida útil y costo por km.
  - **Conductores**: conductor actual, historial de asignaciones del vehículo y **registro único de conductores** (no se duplica: se relaciona por asignaciones y el formulario original de vehículos lo reutiliza).
  - **Inspecciones**: lista de chequeo de 12 puntos pensada para celular (Bueno, Requiere atención, No aplica), fotos, kilometraje, conductor y confirmación. Si falla un punto crítico, advierte que el vehículo no es apto y permite pasarlo a mantenimiento.
  - **Costos**: gastos del mes, acumulados, mantenimiento, combustible, costo por km, comparativo mensual y por categoría. Los valores se **consolidan** desde cada módulo; solo peajes y otros gastos se registran aparte.
  - **Reportes**: indicadores clave, exportaciones CSV por sección y del expediente completo, e impresión.
- Todas las secciones: registrar, ver detalle, editar, eliminar con confirmación, buscar, filtrar, ordenar y exportar CSV.

**Reglas de negocio**
- El kilometraje de un registro no puede ser menor que uno anterior ni mayor que uno posterior. Bajar el odómetro exige marcar «Corrección justificada» y explicar el motivo (queda en la línea de tiempo).
- Costos sin duplicar: si un mantenimiento está vinculado a un incidente, se cuenta el mantenimiento y no el costo final del incidente. Las facturas de combustible repetidas se rechazan.
- Una posición de llanta solo puede tener una llanta instalada.
- No se puede eliminar un conductor asignado ni asignar uno inactivo o con licencia vencida.
- Los estados de vehículo son: Disponible, En operación, En mantenimiento y Fuera de servicio. Los datos guardados con «En ruta» se migran solos a «En operación». Los vehículos en mantenimiento o fuera de servicio no se pueden asignar a despachos.

**Cómo probar cada sección** (después de ingresar al panel):
1. **Vehículos**: revisa el tablero y las alertas. Abre **TKM 482** con «Historia clínica».
2. **Documentos**: el SOAT tiene alerta de 15 días. Usa **Renovar** y luego filtra «Renovados (historial)». En **WFE 735** la póliza extracontractual vence en 4 días; en **XKB 158** la técnico-mecánica está vencida.
3. **Mantenimiento**: el cambio de aceite está próximo. Registra uno nuevo y mira cómo cambia la programación.
4. **Combustible**: registra un abastecimiento con un km menor al último (se rechaza) y luego uno válido. En **XKB 158** hay una variación de consumo.
5. **Incidentes**: abre la avería de frenos de TKM 482: está vinculada a un mantenimiento y no se cuenta dos veces.
6. **Llantas**: toca una llanta del diagrama, registra una rotación o una medición. En **XKB 158** hay una llanta para cambiar.
7. **Conductores**: cambia el conductor. Edita el vehículo desde la tabla con otro nombre del registro: no se duplica.
8. **Inspecciones**: «Nueva inspección», marca «Requiere atención» en frenos y guarda: aparece la advertencia de no apto.
9. **Costos / Reportes**: revisa la consolidación y exporta CSV.
10. **Línea de tiempo**: filtra por tipo y abre un acontecimiento. Recarga la página: todo se mantiene.

### Indicadores de operación (pestaña «Indicadores»)
- Filtros: últimos 30 días, 90 días o todo, por vehículo.
- **Lo más importante**: hallazgos redactados automáticamente. Por ejemplo, el vehículo que concentra las fallas, la causa que más detiene los envíos o la ruta con más retrasos.
- Indicadores:
  - % de entregas a tiempo, con nivel bueno, aceptable o bajo y meta sugerida de 90 %.
  - Entregas completadas.
  - Tiempo promedio de entrega y tiempo promedio en ruta.
  - Retraso promedio.
  - Novedades y fallas mecánicas.
- Gráficos: entregas por semana (a tiempo / con retraso) y novedades por tipo con las horas detenidas.
- **Desempeño por vehículo**: entregas, % a tiempo, tiempos promedio, km, novedades, fallas y tiempo detenido. Muestra alertas como «Revisar mantenimiento» y «Cumplimiento bajo».
- **Hoja de vida del vehículo**: todas sus entregas con su resultado y la cronología de fallas e incidentes (qué pasó, solución y tiempo detenido).
- **Reporte de novedades**: fecha, despacho, tipo, qué pasó y cómo se resolvió, tiempo detenido, impacto en la entrega y estado.
- **Tiempos por despacho**: entrega estimada frente a real, duración total, tiempo en ruta y resultado. En el detalle de cada despacho se ve cuánto duró cada etapa.
- **Exportar CSV** (se abre en Excel con tildes y columnas correctas) e **Imprimir informe** (o guardarlo como PDF).

Definiciones:
- *A tiempo*: entregado antes de las 6:00 p. m. del día de entrega estimada.
- *Duración total*: de la solicitud a la entrega.
- *En ruta*: del inicio del tránsito a la llegada a destino.
- *Tiempo detenido*: suma de la duración de las novedades. Los vehículos en mantenimiento no se pueden asignar.
- Botón **Restablecer datos de demostración**.

### Validaciones
- Formato de remesa `CTI-AAAA-NNNNN` y **sin duplicados**.
- Campos obligatorios, origen distinto del destino, entrega no anterior al despacho.
- Placa con formato `ABC 123` y sin duplicados. No se puede eliminar un vehículo con despachos activos.

## Acceso al panel administrativo

Abre `admin.html` o usa el botón **Panel administrativo** del portal.

| Campo      | Valor                  |
|------------|------------------------|
| Correo     | `admin@cticoldemo.com` |
| Contraseña | `CTICOL2026`           |

⚠️ **Es un acceso simulado en el navegador, no es seguridad real.** Las credenciales
están en el código JavaScript y la sesión se guarda en `sessionStorage`.

## Remesas de prueba

| Remesa           | Estado                  | Ruta                       |
|------------------|-------------------------|----------------------------|
| CTI-2026-00125   | Entregado               | Bogotá → Barranquilla      |
| CTI-2026-00126   | En tránsito             | Medellín → Cali            |
| CTI-2026-00127   | Presenta novedad        | Bucaramanga → Cartagena    |
| CTI-2026-00128   | En proceso de despacho  | Cali → Bogotá              |
| CTI-2026-00129   | Solicitud registrada    | Barranquilla → Medellín    |
| CTI-2026-00130   | En destino              | Villavicencio → Pereira    |
| CTI-2026-00131   | Mercancía recogida      | Bogotá → Bucaramanga       |

Las fechas de los envíos de prueba se calculan respecto al día en que se cargan,
para que la demostración siempre se vea vigente.

Además hay **48 despachos históricos entregados** (CTI-2026-00077 a CTI-2026-00124) de los últimos
3 meses que alimentan los indicadores. También se pueden consultar en el portal. Los datos están armados para
contar una historia: el vehículo **XKB 158** acumula fallas mecánicas (por eso hoy está en mantenimiento)
y **WFE 735** sufre más cierres viales en la ruta al Caribe.
Si ya tenías datos de una versión anterior, el histórico se **agrega** sin borrar tus cambios.

## Recorrido sugerido para la demostración

1. Abre `index.html` y consulta `CTI-2026-00127` (novedad) y `CTI-2026-00125` (entregado).
2. En otra pestaña abre `admin.html` e ingresa.
3. **Nuevo despacho** → completa el formulario → asigna un vehículo → **Crear despacho**.
4. **Estado** → elige «En tránsito» → **Actualizar estado**.
5. En el portal consulta la nueva remesa: verás el estado y el historial.
6. Deja el portal abierto y, desde el panel, usa **Registrar novedad**: el portal se actualiza solo.
7. Abre **Monitoreo**, elige *1 h por segundo* y muestra cómo avanzan los camiones. Elige un vehículo para ver su ruta.
8. Abre **Indicadores**: lee «Lo más importante», abre la hoja de vida de **XKB 158** y, desde una de sus fallas, el despacho para ver los tiempos por etapa. Termina con **Exportar CSV**.

## Cómo funciona LocalStorage

- La primera vez que se abre cualquiera de las dos páginas, `storage.js` copia los datos de `data.js` a LocalStorage
  (claves `cticol.mvp.envios` y `cticol.mvp.vehiculos`).
- Desde ese momento la información vive en el navegador: los cambios del administrador **no se sobrescriben** al recargar.
- Portal y panel leen las mismas claves, por eso están sincronizados. Entre pestañas se usa el evento nativo `storage`.
- Los datos son locales a cada navegador y equipo: otra persona en otro computador verá los datos de prueba originales.
- **Restablecer datos de demostración** vuelve al estado inicial. También puedes borrar los datos del sitio en el navegador.

## Qué es simulado

- **Autenticación**: no hay servidor, usuarios ni roles reales.
- **Base de datos**: LocalStorage en el navegador; no se comparte entre equipos.
- **Ubicación de los vehículos**: es SIMULADA. `simulacion.js` la calcula con reglas sencillas:
  - Antes de «En tránsito», el camión está en el origen.
  - En tránsito, avanza sobre la ruta según el tiempo transcurrido hasta la entrega estimada, con un máximo de 95 %.
  - Con una novedad, queda detenido donde iba.
  - En destino o entregado, está en el destino.
  - La velocidad es un valor variable inventado.

  Ambos mapas lo indican con un recuadro fijo («No es rastreo en tiempo real») y con la etiqueta «Ubicación simulada».
  La ubicación GPS en tiempo real estará disponible mediante integración con el proveedor de rastreo de CTICOL.
- **Ruta**: es una curva ilustrativa entre ciudades, no la carretera real. Los kilómetros son aproximados (línea recta × 1,3).
- **Mapa base**: se usa el servidor alemán de OpenStreetMap (`tile.openstreetmap.de`), con Esri como respaldo.
  El servidor principal `tile.openstreetmap.org` bloquea las páginas abiertas desde el disco (`file://`).
- **Fechas y movimientos de prueba**: generados para la demostración.
- **Notificaciones**: no se envían correos, SMS ni WhatsApp.
- **FleetCare (expediente vehicular)**: todos los registros de demostración llevan la etiqueta «Demo» (conductores, chasis, pólizas, talleres y facturas son ficticios). Se guardan en LocalStorage (claves `cticol.fleet.*`) y los archivos adjuntos en IndexedDB de este navegador. **No es una solución para información productiva, documentos legales ni datos personales.**
- **Vencimientos**: se calculan solo con las fechas registradas. No se consulta el RUNT, el SOAT ni las aseguradoras.
- **Combustible y kilometraje**: se digitan; no hay integración con GPS, telemetría ni proveedores de combustible.

## Pruebas automáticas

```bash
cd cticol-mvp
node --test tests/
```

- `tests/fleet-calc.test.js`: vencimientos y alertas, renovaciones, programación de mantenimiento, rendimiento y variación de consumo, validación de kilometraje, costos sin duplicar, vida útil de llantas, inspección y orden de la línea de tiempo.
- `tests/fleet-data.test.js`: mínimos de datos demo, etiqueta demo, coherencia de kilometrajes y conductores.

## API REST que necesitará FleetCare

La interfaz solo habla con `js/fleet-store.js`; para conectar un backend se reemplaza su objeto `Repo`.
Las reglas de `fleet-calc.js` deben repetirse en el servidor.

| Método | Ruta | Uso |
|--------|------|-----|
| GET | `/api/vehiculos` · `/api/vehiculos/{placa}` | Flota y vehículo |
| PUT | `/api/vehiculos/{placa}/ficha` | Ficha técnica (marca, modelo, chasis, motor, capacidad…) |
| POST | `/api/vehiculos/{placa}/foto` | Fotografía (multipart) |
| GET/POST | `/api/vehiculos/{placa}/lecturas-km` | Odómetro; `correccion` + `motivo` para bajar el km |
| GET/POST | `/api/vehiculos/{placa}/documentos` | Documentos |
| POST | `/api/documentos/{id}/renovar` | Renovación (crea el nuevo y enlaza el anterior) |
| GET/POST | `/api/vehiculos/{placa}/mantenimientos` | Mantenimientos |
| GET/POST | `/api/vehiculos/{placa}/programaciones` | Mantenimientos programados |
| GET/POST | `/api/vehiculos/{placa}/combustible` | Abastecimientos (factura única) |
| GET/POST | `/api/vehiculos/{placa}/incidentes` | Daños y accidentes |
| GET/POST | `/api/vehiculos/{placa}/llantas` | Llantas |
| POST | `/api/llantas/{id}/eventos` · `/api/llantas/{id}/retiro` | Rotación, reparación, medición y retiro |
| GET/POST | `/api/conductores` | Registro de conductores |
| GET/POST | `/api/vehiculos/{placa}/asignaciones` | Asignar conductor e historial |
| GET/POST | `/api/vehiculos/{placa}/inspecciones` | Inspecciones preoperacionales |
| GET/POST | `/api/vehiculos/{placa}/gastos` | Peajes y otros gastos |
| GET | `/api/vehiculos/{placa}/costos` | Costos consolidados (calculados en el servidor) |
| GET | `/api/vehiculos/{placa}/linea-de-tiempo` | Historia clínica cronológica |
| GET | `/api/flota/tablero` | Indicadores y alertas de la flota |
| PUT/DELETE | `/api/{coleccion}/{id}` | Editar o eliminar cualquier registro |
| POST/GET | `/api/adjuntos` · `/api/adjuntos/{id}` | Archivos (almacenamiento de objetos, p. ej. S3) |

## Integraciones futuras para FleetCare

- **RUNT** para verificar SOAT, revisión técnico-mecánica y licencias de conducción.
- **Aseguradoras** para pólizas y estado de reclamaciones.
- **GPS / telemetría** del proveedor de rastreo para el odómetro y las horas de motor (evita digitar el km).
- **Tarjetas o proveedores de combustible** para cargar abastecimientos y facturas automáticamente.
- **Facturación electrónica (DIAN)** para soportes de talleres, estaciones y peajes.
- **Notificaciones** (correo o WhatsApp) para vencimientos, mantenimientos y no aptos.
- **Almacenamiento de archivos** seguro en la nube y firma electrónica del conductor en la inspección.

## Qué se necesitaría para un sistema real

1. **Backend y base de datos** (p. ej. Django/Node + PostgreSQL) con API para envíos, vehículos e historial.
2. **Autenticación real**: usuarios, roles (despachador, supervisor, cliente corporativo), contraseñas cifradas, recuperación de acceso y bitácora de auditoría.
3. **Integración GPS** con el proveedor de rastreo satelital de CTICOL (API o webhooks) para posición y eventos reales. Solo habría que reemplazar `simulacion.js`: los mapas de `mapa.js` ya reciben latitud, longitud, velocidad y hora del reporte.
   Las rutas reales se pueden trazar con un motor de rutas (OSRM o GraphHopper).
4. **Integración con el RNDC** del Ministerio de Transporte y con el software de despachos actual para no digitar dos veces remesas y manifiestos.
5. **Notificaciones** automáticas por correo o WhatsApp Business al cambiar estado o registrar novedad.
6. **Prueba de entrega**: foto, firma digital y cumplido de remesa adjuntos.
7. **Portal de cliente corporativo** con todos sus envíos, reportes y descarga de documentos.
8. **Seguridad y cumplimiento**: HTTPS, protección contra consultas masivas, tratamiento de datos personales (Ley 1581 de 2012), copias de seguridad y monitoreo.
9. **Hosting** y dominio propio (p. ej. `rastreo.cticol.com`).
