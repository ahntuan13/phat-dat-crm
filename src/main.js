/* =====================================================================
   ĐIỂM KHỞI ĐỘNG – B2B Flow (Quản lý giao hàng, hóa đơn & công nợ)
   - Chưa cấu hình Firebase → chế độ cục bộ (localStorage, coi như quản trị)
   - Có cấu hình (src/config/firebase-config.js) → đăng nhập Firebase,
     kiểm tra hồ sơ users/{uid}, đồng bộ dữ liệu realtime với Firestore
   ===================================================================== */
import './app.css';
import './delivery/app.js';
import * as data from './delivery/data.js';
import { renderIcons } from './delivery/icons.js';
import { showToast } from './delivery/app.js';
import { isCloudMode } from './config/env.js';
import { session, setSession, can, ROLES } from './services/session.js';
import { renderAccount, setLogout, usersPanel } from './ui/admin.js';

const setMode = (t) => { document.getElementById('data-mode').textContent = t; };
const boot = document.createElement('div');
boot.id = 'boot';
boot.className = 'fixed inset-0 z-[70] bg-[#F4F7FA] flex items-center justify-center text-sm font-semibold text-slate-500';
boot.textContent = 'Đang tải…';
document.body.appendChild(boot);
const hideBoot = () => boot.remove();

renderIcons();

if (!isCloudMode()) {
  setSession({ cloud: false, role: 'admin' });
  data.startLocal();
  renderAccount();
  setMode('Chế độ cục bộ: dữ liệu chỉ lưu trên trình duyệt này.');
  hideBoot();
} else {
  startCloud();
}

/** Chế độ đám mây: đăng nhập → hồ sơ users/{uid} → đồng bộ dữ liệu */
async function startCloud() {
  const [{ initFirebase }, { onAuthStateChanged, signOut }, { doc, getDoc }, login, users, cb] = await Promise.all([
    import('./config/firebase.js'), import('firebase/auth'), import('firebase/firestore'),
    import('./components/login.js'), import('./services/users.js'), import('./services/cloudBackup.js'),
  ]);
  const fb = initFirebase();
  setLogout(async () => { await signOut(fb.auth); location.reload(); });
  let started = false;
  let setupPending = false;
  const hooks = {
    onSetupStart: () => { setupPending = true; },
    onSetupEnd: (u) => { setupPending = false; if (u && fb.auth.currentUser) bootUser(u); },
  };
  const showLogin = (msg = '') => { hideBoot(); login.showLogin(fb, msg, hooks); };
  const deny = async (code) => { started = false; await signOut(fb.auth); showLogin(login.authMessage(code)); };

  async function bootUser(user) {
    if (started) return;
    started = true;
    try {
      const snap = await getDoc(doc(fb.db, 'users', user.uid));
      if (!snap.exists()) return deny('no-profile');
      const p = snap.data();
      if (p.active === false) return deny('locked');
      setSession({ cloud: true, uid: user.uid, email: user.email, name: p.name || user.email, role: p.role || 'viewer' });
      login.hideLogin();
      renderAccount();
      await data.startCloud(fb.db, {
        canWrite: () => can('write'),
        onError: (e) => showToast(e.code === 'permission-denied' ? 'Tài khoản đã bị khoá hoặc thu hồi quyền.' : 'Mất kết nối dữ liệu, đang thử lại…', 'error'),
      });
      hideBoot();
      setMode(`Dữ liệu dùng chung trên đám mây · ${session.email} · ${ROLES[session.role]?.label || session.role}`);
      if (can('admin')) {
        users.watchUsers(() => {
          if (!document.getElementById('admin-modal').classList.contains('hidden')
            && document.getElementById('admin-modal-title').textContent === 'Tài khoản & phân quyền') usersPanel();
        });
      }
      // sao lưu tự động mỗi ngày (chạy ngầm)
      setTimeout(async () => {
        try { if (await cb.autoBackupIfDue() && can('admin')) showToast('Đã tự động sao lưu dữ liệu hôm nay'); }
        catch (e) { console.warn('Auto backup failed', e); }
      }, 4000);
    } catch (e) {
      started = false;
      await signOut(fb.auth).catch(() => {});
      showLogin(login.authMessage(e));
    }
  }

  onAuthStateChanged(fb.auth, (user) => {
    if (setupPending) return;
    if (!user) { started = false; showLogin(); return; }
    bootUser(user);
  });
}
