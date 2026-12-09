# Sanctuary Codex — Diablo 4 Builds, Tier Lists & Target Farming

Aplicación de escritorio para Windows (Electron + React + TypeScript) que replica y enriquece en tiempo real las Tier Lists, Guías de Builds, Tablas de Jefes de Guarida y Noticias de **Diablo IV** desde **Maxroll.gg**, con traducción oficial al español, caché local inteligente y actualizaciones automáticas mediante **GitHub Releases**.

---

## Características principales

- **Tier Lists sincronizadas en vivo**: Endgame General, Leveling 1–60, Pit & Tower Push, Speedfarming y Bossing con detección automática de cambios (subidas, bajadas, nuevas builds y favoritos).
- **Guías de Builds completas**:
  - Variantes de progresión (`Inicial`, `Juego medio`, `Endgame`, `Push`, etc.).
  - Barra de habilidades, encantamientos/mecánicas de clase, mercenarios y notas de equipamiento, habilidades y Paragón.
  - Equipamiento principal y Talismán (Sellos y Dijes) con aspectos, afijos normales/superiores, templados, gemas/runas y prioridad de estadísticas.
  - Motor de resolución de datos Blizzard (`data.min.json` + `data.eses.json` / `data.enus.json`): evalúa fórmulas numéricas reales (`Affix_Value`, `Affix_Flat_Value`, multiplicadores, condicionales `{if:...}`), resuelve parámetros por tipo (daño, recursos, habilidades, etiquetas vía hash DJB2) y elimina etiquetas de género (`[ms]`, `[fs]`, etc.).
- **Traducción inteligente al Español (ES / EN)**:
  - Selector instantáneo **ES / EN** en la barra superior.
  - Construye un glosario oficial bilingüe con >15.000 términos reales del juego (habilidades, aspectos, únicos, míticos, glifos, tableros Paragón y conjuntos) más terminología oficial en español (Blizzard / DiabloNext).
  - Cualquier texto nuevo en inglés (guías, notas, FAQs, changelogs, noticias) se traduce automáticamente mediante Google Translate protegiendo los nombres oficiales del juego y guardando caché local en disco.
- **Jefes de Guarida & Target Farming**:
  - Tabla en vivo de todos los Jefes de Guarida, llaves de invocación, elementos, ubicaciones y drops de Únicos/Míticos.
  - Buscador bilingüe ES/EN, filtros por clase y por jefe, y subpestaña con guías de jefes.
  - Botón directo **`Farmear en: <Jefe>`** en las piezas Únicas y Míticas dentro de cada build.
- **Noticias & Recursos D4**:
  - Noticias destacadas y de temporada en vivo desde `maxroll.gg/d4`.
  - Accesos rápidos a las secciones clave de **Maxroll D4** y **DiabloNext (ES)**.
- **Instalador Windows + Auto-actualización por GitHub Releases**:
  - Instalador NSIS tradicional (`Sanctuary-Codex-Setup-<versión>.exe`) con selección de carpeta y accesos directos en Escritorio y Menú Inicio.
  - Comprobación automática al abrir la app (y botón manual `vX.Y.Z` en la barra superior): si detecta una versión nueva en **GitHub Releases**, pregunta al usuario si desea descargarla, muestra barra de progreso en tiempo real y reinicia para instalar la actualización.

---

## Instalación (Usuarios Windows)

1. Ve a la pestaña **[Releases](https://github.com/snolls/Maxroll/releases/latest)** de este repositorio.
2. Descarga el archivo **`Sanctuary-Codex-Setup-<versión>.exe`**.
3. Ejecuta el instalador y elige la carpeta de destino (crea acceso directo en el Escritorio y Menú Inicio).
4. Al abrir la app, comprobará automáticamente futuras versiones en GitHub Releases y te preguntará antes de descargar e instalar cualquier actualización.

> **Nota sobre Windows SmartScreen:** Al ser una aplicación comunitaria sin certificado comercial de firma de código, Windows puede mostrar un aviso la primera vez; pulsa **Más información → Ejecutar de todas formas**.

---

## Desarrollo local

### Requisitos
- **Node.js 20+** (incluye `npm`)
- Windows 10/11 (para generar el instalador `.exe`)

### Comandos

```bash
# 1. Instalar dependencias
npm install

# 2. Modo desarrollo (Vite + Electron)
npm run dev

# 3. Verificación de tipos TypeScript
npm run typecheck

# 4. Compilar frontend + proceso principal Electron
npm run build

# 5. Ejecutar versión compilada en local
npm start
```

También puedes iniciar la aplicación compilada directamente con `Iniciar-App.bat`.

---

## Generar Instalador y Publicar Releases

### Compilar instalador local (sin subir)
```bash
npm run dist
```
Genera en la carpeta `release/`:
- `Sanctuary-Codex-Setup-<versión>.exe` (instalador Windows x64)
- `Sanctuary-Codex-Setup-<versión>.exe.blockmap` (actualizaciones diferenciales)
- `latest.yml` (manifiesto leído por `electron-updater` para detectar nuevas versiones)

### Publicar nueva versión con auto-actualización
1. Sube la versión en `package.json` (ej. `"version": "1.0.1"`).
2. Haz commit y crea un tag `v1.0.1`:
   ```bash
   git tag v1.0.1
   git push origin main --tags
   ```
3. El workflow de GitHub Actions (`.github/workflows/release.yml`) compilará y publicará automáticamente el instalador `.exe`, `.blockmap` y `latest.yml` en **GitHub Releases**.
4. Los usuarios con versiones anteriores recibirán automáticamente el aviso de actualización al abrir **Sanctuary Codex**.

---

## Arquitectura del proyecto

```text
├── build/
│   └── icon.png                 # Icono 256x256 para instalador y ventana
├── electron/
│   ├── main.ts                  # Ventana principal Electron e IPC handlers
│   ├── preload.ts               # Puente seguro contextBridge (window.d4Api)
│   ├── cache.ts                 # Caché JSON en disco (userData/d4-maxroll-cache)
│   ├── d4Resolver.ts            # Motor de datos Blizzard D4, fórmulas y glosario EN↔ES
│   ├── translator.ts            # Traductor por lotes con protección de glosario oficial
│   ├── scraper.ts               # Scrapers en vivo de Maxroll (Tierlists, Builds, Jefes, Hub)
│   └── updater.ts               # Auto-updater vía GitHub Releases (electron-updater)
├── src/
│   ├── App.tsx                  # Shell principal, pestañas, idioma y flujo de updates
│   ├── components/
│   │   ├── TierListView.tsx     # Vista de Tier Lists con filtros y changelog
│   │   ├── BuildCard.tsx        # Tarjeta individual de build
│   │   ├── BuildDetailView.tsx  # Vista de guía (habilidades, equipo, aspectos, notas)
│   │   ├── BossLootView.tsx     # Jefes de Guarida, Target Farming y guías
│   │   ├── HubResourcesView.tsx # Noticias en vivo y recursos Maxroll / DiabloNext
│   │   ├── SyncBanner.tsx       # Indicador de sincronización y notificaciones
│   │   └── UpdateModal.tsx      # Diálogo interactivo de actualización de la app
│   ├── styles/globals.css       # Tema oscuro Diablo IV
│   └── types/maxroll.ts         # Tipos TypeScript compartidos
└── .github/workflows/
    └── release.yml              # CI/CD automático para GitHub Releases en tags v*
```

---

## Fuentes de datos y créditos

- **Datos de builds, tier lists y tablas de jefes**: [Maxroll.gg (Diablo IV)](https://maxroll.gg/d4)
- **Localización oficial de objetos, habilidades y aspectos**: Blizzard Entertainment / CDN de datos de juego de Maxroll
- **Recursos y terminología en español**: [DiabloNext](https://www.diablonext.com/diablo-iv/)

Proyecto no oficial creado con fines informativos para la comunidad de Diablo IV.
