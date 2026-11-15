# Lámparas de pasillo

App móvil para controlar las lámparas de los pasillos y áreas comunes de las torres Norte y Sur: estado de cada lámpara, mensajes de status e insumos para WhatsApp, bodega e historial.

Se publica gratis en GitHub Pages y guarda los datos en Firebase (Firestore). Solo entran las personas que tú autorices con su cuenta de Google.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La app completa (pantallas, lógica y estilos). |
| `app-firebase.js` | Inicio de sesión con Google y conexión con Firestore. |
| `firebase-config.js` | Datos de tu proyecto de Firebase. Es el único archivo que debes editar. |
| `firestore.rules` | Reglas de acceso. Se pegan en la consola de Firebase; no hace falta subirlas. |
| `datos-iniciales.json` | Opcional. Inventario para cargar la primera vez. |

## Parte 1. Firebase

1. Entra a https://console.firebase.google.com con tu cuenta de Google y crea un proyecto (por ejemplo `lamparas-pasillo`). Google Analytics no es necesario.
2. En el proyecto, agrega una app web (ícono `</>`). No actives Firebase Hosting. Al terminar, la consola muestra un bloque `firebaseConfig`.
3. Abre `firebase-config.js` y reemplaza los seis valores por los de ese bloque.
4. Authentication: abre Authentication, entra a Método de acceso y habilita Google.
5. Firestore: abre Firestore Database, crea la base de datos en modo de producción y elige la región más cercana.
6. Reglas: en Firestore Database, pestaña Reglas, borra lo que haya, pega el contenido de `firestore.rules` y publica.
7. Personas autorizadas: en Firestore Database, pestaña Datos, crea la colección `personas`. Por cada persona agrega un documento:
   - ID del documento: su correo de Google en minúsculas, por ejemplo `nombre@gmail.com`.
   - Campo `edita`, tipo booleano: `true` si puede modificar, `false` si solo consulta.
   Agrégate primero a ti con `edita` en `true`.

## Parte 2. GitHub

1. Crea una cuenta en https://github.com si no tienes una.
2. Crea un repositorio nuevo, público, por ejemplo `lamparas-pasillo`. En el plan gratuito, GitHub Pages solo funciona con repositorios públicos. El código queda visible; los datos no, porque están en Firebase.
3. Sube los archivos de esta carpeta: en el repositorio, Add file, Upload files, arrastra todo y confirma con Commit changes.
4. Activa Pages: Settings, Pages, en Source elige Deploy from a branch, rama `main`, carpeta `/ (root)`, y guarda.
5. En uno o dos minutos la app queda en `https://TU_USUARIO.github.io/lamparas-pasillo/`.

## Parte 3. Conectar las dos partes

1. En Firebase, Authentication, Configuración, Dominios autorizados, agrega `TU_USUARIO.github.io`. Sin este paso el botón de Google muestra un error de dominio.
2. Abre la dirección de la app en el celular, entra con Google y verifica que ves las torres.
3. Para tenerla a mano, usa la opción del navegador Agregar a pantalla de inicio.

## Uso diario

- Dar acceso a alguien: agrega su correo en la colección `personas`.
- Quitar acceso: borra su documento de `personas`.
- Cambiar la app: sube el archivo nuevo al repositorio; Pages se actualiza solo.

## Pasar los datos desde la versión de Claude

Si ya registraste lámparas en la versión de Claude, el archivo `datos-iniciales.json` trae ese inventario. La primera vez que un editor abre la app con la base vacía, aparece el botón Importar inventario. Después de importar puedes borrar el archivo del repositorio.

El archivo refleja el inventario del momento en que se generó. Si seguiste registrando en la versión de Claude, pide una exportación nueva antes de importar.

## Límites del plan gratuito de Firebase

El plan Spark incluye 1 GiB de datos, 50,000 lecturas y 20,000 escrituras por día. Este uso queda muy por debajo: cada apertura de la app lee unas 45 lecturas y cada cambio son 2 escrituras.
