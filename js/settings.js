/* Reno Calc - js/settings.js
   Company & tax settings: country / region lists, tax presets, phone check, logo.
   Plain script (not an ES module): every page loads all js/ files, then layout.js calls rcStart(). */

function refreshLogoPreview() { if ($('quote').classList.contains('preview-visible')) quote() }
// Country-dependent region dropdown. The same #region control is used by saved settings.
const RC_REGIONS = {
  CA: [
    ['AB', 'Alberta'], ['BC', 'British Columbia'], ['MB', 'Manitoba'],
    ['NB', 'New Brunswick'], ['NL', 'Newfoundland and Labrador'],
    ['NT', 'Northwest Territories'], ['NS', 'Nova Scotia'], ['NU', 'Nunavut'],
    ['ON', 'Ontario'], ['PE', 'Prince Edward Island'], ['QC', 'Québec'],
    ['SK', 'Saskatchewan'], ['YT', 'Yukon']
  ],
  US: [
    ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
    ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'],
    ['DE', 'Delaware'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'],
    ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'],
    ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
    ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'],
    ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'],
    ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'],
    ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
    ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'],
    ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
    ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'],
    ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
    ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'],
    ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'],
    ['WY', 'Wyoming']
  ]
};
function populateRegionOptions(preferredRegion = '') {
  const country = $('country').value === 'US' ? 'US' : 'CA';
  const select = $('region');
  if (select.tagName !== 'SELECT') {
    throw new Error('Reno Calc: replace <input id="region"> with <select id="region" required></select> in HTML.');
  }
  const previous = String(preferredRegion || '').trim().toUpperCase();
  const fr = $('lang').value === 'fr';
  select.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = country === 'CA'
    ? (fr ? 'Choisir une province / un territoire' : 'Select province / territory')
    : (fr ? 'Choisir un État' : 'Select state');
  placeholder.disabled = true;
  select.append(placeholder);
  for (const [code, name] of RC_REGIONS[country]) {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = $('lang').value === 'fr' ? (rcRegionNamesFR[country]?.[code] || name) : name;
    select.append(option);
  }
  select.value = RC_REGIONS[country].some(([code]) => code === previous) ? previous : '';
}
// Reference tax presets: general rates, NOT a determination of renovation taxability.
// US entries are statewide base rates only; county/city/district taxes are NOT included.
// HI and NM use gross-receipts-style taxes, not conventional sales taxes.
const RC_TAX_PRESETS = {
  CA: {
    AB: [['GST', 5]], BC: [['GST', 5], ['PST', 7]], MB: [['GST', 5], ['RST', 7]],
    NB: [['HST', 15]], NL: [['HST', 15]], NT: [['GST', 5]], NS: [['HST', 14]],
    NU: [['GST', 5]], ON: [['HST', 13]], PE: [['HST', 15]],
    QC: [['GST', 5], ['QST', 9.975]], SK: [['GST', 5], ['PST', 6]], YT: [['GST', 5]]
  },
  US: {
    AL: 4, AK: 0, AZ: 5.6, AR: 6.5, CA: 7.25, CO: 2.9, CT: 6.35, DE: 0,
    FL: 6, GA: 4, HI: 4, ID: 6, IL: 6.25, IN: 7, IA: 6, KS: 6.5,
    KY: 6, LA: 5, ME: 5.5, MD: 6, MA: 6.25, MI: 6, MN: 6.875,
    MS: 7, MO: 4.225, MT: 0, NE: 5.5, NV: 6.85, NH: 0, NJ: 6.625,
    NM: 4.875, NY: 4, NC: 4.75, ND: 5, OH: 5.75, OK: 4.5, OR: 0,
    PA: 6, RI: 7, SC: 6, SD: 4.2, TN: 7, TX: 6.25, UT: 4.85,
    VT: 6, VA: 4.3, WA: 6.5, WV: 6, WI: 5, WY: 4
  }
};
function rcTaxPreset(country, region) {
  if (!region || !Object.hasOwn(RC_TAX_PRESETS[country] || {}, region)) return null;
  if (country === 'CA') return RC_TAX_PRESETS.CA[region];
  const rate = RC_TAX_PRESETS.US[region];
  return [[region === 'HI' ? 'GET (state reference)' : region === 'NM' ? 'GRT (state reference)' : ($('lang').value === 'fr' ? 'Taxe de l’État (taux de base)' : 'State tax (base)'), rate]];
}
function rcShowTaxReferenceNotice() {
  let note = document.getElementById('rcTaxReferenceNotice');
  if (!note) {
    note = document.createElement('p');
    note.id = 'rcTaxReferenceNotice';
    note.className = 'muted';
    const anchor = $('taxHelp') || $('saveSettings');
    if (anchor) anchor.insertAdjacentElement('beforebegin', note);
  }
  const fr = $('lang').value === 'fr';
  note.textContent = $('country').value === 'US'
    ? (fr ? 'Taux de référence de l’État seulement : taxes locales non incluses. Le traitement fiscal des travaux et matériaux peut varier. Vérifiez et modifiez les taux avant le devis.' : 'Statewide reference rate only: local taxes are not included. Renovation labor/material taxability varies. Verify and adjust rates before issuing an estimate.')
    : (fr ? 'Taux généraux de référence seulement. Vérifiez les exemptions et le traitement fiscal des travaux avant le devis.' : 'General reference rates only. Verify exemptions and renovation tax treatment before issuing an estimate.');
}
function rcFillTaxSettings() {
  const country = $('country').value === 'US' ? 'US' : 'CA';
  const preset = rcTaxPreset(country, $('region').value);
  if (!preset) {
    for (const id of ['tax1', 'rate1', 'tax2', 'rate2']) $(id).value = '';
  } else {
    $('tax1').value = preset[0]?.[0] ?? '';
    $('rate1').value = preset[0]?.[1] ?? 0;
    $('tax2').value = preset[1]?.[0] ?? '';
    $('rate2').value = preset[1]?.[1] ?? '';
  }
  rcShowTaxReferenceNotice();
  updateTaxWarning();
  // Company defaults do not silently replace tax rates on an existing estimate.
  // On a new, unsaved estimate, synchronize the estimate tax fields as well.
  if (!activeProjectId && !isLocked()) {
    applyProjectTaxes(settings());
    update();
  }
}
// Phone must be exactly 514-888-1234 (digits and dashes). Empty is allowed.
const PHONE_RE = /^[0-9]{3}-[0-9]{3}-[0-9]{4}$/;
function checkPhone(show) {
  const el = $('phone'), note = $('phoneError'), v = el.value.trim(), ok = v === '' || PHONE_RE.test(v);
  el.classList.toggle('rc-invalid', !ok);
  el.setAttribute('aria-invalid', ok ? 'false' : 'true');
  note.textContent = ok ? '' : backupText('Format requis : 514-888-1234 (avec tirets).', 'Required format: 514-888-1234 (with dashes).');
  if (!ok && show) el.focus();
  return ok;
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireSettings1() {
$('country').addEventListener('change', () => {
  populateRegionOptions();
  $('currency').value = $('country').value === 'US' ? 'USD' : 'CAD';
  rcFillTaxSettings();
  update();
});
$('region').addEventListener('change', rcFillTaxSettings);
$('lang').addEventListener('change', () => { rcShowTaxReferenceNotice(); if ($('region').value && $('country').value === 'US') { const tax = $('tax1'); if (tax.value === 'State tax (base)' || tax.value === 'Taxe de l’État (taux de base)') tax.value = $('lang').value === 'fr' ? 'Taxe de l’État (taux de base)' : 'State tax (base)'; } });
$('lang').addEventListener('change', () => populateRegionOptions($('region').value));
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireSettings2() {
$('phone').addEventListener('input', () => { if ($('phoneError').textContent) checkPhone(false) });
$('phone').addEventListener('blur', () => checkPhone(false));
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireSettings3() {
$('date').value = new Date().toLocaleDateString('en-CA');
try { const s = JSON.parse(localStorage.getItem('rc_settings')); if (s) { Object.entries(s).forEach(([k, v]) => { if (k !== 'region' && $(k) && $(k).type !== 'file') $(k).value = v }); populateRegionOptions(s.region); logo = s.logo || '' } } catch (e) { }
if (!$('region').options.length) populateRegionOptions();
if (!$('region').value) { rcFillTaxSettings(); } else { rcShowTaxReferenceNotice(); }
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireSettings4() {
$('lang').onchange = () => { translate(); storeSettings() };
['rate1', 'rate2', 'tax1', 'tax2'].forEach(k => $(k).addEventListener('input', () => { updateTaxWarning(); queueDraft() }));
$('saveSettings').onclick = () => { if (!checkPhone(true)) return; if (storeSettings()) { updateTaxWarning(); refreshLogoPreview(); alert($('lang').value === 'fr' ? 'Paramètres enregistrés' : 'Settings saved') } };
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireSettings5() {
$('logo').onchange = e => { let f = e.target.files[0]; if (!f) return; if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 1000000) { alert(rcExtraTranslations[$('lang').value === 'fr' ? 'fr' : 'en'].logoType); return } let r = new FileReader(); r.onload = () => { logo = r.result; if (storeSettings()) refreshLogoPreview() }; r.onerror = () => alert($('lang').value === 'fr' ? 'Impossible de lire le logo.' : 'Could not read the logo.'); r.readAsDataURL(f) };
}
