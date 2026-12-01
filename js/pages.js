/* Navigasi halaman, tur Panduan (Driver.js), Tentang, dan FAQ. Dashboard tetap di bawah (peta tidak dibuat ulang). */
const Pages = (() => {
  const $ = id => document.getElementById(id), KEY = 'sinduadi.onboarded', R = CONFIG.research;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FAQ = [
    ['Apa itu Sinduadi Spatial?', 'Dashboard WebGIS untuk menjelajahi persebaran kost dan penginapan di Kalurahan Sinduadi serta menilai aksesibilitas kawasannya terhadap kampus UGM dan fasilitas sehari-hari.'],
    ['Apa yang dimaksud grid pada peta?', 'Grid adalah petak segi enam yang membagi wilayah studi menjadi 4.285 unit analisis. Skor dihitung dari titik pusat tiap grid, bukan dari titik kost. Kost di dalam satu grid memakai skor grid yang sama.'],
    ['Bagaimana membaca warna peta?', 'Setiap grid masuk ke salah satu dari lima kelas: sangat rendah, rendah, sedang, tinggi, dan sangat tinggi. Batas kelas dibuat dengan interval sama antara skor terendah dan tertinggi untuk tujuan yang sedang dipilih.'],
    ['Apa arti skor aksesibilitas?', 'Skor 0 sampai 100 yang bersifat relatif. Nilai tinggi berarti grid tersebut lebih unggul dibanding grid lain di Sinduadi pada kriteria yang dipakai. Skor tidak menilai kualitas atau harga hunian.'],
    ['Kriteria apa saja yang dipakai?', 'Lima kriteria: waktu tempuh ke tujuan kampus, jarak jaringan ke halte Trans Jogja terdekat, ke minimarket terdekat, ke fasilitas kesehatan terdekat, serta kerapatan simpang dalam radius 500 m. Laundry, rumah ibadah, dan fotokopi hanya ditampilkan sebagai informasi pendukung. Harga, foto, dan rating kost juga tidak ikut menentukan skor.'],
    ['Seberapa besar pengaruh tujuan kampus terhadap skor?', 'Waktu tempuh ke tujuan menyumbang sekitar 66% ragam skor, lebih besar daripada bobotnya yang 57,60%. Kawasan kelas 5 rata-rata berjarak 5,2 menit dari tujuan, sedangkan kelas 1 rata-rata 12,2 menit. Rincian sumbangan tiap kriteria terlihat pada kolom Poin di panel Detail grid.'],
    ['Bagaimana skor dihitung?', 'Nilai tiap kriteria diubah menjadi persentil (percent rank) terhadap seluruh grid. Waktu dan jarak yang lebih pendek mendapat persentil lebih tinggi, sedangkan simpang yang lebih rapat mendapat persentil lebih tinggi. Persentil lalu dikalikan bobot dan dijumlahkan.'],
    ['Dari mana bobot awal berasal?', 'Dari perbandingan berpasangan AHP penelitian: waktu tempuh 57,60%, halte 15,25%, minimarket 15,25%, fasilitas kesehatan 5,95%, dan simpang 5,95% dengan rasio konsistensi 0,021.'],
    ['Bolehkah saya mengubah bobot?', 'Boleh. Geser slider pada panel Bobot kriteria lalu tekan "Terapkan bobot". Label di atas slider menunjukkan apakah peta memakai bobot penelitian atau bobot ubahan Anda.'],
    ['Mengapa memakai waktu tempuh, bukan jarak, ke kampus?', 'Rute terpendek belum tentu tercepat. Waktu tempuh dihitung dari panjang ruas dibagi kecepatan sesuai kelas jalan (arteri 50, kolektor 40, lokal 25, jalan lingkungan 10, setapak 4,5 km/jam) dengan asumsi sepeda motor.'],
    ['Mengapa jalan lingkungan memakai 10 km/jam?', 'Sinduadi termasuk Kawasan Perkotaan Yogyakarta (Perbup Sleman 6.1/2019), sehingga jalan lingkungannya diperlakukan sebagai jalan lingkungan sekunder. PP 34/2006 Pasal 20 ayat (1) menetapkan kecepatan rencana jalan ini paling rendah 10 km/jam. Uji dengan 15 km/jam memindahkan sekitar 13% kawasan satu kelas tanpa ada yang berpindah dua kelas.'],
    ['Apakah rute mengikuti jaringan jalan?', 'Ya. Rute adalah jalur tercepat pada jaringan jalan yang sama dengan analisis OD Matrix QNEAT3. Selisih waktu rute yang digambar dengan hasil QNEAT3 di bawah 0,4 detik untuk seluruh 2.740 pasangan kost dan tujuan.'],
    ['Mengapa panjang rute kadang berbeda dengan jarak terpendek?', 'Rute yang digambar adalah jalur tercepat. Jalur terpendek bisa melewati jalan lingkungan yang lebih lambat, sehingga panjangnya lebih pendek tetapi waktunya lebih lama.'],
    ['Apakah semua kost punya rute?', 'Semua 137 kost punya rute ke 20 tujuan. Bila suatu saat data rute tidak ditemukan, dashboard menampilkan pesan dan tidak menggambar garis lurus pengganti.'],
    ['Bagaimana memakai filter jenis dan harga?', 'Pilih jenis pada menu Jenis akomodasi dan rentang pada menu Rentang harga. Harga kost dihitung per bulan, sedangkan penginapan per malam. Titik di peta, jumlah di Ringkasan, dan daftar kost per grid menyesuaikan. Skor grid tidak berubah karena filter ini.']
  ];
  const store = { get() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }, set() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* abaikan */ } } };

  /* ---------- Animasi (CSS transition dan Web Animations API saja) ---------- */
  const M = CONFIG.motion;
  const reduced = () => !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = null, running = [];
  let transitionDone = Promise.resolve();   // selesai saat transisi ke dashboard dan penyesuaian peta selesai
  const finishAll = () => { running.forEach(a => { try { a.finish(); } catch (e) { /* sudah selesai */ } }); running = []; };
  function mapReady() {   // ukuran peta dihitung ulang setelah transisi selesai
    if (typeof MapView === 'undefined') return;
    MapView.showBasemap();
    if (!show.fitted) { show.fitted = true; MapView.fit(); } else MapView.invalidate();
  }
  /* Halaman awal ke dashboard: halaman awal memudar dan naik sedikit, lalu peta, panel kiri, dan panel kanan muncul berurutan.
     Total M.pageOut*0.8 + 2*M.stagger + M.enter, di bawah 600 ms. Hanya transform dan opacity yang dianimasikan. */
  function welcomeToDashboard(welcome) {
    finishAll();
    const small = innerWidth <= CONFIG.ui.mobileMax;
    const out = welcome.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-M.shift}px)` }],
      { duration: M.pageOut, easing: M.easeIn, fill: 'forwards' });
    const items = [['.mapwrap', `translateY(${M.shift}px)`], ['.panel.left', small ? `translateY(${M.shift}px)` : `translateX(${-M.shift}px)`],
                   ['.panel.right', small ? `translateY(${M.shift}px)` : `translateX(${M.shift}px)`]];
    const ins = items.map(([sel, from], i) => document.querySelector(sel).animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }],
      { duration: M.enter, delay: Math.round(M.pageOut * 0.8) + i * M.stagger, easing: M.easeOut, fill: 'backwards' }));
    running = [out, ...ins];
    out.finished.then(() => { welcome.classList.remove('active'); out.cancel(); }).catch(() => {});
    transitionDone = Promise.all(ins.map(a => a.finished)).then(() => { running = []; mapReady(); }).catch(() => { mapReady(); });
  }
  function show(v) {
    const prev = current; current = v;
    const welcome = $('page-welcome');
    const animate = prev === 'welcome' && v === 'dashboard' && !reduced() && welcome.classList.contains('active');
    document.querySelectorAll('.page').forEach(p => { if (!(animate && p === welcome)) p.classList.toggle('active', p.id === 'page-' + v); });
    // Dashboard disembunyikan (visibility) selama halaman lain menutupinya: tidak ada kerja render dan pergeseran tata letak di belakang layar.
    document.body.classList.toggle('on-page', v !== 'dashboard');
    document.querySelectorAll('[data-view]').forEach(a => a.classList.toggle('current', a.dataset.view === v));
    $('navLinks').classList.remove('open'); $('burger').setAttribute('aria-expanded', 'false'); window.scrollTo(0, 0);
    if (animate) welcomeToDashboard(welcome);
    else { finishAll(); if (v === 'dashboard') { mapReady(); transitionDone = Promise.resolve(); } }
    if (v === 'dashboard') autoGuide();
    if (v !== 'welcome' && prev === 'welcome') settleHero();   // animasi halaman awal hanya sekali per pemuatan halaman
  }

  /* ---------- Akordeon FAQ ---------- */
  // Tombol asli menangani Enter dan Spasi. aria-expanded dan hidden selalu mengikuti keadaan panel.
  function setFaq(btn, open) {
    const panel = $(btn.getAttribute('aria-controls')); if (!panel) return;
    if ((btn.getAttribute('aria-expanded') === 'true') === open) return;
    btn.setAttribute('aria-expanded', String(open));
    if (panel._anim) { panel._anim.cancel(); panel._anim = null; }
    if (reduced()) { panel.hidden = !open; return; }
    if (open) panel.hidden = false;
    const h = panel.scrollHeight;
    const a = panel.animate(open ? [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }] : [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
      { duration: open ? M.accOpen : M.accClose, easing: open ? M.easeOut : M.easeIn });
    panel._anim = a;
    a.finished.then(() => { panel._anim = null; if (!open) panel.hidden = true; }).catch(() => {});
  }
  function faqClick(e) {
    const btn = e.target.closest('.faq-q'); if (!btn) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    if (open) $('faqList').querySelectorAll('.faq-q[aria-expanded="true"]').forEach(b => { if (b !== btn) setFaq(b, false); });
    setFaq(btn, open);
  }
  /* Driver.js dimuat dinamis saat tur pertama kali dibutuhkan, tidak saat halaman dibuka (menjaga skor Performance).
     CSS dipasang sebelum skrip. Hasilnya disimpan sehingga pustaka hanya diunduh sekali. */
  let tourLib = null;
  function loadTourLib() {
    if (tourLib) return tourLib;
    const L = CONFIG.tour.lib, add = (tag, attrs) => new Promise((ok, fail) => {
      const el = Object.assign(document.createElement(tag), attrs); el.onload = ok; el.onerror = () => fail(new Error('Gagal memuat ' + (attrs.src || attrs.href)));
      document.head.appendChild(el); });
    tourLib = add('link', { rel: 'stylesheet', href: L.css })
      .then(() => add('script', { src: L.js, async: true }))
      .then(() => { if (!(window.driver && window.driver.js && window.driver.js.driver)) throw new Error('Driver.js tidak tersedia'); return window.driver.js.driver; })
      .catch(e => { tourLib = null; throw e; });
    return tourLib;
  }
  /* ---------- Tur Panduan (Driver.js) ----------
     Tur menyorot bagian penting dashboard. Desktop dan tablet (lebar CONFIG.ui.slideMin ke atas) 9 langkah,
     ponsel 6 langkah. Teks setiap langkah ada di TOUR_TEXT. */
  const TOUR_TEXT = {
    welcome: ['Selamat Datang', 'Dashboard ini membandingkan aksesibilitas kawasan dan kost di Kalurahan Sinduadi terhadap tujuan kampus UGM. Ikuti tur singkat ini untuk mengenal bagian-bagiannya.'],
    faculty: ['Pilih Tujuan Kampus', 'Pilih salah satu dari 20 gerbang fakultas atau titik jemput UGM. Skor dan kelas setiap grid dihitung ulang menurut waktu tempuh ke tujuan itu.'],
    filter: ['Saring Akomodasi', 'Saring titik kost dan penginapan menurut jenis dan rentang harga. Filter ini hanya menyaring titik, skor kawasan tidak berubah.'],
    weights: ['Atur Bobot Kriteria', 'Geser bobot lima kriteria, lalu tekan Terapkan bobot untuk mencoba bobot Anda sendiri. Tombol Kembalikan bobot AHP memulihkan bobot penelitian.'],
    grid: ['Baca Warna Grid', 'Warna grid menunjukkan lima kelas aksesibilitas, dari hijau tua (sangat tinggi) sampai merah bata (sangat rendah). Klik satu grid untuk melihat rincian skor tiap kriteria.'],
    kost: ['Klik Titik Kost', 'Titik biru menandai kost dan penginapan. Klik titiknya untuk melihat foto, harga, dan rute tercepat ke tujuan yang dipilih.'],
    summary: ['Ringkasan dan Sebaran', 'Bagian ini merangkum jumlah grid, kost, dan penginapan. Sebaran kelas menunjukkan banyaknya grid dan kost di setiap kelas aksesibilitas.'],
    ranking: ['Peringkat Grid', 'Daftar ini mengurutkan grid dari skor tertinggi. Centang Hanya grid yang berisi kost untuk menampilkan grid yang memiliki kost saja.'],
    panels: ['Panel dan Panduan', 'Tab Parameter dan Ringkasan di tepi peta menyembunyikan atau menampilkan panel. Tur ini bisa dibuka lagi kapan saja lewat menu Panduan.'],
    analysis: ['Panel Analisis', 'Di bawah peta ada pengaturan bobot kriteria, ringkasan dan sebaran kelas, serta peringkat grid. Rincian grid dan kost yang dipilih juga tampil di bagian ini.'],
    map: ['Baca Peta', 'Warna grid menunjukkan lima kelas aksesibilitas. Ketuk grid untuk rincian skor, atau ketuk titik biru untuk melihat foto, harga, dan rute kost.'],
    again: ['Buka Panduan Lagi', 'Tur ini bisa dibuka lagi kapan saja lewat menu Panduan.']
  };
  // [kunci teks, elemen yang disorot, panel yang harus terbuka, sisi kotak penjelasan]
  const TOUR_DESKTOP = [['welcome'], ['faculty', '#tourFaculty', 'left', 'right'], ['filter', '#tourFilter', 'left', 'right'],
    ['weights', '#tourWeights', 'left', 'right'], ['grid', '.mapwrap', null, 'left'], ['kost', '.mapwrap', null, 'left'],
    ['summary', '#tourSummary', 'right', 'left'], ['ranking', '#tourRanking', 'right', 'left'], ['panels', '#navGuide', null, 'bottom']];
  const TOUR_MOBILE = [['welcome'], ['faculty', '#tourFaculty'], ['filter', '#tourFilter'], ['analysis', '#tourWeightsHead'], ['map', '.mapwrap'],
    ['again', () => $('burger').offsetParent ? '#burger' : '#navGuide']];
  // Bila lebar layar melewati batas di tengah tur, tur dilanjutkan pada langkah padanannya.
  const TO_MOBILE = { weights: 'analysis', summary: 'analysis', ranking: 'analysis', grid: 'map', kost: 'map', panels: 'again' };
  const TO_DESKTOP = { analysis: 'weights', map: 'grid', again: 'panels' };
  const tourMql = matchMedia(`(min-width: ${CONFIG.ui.slideMin}px)`);
  let tour = null, tourList = [], tourSnap = null, tourBusy = false, tourRestart = false, tourStarting = false;

  function tourSteps(list) {
    return list.map(([key, el, , side]) => {
      const [title, description] = TOUR_TEXT[key], st = { popover: { title, description } };
      if (el) { st.element = typeof el === 'function' ? () => document.querySelector(el()) : el; if (side) st.popover.side = side; }
      return st;
    });
  }
  // Panel yang ditunjuk langkah dibuka dulu (bila tersembunyi) sebelum sorotan dipasang.
  async function tourPrepare(i) {
    const item = tourList[i], panel = item && item[2];
    if (panel && typeof Panels !== 'undefined') await Panels.open(panel);
    // Ponsel: elemen digulir tepat ke bawah navigasi agar tidak tertutup kotak penjelasan yang menempel di bawah layar.
    if (!tourMql.matches && item && item[1]) {
      const el = document.querySelector(typeof item[1] === 'function' ? item[1]() : item[1]);
      if (el && !el.closest('.nav')) {
        const navH = document.querySelector('.nav').getBoundingClientRect().height;
        window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - navH - 12), behavior: 'auto' });
      }
    }
  }
  async function tourGo(i) {
    if (!tour || tourBusy || i < 0 || i >= tourList.length) return;
    tourBusy = true;
    try { await tourPrepare(i); if (tour) tour.moveTo(i); } finally { tourBusy = false; }
  }
  async function startTour(atKey) {
    if (tour || tourStarting) return;
    tourStarting = true;
    try {
      const driverFn = await loadTourLib();
      if (current !== 'dashboard') { show('dashboard'); await transitionDone; }
      if (typeof Dashboard !== 'undefined') await Dashboard.ready;
      $('navLinks').classList.remove('open'); $('burger').setAttribute('aria-expanded', 'false');
      if (typeof MapView !== 'undefined') { MapView.closeSheet(); MapView.closePopup(); }
      if (!tourSnap && typeof Panels !== 'undefined') tourSnap = Panels.snapshot();
      const desk = tourMql.matches, rm = reduced();
      tourList = desk ? TOUR_DESKTOP : TOUR_MOBILE;
      tour = driverFn({
        steps: tourSteps(tourList), animate: !rm, smoothScroll: !rm,
        allowClose: true, allowKeyboardControl: true, overlayClickBehavior: 'none',
        overlayColor: '#0F2A44', overlayOpacity: 0.62, stagePadding: 6, stageRadius: 10, popoverOffset: 12,
        disableActiveInteraction: true,   // elemen yang disorot, termasuk peta, tidak menerima klik atau seret selama tur
        showProgress: true, progressText: '{{current}} dari {{total}}', showButtons: ['next', 'previous'],
        nextBtnText: 'Selanjutnya', prevBtnText: 'Sebelumnya', doneBtnText: 'Selesai',
        popoverClass: 'tour-pop' + (desk ? '' : ' tour-bottom'),
        scrollIntoView: desk ? { block: 'center' } : false,   // di ponsel guliran diatur tourPrepare
        onPopoverRender: pop => {
          const skip = document.createElement('button');
          skip.type = 'button'; skip.className = 'tour-skip'; skip.textContent = 'Lewati';
          skip.addEventListener('click', () => { if (tour) tour.destroy(); });
          pop.wrapper.appendChild(skip);   // di pojok kanan atas kotak (CSS), agar tombol navigasi muat dalam satu baris
          // Ponsel mendatar: kotak ditempatkan di separuh layar yang berseberangan dengan elemen yang disorot (lihat CSS).
          const el = tour && tour.getActiveElement(), r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
          const elRight = !!r && r.width > 0 && r.left + r.width / 2 > innerWidth / 2;
          pop.wrapper.classList.toggle('tour-on-left', elRight); pop.wrapper.classList.toggle('tour-on-right', !elRight);
          requestAnimationFrame(() => pop.nextButton.focus({ preventScroll: true }));
        },
        onNextClick: () => { if (!tour) return; if (tour.isLastStep()) tour.destroy(); else tourGo(tour.getActiveIndex() + 1); },
        onPrevClick: () => { if (tour) tourGo(tour.getActiveIndex() - 1); },
        onDestroyed: () => endTour()
      });
      const i = atKey ? Math.max(0, tourList.findIndex(s => s[0] === atKey)) : 0;
      await tourPrepare(i);
      tour.drive(i);
    } catch (e) {
      tour = null; console.warn('[Sinduadi] Tur Panduan tidak dapat dimulai: ' + e.message);
    } finally { tourStarting = false; }
  }
  /* Tur selesai atau dilewati: tandai kunjungan, kembalikan panel ke keadaan sebelum tur, fokus kembali ke peta. */
  async function endTour() {
    tour = null;
    if (tourRestart) return;
    const snap = tourSnap; tourSnap = null;
    store.set(); guideSeen = true;
    if (snap && typeof Panels !== 'undefined') for (const side of ['left', 'right']) if (!snap[side]) await Panels.close(side);
    const map = $('map'); if (map) map.focus({ preventScroll: true });
  }
  function openGuide() { startTour(); }
  // Fokus keyboard tetap di kotak penjelasan selama tur berjalan.
  document.addEventListener('keydown', e => {
    if (!tour || e.key !== 'Tab') return;
    const pop = document.querySelector('.driver-popover'); if (!pop) return;
    const f = [...pop.querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!pop.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  // Pindah antara tata letak desktop dan ponsel di tengah tur: tur dibangun ulang pada langkah padanannya.
  const onTourMode = () => {
    if (!tour) return;
    const key = (tourList[tour.getActiveIndex()] || [])[0], to = tourMql.matches ? (TO_DESKTOP[key] || key) : (TO_MOBILE[key] || key);
    tourRestart = true; tour.destroy(); tourRestart = false; tour = null;
    startTour(to);
  };
  tourMql.addEventListener ? tourMql.addEventListener('change', onTourMode) : tourMql.addListener(onTourMode);

  /* Tur otomatis pada kunjungan pertama: setelah grid, titik akomodasi, dan skor selesai dimuat (Dashboard.ready)
     dan transisi dari halaman awal selesai. Tanda disimpan di localStorage. Bila localStorage tidak bisa dipakai,
     guideSeen menjaga agar tur hanya muncul sekali per sesi halaman. */
  let guideSeen = false;
  function autoGuide() {
    if (guideSeen || store.get()) return;
    const ready = typeof Dashboard !== 'undefined' ? Dashboard.ready : Promise.resolve();
    Promise.all([ready, transitionDone])
      .then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
      .then(() => { if (current !== 'dashboard' || guideSeen || store.get() || tour) return; guideSeen = true; startTour(); });
  }
  function start() { show('dashboard'); }   // Panduan muncul sendiri di atas dashboard pada kunjungan pertama

  function build() {
    /* Halaman Tentang: empat bagian, masing-masing setinggi satu layar di desktop. Teks dari laporan, foto kost dari data/foto. */
    const photoSrc = name => CONFIG.photoDir + (CONFIG.photoExt ? String(name).replace(/\.[^./]+$/, '') + CONFIG.photoExt : name);
    const ph = (i, cls) => { const p = (CONFIG.aboutPhotos || [])[i]; return p ? `<div class="ph${cls ? ' ' + cls : ''}"><img src="${esc(photoSrc(p.foto))}" alt="${esc('Foto ' + p.nama)}" width="800" height="600" loading="lazy" decoding="async"></div>` : ''; };
    const crit = CONFIG.criteria, tot = crit.reduce((s, c) => s + c.weight, 0);
    const pct = v => (v / tot * 100).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
    $('heroLegend').innerHTML = CONFIG.classes.slice().reverse().map(c => `<li><span class="sw" style="background:${c.color}"></span>${c.k} ${esc(c.label)}</li>`).join('')
      + [['akomodasi', 'Kost dan penginapan']].map(([k, t]) => `<li><span class="sw dot" style="background:${CONFIG.layers[k].color}"></span>${t}</li>`).join('');
    $('aboutBody').innerHTML = `
      <section class="ab-sec" aria-labelledby="ab1"><div class="ab-wrap ab-split">
        <div class="ab-text"><p class="eyebrow">Tentang</p><h1 id="ab1">Tentang Sinduadi Spatial</h1>
          <p class="lead">SINDUADI SPATIAL adalah dashboard WebGIS untuk mengeksplorasi persebaran kost dan penginapan serta menganalisis aksesibilitas kawasan di Kalurahan Sinduadi, Kapanewon Mlati, Kabupaten Sleman.</p>
          <h2>Latar belakang</h2><p>Memilih hunian di sekitar kampus bergantung pada seberapa mudah kawasan itu menjangkau fakultas dan fasilitas sehari-hari. Informasi spasial yang terstruktur tentang persebaran akomodasi dan aksesibilitasnya membantu mahasiswa maupun masyarakat umum membandingkan kawasan secara lebih objektif.</p></div>
        <div class="ab-photos ab-photos-3">${ph(0, 'tall')}${ph(1)}${ph(2)}</div></div></section>
      <section class="ab-sec" aria-labelledby="ab2"><div class="ab-wrap ab-split ab-rev">
        <div class="ab-photos ab-photos-2">${ph(3)}${ph(4)}</div>
        <div class="ab-text"><h2 id="ab2">Tujuan penelitian</h2><ol class="ab-list"><li>Menampilkan persebaran 137 kost dan penginapan di Sinduadi.</li><li>Mengukur aksesibilitas kawasan ke 20 gerbang dan titik jemput kampus UGM melalui jaringan jalan.</li><li>Mengelompokkan kawasan ke lima kelas aksesibilitas.</li><li>Menyediakan peta interaktif yang bisa dibuka di laptop maupun ponsel.</li></ol></div></div></section>
      <section class="ab-sec" aria-labelledby="ab3"><div class="ab-wrap">
        <h2 id="ab3">Metodologi</h2>
        <div class="ab-method"><ol class="ab-steps"><li>Jaringan jalan Kabupaten Sleman dan Kota Yogyakarta dipotong pada penyangga 1,5 km, dibersihkan topologinya, lalu diberi kecepatan menurut kelas jalan. Dasarnya PM 111/2015 untuk arteri, kolektor, dan lokal, serta UU 2/2022 dan PP 34/2006 untuk jalan lingkungan sekunder di kawasan perkotaan.</li><li>Wilayah dibagi menjadi 4.285 grid segi enam. Titik pusat grid menjadi titik asal.</li><li>OD Matrix QNEAT3 menghitung waktu tempuh ke 20 tujuan dan jarak jaringan ke halte, minimarket, dan fasilitas kesehatan terdekat.</li><li>Kerapatan simpang (derajat simpul tiga atau lebih) dihitung dalam radius 500 m dari titik pusat grid.</li><li>Setiap kriteria diubah ke persentil, dikalikan bobot AHP (CR 0,021), lalu dijumlahkan menjadi skor 0 sampai 100. Mengubah satu bobot sebesar 20% hanya memindahkan 1,1% sampai 10,4% kawasan satu kelas.</li><li>Skor dibagi menjadi lima kelas dengan interval sama dan ditampilkan dengan Leaflet.js.</li></ol>
          <div class="ab-weights"><h3>Bobot kriteria AHP</h3>${crit.map(c => `<div class="wb"><span class="wb-l">${esc(c.label)}</span><span class="wb-bar" aria-hidden="true"><i style="width:${(c.weight / tot * 100).toFixed(2)}%"></i></span><b>${pct(c.weight)}</b></div>`).join('')}
            <h3>Kelas aksesibilitas</h3><ul class="hero-legend ab-classes">${CONFIG.classes.slice().reverse().map(c => `<li><span class="sw" style="background:${c.color}"></span>${c.k} ${esc(c.label)}</li>`).join('')}</ul></div></div></div></section>
      <section class="ab-sec" aria-labelledby="ab4"><div class="ab-wrap ab-split">
        <div class="ab-text"><h2 id="ab4">Keterbatasan</h2><p>Kecepatan memakai batas dan kecepatan rencana menurut kelas jalan, bukan kecepatan lalu lintas aktual, sehingga waktu pada jam sibuk dapat lebih lama. Arah jalan satu arah belum dimodelkan. Skor bersifat relatif terhadap grid lain di Sinduadi. Data fasilitas di dalam kost belum tersedia sehingga belum dapat dipakai sebagai filter.</p>
          <p class="cta"><button type="button" class="primary big" data-view="dashboard">Buka dashboard</button></p></div>
        <div class="ab-text"><h2>Informasi penelitian</h2><table class="info"><tr><th>Judul</th><td>${esc(R.judul)}</td></tr><tr><th>Peneliti</th><td>${esc(R.peneliti)}</td></tr><tr><th>Program Studi</th><td>${esc(R.prodi)}</td></tr><tr><th>Fakultas</th><td>${esc(R.fakultas)}</td></tr><tr><th>Tahun</th><td>${esc(R.tahun)}</td></tr></table></div></div></section>`;
    const chev = '<svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    $('faqList').innerHTML = FAQ.map((f, i) => `<div class="faq-item"><h2 class="faq-h"><button type="button" class="faq-q" id="faq-q-${i}" aria-expanded="false" aria-controls="faq-a-${i}"><span>${i + 1}. ${esc(f[0])}</span>${chev}</button></h2>
      <div class="faq-a" id="faq-a-${i}" role="region" aria-labelledby="faq-q-${i}" hidden><p>${esc(f[1])}</p></div></div>`).join('');
    $('faqList').addEventListener('click', faqClick);
  }
  /* Peta beranimasi halaman awal (img/peta-awal.svg dari tools/buat_peta_awal.js). Diambil setelah halaman selesai dimuat
     agar judul, fakta, dan tombol tampil seketika. Ruangnya sudah dipesan lewat aspect-ratio. Animasi berjalan sekali,
     saat peta pertama kali terlihat di layar. Dengan prefers-reduced-motion, peta langsung tampil dalam kondisi akhir. */
  function settleHeroMap() { const fig = $('heroMap'); if (fig) fig.classList.remove('anim', 'play'); }
  // Animasi masuk teks hero juga hanya sekali: atribut data-enter dilepas saat halaman awal ditinggalkan.
  function settleHero() { const h = document.querySelector('.hero[data-enter]'); if (h) h.removeAttribute('data-enter'); settleHeroMap(); }
  function loadHeroMap() {
    const fig = $('heroMap'), box = $('heroSvg'), H = CONFIG.heroMap; if (!fig || !box || !H) return;
    box.style.aspectRatio = H.width + ' / ' + H.height;
    [['--bd-start', H.boundaryStart], ['--bd-dur', H.boundaryDur], ['--legend-at', H.legendAt]].forEach(([k, v]) => fig.style.setProperty(k, v + 's'));
    const go = () => fetch(H.src).then(r => r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status))).then(svg => {
      const animate = !reduced();
      if (animate) fig.classList.add('anim');
      box.innerHTML = svg;
      if (!animate) return;
      // Setelah legenda tampil, animasi dilepas dan peta tetap di kondisi akhir (tidak diputar ulang saat halaman dibuka lagi).
      fig.querySelector('.hero-map-foot').addEventListener('animationend', settleHeroMap, { once: true });
      const play = () => fig.classList.add('play');
      if (!('IntersectionObserver' in window)) return play();
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); play(); } }, { threshold: 0.35 });
      io.observe(box);
    }).catch(() => { fig.classList.remove('anim'); });   // peta gagal dimuat: halaman tetap berfungsi tanpa peta
    document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
  }
  build(); show('welcome'); loadHeroMap();
  document.addEventListener('click', e => {
    const v = e.target.closest('[data-view]'); if (v) { e.preventDefault(); return show(v.dataset.view); }
    const a = e.target.closest('[data-action]'); if (a) { e.preventDefault(); return a.dataset.action === 'start' ? start() : openGuide(); }
  });
  $('burger').onclick = () => { const o = $('navLinks').classList.toggle('open'); $('burger').setAttribute('aria-expanded', String(o)); };
  return { show, openGuide, start, loadTourLib };
})();
