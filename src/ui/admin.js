/* =====================================================================
   MENU TÀI KHOẢN + BẢNG QUẢN TRỊ (giao diện Tailwind giống app giao hàng)
   - Đổi mật khẩu (mọi người)
   - Tài khoản & phân quyền, Sao lưu đám mây, Dữ liệu mẫu (chỉ quản trị)
   ===================================================================== */
import { session, can, ROLES } from '../services/session.js';
import { usersState } from '../services/usersState.js';
import { renderIcons } from '../delivery/icons.js';
import { showToast, showConfirm, closeModal } from '../delivery/app.js';
import { confirmResetData, confirmClearData, flushWrites } from '../delivery/data.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const authMsg = async (e) => (await import('../components/login.js')).authMessage(e);
const users = () => import('../services/users.js');
const backups = () => import('../services/cloudBackup.js');

const inputCls = 'w-full px-4 py-2.5 rounded-full bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0077FF]';
const btnPri = 'px-5 py-2.5 rounded-full bg-[#0077FF] hover:bg-[#005ED1] text-white text-xs font-bold shadow-pill disabled:opacity-60';
const btnSec = 'px-4 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50';
const ROLE_CHIP = { admin: 'bg-rose-50 text-rose-600', member: 'bg-blue-50 text-[#0077FF]', viewer: 'bg-slate-100 text-slate-600' };

let logoutFn = () => {};
export const setLogout = (fn) => { logoutFn = fn; };

/* ---------- menu tài khoản ở góc phải ---------- */
export function renderAccount() {
  const name = session.cloud ? (session.name || session.email) : 'Quản trị';
  const initials = name.split(/\s+/).filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase() || 'AD';
  document.getElementById('acct-avatar').textContent = initials;
  document.getElementById('acct-name').textContent = name;
  document.getElementById('acct-role').textContent = session.cloud ? (ROLES[session.role]?.label || session.role) : 'Chế độ cục bộ';

  const item = (act, icon, label, extra = '') => `<button type="button" data-admin="${act}" class="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 ${extra}"><i data-lucide="${icon}" class="w-4 h-4 text-slate-400"></i>${label}</button>`;
  const head = session.cloud
    ? `<div class="px-3 py-2 mb-1 border-b border-slate-100"><div class="text-xs font-bold text-slate-800 truncate">${esc(name)}</div><div class="text-[11px] text-slate-400 truncate">${esc(session.email)}</div></div>` : '';
  const rows = [];
  if (session.cloud) rows.push(item('chpw', 'key-round', 'Đổi mật khẩu'));
  if (can('admin') && session.cloud) {
    rows.push(item('users', 'users', 'Tài khoản & phân quyền'));
    rows.push(item('backups', 'cloud', 'Sao lưu đám mây'));
  }
  if (can('admin')) {
    rows.push(item('reset', 'rotate-ccw', 'Khôi phục dữ liệu mẫu'));
    rows.push(item('clear', 'eraser', 'Xoá toàn bộ dữ liệu', 'text-rose-600'));
  }
  if (session.cloud) rows.push(item('logout', 'log-out', 'Đăng xuất', 'text-rose-600'));
  document.getElementById('acct-menu').innerHTML = head + rows.join('');
  renderIcons();
}

function toggleAccountMenu(force) {
  const m = document.getElementById('acct-menu');
  m.classList.toggle('hidden', force === undefined ? !m.classList.contains('hidden') : !force);
}
window.toggleAccountMenu = () => toggleAccountMenu();
document.addEventListener('click', (e) => {
  if (!e.target.closest('#acct-wrap')) toggleAccountMenu(false);
  const a = e.target.closest('[data-admin]');
  if (!a) return;
  toggleAccountMenu(false);
  ({ chpw: changePasswordPanel, users: usersPanel, backups: backupsPanel, logout: () => logoutFn(),
    reset: () => confirmResetData(session.cloud ? safetyBackup : null),
    clear: () => confirmClearData(session.cloud ? safetyBackup : null) })[a.dataset.admin]?.();
});

/** Sao lưu trước thao tác nguy hiểm (đám mây) */
async function safetyBackup(note) {
  await flushWrites();
  await (await backups()).createBackup({ note });
}

/* ---------- khung modal quản trị ---------- */
function panel(title, html) {
  document.getElementById('admin-modal-title').textContent = title;
  document.getElementById('admin-modal-body').innerHTML = html;
  document.getElementById('admin-modal').classList.remove('hidden');
  renderIcons();
  return document.getElementById('admin-modal-body');
}
const field = (label, input) => `<label class="block space-y-1.5"><span class="text-[11px] font-bold text-slate-500 uppercase tracking-wide">${label}</span>${input}</label>`;
const errLine = '<p data-err class="text-xs font-semibold text-rose-600 min-h-[16px]"></p>';

/* ---------- đổi mật khẩu ---------- */
function changePasswordPanel() {
  const body = panel('Đổi mật khẩu', `<form class="space-y-4 max-w-sm">
      ${field('Mật khẩu hiện tại', `<input name="old" type="password" autocomplete="current-password" class="${inputCls}" required>`)}
      ${field('Mật khẩu mới (tối thiểu 6 ký tự)', `<input name="n1" type="password" autocomplete="new-password" class="${inputCls}" required>`)}
      ${field('Nhập lại mật khẩu mới', `<input name="n2" type="password" autocomplete="new-password" class="${inputCls}" required>`)}
      ${errLine}<button class="${btnPri}">Đổi mật khẩu</button></form>`);
  const f = body.querySelector('form');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const err = f.querySelector('[data-err]');
    if (f.n1.value.length < 6) return (err.textContent = 'Mật khẩu mới tối thiểu 6 ký tự.');
    if (f.n1.value !== f.n2.value) return (err.textContent = 'Hai mật khẩu mới không khớp.');
    try { await (await users()).changeOwnPassword(f.old.value, f.n1.value); closeModal('admin-modal'); showToast('Đã đổi mật khẩu!'); }
    catch (ex) { err.textContent = await authMsg(ex); }
  };
}

/* ---------- tài khoản & phân quyền ---------- */
export function usersPanel() {
  if (!can('admin')) return;
  const list = usersState.list;
  const rows = list.map((u) => `<tr class="border-b border-slate-100">
      <td class="py-3 pr-3"><div class="font-bold text-slate-800 text-xs">${esc(u.name || '')}${u.id === session.uid ? ' <span class="ml-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px]">Bạn</span>' : ''}</div><div class="text-[11px] text-slate-400">${esc(u.email)}</div></td>
      <td class="py-3 pr-3"><span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ROLE_CHIP[u.role] || ''}">${esc(ROLES[u.role]?.label || u.role)}</span></td>
      <td class="py-3 pr-3"><span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${u.active ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}">${u.active ? 'Đang hoạt động' : 'Đã khoá'}</span></td>
      <td class="py-3 text-right whitespace-nowrap"><button data-u-edit="${u.id}" class="${btnSec}">Sửa</button> <button data-u-reset="${u.id}" class="${btnSec}" title="Gửi email đặt lại mật khẩu">Đặt lại MK</button></td></tr>`).join('');
  const body = panel('Tài khoản & phân quyền', `
    <div class="flex items-center justify-between gap-3 mb-4"><p class="text-xs text-slate-500">Mỗi nhân viên dùng một email riêng để đăng nhập.</p>
      <button data-u-add class="${btnPri} flex items-center gap-1.5"><i data-lucide="plus" class="w-4 h-4"></i>Thêm tài khoản</button></div>
    <div class="overflow-x-auto"><table class="w-full text-left"><thead><tr class="text-[10px] uppercase tracking-wide text-slate-400"><th class="pb-2">Người dùng</th><th class="pb-2">Vai trò</th><th class="pb-2">Trạng thái</th><th></th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4" class="py-6 text-center text-xs text-slate-400">Đang tải danh sách…</td></tr>'}</tbody></table></div>
    <div class="mt-5 grid sm:grid-cols-3 gap-2">${Object.entries(ROLES).map(([k, r]) => `<div class="rounded-2xl bg-slate-50 p-3"><span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ROLE_CHIP[k]}">${r.label}</span><p class="text-[11px] text-slate-500 mt-2">${r.desc}</p></div>`).join('')}</div>
    <p class="text-[11px] text-slate-400 mt-4">Nhân viên nghỉ việc: bấm Sửa → bỏ tick “Đang hoạt động” để khoá tài khoản.</p>`);
  body.querySelector('[data-u-add]').onclick = () => userForm();
  body.querySelectorAll('[data-u-edit]').forEach((b) => { b.onclick = () => userForm(b.dataset.uEdit); });
  body.querySelectorAll('[data-u-reset]').forEach((b) => {
    b.onclick = async () => {
      const u = list.find((x) => x.id === b.dataset.uReset);
      try { await (await users()).sendReset(u.email); showToast('Đã gửi email đặt lại mật khẩu tới ' + u.email); }
      catch (ex) { showToast(await authMsg(ex), 'error'); }
    };
  });
}

function userForm(id) {
  const u = id ? usersState.list.find((x) => x.id === id) : null;
  const roleSel = `<select name="role" class="${inputCls}">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${(u?.role || 'member') === k ? 'selected' : ''}>${r.label} – ${r.desc}</option>`).join('')}</select>`;
  const body = panel(u ? `Sửa tài khoản ${u.email}` : 'Thêm tài khoản', `<form class="space-y-4 max-w-md">
      ${u ? '' : field('Email', `<input name="email" type="email" class="${inputCls}" required>`)}
      ${field('Họ tên', `<input name="name" class="${inputCls}" value="${esc(u?.name || '')}" required>`)}
      ${u ? '' : field('Mật khẩu ban đầu (tối thiểu 6 ký tự)', `<input name="password" type="text" class="${inputCls}" required>`)}
      ${field('Vai trò', roleSel)}
      ${u ? `<label class="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" name="active" ${u.active ? 'checked' : ''} class="w-4 h-4 accent-[#0077FF]"> Đang hoạt động (bỏ tick để khoá tài khoản)</label>` : ''}
      ${errLine}
      <div class="flex gap-2"><button type="button" data-back class="${btnSec}">← Quay lại</button><button class="${btnPri}">Lưu</button></div></form>`);
  const f = body.querySelector('form');
  body.querySelector('[data-back]').onclick = usersPanel;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const err = f.querySelector('[data-err]');
    const btn = f.querySelector('button:not([type])');
    const v = { name: f.name.value.trim(), role: f.role.value };
    if (!v.name) return (err.textContent = 'Nhập họ tên.');
    btn.disabled = true;
    try {
      const api = await users();
      if (u) {
        v.active = f.active.checked;
        if (u.id === session.uid && (!v.active || v.role !== 'admin')) throw { message: 'Không thể tự khoá hoặc hạ quyền tài khoản đang đăng nhập.' };
        await api.updateUser(u.id, v);
      } else {
        if (f.password.value.length < 6) throw { message: 'Mật khẩu tối thiểu 6 ký tự.' };
        await api.createUser({ ...v, email: f.email.value, password: f.password.value });
      }
      showToast('Đã lưu tài khoản!');
      setTimeout(usersPanel, 300);
    } catch (ex) { err.textContent = await authMsg(ex); btn.disabled = false; }
  };
}

/* ---------- sao lưu đám mây ---------- */
async function backupsPanel() {
  if (!can('admin')) return;
  const cb = await backups();
  const dt = (iso) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const what = (b) => (b.counts?.orders !== undefined
    ? `${b.counts.companies ?? 0} công ty · ${b.counts.orders ?? 0} đơn · ${b.counts.activities ?? 0} nhật ký`
    : '<span class="text-amber-600">Bản của app cũ (Phương Dung)</span>');
  const body = panel('Sao lưu đám mây', '<p class="text-xs text-slate-400">Đang tải danh sách…</p>');
  let list = [];
  try { list = await cb.listBackups(); } catch (e) { body.innerHTML = `<p class="text-xs text-rose-600">Không tải được danh sách: ${esc(e.code || e.message)}</p>`; return; }
  body.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <p class="text-xs text-slate-500 max-w-md">Tự động sao lưu mỗi ngày (giữ 30 bản gần nhất). Khôi phục sẽ thay toàn bộ dữ liệu hiện tại; app tự sao lưu dữ liệu hiện tại trước để có thể quay lại.</p>
      <button data-b-new class="${btnPri} flex items-center gap-1.5"><i data-lucide="cloud" class="w-4 h-4"></i>Sao lưu ngay</button></div>
    <p data-b-busy class="text-xs font-bold text-[#0077FF] min-h-[16px] mb-2"></p>
    <div class="overflow-x-auto"><table class="w-full text-left"><thead><tr class="text-[10px] uppercase tracking-wide text-slate-400"><th class="pb-2">Thời gian</th><th class="pb-2">Nội dung</th><th class="pb-2">Dung lượng</th><th></th></tr></thead><tbody>
    ${list.map((b) => `<tr class="border-b border-slate-100">
      <td class="py-3 pr-3"><div class="text-xs font-bold text-slate-800">${dt(b.createdAt)} <span class="ml-1 px-2 py-0.5 rounded-full text-[10px] ${b.auto ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-[#0077FF]'}">${b.auto ? 'Tự động' : 'Thủ công'}</span></div><div class="text-[11px] text-slate-400">${esc(b.note || '')} · ${esc(b.createdBy || '')}</div></td>
      <td class="py-3 pr-3 text-[11px] text-slate-500">${what(b)}</td>
      <td class="py-3 pr-3 text-[11px] text-slate-500">${kb(b.size || 0)}</td>
      <td class="py-3 text-right whitespace-nowrap">${b.counts?.orders !== undefined ? `<button data-b-restore="${b.id}" class="${btnSec}">Khôi phục</button> ` : ''}<button data-b-dl="${b.id}" class="${btnSec}">Tải về</button> <button data-b-del="${b.id}" class="${btnSec} text-rose-600">Xoá</button></td></tr>`).join('')
      || '<tr><td colspan="4" class="py-6 text-center text-xs text-slate-400">Chưa có bản sao lưu nào.</td></tr>'}
    </tbody></table></div>`;
  renderIcons();
  const busy = body.querySelector('[data-b-busy]');
  const run = async (msg, fn) => {
    body.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    busy.textContent = msg + ' Vui lòng không đóng trang.';
    try { await fn(); } catch (e) { showToast('Lỗi: ' + (e.code || e.message), 'error'); }
    backupsPanel();
  };
  body.querySelector('[data-b-new]').onclick = () => run('Đang sao lưu…', async () => { await flushWrites(); await cb.createBackup({ note: 'Sao lưu thủ công' }); showToast('Đã sao lưu lên đám mây!'); });
  body.querySelectorAll('[data-b-dl]').forEach((x) => {
    x.onclick = async () => {
      const data = await cb.loadBackup(x.dataset.bDl);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      a.download = `SaoLuu_${(data.exportedAt || '').slice(0, 10)}.json`;
      a.click();
    };
  });
  body.querySelectorAll('[data-b-del]').forEach((x) => {
    x.onclick = () => showConfirm('Xoá bản sao lưu?', 'Bản sao lưu này sẽ bị xoá vĩnh viễn.', () => run('Đang xoá…', () => cb.deleteBackup(x.dataset.bDel)));
  });
  body.querySelectorAll('[data-b-restore]').forEach((x) => {
    const b = list.find((y) => y.id === x.dataset.bRestore);
    x.onclick = () => showConfirm('Khôi phục bản sao lưu?', `Toàn bộ dữ liệu sẽ trở về thời điểm ${dt(b.createdAt)}. Dữ liệu nhập sau thời điểm này sẽ bị thay thế.`,
      () => run('Đang khôi phục…', async () => {
        await flushWrites();
        const n = await cb.restoreBackup(b.id, (m) => { busy.textContent = m; });
        showToast(`Đã khôi phục (${n} bản ghi)!`);
      }));
  });
}
