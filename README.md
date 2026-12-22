# Inventario Andariego

Aplicación móvil Android (desarrollada con React, TypeScript, Vite y Capacitor 9) para digitalizar el registro diario de inventario de **Andariego** y generar las dos hojas oficiales en formato PNG de alta resolución listas para compartir por WhatsApp.

---

## ¿Qué problema resuelve?

Reemplaza el llenado manual en papel, la toma de fotografías y el envío desordenado de hojas físicas. Desde el celular permite capturar el inventario completo de forma rápida, conservar el historial sin conexión a internet y exportar dos imágenes PNG fieles al formato físico (`1654 × 2339 px`) junto con copias de seguridad en JSON.

---

## Características principales

- **Captura Mobile First:** interfaz optimizada para pantallas táctiles de teléfonos Android, sin tablas anchas ni desplazamientos horizontales.
- **Encabezado editable:** registro de `Sede` (valor inicial `ANDARIEGO PRINCIPAL`), `Fecha`, `Hora de inicio`, `Responsable (A cargo de)` y `Hora de cierre`, con atajos de un toque (`Hoy`, `Ahora`).
- **Catálogo completo por categorías:** 8 categorías principales (`VEGETALES`, `LISTA DE DESECHABLES`, `CHILES`, `LISTA DE MATERIALES`, `IMPLEMENTOS DE COCINA`, `BEBIDAS`, `IMPLEMENTOS DE ASEO`, `ESPECIAS`) y la fila especial `ADOBO PREPARADO` (93 ítems en total).
- **Entrada flexible de cantidades:** campo de texto libre (ej. `4 und`, `1/2 kg`, `3 paquetes`), selector rápido de unidades frecuentes y botones de estado (`No hay`, `--`, `Por Preparar`).
- **Porciones y gramajes:** registro independiente de `Gramaje` y `Porciones` para `BIRRIA`, `CHICHARRÓN`, `LOMO DE CERDO` y `POLLO`.
- **Cuadro de observaciones:** campo amplio de texto libre ajustado automáticamente a 4 renglones en la hoja impresa.
- **Sección `OBLIGATORIO COMPRAR` y gestión de proveedores:**
  - Conserva los 7 proveedores originales (56 productos) y agrupa los productos restantes del catálogo en `SIN PROVEEDOR ASIGNADO` (44 productos), sumando **100 productos únicos** sin duplicados.
  - Mantiene las 3 asociaciones compartidas de frutas para jugos (`Corozo`, `Maracuyá` y `Tamarindo` en `MERCADO PÚBLICO DE VALLEDUPAR`).
  - Incluye **4 filas adicionales editables** para productos imprevistos sin alterar el catálogo base.
- **Autoguardado y persistencia offline:** cada cambio se guarda automáticamente en **IndexedDB** (`andariego-inventario-db`), permitiendo cerrar y reabrir la aplicación sin perder el borrador.
- **Historial y reutilización:** consulta de borradores y completados, eliminación individual con confirmación y opción explícita para reutilizar cantidades de un inventario anterior.
- **Copias de seguridad JSON:** exportación (`backup_andariego_YYYY-MM-DD.json`) e importación transaccional con validación de esquema, detección de duplicados y resolución segura sin sobrescribir inventarios existentes.
- **Generación y compartición de dos hojas PNG:**
  - Renderizado determinista mediante Canvas 2D a **`1654 × 2339 px`** (`inventario_andariego_hoja_1.png` e `inventario_andariego_hoja_2.png`).
  - Vista previa móvil por pestañas, guardado local y envío conjunto mediante el selector nativo de Android (WhatsApp, entre otras apps).

---

## Tecnologías utilizadas

- **Interfaz y lógica:** React 19 + TypeScript + Vite 8
- **Persistencia local offline:** IndexedDB (`idb`)
- **Empaquetado Android nativo:** Capacitor 9 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/filesystem`, `@capacitor/share`)
- **Pruebas y calidad:** Vitest + React Testing Library + `fake-indexeddb` + Oxlint

---

## Requisitos para desarrollo

- **Node.js:** `24.x` o superior
- **npm:** `11.x` o superior
- **Android Studio** (con Android SDK API 37 / `build-tools 36.0.0` y JBR / JDK 21+ para compilación Gradle)

---

## Instalación y comandos principales

```powershell
# 1. Instalar dependencias
npm.cmd install

# 2. Ejecutar pruebas automatizadas (26 pruebas)
npm.cmd test

# 3. Verificar linter
npm.cmd run lint

# 4. Compilar aplicación web en dist/
npm.cmd run build

# 5. Sincronizar recursos web y plugins hacia Android
npx.cmd cap sync android
```

---

## Cómo generar la APK debug

Desde la raíz del proyecto, una vez ejecutados `npm.cmd run build` y `npx.cmd cap sync android`:

```powershell
# Usando el JBR incluido en Android Studio
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
Set-Location android
.\gradlew.bat assembleDebug
```

La APK generada quedará en:

`android\app\build\outputs\apk\debug\app-debug.apk`

Para instalar una actualización sobre un dispositivo conectado por USB conservando los datos:

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

---

## Estructura general del proyecto

```text
├── android/                     # Proyecto nativo Android generado por Capacitor
├── capacitor.config.ts          # Configuración de Capacitor (com.andariego.inventario)
├── public/                      # Recursos estáticos (favicon, logo)
├── src/
│   ├── components/
│   │   ├── export/              # Renderizado Canvas 2D (Hoja 1 y Hoja 2), vista previa y Share
│   │   └── form/                # Pantallas móviles de inicio, captura, historial y modales
│   ├── data/
│   │   ├── inventorySchema.ts   # Catálogo oficial de productos, porciones y proveedores
│   │   └── supplierCatalog.ts   # Mapeo único para OBLIGATORIO COMPRAR y SIN PROVEEDOR ASIGNADO
│   ├── db/
│   │   └── inventoryDb.ts       # Capa IndexedDB, respaldos JSON y control transaccional
│   ├── hooks/
│   │   └── useInventorySession.ts
│   ├── tests/                   # Pruebas unitarias y de integración
│   ├── types/                   # Tipos TypeScript del inventario
│   └── utils/                   # Helpers de formato y puente nativo Filesystem/Share
└── vite.config.ts
```

---

## Consideraciones importantes sobre respaldos y persistencia

- **Almacenamiento local aislado:** los datos viven en la base IndexedDB del dispositivo (`andariego-inventario-db`, stores `inventories` y `appMeta`). Si se desinstala la aplicación, Android borra ese almacenamiento local.
- **Actualizaciones seguras:** instala siempre las nuevas versiones de la APK encima de la anterior (o usa `adb install -r`) sin desinstalar primero, y mantén el mismo `debug.keystore`.
- **Respaldos preventivos:** utiliza regularmente **Exportar respaldo** para guardar un archivo `backup_andariego_YYYY-MM-DD.json` fuera de la aplicación. Al importarlo en otra instalación, los identificadores repetidos nunca sobrescriben registros existentes.
