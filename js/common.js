/* Reno Calc - js/common.js
   Shared helpers and state used by every page: $, calc(), project(), restoreProject(), dialogs, page navigation and the startup order (rcStart).
   Plain script (not an ES module): every page loads all js/ files, then layout.js calls rcStart(). */

const $ = id => document.getElementById(id);
let items = [{ description: '', unit: '', qty: 1, price: 0 }], logo = '', activeProjectId = null;
const t = k => texts[$('lang').value][k], num = v => { let n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0 }, rnd = v => Math.round((v + Number.EPSILON) * 100) / 100, money = v => new Intl.NumberFormat($('lang').value === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: $('currency').value }).format(v);
function settings() { return Object.fromEntries(['company', 'email', 'phone', 'address', 'country', 'region', 'tax1', 'rate1', 'tax2', 'rate2', 'currency', 'lang'].map(k => [k, $(k).value])) }
function projectTaxes() { return { tax1: $('pTax1').value, rate1: $('pRate1').value, tax2: $('pTax2').value, rate2: $('pRate2').value } }
function applyProjectTaxes(v) { for (const [from, to] of [['tax1', 'pTax1'], ['rate1', 'pRate1'], ['tax2', 'pTax2'], ['rate2', 'pRate2']]) $(to).value = v?.[from] ?? ''; updateTaxWarning() }
function calc() { let subtotal = rnd(items.reduce((a, r) => a + rnd(num(r.qty) * num(r.price)), 0)), tax1 = rnd(subtotal * num($('pRate1').value) / 100), tax2 = rnd(subtotal * num($('pRate2').value) / 100); return { subtotal, tax1, tax2, total: rnd(subtotal + tax1 + tax2) } }
function update() { queueDraft(); updateTaxWarning(); const c = calc(); $('subtotal').textContent = money(c.subtotal); $('taxLabel1').textContent = ($('pTax1').value || 'Tax 1') + ' (' + num($('pRate1').value) + '%)'; $('taxLabel2').textContent = ($('pTax2').value || 'Tax 2') + ' (' + num($('pRate2').value) + '%)'; $('taxAmount1').textContent = money(c.tax1); $('taxAmount2').textContent = money(c.tax2); $('total').textContent = money(c.total);[...$('rows').children].forEach((r, i) => r.children[4].textContent = money(rnd(items[i].qty * items[i].price))); if ($('quote').classList.contains('preview-visible')) quote(); renderCostRows() }
function project() { return { version: 3, targetMargin: marginValue(), settings: settings(), projectTaxes: projectTaxes(), logo, client: $('client').value, clientContact: $('clientContact').value, project: $('project').value, quoteNo: $('quoteNo').value, date: $('date').value, notes: $('notes').value, paymentSchedule: $('paymentSchedule').value, items } }
function showActionDialog(type, onConfirm) {
  const fr = $('lang').value === 'fr', d = $('actionDialog');
  const selected = allProjects()[$('savedProjects').value];
  const number = type === 'delete' ? (selected?.data?.quoteNo || '') : ($('quoteNo').value || '');
  $('actionTitle').textContent = type === 'delete' ? (fr ? 'Confirmer la suppression' : 'Confirm deletion') : (fr ? 'Enregistrer un nouveau projet' : 'Save new project');
  $('actionMessage').textContent = type === 'delete' ? (fr ? 'Supprimer définitivement le devis ' + number + ' de cet appareil ? Cette action est irréversible.' : 'Permanently delete estimate ' + number + ' from this device? This cannot be undone.') : (fr ? 'Enregistrer le devis ' + number + ' sur cet appareil ?' : 'Save estimate ' + number + ' on this device?');
  $('actionCancel').textContent = fr ? 'Annuler' : 'Cancel';
  $('actionConfirm').textContent = type === 'delete' ? (fr ? 'Supprimer le projet' : 'Delete project') : (fr ? 'Confirmer l’enregistrement' : 'Confirm save');
  d.style.display = 'flex';
  $('actionCancel').onclick = () => { d.style.display = 'none' };
  $('actionConfirm').onclick = () => { d.style.display = 'none'; onConfirm() };
  $('actionCancel').focus();
}
function showStatus(key) { $('projectStatus').textContent = t(key) }
function restoreProject(p) { if (!p || !Array.isArray(p.items) || p.items.length > 10000) throw Error(t('invalidProject')); applyProjectTaxes(p.projectTaxes || p.settings || settings()); for (const k of ['client', 'clientContact', 'project', 'quoteNo', 'date', 'notes', 'paymentSchedule']) $(k).value = typeof p[k] === 'string' ? p[k] : ''; items = p.items.map(r => ({ description: String(r.description || ''), unit: String(r.unit || ''), qty: num(r.qty), price: num(r.price), materialCost: num(r.materialCost), laborCost: num(r.laborCost) })); $('targetMargin').value = validMargin(p.targetMargin); logo = companyLogo() || (typeof p.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(p.logo) ? p.logo : ''); translate() }

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireCommon1() {
$('actionDialog').addEventListener('keydown', e => { if (e.key === 'Escape') { $('actionCancel').click(); e.preventDefault() } });
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireCommon2() {
$('accept').onchange = () => { $('continue').disabled = !$('accept').checked };
$('continue').onclick = () => { localStorage.setItem('rc_disclaimer_v1', JSON.stringify({ version: 1, acceptedAt: new Date().toISOString() })); $('modal').style.display = 'none' };
$('qLogo').onerror = () => { $('qLogo').style.display = 'none'; showStatus('storageError') };
translate();
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireCommon3() {
if (!localStorage.getItem('rc_disclaimer_v1')) $('modal').style.display = 'flex';
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireCommon4() {
// Section navigation: only one area is visible at a time; Settings opens first.
(() => {
  const groups = { settings: ['settingsSection'], projects: ['projectsSection'], estimate: ['estimateSection', 'quote'], costs: ['privateCosts'], billing: ['billingSection'] };
  const labels = {
    en: { settings: 'Settings', projects: 'Saved projects', estimate: 'Estimate', costs: 'Cost & profit', billing: 'Invoices' },
    fr: { settings: 'Paramètres', projects: 'Projets enregistrés', estimate: 'Devis', costs: 'Coûts et profit', billing: 'Factures' }
  };
  const nav = document.getElementById('mainNav');
  function showSection(name) {
    for (const [key, ids] of Object.entries(groups)) for (const id of ids) document.getElementById(id)?.classList.toggle('rc-tab-hidden', key !== name);
    nav.querySelectorAll('[data-nav]').forEach(b => b.setAttribute('aria-current', b.dataset.nav === name ? 'true' : 'false'));
    window.scrollTo(0, 0);
  }
  function navLabels() { const l = labels[document.getElementById('lang').value === 'fr' ? 'fr' : 'en']; nav.querySelectorAll('[data-nav]').forEach(b => b.textContent = l[b.dataset.nav]) }
  nav.querySelectorAll('button').forEach(b => b.addEventListener('click', () => showSection(b.dataset.nav)));
  document.getElementById('lang').addEventListener('change', navLabels);
  // Opening a saved project or starting a new estimate takes the user to the Estimate section.
  document.getElementById('openLocal').addEventListener('click', () => { const id = document.getElementById('savedProjects').value; if (id && activeProjectId === id) { flushDraft(); location.href = 'estimate.html' } });
  document.getElementById('newProject').addEventListener('click', () => { if (!activeProjectId) { flushDraft(); location.href = 'estimate.html' } });
  navLabels(); showSection(document.body.dataset.page || 'settings');
})();
}

/* Startup order. This is the same order the statements had in the original single script.js. */
function rcStart() {
  wireSettings1();
  wireStorage1();
  wireSettings2();
  wireProjects1();
  wireCommon1();
  wireEstimate1();
  wireProjects2();
  wireEstimate2();
  wireCostProfit1();
  wireEstimate3();
  wireSettings3();
  wireEstimate4();
  wireSettings4();
  wireEstimate5();
  wireProjects3();
  wireSettings5();
  wireCommon2();
  wireProjects4();
  wireCommon3();
  wireStorage2();
  wireInvoices1();
  wireCommon4();
}
