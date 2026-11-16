// Conecta la app con Firebase: inicio de sesión (Google o correo y contraseña) y datos en Firestore.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, deleteUser,
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';
import { getFirestore, doc, collection, query, orderBy, limit, setDoc, getDoc, getDocs, writeBatch, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js';

const $ = (s) => document.querySelector(s);
const gate = $('#gate'), msg = $('#gate-msg'), pLogin = $('#gate-login'), pVerify = $('#gate-verify'), bOut = $('#gate-out'), gErr = $('#g-err');
const cfg = window.FIREBASE_CONFIG;

// Muestra una de las pantallas de entrada: cargando, login, verificar o denegado.
function pantalla(modo, texto) {
  msg.textContent = texto;
  pLogin.hidden = modo !== 'login';
  pVerify.hidden = modo !== 'verificar';
  bOut.hidden = !(modo === 'verificar' || modo === 'denegado');
}
function error(t) { gErr.textContent = t; gErr.hidden = !t; }

const ERR = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'Escribe un correo válido.',
  'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Usa Entrar, o Entrar con Google si es una cuenta de Google.',
  'auth/account-exists-with-different-credential': 'Ese correo ya entra con otro método. Usa el mismo con el que entraste la primera vez.',
  'auth/weak-password': 'La contraseña debe tener 8 caracteres o más.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet e intenta de nuevo.',
  'auth/operation-not-allowed': 'El acceso con correo y contraseña no está habilitado en Firebase.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.',
  'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase. Agrégalo en Authentication, Settings, Authorized domains.',
};
const textoError = (e) => ERR[e && e.code] || 'No se pudo completar. Intenta de nuevo.';
// Mismo formato que exigen las reglas de Firestore: el correo se usa como ID de documento.
const RE_CORREO = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const NO_HABILITADO = 'Este correo no está habilitado. Pide acceso a un administrador.';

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
  auth.languageCode = 'es';
  const fs = getFirestore(app);
  let started = false;

  // Lee el formulario de entrada. Devuelve null y muestra el motivo si algo falta.
  function datos(pideClave) {
    const mail = $('#g-mail').value.trim().toLowerCase();
    const pass = $('#g-pass').value;
    if (mail.length > 100 || !RE_CORREO.test(mail)) { error('Escribe un correo válido, por ejemplo nombre@yahoo.com.'); return null; }
    if (pideClave && pass.length < 8) { error('Escribe una contraseña de 8 caracteres o más.'); return null; }
    error('');
    return { mail, pass };
  }

  // Una cuenta sin acceso se elimina y vuelve a la pantalla de entrada con el motivo.
  let avisoLogin = '';
  async function expulsar(u, texto) {
    avisoLogin = texto;
    try { await deleteUser(u); } catch (e) { try { await signOut(auth); } catch (e2) { /* ya sin sesión */ } }
  }

  async function entrar(u, aviso) {
    if (started) return;
    if (!u) {
      pantalla('login', 'Entra con tu cuenta de Google o con tu correo y contraseña.');
      error(avisoLogin);
      avisoLogin = '';
      return;
    }
    const correo = (u.email || '').toLowerCase();
    if (!u.emailVerified) {
      // El enlace de confirmación se abre fuera de la app: se consulta de nuevo y se renueva la sesión.
      try { await u.reload(); if (u.emailVerified) await u.getIdToken(true); } catch (e) { /* se queda en la pantalla de confirmación */ }
    }
    if (!u.emailVerified) {
      // Cuenta creada por fuera de la app con un correo que nadie habilitó.
      let inv = null;
      try { inv = await getDoc(doc(fs, 'invitados', correo)); } catch (e) { inv = null; }
      if (inv && !inv.exists()) { await expulsar(u, NO_HABILITADO); return; }
      const conClave = u.providerData.some((p) => p.providerId === 'password');
      pantalla('verificar', aviso || (conClave
        ? 'Te enviamos un correo a ' + correo + '. Abre el enlace para confirmar tu dirección y vuelve a esta pantalla. Si no lo ves, revisa el spam.'
        : 'El correo ' + correo + ' aún no está confirmado. Pulsa Reenviar el correo, abre el enlace que te llega y vuelve a esta pantalla.'));
      return;
    }
    pantalla('cargando', 'Verificando acceso…');
    let persona = null;
    try { persona = await getDoc(doc(fs, 'personas', correo)); } catch (e) {
      pantalla('denegado', 'No se pudo verificar el acceso. Revisa tu conexión y vuelve a abrir la app.');
      return;
    }
    if (!persona.exists()) { await expulsar(u, 'La cuenta ' + correo + ' no está habilitada. Pide acceso a un administrador.'); return; }
    const edita = persona.data().edita === true;
    const esAdmin = persona.data().admin === true;
    const nombre = u.displayName || correo;
    started = true;
    gate.hidden = true;
    $('#app').hidden = false;
    $('#nav').hidden = false;
    $('#sess').textContent = 'Sesión: ' + correo + (esAdmin ? ' (administras)' : edita ? '' : ' (solo consulta)');
    if (edita) ofrecerImportacion(fs);
    window.LampApp.start({
      db: adapter(fs),
      uid: nombre,
      ro: !edita,
      me: correo,
      admin: esAdmin,
      // Lista de personas autorizadas; solo la usan los administradores.
      // Cada persona tiene un gemelo vacío en "invitados": es lo único que la pantalla de
      // entrada puede consultar sin sesión para saber si un correo puede crear cuenta.
      people: {
        watch: (next, err) => {
          let sincronizado = false;
          return onSnapshot(
            collection(fs, 'personas'),
            (s) => {
              const lista = s.docs.map((d) => ({ id: d.id, edita: d.data().edita === true, admin: d.data().admin === true }));
              if (!sincronizado) {
                sincronizado = true;
                lista.forEach(async (p) => {
                  try {
                    const ref = doc(fs, 'invitados', p.id);
                    if (!(await getDoc(ref)).exists()) await setDoc(ref, {});
                  } catch (e) { /* se reintenta en la próxima apertura */ }
                });
              }
              next(lista);
            },
            (e) => err && err(fail(e)),
          );
        },
        save: (mail, data) => {
          const b = writeBatch(fs);
          b.set(doc(fs, 'personas', mail), data);
          b.set(doc(fs, 'invitados', mail), {});
          return b.commit();
        },
        remove: (mail) => {
          const b = writeBatch(fs);
          b.delete(doc(fs, 'personas', mail));
          b.delete(doc(fs, 'invitados', mail));
          return b.commit();
        },
      },
      user: {
        profiles: async (ids) => {
          const o = {};
          ids.forEach((id) => { o[id] = { name: id, isMe: id === nombre }; });
          return o;
        },
      },
    });
  }

  $('#gate-in').addEventListener('click', () => {
    error('');
    signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => error(textoError(e)));
  });
  $('#gate-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = datos(true);
    if (d) signInWithEmailAndPassword(auth, d.mail, d.pass).catch((e) => error(textoError(e)));
  });
  $('#g-new').addEventListener('click', async () => {
    const d = datos(true);
    if (!d) return;
    // Registro cerrado: solo crea cuenta un correo que un administrador ya agregó.
    let inv;
    try { inv = await getDoc(doc(fs, 'invitados', d.mail)); } catch (e) {
      error('No se pudo comprobar el correo. Revisa tu conexión e intenta de nuevo.');
      return;
    }
    if (!inv.exists()) { error(NO_HABILITADO); return; }
    createUserWithEmailAndPassword(auth, d.mail, d.pass)
      .then((c) => sendEmailVerification(c.user))
      .catch((e) => error(textoError(e)));
  });
  $('#g-reset').addEventListener('click', () => {
    const d = datos(false);
    if (!d) return;
    sendPasswordResetEmail(auth, d.mail)
      .then(() => { msg.textContent = 'Si ese correo tiene cuenta, llegará un enlace para crear una contraseña nueva. Revisa también el spam.'; })
      .catch((e) => error(textoError(e)));
  });
  ['#g-mail', '#g-pass'].forEach((s) => $(s).addEventListener('input', () => error('')));

  $('#gate-check').addEventListener('click', () => {
    entrar(auth.currentUser, 'Todavía no aparece confirmado. Abre el enlace del correo y vuelve a pulsar Ya confirmé mi correo.');
  });
  $('#gate-resend').addEventListener('click', () => {
    const u = auth.currentUser;
    if (!u) return;
    sendEmailVerification(u)
      .then(() => { msg.textContent = 'Correo reenviado a ' + (u.email || '') + '. Abre el enlace y vuelve a esta pantalla. Revisa también el spam.'; })
      .catch((e) => { msg.textContent = textoError(e); });
  });

  const salir = () => signOut(auth).then(() => { if (started) location.reload(); });
  bOut.addEventListener('click', salir);
  $('#sess-out').addEventListener('click', salir);

  onAuthStateChanged(auth, (u) => entrar(u));
}
