# Lámparas de pasillo

App móvil para controlar las lámparas de los pasillos y áreas comunes de las torres Norte y Sur: estado de cada lámpara, mensajes de status e insumos para WhatsApp, bodega e historial.

Se publica gratis en GitHub Pages y guarda los datos en Firebase (Firestore). Solo entran las personas autorizadas, con su cuenta de Google.

## Qué inventaría

| Sección | Contenido |
| --- | --- |
| Torre Norte | 14 pisos de 6 lámparas, más PB, cuarto de basura, cuarto eléctrico y cuarto de bombas. |
| Torre Sur | 17 pisos de 4 lámparas, más PB, cuarto de basura, cuarto eléctrico y cuarto de bombas. |
| Comunes | Entrada principal, pasillo central (centro, ala norte y ala sur), patio central, patio trasero y salón de fiestas. |
| Estacionamiento | Secciones Norte, Centro y Sur con 18 niveles cada una (un administrador ajusta entre 1 y 30), más la rampa de entrada/salida. El nivel 1 es el de la entrada. |

Los pisos de las torres tienen cantidad fija de lámparas. En las áreas, los niveles y la rampa, las lámparas se agregan y se quitan desde la app. Las lámparas de emergencia se pueden agregar en cualquier lugar. En los pisos de las torres van en una fila "Emerg." debajo de cada piso: se muestran con el botón "+ Emergencias por piso" o desde la ficha de cualquier lámpara del piso, con "+ Emergencia en este piso". Después de cargar un piso, "Copiar estas emergencias a los pisos sin emergencias de la torre" repite esas lámparas en el resto.

Tipos de lámpara:

| Tipo | Falla o intermitencia | Baja luminosidad |
| --- | --- | --- |
| Panel con driver (genérico 18, 24 o 36 W, o modelo del catálogo) | El driver de su potencia. | La lámpara completa. |
| Panel sin driver | La lámpara completa. | La lámpara completa. |
| Vapoleta, reflector u otro modelo sin driver | La unidad completa. | La unidad completa. |
| Lámpara T8 de dos tubos de 120 cm | Por tubo eliges: tubo, sócate T8 o ambos. | El tubo. |
| Bombillo E27 (60 o 100 W) | Eliges: bombillo, sócate E27 o ambos. | El bombillo. |
| Lámpara de emergencia (genérica o modelo del catálogo) | La unidad completa. | La unidad completa. |

Cualquier tipo se puede agregar en cualquier área, nivel o en la rampa. En los pisos de las torres, cada lámpara puede ser un panel genérico o un modelo del catálogo; se cambia desde la ficha de la lámpara, campo Modelo.

## Insumos por zona

La pestaña Insumos tiene dos vistas; la app recuerda la última que usaste.

- Total: lo requerido, lo que hay en bodega y lo que hay que pedir, por pieza.
- Por zona: lo requerido en Torre Norte, Torre Sur, Áreas comunes y Estacionamiento, con su total por columna. Las áreas de cada torre (PB y cuartos) cuentan para su torre. Como la bodega es una sola, lo que hay que pedir solo se calcula en la vista Total.

El mensaje de solicitud termina con un bloque "Requerido por zona" con el mismo desglose: cada zona en negrita y una pieza por renglón, con viñeta.

## Catálogo de modelos

La pestaña Modelos, visible solo para administradores, guarda los modelos instalados: por ejemplo D-LPL-36W, una vapoleta LED o reflectores de 12, 24 o 50 W. Cada modelo lleva código o nombre, familia (panel, vapoleta, reflector, otro o emergencia), potencia y, en paneles y "otro", si lleva driver.

- Un modelo nuevo aparece al instante en el menú Agregar de todos los celulares. No hay que tocar el código ni subir archivos.
- Cada modelo suma su fila en Insumos y en la bodega. Los drivers se comparten por potencia.
- Un modelo en uso no se borra: se desactiva, deja de aparecer en Agregar y las lámparas que ya lo tienen siguen igual. Uno sin uso se puede borrar.
- Las lámparas del catálogo llevan un punto azul.
- La T8 y los bombillos E27 siguen siendo tipos fijos, porque tienen tubos y sócates.

Estados de una lámpara: Ok, Falla, Baja luminosidad e Intermitente.

## Mensaje de status e imagen

La hoja "Preparar mensaje de status" arma el texto y, además, una imagen. Hay dos tipos de imagen; la app recuerda el último que usaste.

Las dos imágenes abren con la misma cabecera:

- Debajo de "Status de iluminación", el nombre de la zona (Torre Norte, Torre Sur, Áreas compartidas, Estacionamiento o Todas las áreas) al mismo tamaño, en negrita y subrayado. El piso o la sección y la fecha van en la línea gris de abajo.
- El porcentaje grande es de lámparas encendidas. Falla e intermitente cuentan como apagadas; baja luminosidad alumbra, así que cuenta como encendida.
- Cuatro casillas con el número de cada estado: Falla, Intermitente, Baja luz y Ok. Las que están en cero salen en gris.
- Una frase con lo que hay que reemplazar, por ejemplo "44 lámparas a reemplazar: 1 por falla y 43 por baja luminosidad".

Después:

- Resumen con novedades: una barra por sección con sus novedades a la derecha, las novedades principales y los insumos a pedir.
- Completo piso a piso: por cada torre, piso, área y nivel, sus lámparas dibujadas con el color de su estado y, a la derecha, cuántas tienen cada novedad. No lleva la lista de novedades ni los insumos. Los niveles y áreas sin lámparas se resumen en una línea.

El mensaje de texto empieza con la misma frase de resumen, y la distribución, los drivers, las áreas y las novedades van en renglones con viñeta.

Las dos sirven para todo, una torre, una sección o un solo piso, según lo que elijas en Sección y Parte.

- Compartir imagen y texto: abre el menú de compartir del celular (Android con Chrome, iPhone con Safari). Eliges WhatsApp y el chat.
- Guardar imagen: la descarga, para adjuntarla en WhatsApp Web u otro lugar.
- Solo texto por WhatsApp: igual que antes.

Algunas versiones de WhatsApp descartan el texto cuando llega junto a una imagen; en ese caso, envía el texto aparte.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Las pantallas y los estilos. |
| `app.js` | La lógica de la app. |
| `app-firebase.js` | Inicio de sesión con Google y conexión con Firestore. |
| `firebase-config.js` | Datos del proyecto de Firebase. |
| `firestore.rules` | Reglas de acceso. Se pegan en la consola de Firebase; subirlas al repositorio es opcional. |

## Permisos

Cada persona es un documento de la colección `personas` en Firestore. El ID del documento es su correo de Google en minúsculas.

| Permiso | Campos | Qué puede hacer |
| --- | --- | --- |
| Solo consulta | `edita: false` | Ver el estado de las lámparas, la bodega y los insumos requeridos. No ve el historial ni los mensajes de status y de solicitud. |
| Registra lámparas | `edita: true` | Lo anterior, más cambiar lámparas, bodega y áreas, enviar los mensajes de status y de solicitud, y ver el historial. |
| Administra | `edita: true`, `admin: true` | Lo anterior, más agregar, cambiar y quitar personas en la pestaña Personas, manejar el catálogo en la pestaña Modelos y ajustar los niveles del estacionamiento. |

El primer administrador se crea a mano en la consola de Firebase: en su documento de `personas` se agrega el campo `admin`, tipo boolean, valor `true`. Desde ahí, los demás se manejan en la app. Un administrador no puede quitarse a sí mismo.

## Cómo entra cada persona

- Con Google: botón Entrar con Google. Sirve para Gmail y para cualquier cuenta de Google.
- Con otro correo (Yahoo, Outlook, etc.): la primera vez escribe su correo y una contraseña de 8 caracteres o más y pulsa Crear cuenta. Le llega un correo con un enlace para confirmar su dirección; después de abrirlo vuelve a la app y pulsa Ya confirmé mi correo. Desde entonces entra con Entrar.

## Registro cerrado

La app es privada. Solo los correos que un administrador agregó en Personas pueden crear cuenta o entrar.

- Crear cuenta: la app comprueba primero que el correo esté habilitado. Si no lo está, responde "Este correo no está habilitado" y no crea nada.
- Entrar con Google: si la cuenta no está en la lista, la app la elimina y muestra el mismo aviso.
- Reglas de Firestore: una cuenta que no está en la lista, o que no confirmó su correo, no puede leer ni escribir ningún dato, aunque se salte la app.
- Candado final: cuando todas las personas ya tengan cuenta, en la consola de Firebase, Authentication, Settings, User actions, desmarca "Enable create (sign-up)". Desde ese momento nadie puede crear cuentas por ninguna vía. Para sumar a alguien, márcalo de nuevo mientras esa persona se registra.

La colección `invitados` es un espejo de `personas` con documentos vacíos. Es lo único que se puede consultar sin sesión, y solo por correo exacto: responde si ese correo existe, sin listar a nadie ni mostrar permisos. La app la mantiene sola.

## Seguridad

- Correos: se usan como identificador de documento, así que se validan en la app y en las reglas (minúsculas, sin barras ni espacios, 100 caracteres como máximo).
- Datos: las reglas limitan qué documentos existen, qué campos llevan y su tamaño. La app además limpia cada valor al leerlo. La bodega no tiene claves fijas, porque suma una pieza por modelo; ahí las reglas limitan la cantidad y la app descarta al leer cualquier clave que no reconozca.
- Pantalla: los correos y nombres se muestran siempre como texto, nunca como HTML.
- Política de seguridad de contenido: la página solo ejecuta sus propios archivos y los de Firebase y Google. Está en la etiqueta `Content-Security-Policy` de `index.html`. Si alguna vez la entrada con Google deja de abrir, revisa primero esa línea.
- Permisos: se aplican en las reglas de Firestore, no solo ocultando botones.

## Instalación desde cero

### Parte 1. Firebase

1. Entra a https://console.firebase.google.com y crea un proyecto. Google Analytics no es necesario.
2. Agrega una app web (ícono `</>`), sin Firebase Hosting. Copia los seis valores del bloque `firebaseConfig` en `firebase-config.js`.
3. Authentication: en Sign-in method, habilita Google y también Email/Password (sin activar "Email link").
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

El plan Spark incluye 1 GiB de datos, 50,000 lecturas y 20,000 escrituras por día. Este uso queda muy por debajo: cada apertura de la app hace unas 155 lecturas y cada cambio son 2 escrituras.
