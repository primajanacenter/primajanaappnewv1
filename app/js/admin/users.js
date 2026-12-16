/** admin/users.js: Pengguna, peran staf, hak akses manual. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, pending, fill, toast, modal, busyButton, field, chip, confirmBox } from '../ui.js';
import { can } from '../state.js';

const ROLE = { user: 'Pengguna', mentor: 'Mentor', admin_konten: 'Admin konten', admin_keuangan: 'Admin keuangan', superadmin: 'Superadmin' };
const MODS = ['cpns', 'tka', 'lpdp', 'stats', 'q', 'mentoring', 'jasa', 'press'];

export async function render() {
  const st = { q: '', role: '', page: 0 };
  const wrap = h('div');
  const draw = async () => {
    pending(wrap, 'table');
    const d = await api('adminUsersList', st);
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Cari email, nama, HP…', value: st.q, onchange: e => { st.q = e.target.value; st.page = 0; draw(); } });
    const role = h('select', { class: 'input', onchange: e => { st.role = e.target.value; st.page = 0; draw(); } }, h('option', { value: '', text: 'Semua peran' }), Object.entries(ROLE).map(([k, l]) => h('option', { value: k, text: l, selected: st.role === k })));
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Pengguna' }), h('h1', { text: 'Pengguna & peran' }), h('p', { text: d.total.toLocaleString('id-ID') + ' akun' })),
        can('users.manage') ? h('button', { class: 'btn btn-primary', text: 'Tambah staf / mentor', onclick: () => staffForm(draw) }) : null),
      h('div', { class: 'toolbar' }, q, role),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Nama', 'Peran', 'Status', 'Terdaftar', 'Login terakhir'].map(x => h('th', { text: x })))),
        h('tbody', null, d.users.map(u => h('tr', { class: 'click', onclick: () => detail(u.userId, draw) },
          h('td', null, h('div', { text: u.name || '-' }), h('div', { class: 'xsmall muted', text: u.email })),
          h('td', null, chip(ROLE[u.role] || u.role, u.role === 'user' ? '' : 'primary'), u.modules.length ? h('div', { class: 'xsmall muted', text: u.modules.join(', ') }) : null),
          h('td', null, chip(u.status, u.status === 'active' ? 'ok' : u.status === 'suspended' ? 'bad' : 'warn')),
          h('td', { text: fmt.date(u.createdAt) }), h('td', { text: u.lastLoginAt ? fmt.ago(u.lastLoginAt) : '-' })))))),
      h('div', { class: 'row', style: { marginTop: '12px' } },
        st.page > 0 ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Sebelumnya', onclick: () => { st.page--; draw(); } }) : null,
        (st.page + 1) * 50 < d.total ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Berikutnya', onclick: () => { st.page++; draw(); } }) : null));
  };
  await draw();
  return wrap;
}

async function detail(userId, reload) {
  const d = await api('adminUserDetail', { userId });
  const u = d.user;
  const body = h('div', { class: 'stack' });
  const m = modal(u.name || u.email, body, { wide: true });
  const roleSel = h('select', { class: 'input', disabled: !can('users.manage') }, Object.entries(ROLE).map(([k, l]) => h('option', { value: k, text: l, selected: u.role === k })));
  const modsBox = h('div', { class: 'row' }, MODS.map(x => h('label', { class: 'small' }, h('input', { type: 'checkbox', value: x, checked: u.modules.includes(x), disabled: !can('users.manage') }), ' ' + x)));
  const statusSel = h('select', { class: 'input', disabled: !can('users.manage') }, ['active', 'suspended'].map(s => h('option', { value: s, text: s === 'active' ? 'Aktif' : 'Dinonaktifkan', selected: u.status === s })));
  const saveBtn = h('button', { class: 'btn btn-primary btn-sm', text: 'Simpan peran' });
  saveBtn.addEventListener('click', busyButton(saveBtn, async () => {
    await api('adminSetUser', { userId, role: roleSel.value, status: statusSel.value, modules: [...modsBox.querySelectorAll('input:checked')].map(x => x.value) });
    toast('Disimpan.', 'ok'); reload();
  }));
  const scope = h('input', { class: 'input', placeholder: 'mis. cpns.premium' , list: 'scopes-dl' });
  const days = h('input', { class: 'input', type: 'number', min: '0', value: '30' });
  const note = h('input', { class: 'input', placeholder: 'alasan (kompensasi, hadiah, dll.)' });
  const grantBtn = h('button', { class: 'btn btn-secondary btn-sm', text: 'Beri / perpanjang' });
  grantBtn.addEventListener('click', busyButton(grantBtn, async () => { await api('adminGrantAccess', { email: u.email, scope: scope.value, days: days.value, note: note.value }); toast('Akses diberikan.', 'ok'); m.close(); detail(userId, reload); }));
  body.append(
    h('div', { class: 'form-grid' }, info('Email', u.email), info('HP', u.phone || '-'), info('Terdaftar', fmt.date(u.createdAt)), info('Sumber', u.source || '-'), info('Kredit mentoring', 'chat ' + d.credits.chat + ' · video ' + d.credits.video)),
    h('div', { class: 'panel stack' }, h('b', { text: 'Peran & status' }), h('div', { class: 'form-grid' }, field('Peran', roleSel), field('Status akun', statusSel)),
      h('div', null, h('div', { class: 'small muted', text: 'Batasi staf ke modul (kosong = semua modul):' }), modsBox), can('users.manage') ? h('div', null, saveBtn) : null),
    h('div', { class: 'panel stack' }, h('b', { text: 'Hak akses' }),
      d.access.length ? h('div', { class: 'list' }, d.access.map(a => h('div', { class: 'list-item' }, h('div', { class: 'grow' }, h('div', { class: 'title', text: a.label + ' (' + a.scope + ')' }), h('div', { class: 'sub', text: (a.lifetime ? 'selamanya' : 's.d. ' + fmt.date(a.accessUntil)) + ' · ' + a.source + (a.product ? ' · ' + a.product : '') })),
        chip(a.active ? 'aktif' : 'berakhir', a.active ? 'ok' : ''),
        can('users.manage') && a.active ? h('button', { class: 'btn btn-ghost btn-sm', text: 'Cabut', onclick: async () => { if (!await confirmBox('Cabut akses?', a.label + ' akan langsung berakhir.')) return; await api('adminGrantAccess', { email: u.email, scope: a.scope, revoke: true, note: 'dicabut admin' }); m.close(); detail(userId, reload); } }) : null))) : h('p', { class: 'muted small', text: 'Belum ada.' }),
      h('div', { class: 'form-grid' }, field('Scope', scope), field('Hari (0 = selamanya)', days), field('Catatan', note)), h('div', null, grantBtn)),
    d.transactions.length ? h('div', { class: 'panel' }, h('b', { text: 'Transaksi' }), h('div', { class: 'list', style: { marginTop: '8px' } }, d.transactions.map(t => h('div', { class: 'list-item' }, h('div', { class: 'grow' }, h('div', { class: 'title', text: t.planName }), h('div', { class: 'sub', text: fmt.dateTime(t.createdAt) + ' · ' + t.channel })), chip(t.status, t.status === 'paid' ? 'ok' : ''), h('b', { class: 'num', text: fmt.rp(t.amount) }))))) : null,
    d.orders.length ? h('div', { class: 'panel' }, h('b', { text: 'Order jasa' }), h('div', { class: 'list', style: { marginTop: '8px' } }, d.orders.map(o => h('a', { class: 'list-item', href: '#/admin/order?id=' + o.orderId }, h('div', { class: 'grow', text: o.orderId + ' · ' + o.serviceName }), chip(o.statusLabel))))) : null);
}

function info(k, v) { return h('div', null, h('div', { class: 'small muted', text: k }), h('b', { text: v })); }

function staffForm(reload) {
  const email = h('input', { class: 'input', type: 'email', required: true });
  const name = h('input', { class: 'input' });
  const role = h('select', { class: 'input' }, Object.entries(ROLE).filter(([k]) => k !== 'user').map(([k, l]) => h('option', { value: k, text: l })));
  const pw = h('input', { class: 'input', type: 'password', minlength: '8', placeholder: 'kosongkan bila staf login dengan Google' });
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan' });
  const f = h('form', { class: 'stack' }, h('div', { class: 'form-grid' }, field('Email', email), field('Nama', name), field('Peran', role), field('Kata sandi awal (opsional)', pw)), h('div', null, btn));
  const m = modal('Tambah staf / mentor', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => { await api('adminCreateStaff', { email: email.value, name: name.value, role: role.value, password: pw.value || undefined }); toast('Akun disimpan.', 'ok'); m.close(); reload(); })(); });
}
