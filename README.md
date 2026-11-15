# Lámparas de pasillo

App móvil para controlar las lámparas de los pasillos y áreas comunes de las torres Norte y Sur: estado de cada lámpara, mensajes de status e insumos para WhatsApp, bodega e historial.

Se publica gratis en GitHub Pages y guarda los datos en Firebase (Firestore). Solo entran las personas autorizadas, con su cuenta de Google.

## Qué inventaría

| Sección | Contenido |
| --- | --- |
| Torre Norte | 14 pisos de 6 lámparas, más PB, cuarto de basura, cuarto eléctrico y cuarto de bombas. |
| Torre Sur | 17 pisos de 4 lámparas, más PB, cuarto de basura, cuarto eléctrico y cuarto de bombas. |
| Comunes | Entrada principal, pasillo central (centro, ala norte y ala sur), patio central, patio trasero y salón de fiestas. |

Los pisos tienen cantidad fija de lámparas. En las áreas, las lámparas se agregan y se quitan desde la app.

Estados de una lámpara: Ok, Falla, Baja luminosidad e Intermitente. Cualquier estado distinto de Ok pide una pieza en Insumos: el driver de su potencia si la lámpara lleva driver, o la lámpara completa si no lleva.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La app completa (pantallas, lógica y estilos). |
| `app-firebase.js` | Inicio de sesión con Google y conexión con Firestore. |
| `firebase-config.js` | Datos del proyecto de Firebase. |
| `firestore.rules` | Reglas de acceso. Se pegan en la consola de Firebase; subirlas al repositorio es opcional. |

## Permisos

Cada persona es un documento de la colección `personas` en Firestore. El ID del documento es su correo de Google en minúsculas.

| Permiso | Campos | Qué puede hacer |
| --- | --- | --- |
| Solo consulta | `edita: false` | Ver el estado de las lámparas, la bodega y los insumos requeridos, y preparar el mensaje de status. No ve el historial ni el mensaje de solicitud. |
| Registra lámparas | `edita: true` | Lo anterior, más cambiar lámparas, bodega y áreas, enviar la solicitud de insumos y ver el historial. |
| Administra | `edita: true`, `admin: true` | Lo anterior, más agregar, cambiar y quitar personas desde la pestaña Personas. |

El primer administrador se crea a mano en la consola de Firebase: en su documento de `personas` se agrega el campo `admin`, tipo boolean, valor `true`. Desde ahí, los demás se manejan en la app. Un administrador no puede quitarse a sí mismo.

## Instalación desde cero

### Parte 1. Firebase

1. Entra a https://console.firebase.google.com y crea un proyecto. Google Analytics no es necesario.
2. Agrega una app web (ícono `</>`), sin Firebase Hosting. Copia los seis valores del bloque `firebaseConfig` en `firebase-config.js`.
3. Authentication: en Sign-in method, habilita Google.
4. Firestore: crea la base de datos en modo de producción.
5. Reglas: en Firestore, pestaña Rules, pega el contenido de `firestore.rules` y publica.
6. En Firestore, pestaña Data, crea la colección `personas` con tu documento: ID igual a tu correo en minúsculas, campos `edita` y `admin` en `true` (boolean).

### Parte 2. GitHub

1. Crea un repositorio público. En el plan gratuito, GitHub Pages solo funciona con repositorios públicos. El código queda visible; los datos no, porque están en Firebase.
2. Sube los archivos con Add file, Upload files.
3. En Settings, Pages, elige Deploy from a branch, rama `main`, carpeta `/ (root)`.
4. La app queda en `https://TU_USUARIO.github.io/NOMBRE_DEL_REPOSITORIO/`.

### Parte 3. Conectar

1. En Firebase, Authentication, Settings, Authorized domains, agrega `TU_USUARIO.github.io`.
2. Abre la app en el celular y entra con Google.

## Actualizar la app

1. Sube los archivos cambiados al repositorio con Add file, Upload files. Los archivos con el mismo nombre se reemplazan.
2. Si cambió `firestore.rules`, pega el contenido nuevo en Firestore, pestaña Rules, y publica.
3. Espera uno o dos minutos y recarga la app. Si sigues viendo la versión anterior, cierra la pestaña y vuelve a abrirla.

## Límites del plan gratuito de Firebase

El plan Spark incluye 1 GiB de datos, 50,000 lecturas y 20,000 escrituras por día. Este uso queda muy por debajo: cada apertura de la app hace unas 60 lecturas y cada cambio son 2 escrituras.
