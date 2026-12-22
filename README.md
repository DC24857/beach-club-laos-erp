<div align="center">

# 🏖️ Beach Club Laos · ERP

Sistema web integral para la administración total de un club de playa — PWA offline-first con POS, mesas, inventarios y CRM.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black) ![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=flat&logo=pwa&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white)

[![Portfolio](https://img.shields.io/badge/Portfolio-dc24857.github.io-16A34A?style=flat)](https://dc24857.github.io/)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/david-c-273b7458/)

</div>

---

Sistema web integral para la administración total de un club de playa: mapa de
mesas y reservaciones, punto de venta, control de inventarios, gestión de
personal, finanzas y caja, CRM de clientes VIP y reportes administrativos en PDF.

**Funciona al 100 % desde el primer segundo**: no requiere servidor de base de
datos, ni instalación, ni configuración. Los datos de demostración se precargan
automáticamente en el navegador.

> 💼 **¿Tienes un club, restaurante o negocio de hospitalidad y quieres un
> sistema como este a tu medida?** Implemento y personalizo este ERP (POS,
> mesas, inventario, personal, finanzas y CRM) con instalación, capacitación y
> soporte. Licencia self-hosted desde **$1,500 MXN** · con nube y soporte desde
> **$3,500 MXN + $350 MXN/mes**.
> [Ver planes](https://dc24857.github.io/beach-club-erp-landing/) ·
> [Demo en vivo](https://dc24857.github.io/beach-club-laos-erp/standalone/) ·
> 📧 chadviper0@gmail.com

---

## Cómo ejecutarlo

El proyecto usa `<script>` clásicos (no módulos ES) para que funcione tanto
desde el sistema de archivos como servido por HTTP.

### Opción A · Servidor local (recomendado)

```bash
cd "Beach Club Laos"
python3 -m http.server 8080
```

Abre <http://localhost:8080>.

### Opción B · Abrir el archivo directamente

Haz doble clic en `index.html`. Funciona en `file://`, aunque algunos navegadores
restringen el almacenamiento local en ese modo; si notas que no se guardan los
datos, usa la Opción A.

### Opción C · Abrirlo en cualquier navegador (celular y computadora)

El proyecto es una **PWA instalable**: se abre desde un enlace web en
cualquier navegador (Chrome, Edge, Safari, Firefox), en celular o computadora,
y puede añadirse a la pantalla de inicio como si fuera una app nativa.

- **Desde el enlace publicado**: abre
  <https://dc24857.github.io/beach-club-laos-erp/> en el navegador del celular
  o la computadora. Ese enlace está servido por GitHub Pages (HTTPS), que es
  lo que permite instalar la app y usarla sin internet.
- **Instalarlo en el celular**: en el menú del navegador elige
  *Añadir a la pantalla de inicio* / *Instalar aplicación*. Se abre a pantalla
  completa, con su icono, y **funciona aunque el club se quede sin internet**
  (el service worker guarda la app en el dispositivo).
- **Instalarlo en la computadora**: en Chrome o Edge, el icono de instalar
  aparece en la barra de direcciones; en Edge/Chrome de escritorio también
  puedes usar el menú *Instalar Beach Club Laos*.
- **Atajos directos**: desde el menú de la app instalada puedes ir directo al
  *Punto de Venta* o al *Mapa de Mesas*.

### Opción C2 · Una sola página (un solo archivo)

Si lo que necesitas es **un único archivo** que puedas mandar por WhatsApp,
correo o USB, y que abra con doble clic sin instalar nada:

- **En el sitio publicado**: <https://dc24857.github.io/beach-club-laos-erp/standalone/>
  es la app completa (módulos, estilos y scripts) en un solo `.html`.
- **En tu computadora**: el archivo es `standalone/index.html`. Ábrelo con doble
  clic y funciona; también puedes copiarlo a una USB y usarlo en el celular.
- **Regenerarlo** después de cambiar el código: `python3 build.py`.

Este archivo lleva todo dentro, así que es el modo más fácil de respaldar la
app o de llevarla a un lugar sin internet. Lo que **no** trae es el modo
instalable (PWA): para eso, o para que varios dispositivos compartan datos,
usa las opciones C y D.

Por omisión los datos se guardan **en el equipo donde se usan** (IndexedDB o
LocalStorage): cada celular y cada computadora tiene su propia base de datos.
Para que **todos los dispositivos vean lo mismo** hay que conectar una nube
Supabase — ver *Opción D · Datos compartidos entre dispositivos*.

### Opción D · Datos compartidos entre dispositivos (nube Supabase)

Con la nube activada, la tablet de la barra, el celular del gerente y la
computadora de caja muestran **la misma información**: comandas, mesas,
inventario, clientes y caja. La app sigue funcionando sin internet (guarda
en el equipo y sube los cambios al volver la señal).

**Puesta en marcha (una sola vez, unos 10 minutos):**

1. Entra a <https://supabase.com> y crea un proyecto gratis.
2. Abre el **SQL Editor**, pega el contenido del archivo que corresponda y
   dale *Run*. Eso crea las tablas y las reglas de seguridad:

   | Archivo | Modo | Cuándo usarlo |
   |---|---|---|
   | `supabase/schema.sql` | Con usuarios | **Recomendado.** Cada quien entra con su correo. |
   | `supabase/schema-anon.sql` | Kiosco | Tablet fija en la barra, sin contraseña. |

   También funciona en **DBeaver**: conéctate con la *connection string* de
   *Project Settings → Database* (puerto **5432**, no el 6543 del pooler) y
   ejecuta el script desde el editor SQL de DBeaver.

3. En **Project Settings → API** copia el *Project URL* y la *anon key*.
4. En la app ve a **Configuración → Nube y datos compartidos**, pega el
   *Project URL* y la *Clave anon*, elige el modo y dale **Guardar y conectar**.

   Los datos se guardan **sólo en ese equipo** (no se suben a Internet ni se
   escriben en el repositorio), así que no hace falta tocar el código ni
   hacer `git push`. Repite el paso 4 en cada celular o computadora que vaya
   a usar el club.

   Si prefieres dejarlo fijo en el código, también funciona editando
   `assets/js/core/config.js`:

   ```js
   nube: {
     activo: true,
     url: 'https://tuecho.supabase.co',
     anonKey: 'eyJhbGciOi...',
     modo: 'auth'          // 'auth' = con usuarios · 'anon' = kiosco sin contraseña
   }
   ```

**Los dos modos de acceso:**

- **Con usuarios** (recomendado): cada persona entra con su correo y contraseña.
  El **primer usuario** que se registra queda como *administrador*; los demás
  como *meseros* (no ven *Caja y Finanzas* ni *Configuración*). El correo se
  crea desde la propia app, en la pantalla de acceso, con *Crear una cuenta
  nueva*.
- **Kiosco**: la app entra directo, sin contraseña (útil para una tablet
  fija en la barra). Cualquiera que tenga el link puede leer y escribir.

**En Configuración → *Nube y datos compartidos*** puedes ver el estado de la
conexión, conectar o desconectar la nube, sincronizar a mano, subir los datos
de ese equipo a la nube, traer los datos de la nube, cerrar sesión y
descargar un respaldo en JSON.

La cola sin conexión y los roles se prueban automáticamente con
`.tmp-verify/verify-nube.js` (levanta un Supabase simulado y comprueba que un
segundo dispositivo ve lo que capturó el primero).

### Requisitos

- Un navegador moderno (Chrome, Edge, Firefox o Safari actual).
- Conexión a internet **sólo la primera vez**, para cargar Tailwind CSS,
  Chart.js y jsPDF desde el CDN. Después el navegador los cachea.
- Sin nube configurada, ningún dato sale de tu equipo.

---

## Estructura del proyecto

```
Beach Club Laos/
├── index.html                     # Cáscara de la app: sidebar, topbar, scripts
├── manifest.webmanifest           # Datos de la app instalable (PWA)
├── sw.js                          # Service Worker: arranque sin internet
├── README.md
├── build.py                       # Genera la copia de un solo archivo (standalone/)
├── supabase/
│   ├── schema.sql                 # Tablas y seguridad · modo con usuarios
│   └── schema-anon.sql            # Tablas y seguridad · modo kiosco
├── standalone/
│   └── index.html                 # La app completa en un solo archivo
└── assets/
    ├── css/
    │   └── app.css                # Tokens de diseño, estados, mapa, POS, impresión
    ├── pwa/                       # Iconos de la app (192, 512, maskable, iOS)
    └── js/
        ├── core/
        │   ├── config.js          # Ajustes de la nube (URL y clave de Supabase)
        │   ├── nube.js            # Capa de nube: sincronización, acceso y roles
        │   ├── db.js              # Persistencia: IndexedDB + fallback LocalStorage
        │   ├── seed.js            # Datos de demostración precargados
        │   ├── api.js             # CAPA DE SERVICIO (todo el CRUD vive aquí)
        │   ├── ui.js              # Formato de moneda/fechas, toasts, modales, tickets
        │   ├── reportes.js        # Generador del reporte PDF administrativo
        │   └── app.js             # Router, tema, reloj, arranque, pantalla de acceso
        └── modules/
            ├── dashboard.js       # KPIs y gráficas ejecutivas
            ├── playa.js           # Mapa interactivo y reservaciones
            ├── pos.js             # Punto de venta y comandas
            ├── inventario.js      # Almacén, recetas, entradas y mermas
            ├── personal.js        # Turnos, propinas y comisiones
            ├── finanzas.js        # Caja, cortes, gastos y reportes
            ├── crm.js             # Clientes VIP y historial de visitas
            └── configuracion.js   # Identidad del club, logo, nube y descarga del PDF
```

---

## Arquitectura

### Capa de servicio (`api.js`)

Ninguna pantalla toca el almacenamiento directamente. Todo pasa por
`BC.API`, que expone:

```js
BC.API.list('clientes')
BC.API.create('clientes', { nombre: 'Ana Ruiz' })
BC.API.update('clientes', id, { telefono: '998 000 0000' })
BC.API.remove('clientes', id)
BC.API.pos.cerrarComanda(cmdId, 'efectivo', 0.15, 0)
BC.API.finanzas.reporteDiario('2026-12-17')
BC.API.configuracion.guardar({ nombre: 'Beach Club Laos' })
BC.API.reportes.descargarPDF()
```

**La nube no obliga a tocar nada de esto**: `api.js` sigue igual. Lo que
cambia es lo que hay debajo de `BC.DB`, y eso ya está resuelto con
`nube.js` + `db.js` (ver *Opción D*). Si algún día quieres PostgreSQL,
Firebase u otro proveedor, sólo se sustituyen las funciones internas de
`nube.js`; ningún módulo de interfaz necesita cambios.

### Persistencia

`db.js` intenta **IndexedDB** primero y cae automáticamente a **LocalStorage**
si el navegador no lo permite (modo privado, permisos restringidos). El backend
activo se muestra en el pie de la aplicación.

Los datos se guardan bajo las claves `bc_erp_v1::<colección>`.

Con la nube activada, la caché local sigue existiendo (para arrancar al
instante y para trabajar sin señal) y `db.js` manda cada lectura y cada
escritura a Supabase: la nube es la fuente de verdad y los cambios pendientes
se suben solos en cuanto vuelve la conexión.

### Capas y colecciones de datos

`zones`, `spaces`, `categories`, `products`, `employees`, `clients`,
`reservations`, `orders`, `cashSessions`, `expenses`, `inventory`,
`stockMovements` y `settings`.

---

## Módulos

| Módulo | Qué resuelve |
|---|---|
| **Dashboard Ejecutivo** | Ingresos del día, ocupación, ticket promedio, reservas activas y alertas de stock. Gráficas de ventas por categoría y flujo de clientes por hora. |
| **Mapa de Mesas** | Vista por zonas (VIP / camastros / palapa) con código de color por estado. Check-in, check-out, consumo mínimo, cuenta abierta y reservaciones con anticipo. |
| **Punto de Venta** | Catálogo por categoría editable desde el propio POS (alta, edición y baja de productos), comandas asignadas a espacio o cuenta de cliente, renglones que se agregan o se quitan uno por uno, descuentos, IVA, propina sugerida, división de cuenta y ticket imprimible. |
| **Control de Inventarios** | Insumos, stock mínimo con alertas visuales, entradas de proveedor, mermas, ajustes, kardex de movimientos y recetas. |
| **Personal y Turnos** | Directorio por rol, entrada y salida de turno, zonas asignadas, propinas y cálculo mensual de comisiones. |
| **Finanzas y Caja** | Apertura y cierre de caja (Corte X y Corte Z), arqueo por método de pago, gastos operativos, reportes por periodo y exportación a CSV. |
| **CRM y Clientes VIP** | Base de clientes, visitas, gasto acumulado, preferencias, alergias, ficha 360° y ranking de los mejores clientes. |
| **Configuración y PDF** | Nombre comercial, foto de perfil, datos fiscales, IVA, propina sugerida, pie de ticket y descarga del reporte PDF. |

---

## Identidad del club y reporte PDF

En **Configuración y PDF** puedes:

- Cambiar el **nombre comercial** (por defecto **Beach Club Laos**). Se actualiza al
  instante en la barra lateral, el pie, el título de la pestaña, los tickets y
  el PDF.
- Subir la **foto de perfil / logo**. La imagen se recorta a 512 px y se guarda
  como data URL en tu propio equipo, así que no se pierde al recargar.
- Editar los **datos fiscales y de contacto**: razón social, dirección, teléfono,
  **correo electrónico**, **RFC**, moneda, IVA, propina sugerida y pie de ticket.
  Los valores de demostración (`RFC BCL250101ABC`, `contacto@beachclublaos.mx`)
  son sólo un punto de partida: cámbialos por los de tu club y quedan guardados
  en tu equipo, y se reflejan de inmediato en los tickets, en la vista previa y
  en el reporte PDF.
- **Descargar el reporte PDF administrativo**, que incluye:
  portada con logo y datos del negocio, KPIs del día, ventas por método de
  pago, ocupación por zona, ventas por categoría (30 días), top productos,
  detalle de comandas, inventario con alertas, gastos operativos, personal con
  comisiones, clientes VIP, reservas, historial de cortes de caja y pies de
  página con numeración.

El PDF se genera íntegramente en el navegador con jsPDF; ningún dato sale de tu
equipo.

---

## Reglas de negocio

- **IVA**: 16 % (configurable).
- **Propina sugerida**: 15 % (configurable).
- **Corte X**: cierre de turno sin cerrar el día.
- **Corte Z**: cierre del día con conciliación de efectivo, tarjeta y
  transferencia; calcula la diferencia contra el efectivo esperado.
- **Mínimo de consumo** por espacio, editable desde el mapa de mesas.

---

## Personalización rápida

| Quiero… | Dónde |
|---|---|
| Cambiar colores, tipografías o estados | `assets/css/app.css` y el bloque `tailwind.config` en `index.html` |
| Cambiar la lógica de negocio | `assets/js/core/api.js` |
| Cambiar los datos de demostración | `assets/js/core/seed.js` |
| Cambiar el diseño de un módulo | `assets/js/modules/<módulo>.js` |

Para restaurar los datos originales en cualquier momento:
**Configuración → Zona de riesgo → Restaurar datos de demostración**.

---

## Atajos y detalles de uso

- El software usa **fondo negro** siempre. El botón de la barra superior
  alterna entre dos fondos oscuros (**negro** y **azul noche**) y la elección se
  recuerda entre sesiones.
- Los tickets se imprimen a 80 mm; usa "Imprimir" y elige la impresora de
  ticket o "Guardar como PDF".
- El acceso directo por teclado `Esc` cierra cualquier modal.
- En un celular o tablet, el menú lateral se abre con el botón de la barra
  superior.
- En el **Punto de Venta**:
  - **Producto** (arriba del catálogo) da de alta un producto nuevo;
    el lápiz edita y la papelera lo quita del catálogo. Las comandas ya
    cobradas conservan su copia, así que los tickets anteriores no cambian.
  - Cada renglón de la comanda tiene **+ Agregar de nuevo** (crea un renglón
    aparte del mismo producto) y **− Quitar de la comanda**; los botones
    − / + ajustan la cantidad.
  - En móvil, una barra fija bajo la barra superior muestra la comanda activa,
    su número de artículos y el total, con un botón para bajar a ella.
- Los datos se guardan **en el equipo** donde se usa la app. Para que el
  celular y la computadora compartan la misma información hay que conectar
  `api.js` a un servidor o a una base de datos en la nube.

---

## Notas técnicas

- **Tailwind CSS** vía Play CDN, con tema oscuro por clase (`darkMode: 'class'`).
- **Chart.js 4.4.1** para las gráficas del dashboard y finanzas.
- **jsPDF 2.5.1** para el reporte administrativo.
- Tipografías: *Plus Jakarta Sans* (interfaz) y *Cormorant Garamond* (títulos).
- JavaScript ES6+, sin dependencias de npm ni paso de compilación.
- **PWA**: `manifest.webmanifest` + `sw.js` (service worker) para instalarla
  y para que arranque sin internet. Sólo se activa cuando la página se sirve
  por `http(s)`; abierta desde `file://` el resto de la app funciona igual.

---

<div align="center">

<sub>Parte de mi portafolio · [Ver portafolio](https://dc24857.github.io/) · [LinkedIn](https://www.linkedin.com/in/david-c-273b7458/)</sub>

</div>
