// Bendras kodas pokalbiams: naudoja index.html, pokalbis.html ir prasymai.html
const LIB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CONFIG = { apiKey: 'AIzaSyBfV5n1EVLsPKtC3U5yr8EZvT3RzhxKoyw', authDomain: 'prisijunk.firebaseapp.com', projectId: 'prisijunk', appId: '1:55655779497:web:45e0ecdf508fa5c7242db8' };

let ready;
export function firebase() {
  ready ??= Promise.all([import(LIB + 'firebase-app.js'), import(LIB + 'firebase-firestore.js')])
    .then(([A, F]) => { const app = A.initializeApp(CONFIG); return { app, F, db: F.getFirestore(app) }; })
    .catch(e => { ready = null; throw e; });
  return ready;
}

// 12 atsitiktinių ženklų, be panašių I, O, 0 ir 1
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => ABC[b & 31]).join('');
export const showCode = c => c.match(/.{4}/g).join('-');
export const readCode = t => { const c = t.toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-HJ-NP-Z2-9]{12}$/.test(c) ? c : ''; };

const timeout = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('laikas')), 15000))]);

export async function sendRequest(r) {
  const { F, db } = await firebase(), code = newCode(), ref = F.doc(db, 'prasymai', code), b = F.writeBatch(db);
  b.set(ref, { ...r, nauja: true, sukurta: F.serverTimestamp() });
  const text = `Laba diena, domina: ${r.zaidimas}.` + (r.klase ? ` Dalykas ir klasė: ${r.klase}.` : '');
  b.set(F.doc(F.collection(ref, 'zinutes')), { kas: 'mokytojas', tekstas: text, laikas: F.serverTimestamp() });
  await timeout(b.commit());
  return code;
}

export async function sendMessage(code, kas, tekstas) {
  const { F, db } = await firebase(), ref = F.doc(db, 'prasymai', code), b = F.writeBatch(db);
  b.set(F.doc(F.collection(ref, 'zinutes')), { kas, tekstas, laikas: F.serverTimestamp() });
  b.update(ref, { nauja: kas === 'mokytojas' });
  await timeout(b.commit());
}

// Rodo pokalbį elemente box ir atnaujina jį gyvai. Grąžina funkciją sekimui sustabdyti.
export async function watch(code, me, box, onState) {
  const { F, db } = await firebase();
  return F.onSnapshot(F.query(F.collection(db, 'prasymai', code, 'zinutes'), F.orderBy('laikas'), F.limitToLast(200)), s => {
    box.replaceChildren(...s.docs.map(d => {
      const x = d.data({ serverTimestamps: 'estimate' }), p = document.createElement('p'), t = document.createElement('small');
      p.className = x.kas === me ? 'me' : 'other';
      p.textContent = x.tekstas;
      t.textContent = `${x.kas === me ? 'Tu' : x.kas === 'autorius' ? 'Žaidimų autorius' : 'Mokytojas'}, ${x.laikas.toDate().toLocaleString('lt-LT', { dateStyle: 'short', timeStyle: 'short' })}`;
      p.append(t);
      return p;
    }));
    box.scrollTop = box.scrollHeight;
    onState(s.empty ? 'empty' : 'ok');
  }, e => { console.error(e); onState('error'); });
}

// Siuntimo laukelis: Enter siunčia, Shift+Enter pradeda naują eilutę
export function composer(form, send, err) {
  const area = form.querySelector('textarea'), btn = form.querySelector('button');
  area.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async e => {
    e.preventDefault();
    const text = area.value.trim();
    if (!text || btn.disabled) return;
    btn.disabled = true; err('');
    try { await send(text); area.value = ''; } catch (x) { console.error(x); err('Žinutės išsiųsti nepavyko. Pabandyk dar kartą.'); }
    btn.disabled = false; area.focus();
  };
}
