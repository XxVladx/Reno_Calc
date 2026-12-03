/* Reno Calc - js/layout.js. Shared layout: header, language, hidden stand-ins for fields on other pages. */
(function () {
  var NAV = [['settings', 'settings.html'], ['projects', 'projects.html'], ['estimate', 'estimate.html'], ['costs', 'cost_profit.html'], ['billing', 'invoices.html']];
  var LABELS = {
    en: { settings: 'Settings', projects: 'Saved projects', estimate: 'Estimate', costs: 'Cost & profit', billing: 'Invoices' },
    fr: { settings: 'Paramètres', projects: 'Projets enregistrés', estimate: 'Devis', costs: 'Coûts et profit', billing: 'Factures' }
  };
  /* Fields every page needs to exist so the shared code (script.js) can read them. */
  var STUBS = {"settingsSection": ["section", ""], "company": ["input", "text"], "email": ["input", "email"], "phone": ["input", "tel"], "phoneError": ["small", ""], "address": ["input", "text"], "country": ["select", ""], "region": ["select", ""], "tax1": ["input", "text"], "rate1": ["input", "number"], "tax2": ["input", "text"], "rate2": ["input", "number"], "currency": ["select", ""], "logo": ["input", "file"], "saveSettings": ["button", "button"], "projectsSection": ["section", ""], "savedProjects": ["select", ""], "newProject": ["button", ""], "saveLocal": ["button", ""], "openLocal": ["button", ""], "deleteLocal": ["button", ""], "finalizeEstimate": ["button", "button"], "unlockEstimate": ["button", "button"], "lockStatus": ["span", ""], "backupAll": ["button", "button"], "restoreAll": ["button", "button"], "backupFile": ["input", "file"], "projectStatus": ["p", ""], "draftStatus": ["p", ""], "backupStatus": ["p", ""], "estimateSection": ["section", ""], "client": ["input", ""], "project": ["input", ""], "clientContact": ["input", ""], "quoteNo": ["input", ""], "date": ["input", "date"], "projectTaxTitle": ["h3", ""], "pTax1NameLabel": ["label", ""], "pTax1": ["input", ""], "pRate1Label": ["label", ""], "pRate1": ["input", "number"], "pTax2NameLabel": ["label", ""], "pTax2": ["input", ""], "pRate2Label": ["label", ""], "pRate2": ["input", "number"], "taxMismatch": ["p", ""], "rows": ["tbody", ""], "add": ["button", ""], "subtotal": ["b", ""], "taxLabel1": ["span", ""], "taxAmount1": ["b", ""], "taxLabel2": ["span", ""], "taxAmount2": ["b", ""], "total": ["span", ""], "notes": ["textarea", ""], "paymentSchedule": ["textarea", ""], "paperLabel": ["label", ""], "paperSize": ["select", ""], "preview": ["button", "button"], "validateEstimate": ["button", "button"], "pdf": ["button", ""], "save": ["button", ""], "loadBtn": ["button", ""], "validationResults": ["div", ""], "privateCosts": ["section", ""], "costTitle": ["h2", ""], "costHelp": ["p", ""], "marginLabel": ["label", ""], "targetMargin": ["input", "number"], "costDescription": ["th", ""], "costMaterial": ["th", ""], "costLabor": ["th", ""], "costQty": ["th", ""], "costTotal": ["th", ""], "costSuggested": ["th", ""], "costRows": ["tbody", ""], "costMaterialsLabel": ["span", ""], "costMaterialsValue": ["b", ""], "costLaborLabel": ["span", ""], "costLaborValue": ["b", ""], "costAllLabel": ["span", ""], "costAllValue": ["b", ""], "costRevenueLabel": ["span", ""], "costRevenueValue": ["b", ""], "costProfitLabel": ["span", ""], "costProfitValue": ["b", ""], "costMarginActualLabel": ["span", ""], "costMarginActualValue": ["b", ""], "costRecommendedLabel": ["span", ""], "costRecommendedValue": ["b", ""], "costCaution": ["p", ""], "applySuggested": ["button", "button"], "billingSection": ["section", ""], "billingHeading": ["h2", ""], "billingHelp": ["p", ""], "billNumberLabel": ["label", ""], "billNumber": ["input", "text"], "billDateLabel": ["label", ""], "billDate": ["input", "date"], "billDueLabel": ["label", ""], "billDue": ["input", "date"], "billPaidLabel": ["label", ""], "billPaid": ["input", "number"], "billPaymentDateLabel": ["label", ""], "billPaymentDate": ["input", "date"], "billMethodLabel": ["legend", ""], "billMethod": ["div", ""], "billReferenceLabel": ["label", ""], "billReference": ["input", "text"], "billAddPayment": ["button", "button"], "billPaymentHistory": ["div", ""], "billStatement": ["button", "button"], "billCreate": ["button", "button"], "billReceipt": ["button", "button"], "billPrint": ["button", "button"], "billSave": ["button", "button"], "billSavedLabel": ["label", ""], "billSaved": ["select", ""], "billOpen": ["button", "button"], "billDelete": ["button", "button"], "billStatus": ["p", ""], "billingDocument": ["article", ""], "quote": ["section", ""], "qLogo": ["img", ""], "qCompany": ["h1", ""], "qContact": ["p", ""], "qTitle": ["h2", ""], "qMeta": ["p", ""], "qClient": ["p", ""], "qClientContact": ["p", ""], "qProject": ["p", ""], "qRepeatIdentity": ["th", ""], "qh0": ["th", ""], "qh1": ["th", ""], "qh2": ["th", ""], "qh3": ["th", ""], "qh4": ["th", ""], "qRows": ["tbody", ""], "qsLabel": ["span", ""], "qs": ["b", ""], "qt1Label": ["span", ""], "qt1": ["b", ""], "qt2Label": ["span", ""], "qt2": ["b", ""], "qTotalLabel": ["span", ""], "qTotal": ["b", ""], "qNotesBlock": ["div", ""], "qNotesTitle": ["h3", ""], "qNotes": ["p", ""], "qPaymentScheduleBlock": ["div", ""], "qPaymentScheduleTitle": ["h3", ""], "qPaymentSchedule": ["p", ""], "sign": ["span", ""], "signDate": ["span", ""], "qDisclaimer": ["p", ""]};
  var STUB_OPTIONS = { country: [['CA', 'Canada'], ['US', 'United States']], currency: [['CAD', 'CAD'], ['USD', 'USD']], paperSize: [['Letter', 'Letter'], ['A4', 'A4']] };
  var MODALS = "<div class=\"modal\" id=\"modal\" style=\"display:none\">\n        <article>\n            <h2 data-t=\"disclaimerTitle\">Tax disclaimer &amp; acknowledgment</h2>\n            <p data-t=\"disclaimer1\">Reno Calc calculates estimates using tax rates entered by the user. Applicable taxes depend on location and the type of renovation work.</p>\n            <p data-t=\"disclaimer2\">You are responsible for verifying applicable tax rates, tax treatment and all calculations before issuing an estimate. Reno Calc does not provide tax or legal advice and does not guarantee the accuracy of user-entered rates.</p>\n            <p data-t=\"disclaimer3\">Your tax settings are saved on this device and reused in future estimates until you change them.</p>\n            <label class=\"check\">\n                <input id=\"accept\" type=\"checkbox\" />\n                <span data-t=\"accept\">I understand and accept responsibility for verifying taxes and reviewing estimates before issuing them.</span>\n            </label>\n            <p>\n                <button data-t=\"continue\" disabled=\"\" id=\"continue\">Accept &amp; start</button>\n            </p>\n        </article>\n    </div>\n    <div aria-labelledby=\"actionTitle\" aria-modal=\"true\" class=\"modal\" id=\"actionDialog\" role=\"dialog\"\n        style=\"display:none\">\n        <article style=\"width:min(100%,460px)\">\n            <h2 id=\"actionTitle\">\n            </h2>\n            <p id=\"actionMessage\">\n            </p>\n            <p style=\"display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap\">\n                <button id=\"actionCancel\" type=\"button\">\n                </button>\n                <button id=\"actionConfirm\" type=\"button\">\n                </button>\n            </p>\n        </article>\n    </div>";

  function getLang() {
    try {
      var v = localStorage.getItem('rc_lang');
      if (v === 'fr' || v === 'en') return v;
      var s = JSON.parse(localStorage.getItem('rc_settings') || 'null');
      if (s && s.lang === 'fr') return 'fr';
    } catch (e) { }
    return 'en';
  }
  function applyLangToDom(lang) {
    document.documentElement.lang = lang;
    var btn = document.getElementById('langToggle');
    if (btn) {
      btn.textContent = lang === 'fr' ? 'FR' : 'EN';
      btn.setAttribute('aria-label', lang === 'fr' ? 'Langue : français. Passer à l’anglais' : 'Language: English. Switch to French');
    }
    document.querySelectorAll('#mainNav [data-nav]').forEach(function (a) { a.textContent = LABELS[lang][a.dataset.nav]; });
    document.querySelectorAll('[data-en][data-fr]').forEach(function (el) { el.textContent = el.getAttribute('data-' + lang); });
  }

  window.rcHeader = function () {
    var page = document.body.dataset.page || '', root = document.body.dataset.root || '.';
    var nav = NAV.map(function (n) {
      return '<a data-nav="' + n[0] + '" href="' + root + '/pages/' + n[1] + '"' + (n[0] === page ? ' aria-current="true"' : '') + '>' + LABELS.en[n[0]] + '</a>';
    }).join('');
    document.body.insertAdjacentHTML('afterbegin',
      '<header><a class="brand" href="' + root + '/index.html"><strong>▦ RENO CALC <small>WEB 0.4.11</small></strong></a>' +
      '<select id="lang" aria-label="Language" hidden><option value="en">English</option><option value="fr">Français</option></select>' +
      '<button id="langToggle" type="button">EN</button>' +
      '<nav aria-label="Sections" class="main-nav" id="mainNav">' + nav + '</nav></header>');
    var lang = getLang();
    document.getElementById('lang').value = lang;
    applyLangToDom(lang);
    document.getElementById('langToggle').addEventListener('click', function () {
      var next = getLang() === 'fr' ? 'en' : 'fr';
      try { localStorage.setItem('rc_lang', next); } catch (e) { }
      var sel = document.getElementById('lang');
      sel.value = next;
      applyLangToDom(next);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };

  /* Call after the page's own content, before script.js. */
  window.rcFooter = function () {
    document.body.insertAdjacentHTML('beforeend', MODALS);
    var box = document.createElement('div');
    box.id = 'rcStandIns'; box.className = 'panel'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
    Object.keys(STUBS).forEach(function (id) {
      if (document.getElementById(id)) return;
      var tag = STUBS[id][0], type = STUBS[id][1], el = document.createElement(tag);
      el.id = id;
      if (tag === 'input' && type) el.type = type;
      if (tag === 'select' && STUB_OPTIONS[id]) STUB_OPTIONS[id].forEach(function (o) { el.add(new Option(o[1], o[0])); });
      if (['input', 'select', 'img', 'textarea'].indexOf(tag) < 0) el.appendChild(document.createTextNode(''));
      box.appendChild(el);
    });
    document.body.appendChild(box);
  };

  /* Call after script.js. Keeps the chosen language across pages. */
  window.rcAfter = function () {
    if (typeof rcStart === 'function') rcStart();
    var lang = getLang(), sel = document.getElementById('lang');
    if (sel.value !== lang) { sel.value = lang; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    applyLangToDom(lang);
    var page = document.body.dataset.page;
    if (page === 'estimate') {
      var open = document.getElementById('loadBtn');
      if (open) open.onclick = function () { location.href = 'projects.html'; };
    }
  };

  /* Pages without script.js (home page). */
  window.rcHome = function () { applyLangToDom(getLang()); };
})();
