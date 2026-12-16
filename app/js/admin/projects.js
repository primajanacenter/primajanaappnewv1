/** admin/projects.js: Papan proyek ala Trello/Asana (drag & drop), tersambung ke order jasa. */
import { api, fmt } from '/assets/pj/pj.js';
import { h, pending, fill, toast, modal, busyButton, field, chip, icon } from '../ui.js';

export async function render(cur, boardId) {
  const wrap = h('div');
  let data;
  const load = async bid => {
    pending(wrap, 'page');
    data = await api('adminBoards', { boardId: bid || boardId || '', mine: true });
    draw();
  };
  const draw = () => {
    const b = data.boards.find(x => x.boardId === data.boardId) || data.boards[0];
    if (!b) { fill(wrap, h('p', { text: 'Belum ada papan.' })); return; }
    const tabs = h('div', { class: 'tabs' }, data.boards.map(x => h('button', { 'aria-selected': String(x.boardId === b.boardId), text: x.name, onclick: () => { history.replaceState(null, '', '#/admin/proyek/' + x.boardId); load(x.boardId); } })),
      h('button', { text: 'Papan baru', onclick: () => boardForm(null, () => load()) }));
    const kan = h('div', { class: 'kanban' }, b.columns.map(col => column(b, col)));
    fill(wrap, 
      h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow', text: 'Proyek' }), h('h1', { text: b.name }), h('p', { text: b.description || '' })),
        h('div', { class: 'row' }, b.boardId !== 'order-jasa' ? h('button', { class: 'btn btn-secondary btn-sm', text: 'Atur papan', onclick: () => boardForm(b, () => load(b.boardId)) }) : null)),
      tabs, b.boardId === 'order-jasa' ? h('p', { class: 'small muted', style: { marginBottom: '10px' }, text: 'Kartu dibuat otomatis saat order dibayar. Memindah kartu mengubah status order dan memberi tahu klien lewat push.' }) : null,
      kan,
      data.myCards.length ? h('section', { class: 'panel', style: { marginTop: '16px' } }, h('h3', { text: 'Tugas saya di semua papan' }), h('div', { class: 'list' }, data.myCards.map(c => h('button', { class: 'list-item', style: { background: 'none', border: 0, borderBottom: '1px solid var(--line)', width: '100%', textAlign: 'left', cursor: 'pointer' }, onclick: () => cardForm(c, data.boards.find(x => x.boardId === c.boardId) || b, () => load(b.boardId)) },
        h('div', { class: 'grow' }, h('div', { class: 'title', text: c.title }), h('div', { class: 'sub', text: (data.boards.find(x => x.boardId === c.boardId) || {}).name + ' · ' + c.column + (c.due ? ' · ' + fmt.date(c.due) : '') })))))) : null);
  };
  const column = (b, col) => {
    const cards = data.cards.filter(c => c.column === col.id);
    const el = h('div', { class: 'kcol', dataset: { col: col.id } },
      h('div', { class: 'kcol-head' }, h('span', { text: col.name }), chip(String(cards.length))),
      cards.map(c => card(b, c)),
      h('button', { class: 'kadd', text: 'Tambah kartu', onclick: () => cardForm({ boardId: b.boardId, column: col.id }, b, () => load(b.boardId)) }));
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drop'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop'));
    el.addEventListener('drop', async e => {
      e.preventDefault(); el.classList.remove('drop');
      const id = e.dataTransfer.getData('text/plain');
      const c = data.cards.find(x => x.cardId === id);
      if (!c || c.column === col.id) return;
      const prev = c.column; c.column = col.id; draw();
      try { await api('adminMoveCard', { cardId: id, column: col.id, order: Date.now() }); toast('Dipindah ke ' + col.name + (c.linkType === 'order' ? ' · klien diberi tahu' : '')); }
      catch (err) { c.column = prev; draw(); toast(err.message, 'error'); }
    });
    return el;
  };
  const card = (b, c) => {
    const late = c.due && c.column !== 'selesai' && Date.parse(c.due + 'T23:59:59') < Date.now();
    const el = h('div', { class: 'kcard prio-' + c.priority, draggable: 'true', tabindex: '0', role: 'button', 'aria-label': c.title, onclick: () => cardForm(c, b, () => load(b.boardId)), onkeydown: e => { if (e.key === 'Enter') cardForm(c, b, () => load(b.boardId)); } },
      h('div', { class: 'kt', text: c.title }),
      h('div', { class: 'km' }, c.labels.map(l => chip(l)), c.assigneeName ? h('span', { class: 'km-i' }, icon('user', 14), c.assigneeName) : null,
        c.due ? h('span', { class: 'km-i' + (late ? ' due-late' : '') }, icon('calendar', 14), fmt.date(c.due, { day: 'numeric', month: 'short' })) : null,
        c.checklist.length ? h('span', { class: 'km-i' }, icon('checkCircle', 14), c.checklist.filter(x => x.done).length + '/' + c.checklist.length) : null));
    el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', c.cardId); el.classList.add('dragging'); });
    el.addEventListener('dragend', () => el.classList.remove('dragging'));
    return el;
  };
  function cardForm(c, b, done) {
    const F = {
      title: h('input', { class: 'input', value: c.title || '', required: true }), desc: h('textarea', { class: 'input', text: c.description || '' }),
      column: h('select', { class: 'input' }, b.columns.map(x => h('option', { value: x.id, text: x.name, selected: x.id === c.column }))),
      assignee: h('select', { class: 'input' }, h('option', { value: '', text: 'Belum ditugaskan' }), data.staff.map(s => h('option', { value: s.userId, text: s.name, selected: s.userId === c.assigneeId }))),
      due: h('input', { class: 'input', type: 'date', value: c.due || '' }),
      priority: h('select', { class: 'input' }, ['rendah', 'normal', 'tinggi', 'urgent'].map(p => h('option', { value: p, text: p, selected: p === (c.priority || 'normal') }))),
      labels: h('input', { class: 'input', value: (c.labels || []).join(', '), placeholder: 'dipisah koma' })
    };
    const items = (c.checklist || []).map(x => Object.assign({}, x));
    const cl = h('div', { class: 'checklist-ed' });
    const drawCl = () => fill(cl, ...items.map((x, i) => h('label', null, h('input', { type: 'checkbox', checked: x.done, onchange: e => { x.done = e.target.checked; } }), h('span', { class: 'grow', text: x.text }), h('button', { type: 'button', class: 'icon-close', 'aria-label': 'Hapus', onclick: () => { items.splice(i, 1); drawCl(); } }, icon('x', 16)))),
      h('input', { class: 'input', placeholder: '+ item checklist (Enter)', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); if (e.target.value.trim()) { items.push({ text: e.target.value.trim(), done: false }); drawCl(); cl.querySelector('input[placeholder]').focus(); } } } }));
    drawCl();
    const btn = h('button', { class: 'btn btn-primary', text: 'Simpan' });
    const comments = h('div', { class: 'stack' });
    const f = h('form', { class: 'stack' }, field('Judul', F.title), field('Deskripsi', F.desc),
      h('div', { class: 'form-grid' }, field('Kolom', F.column), field('Penanggung jawab', F.assignee), field('Deadline', F.due), field('Prioritas', F.priority)), field('Label', F.labels),
      h('div', null, h('div', { class: 'small muted', text: 'Checklist' }), cl),
      c.linkType === 'order' ? h('a', { href: '#/admin/order?id=' + c.linkId, text: 'Buka order ' + c.linkId }) : null,
      h('div', { class: 'row' }, btn, c.cardId ? h('button', { type: 'button', class: 'btn btn-ghost', text: 'Arsipkan', onclick: async () => { await save('archived'); } }) : null),
      c.cardId ? comments : null);
    const m = modal(c.cardId ? 'Kartu' : 'Kartu baru', f, { wide: true });
    async function save(status) {
      await api('adminSaveCard', { card: { cardId: c.cardId, boardId: b.boardId, column: F.column.value, title: F.title.value, description: F.desc.value, assigneeId: F.assignee.value, due: F.due.value, priority: F.priority.value,
        labels: F.labels.value.split(',').map(x => x.trim()).filter(Boolean), checklist: items, status: status || 'open' } });
      toast(status === 'archived' ? 'Diarsipkan.' : 'Tersimpan.', 'ok'); m.close(); done();
    }
    f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, () => save())(); });
    if (c.cardId) {
      const txt = h('textarea', { class: 'input', style: { minHeight: '60px' }, placeholder: 'Tulis komentar…' });
      const send = h('button', { type: 'button', class: 'btn btn-secondary btn-sm', text: 'Kirim komentar' });
      const list = h('div', { class: 'list' });
      const drawC = r => fill(list, ...(r.comments.length ? r.comments.map(x => h('div', { class: 'list-item' }, h('div', { class: 'grow' }, h('div', { class: 'title', text: x.by }), h('div', { style: { whiteSpace: 'pre-wrap' }, text: x.text })), h('span', { class: 'xsmall muted', text: fmt.ago(x.at) }))) : [h('p', { class: 'muted small', style: { padding: '10px' }, text: 'Belum ada komentar.' })]));
      send.addEventListener('click', busyButton(send, async () => { if (!txt.value.trim()) return; drawC(await api('adminCardComments', { cardId: c.cardId, text: txt.value })); txt.value = ''; }));
      comments.append(h('b', { text: 'Komentar' }), list, txt, h('div', null, send));
      api('adminCardComments', { cardId: c.cardId }).then(drawC).catch(() => {});
    }
  }
  await load();
  return wrap;
}

function boardForm(b, done) {
  b = b || { name: '', description: '', module: 'umum', columns: [{ id: 'todo', name: 'Akan dikerjakan' }, { id: 'jalan', name: 'Berjalan' }, { id: 'selesai', name: 'Selesai' }] };
  const name = h('input', { class: 'input', value: b.name, required: true });
  const desc = h('input', { class: 'input', value: b.description || '' });
  const cols = h('textarea', { class: 'input', text: b.columns.map(c => c.name).join('\n') });
  const btn = h('button', { class: 'btn btn-primary', text: 'Simpan papan' });
  const f = h('form', { class: 'stack' }, field('Nama papan', name), field('Deskripsi', desc), field('Kolom (satu per baris)', cols), h('div', { class: 'row' }, btn,
    b.boardId ? h('button', { type: 'button', class: 'btn btn-ghost', text: 'Arsipkan papan', onclick: async () => { await api('adminSaveBoard', { board: Object.assign({}, b, { status: 'archived' }) }); m.close(); done(); } }) : null));
  const m = modal(b.boardId ? 'Atur papan' : 'Papan baru', f);
  f.addEventListener('submit', e => { e.preventDefault(); busyButton(btn, async () => {
    const names = cols.value.split('\n').map(x => x.trim()).filter(Boolean);
    const columns = names.map(n => { const ex = b.columns.find(c => c.name === n); return { id: ex ? ex.id : n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: n }; });
    await api('adminSaveBoard', { board: { boardId: b.boardId, name: name.value, description: desc.value, module: b.module, columns } });
    toast('Papan disimpan.', 'ok'); m.close(); done();
  })(); });
}
