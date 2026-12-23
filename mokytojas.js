// Bendras mokytojo prisijungimas visiems žaidimams (ta pati paskyra kaip „Serverio įsilaužime“).
// Naudojimas:  const M = await import('../Mano-zaidimai/mokytojas.js');
//              const st = await M.teacherLogin();   // mokytojo duomenys arba null, jei uždaryta
//              M.endTemporary();                    // uždarius mokytojo langą
const BASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CONFIG = { apiKey: 'AIzaSyBfV5n1EVLsPKtC3U5yr8EZvT3RzhxKoyw', authDomain: 'prisijunk.firebaseapp.com', projectId: 'prisijunk', appId: '1:55655779497:web:45e0ecdf508fa5c7242db8' };
const TEMP = 'mokytojas-laikinas';
let ready;
function fb() {
  ready ??= Promise.all(['app', 'auth', 'firestore'].map(x => import(`${BASE}firebase-${x}.js`))).then(async ([A, U, F]) => {
    const app = A.initializeApp(CONFIG), auth = U.getAuth(app);
    auth.languageCode = 'lt';
    await auth.authStateReady();
    return { U, F, auth, db: F.getFirestore(app) };
  }).catch(e => { ready = null; throw e; });
  return ready;
}
async function state() {
  const { F, auth, db } = await fb(), u = auth.currentUser;
  if (!u) return { user: null };
  const st = { user: u, email: u.email, verified: u.emailVerified, teacher: false, expired: null };
  if (!u.emailVerified) return st;
  const d = await F.getDoc(F.doc(db, 'mokytojai', u.email.toLowerCase()));
  if (d.exists()) {
    const x = d.data(), end = x.admin !== true && x.iki ? x.iki.toDate() : null;
    if (end && end <= new Date()) st.expired = end; else { st.teacher = true; st.admin = x.admin === true; st.until = end; }
  }
  return st;
}
const temp = v => { try { if (v === undefined) return sessionStorage.getItem(TEMP) === '1'; v ? sessionStorage.setItem(TEMP, '1') : sessionStorage.removeItem(TEMP); } catch {} return false; };
export async function teacherLogout() { temp(false); const { U, auth } = await fb(); await U.signOut(auth); }
// Jei „Likti prisijungus“ nepažymėta, uždarius mokytojo langą paskyra atjungiama
export async function endTemporary() { if (temp()) await teacherLogout(); }

const ERR = {
  'invalid-credential': 'Neteisingas el. paštas arba slaptažodis.', 'wrong-password': 'Neteisingas slaptažodis.', 'user-not-found': 'Tokios paskyros nėra.',
  'invalid-email': 'Neteisingas el. pašto adresas.', 'email-already-in-use': 'Su šiuo el. paštu paskyra jau yra. Prisijunk.', 'weak-password': 'Slaptažodis per trumpas: reikia bent 6 ženklų.',
  'too-many-requests': 'Per daug bandymų. Palauk kelias minutes.', 'network-request-failed': 'Nėra interneto ryšio.', 'missing-password': 'Įrašyk slaptažodį.', 'unavailable': 'Nėra ryšio su serveriu.'
};
const msg = e => { const c = String(e && (e.code || e.message) || e), k = Object.keys(ERR).find(x => c.includes(x)); return k ? ERR[k] : 'Nepavyko. Patikrink internetą ir pabandyk dar kartą.'; };

const CSS = `
:host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}
dialog{width:min(440px,calc(100% - 24px));border:0;border-radius:16px;padding:24px;background:#fff;color:#121a3d;font:16px/1.5 Rubik,system-ui,sans-serif}
dialog::backdrop{background:#0a1030cc}
h2{margin:0 0 6px;font-size:24px;line-height:1.15}p{margin:0 0 14px;overflow-wrap:anywhere}
label{display:block;font-weight:500;margin-bottom:12px}
input:not([type=checkbox]){display:block;width:100%;min-height:46px;margin-top:4px;padding:8px 12px;border:2px solid #c9cfe8;border-radius:10px;background:#fff;color:#121a3d;font:inherit}
.chk{display:flex;gap:10px;align-items:center;font-weight:400}.chk input{width:20px;height:20px;flex:none}
.row{display:flex;flex-wrap:wrap;gap:8px}
button{min-height:44px;padding:8px 16px;border:2px solid #c9cfe8;border-radius:10px;background:none;color:inherit;font:inherit;font-weight:500;cursor:pointer}
.main{background:#2146d6;border-color:#2146d6;color:#fff}button:disabled{opacity:.5}
.link{border:0;padding:8px 0;color:#2146d6;text-decoration:underline}a{color:#2146d6}
:focus-visible{outline:3px solid #ff5a45;outline-offset:2px}
#e{min-height:1.5em;margin:10px 0 0;color:#b3261e;font-weight:500}#e.ok{color:#17663a}`;

let open = null;
// once: mokinio įrenginys, todėl „Likti prisijungus“ nesiūloma
export function teacherLogin({ once = false } = {}) {
  return open ??= new Promise(resolve => {
    const host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><dialog aria-labelledby="t"><h2 id="t">Mokytojo prisijungimas</h2><div id="b"></div><p id="e" role="status"></p><button class="link" id="x" type="button">Uždaryti</button></dialog>`;
    document.body.append(host);
    const $ = id => root.getElementById(id), dlg = root.querySelector('dialog'), box = $('b');
    let ended = false;
    const say = (t, ok) => { $('e').textContent = t; $('e').className = ok ? 'ok' : ''; };
    const end = v => { if (ended) return; ended = true; open = null; dlg.close(); host.remove(); resolve(v); };
    const run = (btn, f) => async ev => {
      ev?.preventDefault(); if (btn.disabled) return;
      btn.disabled = true; say('');
      try { await f(); } catch (e) { console.error(e); say(msg(e)); }
      btn.disabled = false;
    };
    // žaidimo klaviatūros valdymas neturi girdėti, kas rašoma šiame lange
    ['keydown', 'keyup', 'keypress', 'paste'].forEach(k => host.addEventListener(k, e => e.stopPropagation()));
    $('x').onclick = () => end(null);
    dlg.oncancel = e => { e.preventDefault(); end(null); };

    async function show() {
      const st = await state();
      if (ended) return;
      if (!st.user) return form();
      if (st.teacher) return end(st);
      const p = document.createElement('p'), row = document.createElement('div'); row.className = 'row';
      const add = (t, f, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = cls; b.onclick = run(b, f); row.append(b); };
      const { U, auth } = await fb();
      const again = async () => { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); await show(); if (!ended) say(auth.currentUser.emailVerified ? 'Pilnos prieigos dar nėra.' : 'El. paštas dar nepatvirtintas.'); };
      box.replaceChildren(p, row);
      if (!st.verified) {
        p.textContent = `Patvirtinimo laišką išsiuntėme į ${st.email}. Paspausk laiške esančią nuorodą. Patikrink ir šlamšto aplanką.`;
        add('Patvirtinau', again, 'main');
        add('Siųsti dar kartą', async () => { await U.sendEmailVerification(auth.currentUser); say('Laiškas išsiųstas.', true); });
      } else {
        p.textContent = st.expired ? `Paskyros ${st.email} pilna versija baigėsi ${st.expired.toLocaleDateString('lt-LT')}. ` : `Paskyra ${st.email} dar neturi pilnos versijos. `;
        const a = document.createElement('a'); a.href = 'https://jokubas098.github.io/Mano-zaidimai/#pilna'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Prašyti prieigos';
        p.append(a);
        add('Tikrinti dar kartą', again, 'main');
      }
      add('Atsijungti', async () => { await teacherLogout(); await show(); });
    }
    function form() {
      box.innerHTML = `<p>Ta pati paskyra kaip „Serverio įsilaužime“.</p><form novalidate>
        <label>El. paštas<input id="m" type="email" autocomplete="username"></label>
        <label>Slaptažodis<input id="s" type="password" autocomplete="current-password"></label>
        <label class="chk" ${once ? 'hidden' : ''}><input id="r" type="checkbox">Likti prisijungus (tik savo kompiuteryje)</label>
        <div class="row"><button class="main" id="in">Prisijungti</button><button type="button" id="up">Sukurti paskyrą</button></div>
        <button type="button" class="link" id="rs">Pamiršau slaptažodį</button></form>`;
      const go = make => async () => {
        const m = $('m').value.trim(), s = $('s').value;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) throw { code: 'invalid-email' };
        if (!s) throw { code: 'missing-password' };
        const { U, auth } = await fb(), keep = !once && $('r').checked;
        await U.setPersistence(auth, keep ? U.browserLocalPersistence : U.browserSessionPersistence);
        if (make) await U.sendEmailVerification((await U.createUserWithEmailAndPassword(auth, m, s)).user);
        else await U.signInWithEmailAndPassword(auth, m, s);
        temp(!keep);
        await show();
      };
      root.querySelector('form').onsubmit = run($('in'), go(false));
      $('up').onclick = run($('up'), go(true));
      $('rs').onclick = run($('rs'), async () => {
        const m = $('m').value.trim(); if (!m) throw { code: 'invalid-email' };
        const { U, auth } = await fb(); await U.sendPasswordResetEmail(auth, m); say('Slaptažodžio keitimo nuoroda išsiųsta į el. paštą.', true);
      });
      $('m').focus();
    }
    box.innerHTML = '<p>Jungiamasi</p>';
    dlg.showModal();
    show().catch(e => { console.error(e); if (!ended) { box.replaceChildren(); say(msg(e)); } });
  });
}
