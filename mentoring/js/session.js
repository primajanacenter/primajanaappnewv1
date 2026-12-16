/* Ruang sesi: chat real-time (polling), lampiran file, video call WebRTC peer-to-peer, timer 60 menit, penilaian. */
(function () {
  'use strict';
  const A = window.App;
  const { esc, avatar, TYPE, ic, $ } = A;

  A.route('#/session/:id', { roles: ['client', 'mentor'], full: true }, async ({ view, params, onLeave, isCurrent }) => {
    const me = A.S.user;
    let first = await A.api('getMessages', { orderId: params.id, since: 0 });
    let o = first.order;
    const isClient = me.id === (o.client && o.client.id);
    const other = isClient ? o.mentor : o.client;
    const backTo = me.role === 'mentor' ? '#/m/orders' : '#/orders';
    A.setTitle(other ? other.name : 'Sesi', { back: backTo, noBell: true, right: '' });

    let since = 0, pollT = null, tickT = null, skew = new Date(o.serverTime).getTime() - Date.now();
    const seen = new Set();
    view.innerHTML = `<div class="session">
      <div class="sessbar">${avatar(other && other.photoUrl, other && other.name, 'sm')}
        <div class="grow"><b class="ellipsis" style="display:block">${esc(other ? other.name : '')}</b><div class="small muted" id="presence">${TYPE[o.type].label}</div></div>
        <span class="timer" id="timer">${ic('clock', 'sm')}<span>--:--</span></span>
        ${me.role !== 'admin' ? '<button class="btn sm outline" id="end">Akhiri sesi</button>' : ''}</div>
      <div id="vwrap"></div>
      <div class="msgs" id="msgs"></div>
      <div id="bottom"></div></div>`;
    const msgsEl = $('#msgs');

    function renderMsg(m) {
      if (seen.has(m.id)) return '';
      seen.add(m.id);
      const t = new Date(m.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      if (m.kind === 'system') return `<div class="bubble sys">${esc(m.text)}</div>`;
      const mine = m.senderId === me.id;
      let body = esc(m.text || '').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
      if (m.kind === 'file') {
        const isImg = /\.(png|jpe?g|webp|gif)$/i.test(m.fileName || '');
        const id = (m.fileUrl.match(/\/d\/([\w-]+)/) || [])[1];
        body = (isImg && id ? `<a href="${esc(m.fileUrl)}" target="_blank" rel="noopener"><img src="https://lh3.googleusercontent.com/d/${esc(id)}=w600" alt="${esc(m.fileName)}" referrerpolicy="no-referrer"></a>`
          : `<a href="${esc(m.fileUrl)}" target="_blank" rel="noopener" class="file">${ic('file', 'sm')} ${esc(m.fileName || 'Lampiran')}</a>`) + (body ? '<div>' + body + '</div>' : '');
      }
      return `<div class="bubble ${mine ? 'me' : ''}">${body}<div class="tm">${t}</div></div>`;
    }
    function addMsgs(list) {
      if (!list || !list.length) return;
      const atBottom = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 80;
      msgsEl.insertAdjacentHTML('beforeend', list.map(renderMsg).join(''));
      since = Math.max(since, ...list.map(m => new Date(m.createdAt).getTime()));
      if (atBottom || list.some(m => m.senderId === me.id)) msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    /* ---- bagian bawah: composer / info / penilaian ---- */
    let lastStatus = null;
    function paintBottom() {
      if (o.status === lastStatus) return;
      lastStatus = o.status;
      const b = $('#bottom');
      const endBtn = $('#end'); if (endBtn) endBtn.classList.toggle('hidden', o.status !== 'ACTIVE');
      if (o.status === 'ACTIVE' && me.role !== 'admin') {
        b.innerHTML = `<form class="composer" id="cf"><label class="iconbtn" title="Lampirkan file" aria-label="Lampirkan file">${ic('clip')}<input type="file" id="att" hidden accept="image/*,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"></label>
          <textarea id="txt" rows="1" placeholder="Tulis pesan" maxlength="4000"></textarea><button class="iconbtn send" aria-label="Kirim">${ic('send')}</button></form>`;
        const txt = $('#txt');
        txt.addEventListener('input', () => { txt.style.height = 'auto'; txt.style.height = Math.min(120, txt.scrollHeight) + 'px'; });
        txt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 700px)').matches) { e.preventDefault(); $('#cf').requestSubmit(); } });
        $('#cf').onsubmit = async e => {
          e.preventDefault();
          const text = txt.value.trim(); if (!text) return;
          txt.value = ''; txt.style.height = 'auto';
          try { const m = await A.api('sendMessage', { orderId: o.id, text }); addMsgs([m]); } catch (err) { A.errToast(err); txt.value = text; }
        };
        $('#att').onchange = async e => {
          const f = e.target.files[0]; if (!f) return; e.target.value = '';
          const tmp = A.toast('Mengunggah ' + f.name + '');
          try { const up = await A.upload(f, { orderId: o.id }); const m = await A.api('sendMessage', { orderId: o.id, fileUrl: up.url, fileName: up.name }); addMsgs([m]); }
          catch (err) { A.errToast(err); } finally { tmp.remove(); }
        };
      } else if (o.status === 'ACCEPTED') {
        b.innerHTML = `<div class="note info" style="margin:10px">${ic('calendar')}<div>Sesi dimulai ${A.fmtDT(o.startAt)}. Ruang ini aktif otomatis saat waktunya tiba.</div></div>`;
      } else if (o.status === 'COMPLETED') {
        if (isClient && !o.rating) {
          b.innerHTML = `<div class="panel" style="margin:10px;text-align:center"><h3>Bagaimana sesi Anda dengan ${esc(o.mentor.name)}?</h3>
            <div class="rate-stars" id="rs">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-r="${i}" aria-label="${i} bintang">${ic('star')}</button>`).join('')}</div>
            <textarea id="rv" placeholder="Tulis ulasan (opsional)" style="margin-top:10px;min-height:70px"></textarea>
            <button class="btn block" id="rate" style="margin-top:10px" disabled>Kirim penilaian</button></div>`;
          let r = 0;
          $('#rs').onclick = e => { const x = e.target.closest('[data-r]'); if (!x) return; r = +x.dataset.r; [...$('#rs').children].forEach((s, i) => s.classList.toggle('on', i < r)); $('#rate').disabled = false; };
          $('#rate').onclick = e => A.busy(e.currentTarget, async () => {
            await A.api('rateOrder', { orderId: o.id, rating: r, review: $('#rv').value });
            o.rating = r; lastStatus = null; b.innerHTML = `<div class="note ok" style="margin:10px">${ic('checkCircle')}<div>Penilaian terkirim. Terima kasih.</div></div>`;
          });
        } else {
          b.innerHTML = `<div class="note ok" style="margin:10px">${ic('checkCircle')}<div>Sesi selesai${o.rating ? ', dinilai ' + o.rating + ' dari 5' : ''}. Riwayat chat tetap tersimpan.</div></div>`;
        }
      } else {
        b.innerHTML = `<div class="note warn" style="margin:10px">${ic('info')}<div>Status: ${esc((A.STATUS[o.status] || [o.status])[0])}</div></div>`;
      }
      if (o.type === 'video') Video.setActive(o.status === 'ACTIVE');
    }

    /* ---- timer ---- */
    function tick() {
      const box = $('#timer'); if (!box) return; const el = box.querySelector('span');
      if (o.status !== 'ACTIVE') { el.textContent = o.status === 'COMPLETED' ? 'Selesai' : '--:--'; box.classList.remove('low'); return; }
      const left = Math.max(0, Math.floor((new Date(o.endAt).getTime() - (Date.now() + skew)) / 1000));
      el.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
      box.classList.toggle('low', left < 300);
    }

    /* ---- video call (WebRTC) ---- */
    const Video = {
      active: false, pc: null, stream: null, ver: 0, handledVer: 0, handledRestart: 0, busy: false, micOn: true, camOn: true,
      mount() {
        if (o.type !== 'video') return;
        $('#vwrap').innerHTML = `<div class="video-stage"><video id="remoteV" autoplay playsinline></video><video id="localV" autoplay playsinline muted></video>
          <div class="vstatus" id="vst">Kamera belum aktif</div>
          <div class="vctrl" id="vctrl"></div></div>`;
        this.paintCtrl();
      },
      paintCtrl() {
        const c = $('#vctrl'); if (!c) return;
        if (!this.active) { c.innerHTML = ''; return; }
        c.innerHTML = !this.stream ? `<button class="vbtn" id="vstart">${ic('video', 'sm')} Nyalakan kamera</button>`
          : `<button class="vbtn ${this.micOn ? '' : 'off'}" id="vmic" title="Mikrofon" aria-label="Mikrofon">${ic(this.micOn ? 'mic' : 'micOff')}</button>
             <button class="vbtn ${this.camOn ? '' : 'off'}" id="vcam" title="Kamera" aria-label="Kamera">${ic(this.camOn ? 'video' : 'videoOff')}</button>
             <button class="vbtn" id="vre" title="Sambung ulang">${ic('refresh', 'sm')} Sambung ulang</button>
             <button class="vbtn" id="vjitsi" title="Pindah ke ruang Jitsi">Jitsi</button>`;
        const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
        on('vstart', () => this.start());
        on('vmic', () => { this.micOn = !this.micOn; this.stream.getAudioTracks().forEach(t => { t.enabled = this.micOn; }); this.paintCtrl(); });
        on('vcam', () => { this.camOn = !this.camOn; this.stream.getVideoTracks().forEach(t => { t.enabled = this.camOn; }); this.paintCtrl(); });
        on('vre', () => this.reconnect());
        on('vjitsi', () => this.jitsi());
      },
      status(t) { const s = $('#vst'); if (s) s.textContent = t; },
      setActive(a) {
        if (this.active === a) return;
        this.active = a;
        if (!a) { this.stop(); this.status(o.status === 'COMPLETED' ? 'Sesi selesai' : 'Video aktif saat sesi berlangsung'); }
        this.paintCtrl();
      },
      async start() {
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: { echoCancellation: true, noiseSuppression: true } });
        } catch (e) {
          A.toast('Tidak bisa mengakses kamera/mikrofon. Izinkan akses di browser lalu coba lagi.', 'err'); return;
        }
        $('#localV').srcObject = this.stream;
        this.paintCtrl();
        if (isClient) await this.makeOffer();
        else { this.status('Menunggu klien menyalakan video'); if (lastSignal) this.onSignal(lastSignal); }
      },
      newPc() {
        if (this.pc) try { this.pc.close(); } catch (e) {}
        const pc = new RTCPeerConnection({ iceServers: A.CFG.ICE_SERVERS });
        this.stream.getTracks().forEach(t => pc.addTrack(t, this.stream));
        pc.ontrack = e => { const r = $('#remoteV'); if (r && r.srcObject !== e.streams[0]) r.srcObject = e.streams[0]; };
        pc.onconnectionstatechange = () => {
          const st = pc.connectionState;
          this.status({ connecting: 'Menyambungkan', connected: 'Tersambung', disconnected: 'Koneksi terputus, mencoba lagi', failed: 'Gagal tersambung. Ketuk "Sambung ulang" atau pakai Jitsi.', closed: 'Ditutup' }[st] || st);
          if (st === 'failed' && isClient) setTimeout(() => { if (this.pc === pc && pc.connectionState === 'failed') this.makeOffer(); }, 3000);
        };
        this.pc = pc;
        return pc;
      },
      waitIce(pc) {
        return new Promise(res => {
          if (pc.iceGatheringState === 'complete') return res();
          const done = () => { pc.removeEventListener('icegatheringstatechange', chk); res(); };
          const chk = () => { if (pc.iceGatheringState === 'complete') done(); };
          pc.addEventListener('icegatheringstatechange', chk);
          setTimeout(done, 3000);
        });
      },
      async makeOffer() {
        if (this.busy || !this.stream) return; this.busy = true;
        try {
          this.status('Menghubungi mentor');
          const pc = this.newPc();
          await pc.setLocalDescription(await pc.createOffer());
          await this.waitIce(pc);
          const sig = await A.api('putSignal', { orderId: o.id, kind: 'offer', sdp: pc.localDescription.sdp, ver: this.ver + 1 });
          this.ver = sig.ver;
          this.status('Menunggu mentor menyalakan video');
        } catch (e) { A.errToast(e); } finally { this.busy = false; }
      },
      async onSignal(sig) {
        if (!sig || !this.stream || this.busy) return;
        try {
          if (isClient) {
            if (sig.restart > this.handledRestart) { this.handledRestart = sig.restart; if (this.ver) { await this.makeOffer(); return; } }
            if (sig.answer && sig.answerVer === this.ver && this.pc && this.pc.signalingState === 'have-local-offer') {
              await this.pc.setRemoteDescription({ type: 'answer', sdp: fixSdp(sig.answer) });
            }
          } else if (sig.offer && sig.ver > this.handledVer) {
            this.busy = true; this.handledVer = sig.ver;
            this.status('Menyambungkan');
            const pc = this.newPc();
            await pc.setRemoteDescription({ type: 'offer', sdp: fixSdp(sig.offer) });
            await pc.setLocalDescription(await pc.createAnswer());
            await this.waitIce(pc);
            await A.api('putSignal', { orderId: o.id, kind: 'answer', sdp: pc.localDescription.sdp, ver: sig.ver });
            this.busy = false;
          }
        } catch (e) { this.busy = false; console.warn(e); }
      },
      async reconnect() {
        if (isClient) { this.handledRestart = lastSignal ? lastSignal.restart : 0; return this.makeOffer(); }
        try { await A.api('putSignal', { orderId: o.id, kind: 'restart' }); this.status('Meminta klien menyambung ulang'); } catch (e) { A.errToast(e); }
      },
      jitsi() {
        const room = 'Primajana-' + o.id + '-' + (o.client.id || '').slice(-4);
        const url = 'https://' + A.CFG.JITSI_DOMAIN + '/' + encodeURIComponent(room);
        A.api('sendMessage', { orderId: o.id, text: 'Video dipindah ke ruang cadangan Jitsi: ' + url }).then(m => addMsgs([m])).catch(() => {});
        window.open(url, '_blank', 'noopener');
      },
      stop() {
        if (this.pc) try { this.pc.close(); } catch (e) {}
        if (this.stream) this.stream.getTracks().forEach(t => t.stop());
        this.pc = null; this.stream = null;
        const l = $('#localV'), r = $('#remoteV'); if (l) l.srcObject = null; if (r) r.srcObject = null;
      },
    };
    let lastSignal = null;
    const fixSdp = s => (/\r?\n$/.test(s) ? s : s + '\r\n');

    /* ---- polling ---- */
    async function poll() {
      try {
        const r = await A.api('getMessages', { orderId: o.id, since }, { retries: 0, timeout: 15000 });
        if (!isCurrent()) return;
        skew = new Date(r.order.serverTime).getTime() - Date.now();
        o = r.order;
        addMsgs(r.messages);
        const pr = $('#presence'); if (pr) pr.innerHTML = r.otherOnline ? '<span class="online-dot"></span>Ada di ruang sesi' : TYPE[o.type].label + ', belum masuk ruang sesi';
        paintBottom();
        if (r.signal) { lastSignal = r.signal; Video.onSignal(r.signal); }
      } catch (e) { /* coba lagi pada putaran berikutnya */ }
      if (isCurrent()) pollT = setTimeout(poll, document.visibilityState === 'visible' ? (o.status === 'ACTIVE' ? 2000 : 8000) : 10000);
    }

    if (o.type === 'video') Video.mount();
    addMsgs(first.messages);
    paintBottom();
    if (first.signal) lastSignal = first.signal;
    msgsEl.scrollTop = msgsEl.scrollHeight;
    tick(); tickT = setInterval(tick, 1000);
    pollT = setTimeout(poll, 1500);

    const endBtn = $('#end');
    if (endBtn) endBtn.onclick = async () => {
      if (!(await A.confirmModal('Akhiri sesi sekarang?', isClient ? 'Sesi tidak bisa dilanjutkan setelah diakhiri. Kredit tidak dikembalikan.' : 'Pastikan klien sudah mendapatkan jawaban yang dibutuhkan.', 'Akhiri', true))) return;
      A.busy(endBtn, async () => { o = await A.api('endSession', { orderId: o.id }); paintBottom(); tick(); });
    };
    onLeave(() => { clearTimeout(pollT); clearInterval(tickT); Video.stop(); });
  });
})();
