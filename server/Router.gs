/**
 * Router.gs — pintu masuk Web App.
 *
 * Frontend mengirim POST (Content-Type: text/plain) dengan body:
 *   { "action": "namaAction", "payload": {...}, "token": "<Google ID token atau null>" }
 * Balasan selalu:
 *   { "ok": true, "data": ... }  atau  { "ok": false, "error": { "code": "...", "message": "..." } }
 *
 * Webhook Mayar (Fase 5) masuk ke URL yang sama dengan ?hook=mayar&token=...
 * Lihat docs/api-contract.md untuk daftar action.
 */

/**
 * Daftar action. auth:
 *  - "none"     : tanpa login
 *  - "optional" : jika ada token, diverifikasi dan user dikirim ke handler; jika tidak, user = null
 *  - "required" : wajib login
 * Dibuat sebagai fungsi (bukan variabel global) agar semua handler di file lain sudah terdefinisi.
 */
/** Penanda versi server. Buka URL /exec di browser: kolom "build" harus sama dengan nilai ini. */
var PJ_BUILD = '2026-12-24.1';

function getRoutes_() {
  return {
    ping:           { handler: handlePing_,           auth: 'none' },

    // Fase 2
    joinWaitlist:   { handler: handleJoinWaitlist_,   auth: 'none' },
    saveAssessment: { handler: handleSaveAssessment_, auth: 'optional' },
    login:          { handler: handleLogin_,          auth: 'required' },
    getMe:          { handler: handleGetMe_,          auth: 'required' },
    saveProfile:    { handler: handleSaveProfile_,    auth: 'required' },

    // Fase 3
    getTryoutInfo:  { handler: handleGetTryoutInfo_,  auth: 'required' },
    startAttempt:   { handler: handleStartAttempt_,   auth: 'required' },
    saveProgress:   { handler: handleSaveProgress_,   auth: 'required' },
    submitAttempt:  { handler: handleSubmitAttempt_,  auth: 'required' },
    getReport:      { handler: handleGetReport_,      auth: 'required' },

    // Fase 4
    getToday:       { handler: handleGetToday_,       auth: 'required' },
    startPractice:  { handler: handleStartPractice_,  auth: 'required' },
    answerPractice: { handler: handleAnswerPractice_, auth: 'required' },

    // Fase 5
    getPlans:         { handler: handleGetPlans_,         auth: 'optional' },
    createCheckout:   { handler: handleCreateCheckout_,   auth: 'required' },
    getPaymentStatus: { handler: handleGetPaymentStatus_, auth: 'required' },

    // Fase 6
    getMaterialIndex: { handler: handleGetMaterialIndex_, auth: 'optional' },
    getMaterial:      { handler: handleGetMaterial_,      auth: 'optional' },
    getPlan:          { handler: handleGetPlan_,          auth: 'required' },

    // Fase 7
    getAkbarInfo:     { handler: handleGetAkbarInfo_,     auth: 'optional' },
    joinAkbar:        { handler: handleJoinAkbar_,        auth: 'required' },
    getAkbarRanking:  { handler: handleGetAkbarRanking_,  auth: 'optional' },
    loadProbe:        { handler: handleLoadProbe_,        auth: 'none' },

    // Fase 8
    getPostSkd:       { handler: handleGetPostSkd_,       auth: 'required' },
    saveSkdResult:    { handler: handleSaveSkdResult_,    auth: 'required' },
    getReferral:      { handler: handleGetReferral_,      auth: 'required' },
    claimReferral:    { handler: handleClaimReferral_,    auth: 'required' },

    // Fase 9
    logClientError:   { handler: handleLogClientError_,   auth: 'none' },

    // Fase 10
    getNotifPrefs:    { handler: handleGetNotifPrefs_,    auth: 'required' },
    saveNotifPrefs:   { handler: handleSaveNotifPrefs_,   auth: 'required' },

    // Fase 12: Super User Dashboard (hanya ADMIN_EMAILS)
    getAdminDashboard: { handler: handleGetAdminDashboard_, auth: 'required' },
    adminTransactions: { handler: handleAdminTransactions_, auth: 'required' },
    adminLookupUser:   { handler: handleAdminLookupUser_,   auth: 'required' },
    adminAnalytics:    { handler: handleAdminAnalytics_,    auth: 'required' },   // Fase 14.4: Google Analytics

    // Fase 13: menu A–F, produk satuan, member area
    getTryoutCatalog:   { handler: handleGetTryoutCatalog_,   auth: 'optional' },
    getMateriIndex:     { handler: handleGetMateriIndex_,     auth: 'optional' },
    getMateriTopic:     { handler: handleGetMateriTopic_,     auth: 'optional' },
    getTopicPractice:   { handler: handleGetTopicPractice_,   auth: 'optional' },
    getMentoring:       { handler: handleGetMentoring_,       auth: 'optional' },
    joinLive:           { handler: handleJoinLive_,           auth: 'required' },
    getRecording:       { handler: handleGetRecording_,       auth: 'required' },
    getConsultSlots:    { handler: handleGetConsultSlots_,    auth: 'optional' },
    getConsultChat:     { handler: handleGetConsultChat_,     auth: 'required' },
    sendConsultMessage: { handler: handleSendConsultMessage_, auth: 'required' },
    getConsultDesk:     { handler: handleGetConsultDesk_,     auth: 'required' },
    getMyItems:         { handler: handleGetMyItems_,         auth: 'required' },
    getRaporHub:        { handler: handleGetRaporHub_,        auth: 'required' },

    // Fase 14: Paket SKB per instansi & latihan wawancara
    getSkbCatalog:      { handler: handleGetSkbCatalog_,      auth: 'optional' },
    setSkbInstansi:     { handler: handleSetSkbInstansi_,     auth: 'required' },
    getSkbInstansi:     { handler: handleGetSkbInstansi_,     auth: 'optional' },
    getSkbMateri:       { handler: handleGetSkbMateri_,       auth: 'optional' },
    startInterview:     { handler: handleStartInterview_,     auth: 'required' },
    submitInterview:    { handler: handleSubmitInterview_,    auth: 'required' },
    getInterviewResult: { handler: handleGetInterviewResult_, auth: 'required' },

    // Fase 15: affiliate
    getAffiliate:            { handler: handleGetAffiliate_,            auth: 'required' },
    applyAffiliate:          { handler: handleApplyAffiliate_,          auth: 'required' },
    updateAffiliatePayment:  { handler: handleUpdateAffiliatePayment_,  auth: 'required' },
    requestPayout:           { handler: handleRequestPayout_,           auth: 'required' },
    adminAffiliates:         { handler: handleAdminAffiliates_,         auth: 'required' },
    adminAffiliateAction:    { handler: handleAdminAffiliateAction_,    auth: 'required' },
    adminPayoutAction:       { handler: handleAdminPayoutAction_,       auth: 'required' },
    adminCommissionVoid:     { handler: handleAdminCommissionVoid_,     auth: 'required' },

    /* ===================== SUPER APP ===================== */
    // Akun terpadu
    authGoogle:        { handler: handleAuthGoogle_,        auth: 'none' },
    authPassword:      { handler: handleAuthPassword_,      auth: 'none' },
    authRegister:      { handler: handleAuthRegister_,      auth: 'none' },
    authVerify:        { handler: handleAuthVerify_,        auth: 'none' },
    authForgot:        { handler: handleAuthForgot_,        auth: 'none' },
    authReset:         { handler: handleAuthReset_,         auth: 'none' },
    setPassword:       { handler: handleSetPassword_,       auth: 'required' },
    logout:            { handler: handleLogout_,            auth: 'required' },
    updateAccount:     { handler: handleUpdateAccount_,     auth: 'required' },
    getSession:        { handler: handleGetSession_,        auth: 'required' },
    // Katalog, pembayaran, hak akses
    getCatalog:        { handler: handleGetCatalog_,        auth: 'optional' },
    getProduct:        { handler: handleGetProduct_,        auth: 'optional' },
    checkoutProduct:   { handler: handleCheckoutProduct_,   auth: 'required' },
    getMyAccess:       { handler: handleGetMyAccess_,       auth: 'required' },
    checkAccess:       { handler: handleCheckAccess_,       auth: 'optional' },
    syncMyMembership:  { handler: handleSyncMyMembership_,  auth: 'required' },
    claimPurchase:     { handler: handleClaimPurchase_,     auth: 'required' },
    // Kelas & konten
    getCourses:        { handler: handleGetCourses_,        auth: 'optional' },
    getCourse:         { handler: handleGetCourse_,         auth: 'optional' },
    getLesson:         { handler: handleGetLesson_,         auth: 'optional' },
    saveLessonProgress:{ handler: handleSaveLessonProgress_, auth: 'required' },
    // Order jasa
    getServices:         { handler: handleGetServices_,         auth: 'none' },
    createServiceOrder:  { handler: handleCreateServiceOrder_,  auth: 'required' },
    guestCreateOrder:    { handler: handleGuestCreateOrder_,    auth: 'optional' },
    checkOrderStatus:    { handler: handleCheckOrderStatus_,    auth: 'none' },
    payServiceOrder:     { handler: handlePayServiceOrder_,     auth: 'required' },
    myServiceOrders:     { handler: handleMyServiceOrders_,     auth: 'required' },
    submitOrderDetails:  { handler: handleSubmitOrderDetails_,  auth: 'required' },
    cancelServiceOrder:  { handler: handleCancelServiceOrder_,  auth: 'required' },
    // Notifikasi
    savePushToken:     { handler: handleSavePushToken_,     auth: 'required' },
    getInbox:          { handler: handleGetInbox_,          auth: 'required' },
    markInboxRead:     { handler: handleMarkInboxRead_,     auth: 'required' },
    getPushConfig:     { handler: handleGetPushConfig_,     auth: 'none' },
    // Dashboard admin
    adminHub:            { handler: handleAdminHub_,            auth: 'required' },
    adminFinance:        { handler: handleAdminFinance_,        auth: 'required' },
    adminLedger:         { handler: handleAdminLedger_,         auth: 'required' },
    adminSaveEntry:      { handler: handleAdminSaveEntry_,      auth: 'required' },
    adminVoidEntry:      { handler: handleAdminVoidEntry_,      auth: 'required' },
    adminExportCsv:      { handler: handleAdminExportCsv_,      auth: 'required' },
    adminTransactionsAll:{ handler: handleAdminTransactionsAll_, auth: 'required' },
    adminResolveReview:  { handler: handleAdminResolveReview_,  auth: 'required' },
    adminProducts:       { handler: handleAdminProducts_,       auth: 'required' },
    adminSaveProduct:    { handler: handleAdminSaveProduct_,    auth: 'required' },
    adminMayarLookup:    { handler: handleAdminMayarLookup_,    auth: 'required' },
    adminTestWebhook:    { handler: handleAdminTestWebhook_,    auth: 'required' },
    adminGrantAccess:    { handler: handleAdminGrantAccess_,    auth: 'required' },
    adminUsersList:      { handler: handleAdminUsersList_,      auth: 'required' },
    adminUserDetail:     { handler: handleAdminUserDetail_,     auth: 'required' },
    adminSetUser:        { handler: handleAdminSetUser_,        auth: 'required' },
    adminCreateStaff:    { handler: handleAdminCreateStaff_,    auth: 'required' },
    adminSettings:       { handler: handleAdminSettings_,       auth: 'required' },
    adminWebhookLog:     { handler: handleAdminWebhookLog_,     auth: 'required' },
    adminAudit:          { handler: handleAdminAudit_,          auth: 'required' },
    adminContent:        { handler: handleAdminContent_,        auth: 'required' },
    adminSaveCourse:     { handler: handleAdminSaveCourse_,     auth: 'required' },
    adminSaveLesson:     { handler: handleAdminSaveLesson_,     auth: 'required' },
    adminGetLessonSource:{ handler: handleAdminGetLessonSource_, auth: 'required' },
    adminSaveLessonBody: { handler: handleAdminSaveLessonBody_, auth: 'required' },
    adminRestoreRevision:{ handler: handleAdminRestoreRevision_, auth: 'required' },
    adminUploadLesson:   { handler: handleAdminUploadLesson_,   auth: 'required' },
    adminGenerateContent:{ handler: handleAdminGenerateContent_, auth: 'required' },
    adminBoards:         { handler: handleAdminBoards_,         auth: 'required' },
    adminSaveBoard:      { handler: handleAdminSaveBoard_,      auth: 'required' },
    adminSaveCard:       { handler: handleAdminSaveCard_,       auth: 'required' },
    adminMoveCard:       { handler: handleAdminMoveCard_,       auth: 'required' },
    adminCardComments:   { handler: handleAdminCardComments_,   auth: 'required' },
    adminServiceOrders:  { handler: handleAdminServiceOrders_,  auth: 'required' },
    adminUpdateServiceOrder: { handler: handleAdminUpdateServiceOrder_, auth: 'required' },

    /* ===================== PORTAL (tampilan baru) ===================== */
    portalHome:          { handler: handlePortalHome_,          auth: 'optional' },
    portalItems:         { handler: handlePortalItems_,         auth: 'optional' },
    portalRequest:       { handler: handlePortalRequest_,       auth: 'optional' },
    myActivity:          { handler: handleMyActivity_,          auth: 'required' },
    listOpportunities:   { handler: handleListOpportunities_,   auth: 'optional' },
    getOpportunity:      { handler: handleGetOpportunity_,      auth: 'optional' },
    saveOpportunity:     { handler: handleSaveOpportunity_,     auth: 'required' },
    deleteOpportunity:   { handler: handleDeleteOpportunity_,   auth: 'required' },
    toggleBookmark:      { handler: handleToggleBookmark_,      auth: 'required' },
    listResearch:        { handler: handleListResearch_,        auth: 'optional' },
    saveResearch:        { handler: handleSaveResearch_,        auth: 'required' },
    payResearch:         { handler: handlePayResearch_,         auth: 'required' },
    joinResearch:        { handler: handleJoinResearch_,        auth: 'required' },
    saveResearchProfile: { handler: handleSaveResearchProfile_, auth: 'required' },
    remindMe:            { handler: handleRemindMe_,            auth: 'required' },
    getRewards:          { handler: handleGetRewards_,          auth: 'required' },
    rewardWithdraw:      { handler: handleRewardWithdraw_,      auth: 'required' },
    adminPortal:         { handler: handleAdminPortal_,         auth: 'required' },
    adminPortalSaveItem: { handler: handleAdminPortalSaveItem_, auth: 'required' },
    adminPortalDeleteItem: { handler: handleAdminPortalDeleteItem_, auth: 'required' },
    adminPortalUpdateRequest: { handler: handleAdminPortalUpdateRequest_, auth: 'required' },
    adminReviewOpportunity: { handler: handleAdminReviewOpportunity_, auth: 'required' },
    adminReviewResearch: { handler: handleAdminReviewResearch_, auth: 'required' },
    adminRewardPayout:   { handler: handleAdminRewardPayout_,   auth: 'required' }
  };
}

/** Aksi yang boleh membawa file besar (base64). */
var UPLOAD_ACTIONS = { saveOpportunity: 1, saveResearch: 1, adminPortalSaveItem: 1, adminSaveEntry: 1, createServiceOrder: 1, guestCreateOrder: 1, submitOrderDetails: 1, adminUploadLesson: 1, adminSaveLessonBody: 1, 'mentor.uploadFile': 1 };

function doGet(e) {
  var app = legacyApp_(e);
  if (app) return legacyGet_(app, e.parameter || {});
  // Fase 10: tautan berhenti langganan dari email pengingat
  if (e && e.parameter && e.parameter.unsub) {
    try { return handleUnsubscribe_(e); } catch (err) { console.error(err); return HtmlService.createHtmlOutput('<p>Terjadi kesalahan. Coba lagi nanti atau atur di halaman Pengaturan aplikasi.</p>'); }
  }
  return json_({ ok: true, data: { status: 'ok', service: 'primajana-super-app', build: PJ_BUILD, routes: Object.keys(getRoutes_()).length, time: new Date().toISOString() } });
}

function doPost(e) {
  var body = null;
  resetMemo_();
  try {
    // Webhook Mayar (Fase 5)
    if (e && e.parameter && e.parameter.hook === 'mayar') {
      return json_(handleMayarWebhook_(e));
    }
    // Primajana Stats & Q (protokol lama)
    var app = legacyApp_(e);
    if (app) return legacyPost_(app, e);

    body = parseBody_(e);
    // Modul Mentoring: { action: "mentor.xxx", token, data }
    if (typeof body.action === 'string' && body.action.indexOf('mentor.') === 0) {
      return json_(mtHandle_({ action: body.action.slice(7), token: body.token, data: body.data || body.payload || {} }));
    }
    if (!UPLOAD_ACTIONS[body.action] && e.postData.contents.length > 100000) throw new AppError_('BAD_REQUEST', 'Permintaan terlalu besar.');
    if (body.action === 'batch') return json_({ ok: true, data: runBatch_(body) });
    var route = getRoutes_()[body.action];
    if (!route) throw new AppError_('UNKNOWN_ACTION', 'Action "' + body.action + '" tidak dikenal (server build ' + PJ_BUILD + ').');

    var user = null;
    if (route.auth === 'required') {
      user = verifyUser_(body.token);
    } else if (route.auth === 'optional' && body.token) {
      try { user = verifyUser_(body.token); } catch (err) { user = null; }
    }

    var data = route.handler(body.payload || {}, user);
    return json_({ ok: true, data: data });
  } catch (err) {
    if (!(err instanceof AppError_)) {
      console.error('Action ' + (body && body.action) + ' gagal');
      logServerError_(body && body.action, err); // Fase 9: tercatat di sheet error_log
    }
    return json_(errorBody_(err));
  }
}

/* ---------------- Handler ---------------- */

function handlePing_(payload) {
  return { status: 'ok', mode: 'apps-script', app: 'primajana-super-app', build: PJ_BUILD, time: new Date().toISOString() };
}

/** getSession (required): data akun + izin + ringkasan akses untuk shell aplikasi. */
function handleGetSession_(payload, user) {
  var inbox = { unread: 0 };
  try { inbox = handleGetInbox_({}, user); } catch (e) { /* abaikan */ }
  return {
    user: publicUser_(user), staff: isStaff_(user), perms: permsOf_(user), access: myAccessView_(user.userId), unread: inbox.unread,
    announcement: appSetting_('announcement', ''), supportWhatsapp: appSetting_('support_whatsapp', ''), graceDays: graceDays_()
  };
}

/* ---------------- Utilitas ---------------- */

function parseBody_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new AppError_('BAD_REQUEST', 'Body permintaan kosong.');
  }
  if (e.postData.contents.length > 15 * 1024 * 1024) {
    throw new AppError_('BAD_REQUEST', 'Permintaan terlalu besar (maks. 15 MB).');
  }
  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    throw new AppError_('BAD_REQUEST', 'Body bukan JSON yang valid.');
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function AppError_(code, message) {
  this.code = code;
  this.message = message;
}

function errorBody_(err) {
  if (err instanceof AppError_) {
    return { ok: false, error: { code: err.code, message: err.message } };
  }
  console.error(err && err.stack ? err.stack : err);
  // Jangan bocorkan detail error internal ke pengguna.
  return { ok: false, error: { code: 'SERVER_ERROR', message: 'Terjadi kesalahan di server. Coba lagi sebentar.' } };
}

/* ---------------- Fase 10.2: batch ---------------- */

/**
 * Beberapa action BACA dalam satu permintaan HTTP (hemat 1–3 detik per action tambahan di Apps Script).
 * payload: { calls: [{ action, payload }] } (maks 6) → data: [{ ok, data } | { ok:false, error }]
 * Token diverifikasi sekali. Hanya action baca (tanpa efek samping) yang boleh digabung.
 */
var BATCHABLE = {
  ping: 1, getMe: 1, getToday: 1, getPlan: 1, getPlans: 1, getMaterialIndex: 1, getTryoutInfo: 1,
  getAkbarInfo: 1, getAkbarRanking: 1, getReferral: 1, getPostSkd: 1, getNotifPrefs: 1,
  getTryoutCatalog: 1, getMateriIndex: 1, getTopicPractice: 1, getMentoring: 1, getConsultSlots: 1, getMyItems: 1, getRaporHub: 1,
  getSkbCatalog: 1, getSkbInstansi: 1, getSkbMateri: 1,
  getSession: 1, getCatalog: 1, getMyAccess: 1, getCourses: 1, getCourse: 1, getInbox: 1, getServices: 1, myServiceOrders: 1, checkAccess: 1, adminHub: 1,
  portalHome: 1, portalItems: 1, myActivity: 1, listOpportunities: 1, getOpportunity: 1, listResearch: 1
};
var BATCH_MAX = 6;

function runBatch_(body) {
  var calls = body.payload && Array.isArray(body.payload.calls) ? body.payload.calls : null;
  if (!calls || !calls.length || calls.length > BATCH_MAX) throw new AppError_('BAD_REQUEST', 'Batch harus berisi 1–' + BATCH_MAX + ' permintaan.');
  var routes = getRoutes_();
  var user = null, authErr = null;
  if (body.token) {
    try { user = verifyUser_(body.token); } catch (err) { authErr = err; }
  }
  return calls.map(function (c) {
    var action = c && String(c.action || '');
    try {
      var route = routes[action];
      if (!route || !BATCHABLE[action]) throw new AppError_('BAD_REQUEST', 'Action "' + action + '" tidak bisa digabung.');
      if (route.auth === 'required' && !user) throw authErr instanceof AppError_ ? authErr : new AppError_('UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
      return { ok: true, data: route.handler((c && c.payload) || {}, route.auth === 'none' ? null : user) };
    } catch (err) {
      if (!(err instanceof AppError_)) logServerError_('batch:' + action, err);
      return errorBody_(err);
    }
  });
}

/* ---------------- Pemeriksaan pemasangan ---------------- */

/**
 * cekServer — jalankan dari editor Apps Script (pilih "cekServer" di menu fungsi → Run), lalu buka Execution log.
 * Mendeteksi penyebab umum error 'Action "..." tidak dikenal':
 *  - doPost / doGet / getRoutes_ ditimpa file lain (mis. Code.gs bawaan atau salinan lama),
 *  - handler action yang belum terunggah (file .gs kurang),
 *  - Script Properties inti yang belum diisi.
 * Setelah semuanya OK, jangan lupa: Deploy → Manage deployments → ✏️ → Version: New version → Deploy.
 */
function cekServer() {
  var masalah = [], info = [];
  var src = function (fn) { try { return String(fn); } catch (e) { return ''; } };
  if (src(doPost).indexOf('mtHandle_') < 0 || src(doPost).indexOf('getRoutes_') < 0) masalah.push('doPost ditimpa oleh file lain. Hapus file .gs yang bukan dari folder server/ (mis. Code.gs, Kode.gs, salinan Router lama).');
  if (src(doGet).indexOf('PJ_BUILD') < 0) masalah.push('doGet ditimpa oleh file lain. Hapus file .gs yang bukan dari folder server/.');
  var routes = {};
  try { routes = getRoutes_(); } catch (e) { masalah.push('getRoutes_ gagal: ' + e.message + '. Biasanya ada file .gs yang belum diunggah.'); }
  if (!routes.saveOpportunity || !routes.portalItems || !routes.listOpportunities) masalah.push('getRoutes_ yang aktif adalah versi lama (tanpa action Portal). Ada file lain yang mendefinisikan getRoutes_; hapus file itu.');
  Object.keys(routes).forEach(function (k) { if (typeof routes[k].handler !== 'function') masalah.push('Handler untuk action "' + k + '" tidak ada. Periksa file .gs yang belum diunggah.'); });
  try {
    var so = sheet_('service_orders');
    var head = so.getRange(1, 1, 1, so.getLastColumn()).getValues()[0];
    if (head.indexOf('paid_amount') < 0 || head.indexOf('client_paid') < 0) masalah.push('Sheet service_orders belum punya kolom baru (source, paid_amount, client_paid). Jalankan setupSheets() sekali (aman dijalankan ulang).');
  } catch (e) { masalah.push('Sheet service_orders belum ada: ' + e.message + '. Jalankan setupSheets().'); }
  if (!routes.guestCreateOrder) masalah.push('File GuestOrders belum diunggah atau Router masih versi lama.');
  var props = PropertiesService.getScriptProperties().getProperties();
  ['SPREADSHEET_ID', 'GOOGLE_CLIENT_ID', 'SUPERADMIN_EMAILS', 'APP_BASE_URL', 'WEBAPP_URL'].forEach(function (k) { if (!props[k]) masalah.push('Script Property ' + k + ' belum diisi.'); });
  info.push('Build: ' + PJ_BUILD + ', jumlah action: ' + Object.keys(routes).length);
  var hasil = (masalah.length ? 'ADA MASALAH (' + masalah.length + '):\n- ' + masalah.join('\n- ') : 'SEMUA OK.') + '\n' + info.join('\n') +
    '\nIngat: perubahan kode baru berlaku di URL /exec setelah Deploy → Manage deployments → ✏️ → Version: New version → Deploy.';
  console.log(hasil);
  return hasil;
}
