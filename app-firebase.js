// Conecta la app con Firebase: inicio de sesión con Google y datos en Firestore.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';
import { getFirestore, doc, collection, query, orderBy, limit, setDoc, getDoc, getDocs, deleteDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js';

const $ = (s) => document.querySelector(s);
const gate = $('#gate'), msg = $('#gate-msg'), bIn = $('#gate-in'), bOut = $('#gate-out');
const cfg = window.FIREBASE_CONFIG;

// Traduce los códigos de error de Firestore a los que espera la app.
const CODES = { 'permission-denied': 'invalid_argument', 'unauthenticated': 'invalid_argument', 'resource-exhausted': 'quota_exceeded', 'unavailable': 'unavailable' };
const fail = (e) => ({ code: CODES[e && e.code] || 'unavailable' });
const wrapDoc = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });

function adapter(fs) {
  return {
    doc(path) {
      const ref = doc(fs, path);
      return {
        set: (data) => setDoc(ref, data).catch((e) => { throw fail(e); }),
        onSnapshot: (next, err) => onSnapshot(ref, (s) => next(wrapDoc(s)), (e) => err && err(fail(e))),
      };
    },
    collection(path) {
      const base = collection(fs, path);
      const make = (cons) => ({
        orderBy: (field, dir) => make(cons.concat([orderBy(field, dir || 'asc')])),
        limit: (n) => make(cons.concat([limit(n)])),
        onSnapshot: (next, err) => onSnapshot(
          cons.length ? query(base, ...cons) : base,
          (s) => next({ docs: s.docs.map(wrapDoc), metadata: s.metadata }),
          (e) => err && err(fail(e)),
        ),
      });
      return make([]);
    },
  };
}

// Si la base está vacía y el repositorio trae datos-iniciales.json, ofrece cargarlo una sola vez.
async function ofrecerImportacion(fs) {
  try {
    const vacia = (await getDocs(query(collection(fs, 'floors'), limit(1)))).empty;
    if (!vacia) return;
    const r = await fetch('datos-iniciales.json', { cache: 'no-store' });
    if (!r.ok) return;
    const datos = await r.json();
    const docs = [];
    ['floors', 'meta', 'log'].forEach((c) => {
      const o = datos && datos[c];
      if (o && typeof o === 'object') Object.keys(o).forEach((id) => docs.push([c, id, o[id]]));
    });
    if (!docs.length) return;
    const box = $('#imp'), txt = $('#imp-msg'), btn = $('#imp-go');
    let enCurso = false;
    txt.textContent = 'La base está vacía. Hay un inventario inicial listo para importar (' + docs.length + ' documentos).';
    box.hidden = false;
    btn.addEventListener('click', async () => {
      if (enCurso) return;
      enCurso = true;
      btn.textContent = 'Importando…';
      try {
        for (const [c, id, data] of docs) await setDoc(doc(fs, c, id), data);
        box.hidden = true;
      } catch (e) {
        enCurso = false;
        btn.textContent = 'Importar inventario';
        txt.textContent = 'No se pudo importar. Revisa la conexión e intenta de nuevo.';
      }
    });
  } catch (e) { /* sin datos iniciales: la app arranca vacía */ }
}

if (!cfg || !cfg.apiKey || !cfg.projectId || cfg.apiKey.indexOf('PEGA') === 0) {
  msg.textContent = 'Falta configurar Firebase. Completa el archivo firebase-config.js siguiendo el README.';
} else {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const fs = getFirestore(app);
  let started = false;

  bIn.addEventListener('click', () => {
    signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => {
      msg.textContent = e && e.code === 'auth/popup-blocked'
        ? 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.'
        : e && e.code === 'auth/unauthorized-domain'
          ? 'Este dominio no está autorizado en Firebase. Agrégalo en Authentication, Configuración, Dominios autorizados.'
          : 'No se pudo iniciar sesión. Intenta de nuevo.';
    });
  });
  const salir = () => signOut(auth).then(() => { if (started) location.reload(); });
  bOut.addEventListener('click', salir);
  $('#sess-out').addEventListener('click', salir);

  onAuthStateChanged(auth, async (u) => {
    if (started) return;
    if (!u) {
      msg.textContent = 'Entra con tu cuenta de Google para ver y actualizar el inventario.';
      bIn.hidden = false; bOut.hidden = true;
      return;
    }
    bIn.hidden = true;
    msg.textContent = 'Verificando acceso…';
    const correo = (u.email || '').toLowerCase();
    let persona = null;
    try { persona = await getDoc(doc(fs, 'personas', correo)); } catch (e) { persona = null; }
    if (!persona || !persona.exists()) {
      msg.textContent = 'La cuenta ' + correo + ' no está autorizada. Pide al administrador que agregue tu correo.';
      bOut.hidden = false;
      return;
    }
    const edita = persona.data().edita === true;
    const nombre = u.displayName || correo;
    started = true;
    gate.hidden = true;
    $('#app').hidden = false;
    $('#nav').hidden = false;
    const esAdmin = persona.data().admin === true;
    $('#sess').textContent = 'Sesión: ' + correo + (esAdmin ? ' (administras)' : edita ? '' : ' (solo lectura)');
    if (edita) ofrecerImportacion(fs);
    window.LampApp.start({
      db: adapter(fs),
      uid: nombre,
      ro: !edita,
      me: correo,
      admin: esAdmin,
      // Lista de personas autorizadas; solo la usan los administradores.
      people: {
        watch: (next, err) => onSnapshot(
          collection(fs, 'personas'),
          (s) => next(s.docs.map((d) => ({ id: d.id, edita: d.data().edita === true, admin: d.data().admin === true }))),
          (e) => err && err(fail(e)),
        ),
        save: (mail, data) => setDoc(doc(fs, 'personas', mail), data),
        remove: (mail) => deleteDoc(doc(fs, 'personas', mail)),
      },
      user: {
        profiles: async (ids) => {
          const o = {};
          ids.forEach((id) => { o[id] = { name: id, isMe: id === nombre }; });
          return o;
        },
      },
    });
  });
}
