/* =====================================================================
   LƯU TRỮ DỮ LIỆU CỦA APP GIAO HÀNG
   - Chế độ cục bộ (chưa cấu hình Firebase): localStorage như file gốc.
   - Chế độ đám mây: mỗi công ty / đơn hàng / nhật ký là 1 document trong
     Firestore (companies, orders, activities). Mỗi lần lưu chỉ ghi phần
     thay đổi; thay đổi của người khác cập nhật realtime qua onSnapshot.
   ===================================================================== */
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore';
import { S, refreshAll, showToast, showConfirm, setHighlightDefault, sampleCompanies, sampleOrders, sampleActivities } from './app.js';

export { S };
export const COLS = ['companies', 'orders', 'activities'];
const LS_KEYS = { companies: 'b2b_saas_companies_v2', orders: 'b2b_saas_orders_v2', activities: 'b2b_saas_activities_v2' };

let mode = 'local';
let db = null;
let canWrite = () => true;
let remote = Object.fromEntries(COLS.map((c) => [c, {}]));   // id → JSON đã chuẩn hoá (bản trên máy chủ)
let pushQ = Promise.resolve();
let renderTimer = null;

/** JSON có thứ tự khoá cố định để so sánh thay đổi */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.keys(x).sort().reduce((o, kk) => ((o[kk] = x[kk]), o), {}) : x));

/** Thứ tự hiển thị: công ty theo thứ tự thêm; đơn hàng & nhật ký mới nhất lên đầu */
function sortRows(col, rows) {
  const ts = (r) => Number(r._ts) || 0;
  return rows.sort((a, b) => (col === 'companies' ? ts(a) - ts(b) : ts(b) - ts(a)));
}

/** Bộ dữ liệu mẫu (giữ đúng thứ tự của file gốc) */
function sampleData() {
  const base = Date.now();
  return {
    companies: sampleCompanies.map((c, i) => ({ ...structuredClone(c), _ts: base + i })),
    orders: sampleOrders.map((o, i) => ({ ...structuredClone(o), _ts: base - i })),
    activities: sampleActivities.map((a, i) => ({ ...structuredClone(a), _ts: base - i })),
  };
}
function setAll(data) { COLS.forEach((c) => { S[c] = data[c]; }); }

/* ---------- chế độ cục bộ ---------- */
export function startLocal() {
  mode = 'local';
  try {
    const saved = COLS.map((c) => localStorage.getItem(LS_KEYS[c]));
    if (saved.every(Boolean)) COLS.forEach((c, i) => { S[c] = JSON.parse(saved[i]); });
    else { setAll(sampleData()); saveState(); }
  } catch { setAll(sampleData()); }
  setHighlightDefault();
  refreshAll();
}

/* ---------- chế độ đám mây ---------- */
export function startCloud(firestore, opts = {}) {
  mode = 'cloud';
  db = firestore;
  canWrite = opts.canWrite || canWrite;
  remote = Object.fromEntries(COLS.map((c) => [c, {}]));
  setAll({ companies: [], orders: [], activities: [] });

  return new Promise((resolve, reject) => {
    const pending = new Set(COLS);
    COLS.forEach((col) => onSnapshot(collection(db, col), (snap) => {
      let changed = false;
      snap.docChanges().forEach((ch) => {
        const id = ch.doc.id;
        const i = S[col].findIndex((x) => x.id === id);
        if (ch.type === 'removed') {
          delete remote[col][id];
          if (i >= 0) { S[col].splice(i, 1); changed = true; }
          return;
        }
        const data = { ...ch.doc.data(), id };
        const c = canon(data);
        if (remote[col][id] === c) return; // thay đổi do chính mình vừa ghi
        remote[col][id] = c;
        if (i >= 0) S[col][i] = data; else S[col].push(data);
        changed = true;
      });
      if (changed) sortRows(col, S[col]);
      if (pending.size) {
        pending.delete(col);
        if (!pending.size) {
          // lần đầu dùng: chưa có dữ liệu → nạp bộ mẫu để xem thử (người có quyền nhập liệu)
          if (COLS.every((c) => !S[c].length) && canWrite()) { setAll(sampleData()); saveState(); }
          setHighlightDefault();
          refreshAll();
          resolve();
        }
      } else if (changed) scheduleRender();
    }, (err) => {
      if (pending.size) reject(err);
      else (opts.onError || console.error)(err);
    }));
  });
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => { setHighlightDefault(); refreshAll(); }, 150);
}

/** Đưa dữ liệu trên máy về đúng bản trên máy chủ (khi không có quyền ghi) */
function revertToRemote() {
  COLS.forEach((c) => { S[c] = sortRows(c, Object.values(remote[c]).map((x) => JSON.parse(x))); });
  setHighlightDefault();
}

/** Gọi sau mỗi lần thêm / sửa / xoá trong app */
export function saveState() {
  if (mode === 'local') {
    try { COLS.forEach((c) => localStorage.setItem(LS_KEYS[c], JSON.stringify(S[c]))); }
    catch { showToast('Không lưu được dữ liệu trên trình duyệt này!', 'error'); }
    return;
  }
  if (!canWrite()) {
    revertToRemote();
    showToast('Tài khoản “Chỉ xem” không sửa được dữ liệu.', 'error');
    setTimeout(refreshAll, 0);
    return;
  }
  const ops = [];
  COLS.forEach((col) => {
    const cur = {};
    S[col].forEach((r) => { if (r && r.id) cur[r.id] = canon(r); });
    for (const id in cur) if (remote[col][id] !== cur[id]) ops.push({ col, id, data: JSON.parse(cur[id]) });
    for (const id in remote[col]) if (!(id in cur)) ops.push({ col, id, del: true });
    remote[col] = cur;
  });
  if (!ops.length) return;
  pushQ = pushQ.then(() => commitOps(ops)).catch((e) => {
    console.error(e);
    showToast('Không ghi được lên máy chủ' + (e.code === 'permission-denied' ? ' (không có quyền)' : '') + '. Trang sẽ tải lại để đồng bộ.', 'error');
    setTimeout(() => location.reload(), 3000);
  });
}

async function commitOps(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    ops.slice(i, i + 400).forEach((o) => {
      const ref = doc(db, o.col, o.id);
      if (o.del) b.delete(ref); else b.set(ref, o.data);
    });
    await b.commit();
  }
}

/** Chờ các lần ghi đang chạy hoàn tất */
export const flushWrites = () => pushQ;

/* ---------- thao tác quản trị ---------- */
/** Đặt lại về dữ liệu mẫu. Đám mây: chỉ admin, tự sao lưu trước. */
export function confirmResetData(beforeChange) {
  const cloud = mode === 'cloud';
  showConfirm(
    'Khôi phục dữ liệu mẫu?',
    cloud ? 'TOÀN BỘ dữ liệu dùng chung sẽ được thay bằng 4 công ty và đơn hàng mẫu. App sẽ tự sao lưu dữ liệu hiện tại trước.'
      : 'Dữ liệu hiện tại sẽ được đặt lại về bộ 4 công ty khách hàng và đơn hàng mẫu ban đầu.',
    async () => {
      try { if (beforeChange) await beforeChange('Tự động trước khi khôi phục dữ liệu mẫu'); }
      catch (e) { return showToast('Không sao lưu được, đã huỷ thao tác: ' + (e.code || e.message), 'error'); }
      setAll(sampleData());
      setHighlightDefault();
      saveState();
      refreshAll();
      showToast('Đã khôi phục dữ liệu mẫu!', 'success');
    },
  );
}

/** Xoá toàn bộ dữ liệu để bắt đầu dùng thật. Đám mây: chỉ admin, tự sao lưu trước. */
export function confirmClearData(beforeChange) {
  showConfirm(
    'Xoá toàn bộ dữ liệu?',
    'Xoá hết công ty, đơn hàng và nhật ký (kể cả dữ liệu mẫu) để bắt đầu nhập dữ liệu thật. App sẽ tự sao lưu trước khi xoá.',
    async () => {
      try { if (beforeChange) await beforeChange('Tự động trước khi xoá toàn bộ dữ liệu'); }
      catch (e) { return showToast('Không sao lưu được, đã huỷ thao tác: ' + (e.code || e.message), 'error'); }
      setAll({ companies: [], orders: [], activities: [] });
      setHighlightDefault();
      saveState();
      refreshAll();
      showToast('Đã xoá toàn bộ dữ liệu.', 'success');
    },
  );
}
