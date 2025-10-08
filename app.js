// Aplikasi Web Penjualan & Operasional
// Penyimpanan lokal menggunakan localStorage dengan kunci terstruktur

(function() {
  const storageKeys = {
    sales: 'app_sales_records',
    employees: 'app_employees',
    attendance: 'app_attendance_records',
    purchases: 'app_purchase_records',
    items: 'app_items',
    settings: 'app_settings',
    plIncome: 'app_pl_income',
    plExpense: 'app_pl_expense',
    // Legacy (tidak digunakan oleh auth baru, dibiarkan untuk kompatibilitas)
    pin: 'app_pin',
    authUsers: 'app_auth_users',
    authAttempts: 'app_auth_attempts',
    // Auth baru
    loginHistory: 'app_login_history',
    authAccounts: 'app_auth_accounts',
    verifyOtps: 'app_verify_otps',
    resetTokens: 'app_reset_tokens',
  };
  // Ekspos ke global agar modul di luar IIFE dapat mengakses
  try { window.storageKeys = storageKeys; } catch(e) {}

  // Util: format Rupiah
  function formatRupiah(num) {
    const n = Number(num || 0);
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
  }

  // Util: parse time HH:MM to minutes
  function timeToMinutes(hhmm) {
    const [h, m] = (hhmm || '00:00').split(':').map(Number);
    return h * 60 + m;
  }

  // Util: ensure storage
  function readStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function writeStorage(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

  // NAVIGATION
  const navButtons = document.querySelectorAll('.nav-btn');
  const sections = document.querySelectorAll('.section');

  // Gate on-load: jika belum login, arahkan ke halaman Login
  try {
    const rawSess = sessionStorage.getItem('app_session');
    const logged = !!(rawSess && JSON.parse(rawSess).logged === true);
    if (!logged) {
      sections.forEach(sec => sec.classList.toggle('visible', sec.id === 'section-auth-login'));
      document.querySelectorAll('.menu-link').forEach(b=>{
        const isLogin = b.getAttribute('data-target') === 'section-auth-login';
        b.classList.toggle('active', isLogin);
      });
    }
  } catch (e) { /* abaikan */ }

  // Auto logout jika tidak ada aktivitas selama 15 menit
  const idleTimeoutMs = 15 * 60 * 1000;
  let idleTimer = null;
  function isLogged(){
    try{
      const raw = sessionStorage.getItem('app_session');
      return !!(raw && JSON.parse(raw).logged === true);
    } catch(e){ return false; }
  }
  function performLogout(){
    try { sessionStorage.removeItem('app_session'); } catch(e) {}
    alert('Sesi berakhir karena tidak ada aktivitas selama 15 menit. Silakan login kembali.');
    // Alihkan ke halaman Login
    sections.forEach(sec => sec.classList.toggle('visible', sec.id === 'section-auth-login'));
    document.querySelectorAll('.menu-link').forEach(b=>{
      const isLogin = b.getAttribute('data-target') === 'section-auth-login';
      b.classList.toggle('active', isLogin);
    });
    // Hentikan timer hingga login kembali
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  }
  function resetIdleTimer(){
    if (idleTimer) { clearTimeout(idleTimer); }
    // Set timer hanya jika sudah login
    if (isLogged()){
      idleTimer = setTimeout(() => {
        if (isLogged()) { performLogout(); }
      }, idleTimeoutMs);
    }
  }
  // Event aktivitas untuk reset timer
  ['mousemove','mousedown','keydown','touchstart','scroll','click'].forEach(ev=>{
    document.addEventListener(ev, resetIdleTimer, { passive: true });
  });
  // Mulai timer saat halaman dimuat jika sudah login
  resetIdleTimer();

  // Hamburger menu
  const hamburgerBtn = document.getElementById('hamburger-btn');
  const sideMenu = document.getElementById('side-menu');
  const sideMenuClose = document.getElementById('side-menu-close');
  const sideMenuLinks = document.querySelectorAll('.menu-link');
  const menuOverlay = document.getElementById('menu-overlay');
  let previousFocusedEl = null;
  let trapHandler = null;

  function openMenu() {
    if (!sideMenu) return;
    sideMenu.classList.remove('hidden');
    sideMenu.classList.add('visible');
    hamburgerBtn?.setAttribute('aria-expanded', 'true');
    sideMenu.setAttribute('aria-hidden', 'false');
    menuOverlay?.classList.remove('hidden');

    // Fokus & trap keyboard
    previousFocusedEl = document.activeElement;
    const focusable = sideMenu.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (first) first.focus();

    trapHandler = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
      else if (e.key === 'Tab') {
        if (focusable.length === 0) return;
        if (e.shiftKey) {
          if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
        } else {
          if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
      } else if (e.key === 'Home') { e.preventDefault(); first?.focus(); }
      else if (e.key === 'End') { e.preventDefault(); last?.focus(); }
    };
    sideMenu.addEventListener('keydown', trapHandler);
  }
  function closeMenu() {
    if (!sideMenu) return;
    sideMenu.classList.remove('visible');
    sideMenu.setAttribute('aria-hidden', 'true');
    menuOverlay?.classList.add('hidden');
    // Tunggu transisi lalu sembunyikan
    setTimeout(() => sideMenu.classList.add('hidden'), 200);
    hamburgerBtn?.setAttribute('aria-expanded', 'false');
    if (trapHandler) { sideMenu.removeEventListener('keydown', trapHandler); trapHandler = null; }
    if (previousFocusedEl && typeof previousFocusedEl.focus === 'function') {
      previousFocusedEl.focus();
    } else {
      hamburgerBtn?.focus();
    }
  }

  if (hamburgerBtn && sideMenu) {
    hamburgerBtn.addEventListener('click', () => {
      const isOpen = sideMenu.classList.contains('visible');
      if (isOpen) closeMenu(); else openMenu();
    });
    // Aksesibilitas keyboard
    hamburgerBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const isOpen = sideMenu.classList.contains('visible'); if (isOpen) closeMenu(); else openMenu(); }
      if (e.key === 'Escape') { closeMenu(); }
    });
  }
  if (menuOverlay) {
    menuOverlay.addEventListener('click', closeMenu);
  }
  if (sideMenuClose && sideMenu) {
    sideMenuClose.addEventListener('click', closeMenu);
  }
  if (sideMenu && sideMenuLinks && sideMenuLinks.length) {
    sideMenuLinks.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-target');
        routingGuardAndNavigate(target);
        closeMenu();
      });
    });
  }
  // Routing guard berbasis sesi & navigasi umum (ganti PIN gating)
  function readSession(){ try { const raw = sessionStorage.getItem('app_session'); return raw ? JSON.parse(raw) : null; } catch(e){ return null; } }
  function setActiveNav(targetId){
    let matched=false;
    document.querySelectorAll('.menu-link').forEach(b=>{
      const isTarget = b.getAttribute('data-target')===targetId;
      b.classList.toggle('active', isTarget);
      if (isTarget) matched=true;
    });
    if (!matched) document.querySelectorAll('.menu-link').forEach(b=>b.classList.remove('active'));
  }
  function showSection(targetId){
    sections.forEach(sec=>sec.classList.toggle('visible', sec.id===targetId));
    setActiveNav(targetId);
  }
  function routingGuardAndNavigate(targetId){
    const sess = readSession();
    const logged = !!(sess && sess.logged===true);
    const publicAuth = ['section-home','section-auth-login','section-auth-signup','section-auth-forgot','section-auth-reset','section-auth-verify'];
    if (!logged && !publicAuth.includes(targetId)){
      alert('Silakan login terlebih dahulu.');
      showSection('section-auth-login');
      return;
    }
    if (!logged){ showSection(targetId); return; }
    const verified = !!sess?.verified;
    const profileComplete = !!(sess?.profile && sess.profile.role);
    if (!verified){ showSection('section-auth-verify'); return; }
    if (!profileComplete){ showSection('section-onboarding'); return; }
    showSection(targetId);
  }
  // Event klik nav tombol (menu-link sudah di-attach di handler sideMenu)
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-target');
      routingGuardAndNavigate(target);
    });
  });

  // Aktifkan navigasi via kartu Beranda (card-link)
  const homeCards = document.querySelectorAll('.card-link');
  homeCards.forEach(card => {
    card.addEventListener('click', () => {
      const target = card.getAttribute('data-target');
      routingGuardAndNavigate(target);
    });
  });

  // Interaksi panel login: toggle password dan tabs
  (function initAuthPanelUI(){
    const toggleBtn = document.getElementById('auth-toggle-pass');
    const passInput = document.getElementById('auth-login-password');
    const tabs = document.querySelectorAll('.auth-tab');
    const closeBtn = document.getElementById('auth-close');
    const identifier = document.getElementById('auth-login-identifier');
    if (toggleBtn && passInput){
      toggleBtn.addEventListener('click', ()=>{
        const isPass = passInput.type === 'password';
        passInput.type = isPass ? 'text' : 'password';
      });
    }
    if (closeBtn){ closeBtn.addEventListener('click', ()=> showSection('section-home')); }
    if (tabs && identifier){
      tabs.forEach(tab=>{
        tab.addEventListener('click', ()=>{
          tabs.forEach(t=>t.classList.remove('active'));
          tab.classList.add('active');
          const mode = tab.getAttribute('data-mode');
          identifier.placeholder = mode==='phone' ? 'Masukkan nomor HP' : 'Masukkan email atau nomor HP';
          identifier.setAttribute('inputmode', mode==='phone' ? 'tel' : 'text');
        });
      });
    }
  })();

  // Hander Login di Beranda dihapus seluruhnya

  // SALES PAGE
  (function initSales() {
    const form = document.getElementById('sales-form');
    const dateEl = document.getElementById('sales-date');
    const itemSel = document.getElementById('sales-drink');
    const qtyEl = document.getElementById('sales-qty');
    const paymentSel = document.getElementById('sales-payment');
    const omsetEl = document.getElementById('sales-omset');
    const omsetQrisEl = document.getElementById('sales-omset-qris');
    const omsetCashEl = document.getElementById('sales-omset-cash');
    const omsetGoPayEl = document.getElementById('sales-omset-gopay');
    const omsetGoFoodEl = document.getElementById('sales-omset-gofood');
    const btnExportSales = document.getElementById('btn-export-sales');
    const btnClearDay = document.getElementById('sales-clear-day');
    // Guard: jika elemen halaman penjualan tidak ada, jangan inisialisasi untuk menghindari error
    if (!form || !dateEl || !itemSel || !qtyEl || !paymentSel || !omsetEl) {
      return;
    }
  
    // set default date today (GMT+7)
    try {
      const todayGmt7 = (window.getGmt7Date ? window.getGmt7Date(Date.now()) : new Date().toISOString().slice(0,10));
      dateEl.value = todayGmt7;
    } catch(e) {
      dateEl.valueAsDate = new Date();
    }
    // tampilkan total harian awal (akumulasi seluruh penjualan pada tanggal terpilih)
    function updateDailyTotals() {
      const date = dateEl.value;
      if (!date) {
        omsetEl.textContent = formatRupiah(0);
        return;
      }
      const sales = readStorage(storageKeys.sales).filter(r => r.date === date);
      const totalOmset = sales.reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
      const totalQris = sales.filter(r => r.paymentMethod === 'QRIS').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
      const totalCash = sales.filter(r => r.paymentMethod === 'Cash').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
      const totalGoPay = sales.filter(r => r.paymentMethod === 'GoPay').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
      const totalGoFood = sales.filter(r => r.paymentMethod === 'GoFood').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
      omsetEl.textContent = formatRupiah(totalOmset);
      if (omsetQrisEl) omsetQrisEl.textContent = formatRupiah(totalQris);
      if (omsetCashEl) omsetCashEl.textContent = formatRupiah(totalCash);
      if (omsetGoPayEl) omsetGoPayEl.textContent = formatRupiah(totalGoPay);
      if (omsetGoFoodEl) omsetGoFoodEl.textContent = formatRupiah(totalGoFood);
    }
    updateDailyTotals();

    function readItems() {
      const list = readStorage(storageKeys.items);
      return Array.isArray(list) ? list : [];
    }
    function populateSalesItems() {
      if (!itemSel) return;
      const items = readItems();
      itemSel.innerHTML = '';
      if (items.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Belum ada jenis barang';
        itemSel.appendChild(opt);
        itemSel.disabled = true;
      } else {
        itemSel.disabled = false;
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Pilih Jenis Barang';
        itemSel.appendChild(placeholder);
        items.forEach(it => {
          const opt = document.createElement('option');
          opt.value = it.name;
          opt.textContent = it.name;
          itemSel.appendChild(opt);
        });
      }
    }


    // Hitung ulang total omset/profit harian untuk tanggal terpilih (akumulasi semua penjualan, bukan per item)

    populateSalesItems();
    document.addEventListener('items-updated', populateSalesItems);

    // Setiap ganti tanggal, total mengulang lagi dari awal (dihitung dari record tanggal tersebut)
    dateEl.addEventListener('change', updateDailyTotals);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = (dateEl?.value || '').trim();
      const selectedName = (itemSel?.value || '').trim();
      const qty = Number(qtyEl?.value || 0);
      const paymentMethod = (paymentSel?.value || '').trim();
      if (!date) { alert('Silakan pilih Tanggal terlebih dahulu.'); return; }
      if (!selectedName) { alert('Silakan pilih Nama Minuman/Produk terlebih dahulu.'); return; }
      if (!paymentMethod) { alert('Silakan pilih Metode Pembayaran (QRIS/Cash).'); return; }
      if (isNaN(qty) || qty <= 0) { alert('Jumlah harus angka > 0.'); return; }

      // Ambil harga dari data Jenis Barang saja (Pengaturan Harga default dihapus)
      const items = readStorage(storageKeys.items);
      const item = items.find(it => it.name === selectedName);
      if (!item) {
        alert('Jenis barang tidak ditemukan. Silakan tambah di Kelola Barang terlebih dahulu.');
        return;
      }
      const hpp = Number(item?.hpp || 0);
      const price = Number(item?.price || 0);
      const omset = price * qty;
      const profit = (price - hpp) * qty;
      const records = readStorage(storageKeys.sales);
      records.push({ date, itemName: selectedName, category: item?.category || '', hpp, price, qty, omset, profit, paymentMethod });
      writeStorage(storageKeys.sales, records);

      // Perbarui kartu total harian agar merefleksikan akumulasi untuk tanggal tersebut
      updateDailyTotals();

      form.reset();
      dateEl.valueAsDate = new Date();
      populateSalesItems();
    });

    // Ekspor laporan harian (berdasarkan tanggal yang dipilih di form)
    if (btnExportSales) {
      btnExportSales.addEventListener('click', () => {
        const exportDate = dateEl.value;
        if (!exportDate) { alert('Silakan pilih Tanggal Penjualan terlebih dahulu.'); return; }
        const sales = readStorage(storageKeys.sales).filter(r => r.date === exportDate);
        if (sales.length === 0) { alert('Tidak ada data penjualan untuk tanggal tersebut.'); return; }
        // Ekspor sesuai spesifikasi: Tanggal, Nama Minuman, Jumlah, Total Omset, Metode Pembayaran + Ringkasan QRIS/Cash
        const data = sales.map(r => ({
          Tanggal: r.date,
          Nama_Minuman: r.itemName || '',
          Jumlah_Barang_Terjual: r.qty,
          Total_Omset: r.omset,
          Metode_Pembayaran: r.paymentMethod || '',
        }));
        const totalQris = sales.filter(r => r.paymentMethod === 'QRIS').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
        const totalCash = sales.filter(r => r.paymentMethod === 'Cash').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
        const totalGoPay = sales.filter(r => r.paymentMethod === 'GoPay').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
        const totalGoFood = sales.filter(r => r.paymentMethod === 'GoFood').reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
        const ws = XLSX.utils.json_to_sheet(data);
        // Tambahkan ringkasan di bawah sheet
        const summaryStartRow = data.length + 2;
        XLSX.utils.sheet_add_aoa(ws, [
          ['Ringkasan'],
          ['QRIS', totalQris],
          ['Cash', totalCash],
          ['GoPay', totalGoPay],
          ['GoFood', totalGoFood]
        ], { origin: `A${summaryStartRow}` });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Omset Harian');
        const fileName = `Laporan_Harian_${exportDate}.xlsx`;
        XLSX.writeFile(wb, fileName);
      });
    }

    // Hapus semua data penjualan untuk tanggal terpilih (reset total harian)
    if (btnClearDay) {
      btnClearDay.addEventListener('click', () => {
        const date = dateEl.value;
        if (!date) { alert('Silakan pilih Tanggal terlebih dahulu.'); return; }
        if (!confirm(`Hapus semua data omset/profit untuk tanggal ${date}?`)) return;
        const sales = readStorage(storageKeys.sales);
        const remaining = sales.filter(r => r.date !== date);
        writeStorage(storageKeys.sales, remaining);
        updateDailyTotals();
      });
    }

    // Inisialisasi tampilan total untuk tanggal hari ini
    updateDailyTotals();

    // Ekspor laporan harian (berdasarkan tanggal yang dipilih di form)
    if (btnExportSales) {
      btnExportSales.addEventListener('click', () => {
        const exportDate = dateEl.value;
        if (!exportDate) { alert('Silakan pilih Tanggal Penjualan terlebih dahulu.'); return; }
        const sales = readStorage(storageKeys.sales).filter(r => r.date === exportDate);
        if (sales.length === 0) { alert('Tidak ada data penjualan untuk tanggal tersebut.'); return; }
        // Ekspor sesuai spesifikasi: hanya Tanggal, Jumlah Barang Terjual, Total Omset, Profit Harian
        const data = sales.map(r => ({
          Tanggal: r.date,
          Nama_Minuman: r.itemName || '',
          Jumlah_Barang_Terjual: r.qty,
          Total_Omset: r.omset,
          Profit_Harian: r.profit,
        }));
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Omset Harian');
        const fileName = `Laporan_Harian_${exportDate}.xlsx`;
        XLSX.writeFile(wb, fileName);
      });
    }
  })();

  // DASHBOARD PAGE
  (function initDashboard() {
    const periodEl = document.getElementById('dash-period');
    const monthEl = document.getElementById('dash-month');
    const yearEl = document.getElementById('dash-year');
    const kpiOmsetEl = document.getElementById('dash-kpi-omset');
    const kpiProfitEl = document.getElementById('dash-kpi-profit');
    const kpiOrdersEl = document.getElementById('dash-kpi-orders');
    const kpiPurchaseEl = document.getElementById('dash-kpi-purchase');

    const chartDailyEl = document.getElementById('dash-chart-daily');
    const chartMonthlyEl = document.getElementById('dash-chart-monthly');
    const chartYearlyEl = document.getElementById('dash-chart-yearly');

    const btnExportExcel = document.getElementById('dash-export-excel');
    const btnExportPdf = document.getElementById('dash-export-pdf');

    const targetDailyEl = document.getElementById('dash-target-daily');
    const targetMonthlyEl = document.getElementById('dash-target-monthly');
    const webhookEl = document.getElementById('dash-notify-webhook');
    const notifyEnableEl = document.getElementById('dash-notify-enable');
    const btnSaveSettings = document.getElementById('dash-save-settings');
    const authSignupUrlEl = document.getElementById('dash-auth-signup-url');

    if (!periodEl) return; // Section tidak ada di halaman

    // Populate bulan/tahun
    function populateFilters() {
      const now = new Date();
      const currentYear = now.getFullYear();
      yearEl.innerHTML = '';
      for (let y = currentYear - 5; y <= currentYear + 1; y++) {
        const opt = document.createElement('option');
        opt.value = String(y);
        opt.textContent = String(y);
        if (y === currentYear) opt.selected = true;
        yearEl.appendChild(opt);
      }
      monthEl.innerHTML = '';
      for (let m = 1; m <= 12; m++) {
        const opt = document.createElement('option');
        opt.value = String(m);
        opt.textContent = String(m).padStart(2,'0');
        if (m === (now.getMonth()+1)) opt.selected = true;
        monthEl.appendChild(opt);
      }
    }

    populateFilters();

    // Tidak ada filter produk/kategori/metode/status, kembalikan records apa adanya
    function applyFilters(records) { return records; }

    function computeAggregates() {
      const sales = readStorage(storageKeys.sales);
      const purchases = readStorage(storageKeys.purchases);
      const y = Number(yearEl.value);
      const m = Number(monthEl.value);

      // Data penjualan bulan terpilih
      const inMonthSales = sales.filter(r => {
        const d = new Date(r.date);
        return d.getFullYear() === y && (d.getMonth()+1) === m;
      });
      const filteredMonth = applyFilters(inMonthSales);

      // KPI penjualan
      const totalOmset = filteredMonth.reduce((s,r)=> s + (Number(r.omset)||0), 0);
      const totalProfit = filteredMonth.reduce((s,r)=> s + (Number(r.profit)||0), 0);
      const totalOrders = filteredMonth.length;
      if (kpiOmsetEl) kpiOmsetEl.textContent = formatRupiah(totalOmset);
      if (kpiProfitEl) kpiProfitEl.textContent = formatRupiah(totalProfit);
      if (kpiOrdersEl) kpiOrdersEl.textContent = String(totalOrders);

      // KPI pembelian operasional bulan terpilih
      const inMonthPurchases = purchases.filter(r => {
        const d = new Date(r.date);
        return d.getFullYear() === y && (d.getMonth()+1) === m;
      });
      const totalPurchase = inMonthPurchases.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
      if (kpiPurchaseEl) kpiPurchaseEl.textContent = formatRupiah(totalPurchase);

      // Daily series (penjualan)
      const byDay = {};
      filteredMonth.forEach(r => { byDay[r.date] = (byDay[r.date]||0) + (Number(r.omset)||0); });
      const days = Object.keys(byDay).sort();
      const seriesDaily = days.map(d => byDay[d]);

      // Bulanan untuk tahun terpilih (penjualan)
      const inYear = sales.filter(r => (new Date(r.date)).getFullYear() === y);
      const filteredYear = applyFilters(inYear);
      const byMonth = Array.from({length:12},()=>0);
      filteredYear.forEach(r => { const dm = (new Date(r.date)).getMonth(); byMonth[dm] += (Number(r.omset)||0); });

      // Tahunan (penjualan)
      const byYearMap = {};
      sales.forEach(r => { const dy = (new Date(r.date)).getFullYear(); byYearMap[dy] = (byYearMap[dy]||0) + (Number(r.omset)||0); });
      const yearsKeys = Object.keys(byYearMap).sort();
      const seriesYearly = yearsKeys.map(k => byYearMap[k]);

      return { days, seriesDaily, byMonth, yearsKeys, seriesYearly, totalOmset, totalProfit, totalOrders, totalPurchase };
    }

    let chartDaily, chartMonthly, chartYearly;

    function renderCharts() {
      const { days, seriesDaily, byMonth, yearsKeys, seriesYearly } = computeAggregates();
      if (chartDaily) chartDaily.destroy();
      chartDaily = new ApexCharts(chartDailyEl, {
        chart: { type: 'line', height: 260, zoom: { enabled: true } },
        theme: { mode: 'dark' },
        series: [{ name: 'Omset Harian', data: seriesDaily }],
        xaxis: { categories: days },
      });
      chartDaily.render();
      if (chartMonthly) chartMonthly.destroy();
      chartMonthly = new ApexCharts(chartMonthlyEl, {
        chart: { type: 'bar', height: 260, zoom: { enabled: true } },
        theme: { mode: 'dark' },
        series: [{ name: 'Omset Bulanan', data: byMonth }],
        xaxis: { categories: ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'] },
      });
      chartMonthly.render();
      if (chartYearly) chartYearly.destroy();
      chartYearly = new ApexCharts(chartYearlyEl, {
        chart: { type: 'area', height: 260, zoom: { enabled: true } },
        theme: { mode: 'dark' },
        series: [{ name: 'Omset Tahunan', data: seriesYearly }],
        xaxis: { categories: yearsKeys },
      });
      chartYearly.render();
    }

    function refresh() { renderCharts(); }

    [periodEl, monthEl, yearEl].forEach(el => { el?.addEventListener('change', refresh); });
    document.addEventListener('items-updated', () => { populateFilters(); refresh(); });

    // Load target settings
    const dashSettings = readStorage('app_dash_settings') || {};
    if (targetDailyEl) targetDailyEl.value = dashSettings.targetDaily || '';
    if (targetMonthlyEl) targetMonthlyEl.value = dashSettings.targetMonthly || '';
    if (webhookEl) webhookEl.value = dashSettings.webhook || '';
    if (notifyEnableEl) notifyEnableEl.checked = !!dashSettings.notify;
    if (authSignupUrlEl) authSignupUrlEl.value = dashSettings.authSignupUrl || '';

    if (btnSaveSettings) {
      btnSaveSettings.addEventListener('click', () => {
        const settings = {
          targetDaily: Number(targetDailyEl?.value || 0) || 0,
          targetMonthly: Number(targetMonthlyEl?.value || 0) || 0,
          webhook: (webhookEl?.value || '').trim(),
          notify: !!notifyEnableEl?.checked,
          authSignupUrl: (authSignupUrlEl?.value || '').trim(),
        };
        localStorage.setItem('app_dash_settings', JSON.stringify(settings));
        alert('Pengaturan dashboard disimpan.');
        refresh();
      });
    }

    // Notifikasi sederhana saat KPI berubah
    function maybeNotifyTargets(totalOmset) {
      try {
        const raw = localStorage.getItem('app_dash_settings');
        const s = raw ? JSON.parse(raw) : {};
        if (!s.notify) return;
        const dailyTarget = Number(s.targetDaily || 0);
        const monthlyTarget = Number(s.targetMonthly || 0);
        if (dailyTarget && totalOmset >= dailyTarget) {
          console.log('Target harian tercapai:', totalOmset);
        }
        if (monthlyTarget && totalOmset >= monthlyTarget) {
          console.log('Target bulanan tercapai:', totalOmset);
        }
        if (s.webhook) {
          fetch(s.webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'kpi', totalOmset }) }).catch(()=>{});
        }
      } catch (e) { /* noop */ }
    }

    // Ekspor Excel ringkasan dashboard
    if (btnExportExcel) {
      btnExportExcel.addEventListener('click', () => {
        const { days, seriesDaily, byMonth, yearsKeys, seriesYearly, totalOmset, totalProfit, totalOrders, totalPurchase } = computeAggregates();
        const wb = XLSX.utils.book_new();
        const wsSummary = XLSX.utils.json_to_sheet([
          { KPI: 'Total Omset', Nilai: totalOmset },
          { KPI: 'Total Profit', Nilai: totalProfit },
          { KPI: 'Jumlah Transaksi', Nilai: totalOrders },
          { KPI: 'Total Pembelian Operasional', Nilai: totalPurchase },
        ]);
        const wsDaily = XLSX.utils.json_to_sheet(days.map((d,i)=>({ Tanggal: d, Omset: seriesDaily[i] })));
        const wsMonthly = XLSX.utils.json_to_sheet(['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'].map((m,i)=>({ Bulan: m, Omset: byMonth[i] })));
        const wsYearly = XLSX.utils.json_to_sheet(yearsKeys.map((y,i)=>({ Tahun: y, Omset: seriesYearly[i] })));
        XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');
        XLSX.utils.book_append_sheet(wb, wsDaily, 'Harian');
        XLSX.utils.book_append_sheet(wb, wsMonthly, 'Bulanan');
        XLSX.utils.book_append_sheet(wb, wsYearly, 'Tahunan');
        const fileName = `Dashboard_${yearEl.value}_${String(monthEl.value).padStart(2,'0')}.xlsx`;
        XLSX.writeFile(wb, fileName);
      });
    }

    // Ekspor PDF menggunakan jsPDF
    if (btnExportPdf && window.jspdf) {
      btnExportPdf.addEventListener('click', async () => {
        const { totalOmset, totalProfit, totalOrders, totalPurchase } = computeAggregates();
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        doc.setFontSize(14);
        doc.text('Ringkasan Dashboard Penjualan', 14, 20);
        doc.setFontSize(12);
        doc.text(`Total Omset: ${formatRupiah(totalOmset)}`, 14, 34);
        doc.text(`Total Profit: ${formatRupiah(totalProfit)}`, 14, 42);
        doc.text(`Jumlah Transaksi: ${totalOrders}`, 14, 50);
        doc.text(`Total Pembelian Operasional: ${formatRupiah(totalPurchase)}`, 14, 58);
        doc.save(`Dashboard_${yearEl.value}_${String(monthEl.value).padStart(2,'0')}.pdf`);
      });
    }

    // Refresh awal
    renderCharts();
    maybeNotifyTargets(computeAggregates().totalOmset);
  })();

  // EMPLOYEES management for attendance
  (function initEmployees() {
    const addBtn = document.getElementById('employee-add');
    const removeBtn = document.getElementById('employee-remove');
    const inputName = document.getElementById('employee-new-name');
    const selectAttendance = document.getElementById('attendance-employee');

    function renderOptions() {
      const employees = readStorage(storageKeys.employees);
      if (employees.length === 0) {
        const sample = ['Budi', 'Sari', 'Andi'];
        writeStorage(storageKeys.employees, sample);
      }
      const list = readStorage(storageKeys.employees);
      if (selectAttendance) selectAttendance.innerHTML = '';
      list.forEach(name => {
        if (selectAttendance) {
          const optA = document.createElement('option');
          optA.value = name; optA.textContent = name;
          selectAttendance.appendChild(optA);
        }
      });
    }

    if (selectAttendance) {
      renderOptions();
    }

    if (addBtn && inputName && selectAttendance) {
      addBtn.addEventListener('click', () => {
        const name = (inputName.value || '').trim();
        if (!name) return;
        const list = readStorage(storageKeys.employees);
        if (!list.includes(name)) {
          list.push(name);
          writeStorage(storageKeys.employees, list);
          renderOptions();
          inputName.value = '';
        }
      });
    }

    if (removeBtn && selectAttendance) {
      removeBtn.addEventListener('click', () => {
        const target = selectAttendance.value;
        if (!target) return;
        const list = readStorage(storageKeys.employees);
        const updated = list.filter(n => n !== target);
        writeStorage(storageKeys.employees, updated);
        renderOptions();
      });
    }
  })();

  // ATTENDANCE PAGE
  (function initAttendance() {
    const form = document.getElementById('attendance-form');
    const dateEl = document.getElementById('attendance-date');
    const inEl = document.getElementById('attendance-in');
    const outEl = document.getElementById('attendance-out');
    const noteEl = document.getElementById('attendance-note');
    const btnExportAttendance = document.getElementById('attendance-export');
    const employeeSel = document.getElementById('attendance-employee');

    if (!form || !dateEl || !inEl || !outEl || !noteEl) return;
    dateEl.valueAsDate = new Date();

    // tampilan total jam kerja dihapus sesuai permintaan

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const employee = employeeSel ? employeeSel.value : '';
      const date = dateEl.value;
      const tIn = inEl.value;
      const tOut = outEl.value;
      const note = noteEl.value; // Hadir/Cuti/Sakit

      if (!employee || !date || !tIn || !tOut) return;
      const minutes = Math.max(0, timeToMinutes(tOut) - timeToMinutes(tIn));
      const hours = (minutes / 60);

      const records = readStorage(storageKeys.attendance);
      records.push({ employee, date, timeIn: tIn, timeOut: tOut, note, hours });
      writeStorage(storageKeys.attendance, records);

      // total jam kerja tidak ditampilkan

      form.reset();
      dateEl.valueAsDate = new Date();
    });

    if (btnExportAttendance) {
      btnExportAttendance.addEventListener('click', () => {
        const records = readStorage(storageKeys.attendance);
        if (!records.length) { alert('Tidak ada data absensi.'); return; }
        const data = records.map(r => ({
          Nama_Karyawan: r.employee,
          Tanggal: r.date,
          Waktu_Masuk: r.timeIn,
          Waktu_Keluar: r.timeOut,
          Status: r.note, // Hadir/Cuti/Sakit
        }));
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Absensi');
        const fileName = `Data_Absensi.xlsx`;
        XLSX.writeFile(wb, fileName);
      });
    }

    // tidak ada perhitungan total jam kerja
  })();

  // PURCHASE PAGE
  (function initPurchase() {
    const form = document.getElementById('purchase-form');
    const dateEl = document.getElementById('purchase-date');
    const nameEl = document.getElementById('purchase-name');
    const categoryEl = document.getElementById('purchase-category');
    const qtyEl = document.getElementById('purchase-qty');
    const priceEl = document.getElementById('purchase-price');
    const noteEl = document.getElementById('purchase-note');
    const totalEl = document.getElementById('purchase-total');

    dateEl.valueAsDate = new Date();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = dateEl.value;
      const name = nameEl.value.trim();
      const category = categoryEl.value;
      const qty = Number(qtyEl.value);
      const price = Number(priceEl.value);
      const note = noteEl.value.trim();
      if (!date || !name || !category || isNaN(qty) || isNaN(price)) return;

      const total = qty * price;
      totalEl.textContent = formatRupiah(total);

      const records = readStorage(storageKeys.purchases);
      records.push({ date, name, category, qty, price, total, note });
      writeStorage(storageKeys.purchases, records);

      form.reset();
      dateEl.valueAsDate = new Date();
    });
  })();

  // PROFIT/LOSS PAGE (Formulir Laba Rugi)
  (function initPL() {
    const incomeForm = document.getElementById('pl-income-form');
    const incomeSourceEl = document.getElementById('pl-income-source');
    const incomeAmountEl = document.getElementById('pl-income-amount');
    const incomeDateEl = document.getElementById('pl-income-date');
    const incomeDescEl = document.getElementById('pl-income-desc');

    const expenseForm = document.getElementById('pl-expense-form');
    const expenseTypeEl = document.getElementById('pl-expense-type');
    const expenseAmountEl = document.getElementById('pl-expense-amount');
    const expenseDateEl = document.getElementById('pl-expense-date');
    const expenseDescEl = document.getElementById('pl-expense-desc');

    const totalIncomeEl = document.getElementById('pl-total-income');
    const totalExpenseEl = document.getElementById('pl-total-expense');
    const netEl = document.getElementById('pl-net');

    const btnSave = document.getElementById('pl-save-report');
    const btnView = document.getElementById('pl-view-report');
    const btnExport = document.getElementById('pl-export-report');

    // Jika elemen tidak ada (halaman lain), hentikan
    if (!incomeForm && !expenseForm && !btnExport) return;

    // Set tanggal default ke hari ini
    if (incomeDateEl) incomeDateEl.valueAsDate = new Date();
    if (expenseDateEl) expenseDateEl.valueAsDate = new Date();

    function updatePLTotals() {
      const incomes = readStorage(storageKeys.plIncome);
      const expenses = readStorage(storageKeys.plExpense);
      const totalIncome = incomes.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      const totalExpense = expenses.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      const net = totalIncome - totalExpense;
      if (totalIncomeEl) totalIncomeEl.textContent = formatRupiah(totalIncome);
      if (totalExpenseEl) totalExpenseEl.textContent = formatRupiah(totalExpense);
      if (netEl) netEl.textContent = formatRupiah(net);
    }

    // Simpan pendapatan
    if (incomeForm) {
      incomeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const source = (incomeSourceEl?.value || '').trim();
        const amount = Number(incomeAmountEl?.value || '');
        const date = incomeDateEl?.value || '';
        const desc = (incomeDescEl?.value || '').trim();
        if (!source || !date || isNaN(amount)) { alert('Lengkapi data pendapatan.'); return; }
        const incomes = readStorage(storageKeys.plIncome);
        incomes.push({ source, amount, date, desc });
        writeStorage(storageKeys.plIncome, incomes);
        updatePLTotals();
        incomeForm.reset();
        if (incomeDateEl) incomeDateEl.valueAsDate = new Date();
      });
    }

    // Simpan pengeluaran
    if (expenseForm) {
      expenseForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = expenseTypeEl?.value || '';
        const amount = Number(expenseAmountEl?.value || '');
        const date = expenseDateEl?.value || '';
        const desc = (expenseDescEl?.value || '').trim();
        if (!type || !date || isNaN(amount)) { alert('Lengkapi data pengeluaran.'); return; }
        const expenses = readStorage(storageKeys.plExpense);
        expenses.push({ type, amount, date, desc });
        writeStorage(storageKeys.plExpense, expenses);
        updatePLTotals();
        expenseForm.reset();
        if (expenseDateEl) expenseDateEl.valueAsDate = new Date();
      });
    }

    // Tombol Simpan Data (opsional, data sudah tersimpan saat submit form)
    if (btnSave) {
      btnSave.addEventListener('click', () => {
        alert('Data sudah disimpan saat Anda menekan tombol Submit pada formulir.');
      });
    }

    // Tombol Lihat Laporan (ringkasan cepat)
    if (btnView) {
      btnView.addEventListener('click', () => {
        const incomes = readStorage(storageKeys.plIncome);
        const expenses = readStorage(storageKeys.plExpense);
        const totalIncome = incomes.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const totalExpense = expenses.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const net = totalIncome - totalExpense;
        alert(`Ringkasan Laba/Rugi:\nPendapatan: ${formatRupiah(totalIncome)}\nPengeluaran: ${formatRupiah(totalExpense)}\nLaba/Rugi: ${formatRupiah(net)}`);
      });
    }

    // Ekspor ke Excel
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        const incomes = readStorage(storageKeys.plIncome);
        const expenses = readStorage(storageKeys.plExpense);
        if (incomes.length === 0 && expenses.length === 0) {
          alert('Belum ada data Laba/Rugi untuk diekspor.');
          return;
        }
        const totalIncome = incomes.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const totalExpense = expenses.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const net = totalIncome - totalExpense;

        const summaryData = [
          ['Total Pendapatan', totalIncome],
          ['Total Pengeluaran', totalExpense],
          ['Laba/Rugi Bersih', net],
        ];
        const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);

        const wsIncome = XLSX.utils.json_to_sheet(incomes.map(r => ({
          Tanggal: r.date,
          Sumber: r.source,
          Jumlah: r.amount,
          Deskripsi: r.desc || '',
        })));
        const wsExpense = XLSX.utils.json_to_sheet(expenses.map(r => ({
          Tanggal: r.date,
          Jenis: r.type,
          Jumlah: r.amount,
          Deskripsi: r.desc || '',
        })));

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');
        XLSX.utils.book_append_sheet(wb, wsIncome, 'Pendapatan');
        XLSX.utils.book_append_sheet(wb, wsExpense, 'Pengeluaran');
        XLSX.writeFile(wb, 'Laporan_Laba_Rugi.xlsx');
      });
    }

    // Inisialisasi ringkasan saat pertama kali
    updatePLTotals();
  })();

  // REPORT PAGE
  (function initReport() {
    const monthSel = document.getElementById('report-month');
    const yearSel = document.getElementById('report-year');
    const omsetEl = document.getElementById('report-omset');
    const profitEl = document.getElementById('report-profit');
    const purchaseEl = document.getElementById('report-purchase');
    const balanceEl = document.getElementById('report-balance');
    const btnExport = document.getElementById('btn-export');
    const btnExportPdf = document.getElementById('btn-export-pdf');

    const now = new Date();
    const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

    months.forEach((m, i) => {
      const opt = document.createElement('option');
      opt.value = String(i + 1).padStart(2, '0');
      opt.textContent = m;
      monthSel.appendChild(opt);
    });
    const currentYear = now.getFullYear();
    for (let y = currentYear - 3; y <= currentYear + 1; y++) {
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      yearSel.appendChild(opt);
    }

    monthSel.value = String(now.getMonth() + 1).padStart(2, '0');
    yearSel.value = String(currentYear);

    function updateReport() {
      const m = monthSel.value; // '01'..'12'
      const y = yearSel.value; // '2025'

      const sales = readStorage(storageKeys.sales);
      const purchases = readStorage(storageKeys.purchases);

      // filter by month/year of date
      const isInMonth = (dateStr) => {
        const d = new Date(dateStr);
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yy = String(d.getFullYear());
        return mm === m && yy === y;
      };

      const salesMonth = sales.filter(r => isInMonth(r.date));
      const purchasesMonth = purchases.filter(r => isInMonth(r.date));

      const totalOmset = salesMonth.reduce((sum, r) => sum + (Number(r.omset) || 0), 0);
      const totalProfit = salesMonth.reduce((sum, r) => sum + (Number(r.profit) || 0), 0);
      const totalPurchase = purchasesMonth.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
      const saldoAkhir = totalProfit - totalPurchase;

      omsetEl.textContent = formatRupiah(totalOmset);
      profitEl.textContent = formatRupiah(totalProfit);
      purchaseEl.textContent = formatRupiah(totalPurchase);
      balanceEl.textContent = formatRupiah(saldoAkhir);

      // Simpan data yang dihitung untuk keperluan ekspor
      btnExport.dataset.omset = String(totalOmset);
      btnExport.dataset.profit = String(totalProfit);
      btnExport.dataset.purchase = String(totalPurchase);
      btnExport.dataset.balance = String(saldoAkhir);
      btnExport.dataset.month = m;
      btnExport.dataset.year = y;
    }

    monthSel.addEventListener('change', updateReport);
    yearSel.addEventListener('change', updateReport);

    updateReport();

    // Ekspor ke Excel menggunakan SheetJS (XLSX)
    btnExport.addEventListener('click', () => {
      const m = btnExport.dataset.month;
      const y = btnExport.dataset.year;
      const monthName = months[Number(m) - 1];

      // Data detail
      const sales = readStorage(storageKeys.sales).filter(r => {
        const d = new Date(r.date);
        return String(d.getMonth() + 1).padStart(2, '0') === m && String(d.getFullYear()) === y;
      });
      const purchases = readStorage(storageKeys.purchases).filter(r => {
        const d = new Date(r.date);
        return String(d.getMonth() + 1).padStart(2, '0') === m && String(d.getFullYear()) === y;
      });

      // Sheet ringkasan
      const summaryData = [
        ['Bulan', `${monthName} ${y}`],
        ['Total Omset Bulanan', Number(btnExport.dataset.omset)],
        ['Total Profit Bulanan', Number(btnExport.dataset.profit)],
        ['Total Pembelian Operasional Bulanan', Number(btnExport.dataset.purchase)],
        ['Saldo Akhir Bulanan', Number(btnExport.dataset.balance)],
      ];
      const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);

      // Sheet detail penjualan (sertakan metode & status)
      const wsSales = XLSX.utils.json_to_sheet(sales.map(r => ({
        Tanggal: r.date,
        Nama_Barang: r.itemName || '',
        Kategori: r.category || '',
        Jumlah_Terjual: r.qty,
        Harga_Jual_Per_Item: r.price,
        Diskon_Persen: r.discount || 0,
        Harga_Jual_Efektif: (r.price || 0) * (1 - ((r.discount||0)/100)),
        Omset: r.omset,
        Profit: r.profit,
      })));

      // Sheet detail pembelian (dengan kategori dan catatan)
      const wsPurchase = XLSX.utils.json_to_sheet(purchases.map(r => ({
        Tanggal: r.date,
        Nama_Barang: r.name,
        Kategori: r.category || '',
        Jumlah: r.qty,
        Harga_Per_Barang: r.price,
        Total_Pembelian: r.total,
        Catatan: r.note || '',
      })));

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');
      XLSX.utils.book_append_sheet(wb, wsSales, 'Penjualan');
      XLSX.utils.book_append_sheet(wb, wsPurchase, 'Pembelian');

      const fileName = `Laporan_${y}_${String(m).padStart(2,'0')}.xlsx`;
      XLSX.writeFile(wb, fileName);
    });

    // Ekspor PDF ringkasan laporan bulanan menggunakan jsPDF
    if (btnExportPdf && window.jspdf) {
      btnExportPdf.addEventListener('click', () => {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const m = monthSel.value;
        const y = yearSel.value;
        const monthName = months[Number(m) - 1];
        const totalOmset = Number(btnExport.dataset.omset || 0);
        const totalProfit = Number(btnExport.dataset.profit || 0);
        const totalPurchase = Number(btnExport.dataset.purchase || 0);
        const saldoAkhir = Number(btnExport.dataset.balance || 0);
        doc.setFontSize(14);
        doc.text(`Laporan Bulanan - ${monthName} ${y}`, 14, 20);
        doc.setFontSize(12);
        doc.text(`Total Omset: ${formatRupiah(totalOmset)}`, 14, 34);
        doc.text(`Total Profit: ${formatRupiah(totalProfit)}`, 14, 42);
        doc.text(`Total Pembelian: ${formatRupiah(totalPurchase)}`, 14, 50);
        doc.text(`Saldo Akhir: ${formatRupiah(saldoAkhir)}`, 14, 58);
        doc.save(`Laporan_${y}_${String(m).padStart(2,'0')}.pdf`);
      });
    }
  })();

  // SETTINGS PIN PAGE
  (function initSettingsPin() {
    const newPinEl = document.getElementById('settings-pin-new');
    const newPinConfirmEl = document.getElementById('settings-pin-new-confirm');
    const btnSavePin = document.getElementById('settings-pin-save');

    const oldPinEl = document.getElementById('settings-pin-old');
    const newPin2El = document.getElementById('settings-pin-new2');
    const newPin2ConfirmEl = document.getElementById('settings-pin-new2-confirm');
    const btnChangePin = document.getElementById('settings-pin-change');

    // Penambahan Login elements
    const authNameEl = document.getElementById('settings-auth-name');
    const authCardEl = document.getElementById('settings-auth-card');
    const authPinEl = document.getElementById('settings-auth-pin');
    const btnAddAuth = document.getElementById('settings-auth-add');

    // Jika elemen tidak ada (halaman lain), lewati
    if (!btnSavePin && !btnChangePin) return;

    // Util lokal: ambil PIN tersimpan
    function getStoredPin() {
      try {
        const raw = localStorage.getItem(storageKeys.pin);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    }
    function setStoredPin(pin) {
      // Simpan nilai plain untuk kompatibilitas lama, dan hash untuk keamanan lebih lanjut
      try {
        computePinHash(pin).then(hash => {
          localStorage.setItem(storageKeys.pin, JSON.stringify({ pin, pin_hash: hash }));
        });
      } catch(e) {
        localStorage.setItem(storageKeys.pin, JSON.stringify({ pin, pin_hash: simpleHashHex(pin) }));
      }
    }

    function isValidPin(pin) {
      return /^\d{4,6}$/.test(pin || '');
    }
    // Auth Users storage helpers
    function readAuthUsers(){ return readStorage(storageKeys.authUsers); }
    function saveAuthUsers(list){ writeStorage(storageKeys.authUsers, list); }
    function isValidCard(card){ return !!(card && card.trim().length>0); }

    // Nonaktifkan form Setel PIN Awal jika PIN sudah ada
    function updateInitialSetAvailability() {
      const current = getStoredPin();
      const hasPin = !!(current && current.pin);
      if (newPinEl) newPinEl.disabled = hasPin;
      if (newPinConfirmEl) newPinConfirmEl.disabled = hasPin;
      if (btnSavePin) {
        btnSavePin.disabled = hasPin;
        btnSavePin.title = hasPin ? 'PIN sudah disetel. Gunakan Ganti PIN.' : '';
      }
    }
    updateInitialSetAvailability();

    // 1) Setel PIN Awal
    if (btnSavePin) {
      btnSavePin.addEventListener('click', () => {
        const current = getStoredPin();
        const pin1 = (newPinEl?.value || '').trim();
        const pin2 = (newPinConfirmEl?.value || '').trim();

        // Hanya boleh set PIN awal jika belum ada PIN
        if (current && current.pin) {
          alert('PIN sudah disetel. Gunakan fitur Ganti PIN untuk mengubahnya.');
          return;
        }
        if (!isValidPin(pin1)) {
          alert('PIN harus terdiri dari 4-6 digit angka.');
          return;
        }
        if (pin1 !== pin2) {
          alert('Konfirmasi PIN tidak cocok.');
          return;
        }
        setStoredPin(pin1);
        alert('PIN awal berhasil disimpan.');
        updateInitialSetAvailability();
        if (newPinEl) newPinEl.value = '';
        if (newPinConfirmEl) newPinConfirmEl.value = '';
      });
    }

    // 2) Ganti PIN
    if (btnChangePin) {
      btnChangePin.addEventListener('click', () => {
        const current = getStoredPin();
        if (!current || !current.pin) {
          alert('Anda harus mengatur PIN awal terlebih dahulu sebelum bisa mengganti PIN.');
          return;
        }
        const oldPin = (oldPinEl?.value || '').trim();
        const pinNew = (newPin2El?.value || '').trim();
        const pinConfirm = (newPin2ConfirmEl?.value || '').trim();

        if (oldPin !== current.pin) {
          alert('PIN lama tidak sesuai.');
          return;
        }
        if (!isValidPin(pinNew)) {
          alert('PIN baru harus terdiri dari 4-6 digit angka.');
          return;
        }
        if (pinNew !== pinConfirm) {
          alert('Konfirmasi PIN baru tidak cocok.');
          return;
        }
        setStoredPin(pinNew);
        alert('PIN berhasil diganti.');
        if (oldPinEl) oldPinEl.value = '';
        if (newPin2El) newPin2El.value = '';
        if (newPin2ConfirmEl) newPin2ConfirmEl.value = '';
      });
    }

    // 3) Penambahan Login
    if (btnAddAuth) {
      btnAddAuth.addEventListener('click', async () => {
        const name = (authNameEl?.value || '').trim();
        const card = (authCardEl?.value || '').trim();
        const pin = (authPinEl?.value || '').trim();

        if (!name) { alert('Nama pengguna harus diisi.'); return; }
        if (!isValidCard(card)) { alert('Nomor kartu harus diisi.'); return; }
        if (pin && !isValidPin(pin)) { alert('PIN harus terdiri dari 4-6 digit angka.'); return; }

        const existing = readAuthUsers();
        const existsAuth = existing.some(u => String(u.card_number) === card);
        const employees = readStorage(storageKeys.employees);
        const existsEmp = employees.some(e => String(e) === card);
        if (existsAuth || existsEmp) { alert('Nomor kartu sudah terdaftar.'); return; }

        let pin_hash = null;
        if (pin) {
          try { pin_hash = await computePinHash(pin); }
          catch(e){ pin_hash = simpleHashHex(pin); }
        }

        existing.push({ name, card_number: card, pin_hash });
        saveAuthUsers(existing);
        alert('Login pengguna berhasil ditambahkan.');
        if (authNameEl) authNameEl.value='';
        if (authCardEl) authCardEl.value='';
        if (authPinEl) authPinEl.value='';
      });
    }
  })();
  // Bagian Pengaturan Harga dihapus dari UI. Nonaktifkan inisialisasi ini untuk mencegah error.
  return;

  renderTable();
})();

// Global storage helpers (accessible outside the first IIFE)
function readStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}
function writeStorage(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

// Helper: dapatkan tanggal (YYYY-MM-DD) berdasarkan zona waktu GMT+7
window.getGmt7Date = function(input) {
  try {
    const d = (input instanceof Date) ? new Date(input.getTime()) : new Date(input || Date.now());
    const utcMs = d.getTime() + (d.getTimezoneOffset() * 60000);
    const gmt7 = new Date(utcMs + (7 * 60 * 60 * 1000));
    const y = gmt7.getUTCFullYear();
    const m = String(gmt7.getUTCMonth() + 1).padStart(2, '0');
    const day = String(gmt7.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  } catch (e) {
    return new Date().toISOString().slice(0,10);
  }
};

// Util hashing PIN (Web Crypto) dengan fallback
function simpleHashHex(input){
  // DJB2 sederhana -> hex
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) + input.charCodeAt(i);
    hash = hash & 0xffffffff;
  }
  // ubah ke hex 8 byte
  let hex = (hash >>> 0).toString(16).padStart(8,'0');
  return hex;
}
function computePinHash(pin){
  try{
    if (window.crypto && window.crypto.subtle && window.TextEncoder){
      const enc = new TextEncoder();
      return window.crypto.subtle.digest('SHA-256', enc.encode(pin)).then(buf => {
        const arr = Array.from(new Uint8Array(buf));
        return arr.map(b => b.toString(16).padStart(2,'0')).join('');
      });
    }
  }catch(e){ /* fallback below */ }
  // Fallback: kembalikan Promise yang resolve ke hash sederhana
  return Promise.resolve(simpleHashHex(pin));
}

// Login dihapus: tidak ada autentikasi pengguna.
// Hapus seluruh deklarasi authKeys, utilitas users/loginHistory/currentUser, hashing, initLogin.

// Pengaturan Akun dihapus: tidak ada fitur tambah pengguna/reset PIN berbasis akun.

// AUTH MODULE baru: Email/Password + OTP + Reset + Onboarding
(function initAuth(){
  const keys = window.storageKeys || {};
  // Login
  const loginForm = document.getElementById('auth-login-form');
  const loginIdentifier = document.getElementById('auth-login-identifier');
  const loginPassword = document.getElementById('auth-login-password');
  const loginError = document.getElementById('auth-login-error');
  const toForgotBtn = document.getElementById('auth-to-forgot');
  const toSignupBtn = document.getElementById('auth-to-signup');

  // Signup
  const signupForm = document.getElementById('auth-signup-form');
  const signupName = document.getElementById('signup-name');
  const signupEmail = document.getElementById('signup-email');
  const signupPassword = document.getElementById('signup-password');
  const signupConfirm = document.getElementById('signup-confirm');
  const signupAccept = document.getElementById('signup-accept');
  const signupError = document.getElementById('auth-signup-error');
  const backToLoginBtn = document.getElementById('auth-back-to-login');

  // Verify
  const verifyForm = document.getElementById('auth-verify-form');
  const verifyOtp = document.getElementById('verify-otp');
  const verifyResend = document.getElementById('verify-resend');
  const verifyError = document.getElementById('auth-verify-error');

  // Forgot
  const forgotForm = document.getElementById('auth-forgot-form');
  const forgotEmail = document.getElementById('forgot-email');
  const forgotInfo = document.getElementById('auth-forgot-info');
  const forgotError = document.getElementById('auth-forgot-error');
  const forgotBackBtn = document.getElementById('forgot-back-to-login');

  // Reset
  const resetForm = document.getElementById('auth-reset-form');
  const resetToken = document.getElementById('reset-token');
  const resetPassword = document.getElementById('reset-password');
  const resetConfirm = document.getElementById('reset-confirm');
  const resetError = document.getElementById('auth-reset-error');

  // Onboarding
  const onboardingForm = document.getElementById('onboarding-form');
  const onPhotoUrl = document.getElementById('on-photo-url');
  const onPhone = document.getElementById('on-phone');
  const onRole = document.getElementById('on-role');
  const onboardingError = document.getElementById('onboarding-error');

  function nowIso(){ return new Date().toISOString(); }
  function formatGmt7Display(ts){
    try {
      const d = new Date(ts);
      const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false });
      const parts = fmt.formatToParts(d);
      const map = Object.fromEntries(parts.map(p=>[p.type, p.value]));
      return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second} (GMT+7)`;
    } catch(e) { return String(ts||''); }
  }
  try { window.formatGmt7Display = formatGmt7Display; } catch(e) {}

  function readAccounts(){
    try { const raw = localStorage.getItem(keys.authAccounts); return raw ? JSON.parse(raw) : []; }
    catch(e){ return []; }
  }
  function saveAccounts(list){ localStorage.setItem(keys.authAccounts, JSON.stringify(list)); }
  function findAccount(identifier){
    const list = readAccounts();
    const id = String(identifier||'').toLowerCase();
    return list.find(a => String(a.email||'').toLowerCase()===id || String(a.username||'').toLowerCase()===id);
  }
  function genOtp(){ return String(Math.floor(100000 + Math.random()*900000)); }
  function saveOtp(email, code){
    const list = readStorage(keys.verifyOtps);
    const expires = Date.now() + (5*60*1000);
    list.push({ email, code, expires });
    writeStorage(keys.verifyOtps, list);
  }
  function getOtp(email){
    const list = readStorage(keys.verifyOtps);
    const now = Date.now();
    return list.find(o => o.email===email && now < o.expires);
  }
  function removeOtp(email){
    const list = readStorage(keys.verifyOtps).filter(o => o.email !== email);
    writeStorage(keys.verifyOtps, list);
  }
  function saveResetToken(email, token){
    const list = readStorage(keys.resetTokens);
    const expires = Date.now() + (10*60*1000);
    list.push({ email, token, expires });
    writeStorage(keys.resetTokens, list);
  }
  function findResetByToken(token){
    const list = readStorage(keys.resetTokens);
    const now = Date.now();
    return list.find(r => r.token===token && now < r.expires);
  }
  function removeResetToken(token){
    const list = readStorage(keys.resetTokens).filter(r => r.token !== token);
    writeStorage(keys.resetTokens, list);
  }
  function addLoginHistory(entry){
    const list = readStorage(keys.loginHistory);
    list.push(entry);
    writeStorage(keys.loginHistory, list);
    document.dispatchEvent(new CustomEvent('login-history-updated'));
  }
  function setSession(sess){ try { sessionStorage.setItem('app_session', JSON.stringify(sess)); } catch(e){} }
  function currentSession(){ try { const raw = sessionStorage.getItem('app_session'); return raw?JSON.parse(raw):{}; } catch(e){ return {}; } }
  function showSection(id){
    const sections = document.querySelectorAll('.section');
    sections.forEach(sec=>sec.classList.toggle('visible', sec.id===id));
    document.querySelectorAll('.menu-link').forEach(b=>b.classList.toggle('active', b.getAttribute('data-target')===id));
  }

  // Navigasi antar halaman auth
  if (toForgotBtn) toForgotBtn.addEventListener('click', ()=> showSection('section-auth-forgot'));
  if (toSignupBtn) toSignupBtn.addEventListener('click', ()=> showSection('section-auth-signup'));
  if (backToLoginBtn) backToLoginBtn.addEventListener('click', ()=> showSection('section-auth-login'));
  if (forgotBackBtn) forgotBackBtn.addEventListener('click', ()=> showSection('section-auth-login'));

  // Signup
  if (signupForm){
    signupForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const name = (signupName?.value||'').trim();
      const email = (signupEmail?.value||'').trim().toLowerCase();
      const pw = (signupPassword?.value||'').trim();
      const confirm = (signupConfirm?.value||'').trim();
      const accepted = !!(signupAccept?.checked);
      signupError.textContent = '';
      if (!name || !email || !pw || !confirm){ signupError.textContent = 'Lengkapi semua kolom pendaftaran.'; return; }
      if (pw.length < 6){ signupError.textContent = 'Password minimal 6 karakter.'; return; }
      if (pw !== confirm){ signupError.textContent = 'Konfirmasi password tidak cocok.'; return; }
      if (!accepted){ signupError.textContent = 'Anda harus menyetujui S&K dan Kebijakan Privasi.'; return; }
      const exists = !!findAccount(email);
      if (exists){ signupError.textContent = 'Email sudah terdaftar.'; return; }
      // Simpan ke Database via API (jika dikonfigurasi)
      try {
        const raw = localStorage.getItem('app_dash_settings');
        const s = raw ? JSON.parse(raw) : {};
        const apiUrl = (s.authSignupUrl||'').trim();
        if (apiUrl) {
          // Kirim data minimal agar backend bisa buat akun
          const payload = { name, email, password: pw };
          await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        }
      } catch(err) {
        console.warn('Signup API error:', err);
      }
      // Tetap simpan lokal sebagai cache/fallback
      const accounts = readAccounts();
      accounts.push({ email, name, password_hash: simpleHashHex(pw), verified: false, profile: {} });
      saveAccounts(accounts);
      const code = genOtp();
      saveOtp(email, code);
      addLoginHistory({ timestamp: nowIso(), user: email, result: 'signup', reason: 'otp_sent' });
      alert(`Kode OTP (demo): ${code}`);
      setSession({ logged: false, pendingVerifyEmail: email });
      showSection('section-auth-verify');
    });
  }

  // Resend OTP
  if (verifyResend){
    verifyResend.addEventListener('click', ()=>{
      const sess = currentSession();
      const email = sess.pendingVerifyEmail;
      if (!email){ verifyError.textContent = 'Tidak ada email untuk verifikasi.'; return; }
      const code = genOtp();
      removeOtp(email);
      saveOtp(email, code);
      alert(`Kode OTP baru (demo): ${code}`);
    });
  }

  // Verify
  if (verifyForm){
    verifyForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const sess = currentSession();
      const email = sess.pendingVerifyEmail;
      const code = (verifyOtp?.value||'').trim();
      verifyError.textContent = '';
      if (!email){ verifyError.textContent = 'Sesi verifikasi tidak ditemukan.'; return; }
      const rec = getOtp(email);
      if (!rec){ verifyError.textContent = 'OTP kedaluwarsa atau tidak ditemukan.'; return; }
      if (rec.code !== code){ verifyError.textContent = 'Kode OTP salah.'; return; }
      const accounts = readAccounts();
      const idx = accounts.findIndex(a => String(a.email).toLowerCase() === String(email).toLowerCase());
      if (idx>=0){ accounts[idx].verified = true; saveAccounts(accounts); }
      removeOtp(email);
      const profile = accounts[idx]?.profile || {};
      setSession({ logged: true, verified: true, userEmail: email, profile });
      addLoginHistory({ timestamp: nowIso(), user: email, result: 'verify_success' });
      if (!profile || !profile.role){ showSection('section-onboarding'); }
      else { showSection('section-sales'); }
    });
  }

  // Login
  if (loginForm){
    loginForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const identifier = (loginIdentifier?.value||'').trim();
      const pw = (loginPassword?.value||'').trim();
      loginError.textContent = '';
      if (!identifier || !pw){ loginError.textContent = 'Isi email/username dan password.'; return; }
      const acc = findAccount(identifier);
      if (!acc){ loginError.textContent = 'Akun tidak ditemukan.'; addLoginHistory({ timestamp: nowIso(), user: identifier, result:'login_failure', reason: 'not_found' }); return; }
      const ok = simpleHashHex(pw) === acc.password_hash;
      if (!ok){ loginError.textContent = 'Password salah.'; addLoginHistory({ timestamp: nowIso(), user: acc.email, result:'login_failure', reason: 'wrong_password' }); return; }
      if (!acc.verified){ setSession({ logged:false, pendingVerifyEmail: acc.email }); loginError.textContent = 'Akun belum diverifikasi. Masukkan OTP.'; showSection('section-auth-verify'); addLoginHistory({ timestamp: nowIso(), user: acc.email, result: 'redirect_verify' }); return; }
      const profile = acc.profile || {};
      setSession({ logged: true, verified: true, userEmail: acc.email, profile });
      addLoginHistory({ timestamp: nowIso(), user: acc.email, result: 'login_success' });
      if (!profile || !profile.role){ showSection('section-onboarding'); } else { showSection('section-sales'); }
    });
  }

  // Forgot
  if (forgotForm){
    forgotForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const email = (forgotEmail?.value||'').trim().toLowerCase();
      forgotError.textContent = '';
      if (!email){ forgotError.textContent = 'Email wajib.'; return; }
      const acc = findAccount(email);
      if (!acc){ forgotError.textContent = 'Email tidak terdaftar.'; return; }
      const token = 'token-' + Math.random().toString(36).slice(2, 10);
      saveResetToken(acc.email, token);
      forgotInfo.textContent = `Link reset dikirim (demo token: ${token}).`;
      addLoginHistory({ timestamp: nowIso(), user: acc.email, result: 'forgot_sent' });
    });
  }

  // Reset
  if (resetForm){
    resetForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const token = (resetToken?.value||'').trim();
      const p1 = (resetPassword?.value||'').trim();
      const p2 = (resetConfirm?.value||'').trim();
      resetError.textContent = '';
      if (!token || !p1 || !p2){ resetError.textContent = 'Lengkapi semua kolom.'; return; }
      if (p1.length < 6){ resetError.textContent = 'Password minimal 6 karakter.'; return; }
      if (p1 !== p2){ resetError.textContent = 'Konfirmasi password tidak cocok.'; return; }
      const rec = findResetByToken(token);
      if (!rec){ resetError.textContent = 'Token tidak valid atau kedaluwarsa.'; return; }
      const accounts = readAccounts();
      const idx = accounts.findIndex(a => a.email === rec.email);
      if (idx < 0){ resetError.textContent = 'Akun tidak ditemukan.'; return; }
      accounts[idx].password_hash = simpleHashHex(p1);
      saveAccounts(accounts);
      removeResetToken(token);
      alert('Password berhasil direset. Silakan login.');
      addLoginHistory({ timestamp: nowIso(), user: rec.email, result: 'reset_success' });
      showSection('section-auth-login');
    });
  }

  // Onboarding
  if (onboardingForm){
    onboardingForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const phone = (onPhone?.value||'').trim();
      const role = (onRole?.value||'').trim();
      const photo = (onPhotoUrl?.value||'').trim();
      onboardingError.textContent = '';
      if (!role){ onboardingError.textContent = 'Pilih Peran.'; return; }
      const sess = currentSession();
      const email = sess.userEmail || sess.pendingVerifyEmail;
      if (!email){ onboardingError.textContent = 'Sesi pengguna tidak ditemukan.'; return; }
      const accounts = readAccounts();
      const idx = accounts.findIndex(a => a.email === email);
      if (idx < 0){ onboardingError.textContent = 'Akun tidak ditemukan.'; return; }
      accounts[idx].profile = { phone, role, photoUrl: photo };
      saveAccounts(accounts);
      const profile = accounts[idx].profile;
      setSession({ logged: true, verified: true, userEmail: email, profile });
      alert('Profil tersimpan.');
      showSection('section-sales');
    });
  }

  // Render awal riwayat bila halaman ada (dashboard module akan mendengarkan event)
})();
(function(){
  const dashLoginBox = document.getElementById('dash-login-history');
  if (!dashLoginBox) return;
  function renderDashLogin(){
    const keys = window.storageKeys || {};
    const list = readStorage(keys.loginHistory);
    const latest = list.slice(-10).reverse();
    dashLoginBox.innerHTML = '';
    if (latest.length===0){ dashLoginBox.textContent='Belum ada aktivitas login.'; return; }
    const ul = document.createElement('ul');
    latest.forEach(r=>{
      const li = document.createElement('li');
      li.textContent = `${formatGmt7Display(r.timestamp)} — ${r.user||'-'} — ${r.result}${r.reason?` (${r.reason})`:''}`;
      ul.appendChild(li);
    });
    dashLoginBox.appendChild(ul);
  }
  renderDashLogin();
  document.addEventListener('login-history-updated', renderDashLogin);
})();


// ITEMS MANAGEMENT (Kelola Jenis Barang)
(function initItems() {
  const nameEl = document.getElementById('settings-item-name');
  const hppEl = document.getElementById('settings-item-hpp');
  const priceEl = document.getElementById('settings-item-price');
  const addBtn = document.getElementById('settings-item-add');
  const tableBody = document.getElementById('settings-item-table');
  if (!addBtn || !tableBody) return;

  // Helper lokal karena blok ini berada di luar IIFE utama
  const storageKeysLocal = { items: 'app_items' };
  function formatRupiahLocal(num) {
    const n = Number(num || 0);
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
  }
  function readItems() {
    try {
      const raw = localStorage.getItem(storageKeysLocal.items);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeItems(items) {
    localStorage.setItem(storageKeysLocal.items, JSON.stringify(items));
  }

  function renderTable() {
    const items = readItems();
    tableBody.innerHTML = '';
    items.forEach((item, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${item.name}</td>
        <td>${formatRupiahLocal(item.hpp)}</td>
        <td>${formatRupiahLocal(item.price)}</td>
        <td>
          <button type="button" class="danger" data-action="delete" data-index="${idx}">Hapus</button>
        </td>
      `;
      tableBody.appendChild(tr);
    });
  }

  // Delegasi aksi hapus
  tableBody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="delete"]');
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    const items = readItems();
    if (idx >= 0 && idx < items.length) {
      items.splice(idx, 1);
      writeItems(items);
      renderTable();
      // beri tahu halaman penjualan untuk perbarui dropdown
      document.dispatchEvent(new CustomEvent('items-updated'));
    }
  });

  addBtn.addEventListener('click', () => {
    const name = (nameEl?.value || '').trim();
    const hpp = Number(hppEl?.value || '');
    const price = Number(priceEl?.value || '');

    if (!name) { alert('Nama jenis barang wajib diisi.'); return; }
    if (isNaN(hpp) || hpp < 0) { alert('HPP harus angka >= 0.'); return; }
    if (isNaN(price) || price < 0) { alert('Harga jual harus angka >= 0.'); return; }

    const items = readItems();
    // Cegah duplikasi nama jenis
    if (items.some(it => it.name.toLowerCase() === name.toLowerCase())) {
      alert('Jenis barang dengan nama tersebut sudah ada.');
      return;
    }
    items.push({ name, hpp, price });
    writeItems(items);
    renderTable();

    // kosongkan input
    if (nameEl) nameEl.value = '';
    if (hppEl) hppEl.value = '';
    if (priceEl) priceEl.value = '';

    // beri tahu halaman penjualan untuk perbarui dropdown
    document.dispatchEvent(new CustomEvent('items-updated'));
  });

  // Render awal
  renderTable();
})();