/** rewards.js: Hadiah Primajana (referral): kode, bagikan, saldo hadiah, tarik saldo, simulasi, riwayat. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, icon, toast, modal, field, busyButton } from '../ui.js';
import { appbar, illus, steps, shareLink } from '../portal-ui.js';

export async function render() {
  const r = await api('getRewards', {});
  const pct = r.ratePct || 2;
  const msg = 'Yuk gabung Primajana! Pakai kode ' + r.code + ' atau daftar lewat tautan ini: ' + r.link;
  const copy = (t, ok) => navigator.clipboard?.writeText(t).then(() => toast(ok, 'ok')).catch(() => toast(t));
  const simIn = h('input', { class: 'input', type: 'number', min: 0, value: 350000, inputmode: 'numeric' });
  const simOut = h('b', { text: fmt.rp(350000 * pct / 100) });
  simIn.addEventListener('input', () => { simOut.textContent = fmt.rp(Math.floor((Number(simIn.value) || 0) * pct / 100)); });
  const s = r.stats || {};
  const p = r.program || {};
  const withdraw = h('button', { class: 'pa-btn pa-btn-o pa-btn-sm', type: 'button', text: r.openRequest ? 'Sedang diproses' : 'Tarik Saldo', disabled: r.openRequest || null, onclick: () => withdrawModal(r) });
  const hist = r.commissions.length || r.payouts.length;
  return h('div', { class: 'pa-page narrow' },
    appbar('Hadiah Primajana', { action: h('a', { href: '#syarat-hadiah', onclick: e => { e.preventDefault(); document.getElementById('syarat-hadiah')?.scrollIntoView({ behavior: 'smooth' }); }, text: 'S&K' }) }),
    h('section', { class: 'ph-reward' }, h('div', null, h('span', { class: 'pa-eyebrow', text: 'Referral' }), h('h3', { text: 'Ajak teman, dapat ' + pct + '%' }),
      h('p', { text: 'Dapatkan ' + pct + '% dari biaya layanan setiap teman yang bergabung lewat kodemu.' })), h('div', { class: 'ph-reward-ill', html: illus('gift') })),
    h('section', { class: 'pa-card stack' }, h('small', { class: 'pa-muted', text: 'Kode referral kamu' }),
      h('div', { class: 'pr-code' }, h('b', { text: r.code }), h('button', { class: 'pa-btn pa-btn-o pa-btn-sm', type: 'button', text: 'Salin', onclick: () => copy(r.code, 'Kode disalin.') })),
      h('div', { class: 'pr-share' }, h('a', { class: 'wa', href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener' }, icon('message', 16), 'WhatsApp'),
        h('button', { type: 'button', onclick: () => copy(r.link, 'Tautan disalin.') }, icon('link', 16), 'Salin Link'),
        h('button', { type: 'button', onclick: () => shareLink(r.link, 'Gabung Primajana') }, icon('share', 16), 'Lainnya'))),
    h('section', { class: 'pr-balance' }, h('div', { class: 'top' }, h('div', null, h('small', { text: 'Saldo hadiah' }), h('div', { class: 'big', text: fmt.rp(s.available || 0) })), withdraw),
      h('div', { class: 'stats' }, h('div', null, h('small', { text: 'Teman bergabung' }), h('b', { text: String(r.friends || 0) })), h('div', null, h('small', { text: 'Transaksi teman' }), h('b', { text: String(s.count || 0) }))),
      s.holding ? h('small', { text: fmt.rp(s.holding) + ' sedang dalam masa tunggu ' + (p.holdDays || 7) + ' hari sebelum bisa ditarik.' }) : null),
    steps([['Bagikan kodemu', 'Kirim kode atau link referral ke teman.'], ['Teman bergabung', 'Teman mendaftar dan memakai layanan Primajana dengan kodemu.'], ['Dapat hadiah ' + pct + '%', pct + '% dari biaya layanan teman masuk ke saldo hadiahmu.']], { title: 'Cara Kerjanya', accentLast: false }),
    h('section', { class: 'pa-card stack' }, h('h3', { class: 'pa-card-title', text: 'Simulasi Hadiah' }), field('Biaya layanan yang dipakai teman (Rp)', simIn), h('div', { class: 'pr-sim' }, h('span', { class: 'pa-muted', text: 'Hadiah kamu (' + pct + '%)' }), simOut)),
    h('section', { class: 'pa-card stack' }, h('h3', { class: 'pa-card-title', style: { textAlign: 'center' }, text: 'Riwayat Referral' }),
      hist ? h('div', { class: 'pa-list' }, r.payouts.map(x => h('div', { class: 'pa-li' }, h('span', { class: 'ico' }, icon('wallet', 20)), h('div', { class: 'grow' }, h('b', { text: 'Tarik saldo ' + fmt.rp(x.gross) }), h('small', { text: fmt.date(x.requestedAt) + ' · ' + ({ requested: 'Diproses admin', paid: 'Sudah ditransfer', rejected: 'Ditolak' }[x.status] || x.status) })))),
        r.commissions.map(c => h('div', { class: 'pa-li' }, h('span', { class: 'ico', style: { background: 'var(--po-soft)', color: 'var(--po)' } }, icon('gift', 20)), h('div', { class: 'grow' }, h('b', { text: '+' + fmt.rp(c.commission) }), h('small', { text: (c.product || 'Layanan') + ' · ' + fmt.date(c.at) })),
          h('span', { class: 'pa-tag ' + ({ available: 'ok', holding: 'warn', paid: '', void: 'bad', requested: 'violet' }[c.state] || ''), text: { available: 'Tersedia', holding: 'Masa tunggu', paid: 'Dicairkan', void: 'Batal', requested: 'Diajukan' }[c.state] || c.state }))))
        : h('div', { class: 'pa-empty', style: { padding: '8px' } }, h('span', { class: 'pa-back', style: { width: '56px', height: '56px', borderRadius: '50%' } }, icon('users', 24)), h('p', { text: 'Belum ada teman yang bergabung. Bagikan kodemu untuk mulai mengumpulkan hadiah.' }))),
    h('section', { class: 'pa-card', id: 'syarat-hadiah' }, h('h3', { class: 'pa-card-title', text: 'Syarat & Ketentuan' }),
      h('ul', { class: 'small pa-muted', style: { paddingLeft: '18px', display: 'grid', gap: '6px', lineHeight: 1.5 } },
        h('li', { text: 'Hadiah ' + pct + '% dihitung dari biaya layanan yang dibayar teman yang mendaftar dengan kodemu, selama ' + (p.windowDays || 90) + ' hari sejak teman bergabung.' }),
        h('li', { text: 'Hadiah masuk ke saldo setelah transaksi teman diselesaikan dan melewati masa tunggu ' + (p.holdDays || 7) + ' hari.' }),
        h('li', { text: 'Tarik saldo minimal ' + fmt.rp(p.minPayout || 0) + (p.fee ? ', dipotong biaya transfer ' + fmt.rp(p.fee) : '') + '. Admin mentransfer manual ke rekening atau e-wallet kamu.' }),
        h('li', { text: 'Ketentuan lengkap mengikuti kebijakan Primajana.' }))),
    h('a', { class: 'pa-btn pa-btn-block', href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener', text: 'Ajak Teman Sekarang' }));
}

function withdrawModal(r) {
  const p = r.program || {};
  const s = r.stats || {};
  if ((s.available || 0) < (p.minPayout || 0)) { toast('Saldo tersedia minimal ' + fmt.rp(p.minPayout) + ' untuk ditarik.', 'error'); return; }
  const pay = r.payment || {};
  const method = h('select', { class: 'input' }, [['bank', 'Transfer bank'], ['ewallet', 'E-wallet']].map(([v, l]) => h('option', { value: v, text: l, selected: v === (pay.method || 'bank') })));
  const provider = h('select', { class: 'input' });
  const fillProv = () => provider.replaceChildren(...((p.providers || {})[method.value] || []).map(x => h('option', { value: x, text: x, selected: x === pay.provider })));
  method.addEventListener('change', fillProv); fillProv();
  const no = h('input', { class: 'input', inputmode: 'numeric', required: true, placeholder: pay.accountMasked || 'Nomor rekening / e-wallet' });
  const name = h('input', { class: 'input', required: true, value: pay.accountName || '', placeholder: 'Nama pemilik rekening' });
  const phone = h('input', { class: 'input', type: 'tel', required: true, value: pay.phone || '', placeholder: '08xxxxxxxxxx' });
  const btn = h('button', { class: 'pa-btn pa-btn-block', text: 'Ajukan Tarik ' + fmt.rp(s.available) });
  const f = h('form', { class: 'pa-form stack' }, h('p', { class: 'small pa-muted', text: 'Saldo tersedia ' + fmt.rp(s.available) + (p.fee ? '. Biaya transfer ' + fmt.rp(p.fee) + ', diterima ' + fmt.rp(s.available - p.fee) + '.' : '.') }),
    h('div', { class: 'pa-two' }, field('Metode', method), field('Bank / e-wallet', provider)), field('Nomor rekening / e-wallet', no), field('Nama pemilik', name), field('Nomor WhatsApp', phone), btn);
  const m = modal('Tarik saldo hadiah', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    await api('rewardWithdraw', { method: method.value, provider: provider.value, accountNo: no.value, accountName: name.value, phone: phone.value });
    m.close(); toast('Permintaan tarik saldo terkirim. Admin akan mentransfer secara manual.', 'ok'); location.reload();
  })(); });
}
