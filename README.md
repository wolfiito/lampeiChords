# chordsLampei 🎸🔥

PWA moderna, rápida y 100% offline para músicos, cantantes y guitarristas de **Lampei**. Permite escribir, visualizar, transponer tonalidades en tiempo real y **exportar letras y acordes a PDF garantizado en 1 sola página**.

---

## 🚀 Funcionalidades Destacadas

### 1. Guardar y Exportar a PDF en 1 Sola Página
- **Descarga Directa de PDF**: Genera y descarga un archivo `.pdf` perfectamente maquetado con el **Logo de Lampei** y el título de la canción.
- **Distribución en Columnas**: Ajuste automático en 2 o 3 columnas paralelas para que canciones largas (como *"Por Encima del Sol"*) quepan holgadamente en **1 sola hoja**.
- **Opciones de Maquetación**: Elige entre distribución de 2 columnas, 3 columnas o tradicional de 1 columna, y tamaño de letra compacto o normal.

### 2. Motor Musical y Transposición
- **Transposición en tiempo real**: Botones de `+1` / `-1` semitono, `+2` / `-2` tonos y selector directo de tonalidad.
- **Sistemas de cifrado**: Alterna con un solo clic entre **Cifrado Americano** (`C, D, E, F, G, A, B`) y **Cifrado Latino** (`Do, Re, Mi, Fa, Sol, La, Si`).
- **Calculadora de Cejilla / Capo**: Sugiere la posición óptima de cejilla para tocar con figuras abiertas más sencillas (G, C, D, Em, Am) manteniendo el tono sonoro original.
- **Diccionario visual de acordes**: Haz clic en cualquier acorde para ver el diagrama de digitación de guitarra con mástil, cuerdas, cejillas y dedos en verde esmeralda.

### 3. Editor Inteligente y Formato ChordPro
- **Soporte estándar ChordPro**: Letras con acordes intercalados `[Am]De música [F]ligera...`.
- **Conversor inteligente de tablaturas tradicionales**: Pega cualquier canción de la web o de *LaCuerda* (acordes arriba y letra abajo) y el botón **"Auto-formato ChordPro"** la convertirá automáticamente alineando cada acorde sobre su sílaba correspondiente.
- **Barra de inserción rápida de acordes**: Botones rápidos para insertar acordes y secciones (`[Intro]`, `[Coro]`, `[Verso]`, `[Solo]`).
- **Vista previa en tiempo real en pantalla dividida**.

### 4. Herramientas para Directo y Atril
- **Auto-scroll manos libres**: Velocidad regulable de 1x a 10x y atajo de teclado con la tecla `Espacio`.
- **Modo Escenario (Alto Contraste)**: Fondo negro puro y acordes en verde lima brillante para máxima visibilidad en directo.
- **Zoom de texto**: Botones `A-` y `A+` para ajustar el tamaño de fuente según la distancia del atril.
- **Metrónomo Web Audio integrado**: Indicador de compás (4/4, 3/4, 2/4, 6/8), sonido de clic, pulsos visuales y botón **TAP TEMPO**.

### 5. PWA y Almacenamiento Offline
- **100% Offline**: Todo tu repertorio se guarda localmente en el dispositivo.
- **Instalable**: Botón "Instalar" para agregarla a la pantalla de inicio en Android, iOS, Windows o Mac.
- **Respaldo y Restauración**: Exporta e importa tu biblioteca completa en formato JSON.

---

## 🛠️ Cómo Iniciar el Proyecto

### Modo Desarrollo
```bash
npm run dev
```

### Compilar para Producción
```bash
npm run build
```

---

## 🔐 Usuarios, Iglesias y Roles

Solo se puede usar la app iniciando sesión. Los usuarios los crea el **superadministrador** desde *Menú de iglesia → Administrar usuarios e iglesias*.

| Rol | Canciones (globales) | Cultos / Oraciones (por iglesia) | Panel de usuarios |
|---|---|---|---|
| **Superadmin** | Lee y edita | Todas las iglesias | ✅ |
| **Admin** | Lee y edita | Lee y edita los de su iglesia | ❌ |
| **Músico** | Solo lectura | Solo lectura de su iglesia | ❌ |

Las contraseñas que asigna el superadmin (al crear o restablecer un usuario) son **temporales**: en su siguiente inicio de sesión el usuario debe elegir una nueva antes de poder usar la app.

Un usuario puede pertenecer a varias iglesias con un rol distinto en cada una (p. ej. admin en Morelia y músico en CDMX). El rol que aplica es el de la iglesia seleccionada en el menú.

### Despliegue

La app está en **Vercel**, conectada a este repositorio de GitHub: **cada push a `main` se publica en producción** (https://lampei-chords.vercel.app) y las demás ramas generan una URL de vista previa. La base de datos es **Neon** (Postgres).

### Variables de entorno

Se configuran en Vercel y, para desarrollo, en `.env.local` (**nunca se versiona**; `.gitignore` ya excluye `.env*`):

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a Neon |
| `JWT_SECRET` | Firma de las sesiones. Mínimo 32 caracteres aleatorios, p. ej. `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` |

### Crear el primer superadmin

**Opción A (recomendada): desde Vercel.** Agrega en *Settings → Environment Variables*:

| Variable | Uso |
|---|---|
| `SUPERADMIN_USERNAME` | Nombre de usuario del superadmin (3–32 caracteres: minúsculas, números, `.` `_` `-`) |
| `SUPERADMIN_PASSWORD` | Contraseña inicial (mín. 8 caracteres) |
| `SUPERADMIN_NAME` | Opcional |
| `INITIAL_CHURCH_NAME` / `INITIAL_CHURCH_CITY` | Opcional (default: Lampei CDMX / CDMX) |

En el primer intento de login, **si no existe ningún usuario**, la app crea las tablas, la iglesia inicial (le asigna los cultos y oraciones existentes) y el superadmin. Si ya hay usuarios, estas variables se ignoran. En ese primer login la app te obliga a cambiar la contraseña; después **borra `SUPERADMIN_PASSWORD` de Vercel**.

**Opción B: script local** (también sirve para recuperar el acceso, porque sí sobrescribe la contraseña):

```bash
node --env-file=.env.local scripts/create-superadmin.mjs
```
