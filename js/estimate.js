/* Reno Calc - js/estimate.js
   Estimate page: item rows, tax fields, validation, preview and PDF.
   Plain script (not an ES module): every page loads all js/ files, then layout.js calls rcStart(). */

const unitChoices = [['pcs', 'pcs'], ['sq ft', 'sq ft'], ['linear ft', 'linear ft'], ['sq m', 'sq m'], ['linear m', 'linear m'], ['hour', 'hour'], ['day', 'day'], ['job', 'job'], ['cu ft', 'cu ft'], ['cu yd', 'cu yd'], ['m³', 'm³'], ['kg', 'kg'], ['lb', 'lb']];
function updateTaxWarning() {
  const fr = $('lang').value === 'fr';
  $('projectTaxTitle').textContent = fr ? 'Taxes du devis' : 'Estimate taxes';
  $('pTax1NameLabel').textContent = fr ? 'Nom de la taxe 1' : 'Tax 1 name';
  $('pRate1Label').textContent = fr ? 'Taux de taxe 1 (%)' : 'Tax 1 rate (%)';
  $('pTax2NameLabel').textContent = fr ? 'Nom de la taxe 2' : 'Tax 2 name';
  $('pRate2Label').textContent = fr ? 'Taux de taxe 2 (%)' : 'Tax 2 rate (%)';
  const a = projectTaxes(), b = settings();
  const differs = ['tax1', 'rate1', 'tax2', 'rate2'].some(k => String(a[k]).trim() !== String(b[k]).trim());
  $('taxMismatch').textContent = differs ? (fr ? 'Attention : les taxes de ce devis diffèrent des paramètres généraux.' : 'Notice: This estimate uses tax settings different from the company defaults.') : '';
}
function render() { const body = $('rows'); body.replaceChildren(); items.forEach((r, i) => { let tr = document.createElement('tr'); for (const key of ['description', 'unit', 'qty', 'price']) { let td = document.createElement('td'); if (key === 'unit') { const select = document.createElement('select'); select.setAttribute('aria-label', t('unit')); const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = $('lang').value === 'fr' ? 'Choisir une unité' : 'Select unit'; select.append(placeholder); for (const [value, label] of unitChoices) { const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option) } if (r.unit && !unitChoices.some(([v]) => v === r.unit)) { const option = document.createElement('option'); option.value = r.unit; option.textContent = r.unit; select.append(option) } const other = document.createElement('option'); other.value = '__custom__'; other.textContent = $('lang').value === 'fr' ? 'Autre unité…' : 'Custom unit…'; select.append(other); select.value = r.unit || ''; select.onchange = () => { if (select.value === '__custom__') { const custom = prompt($('lang').value === 'fr' ? 'Saisissez une unité personnalisée :' : 'Enter a custom unit:', r.unit || ''); if (custom && custom.trim()) { r.unit = custom.trim().slice(0, 40) } render() } else { r.unit = select.value; update() } }; td.append(select) } else { let input = document.createElement('input'); input.type = ['qty', 'price'].includes(key) ? 'number' : 'text'; if (input.type === 'number') { input.min = '0'; input.step = 'any' } input.value = r[key]; input.setAttribute('aria-label', t(key)); input.oninput = () => { r[key] = input.type === 'number' ? num(input.value) : input.value; update() }; td.append(input) } tr.append(td) } let amount = document.createElement('td'); amount.className = 'right'; tr.append(amount); let td = document.createElement('td'), b = document.createElement('button'); b.textContent = '×'; b.title = rcExtraTranslations[$('lang').value === 'fr' ? 'fr' : 'en'].removeRow; b.onclick = () => { items.splice(i, 1); render() }; td.append(b); tr.append(td); body.append(tr) }); update() }
function quote() { const c = calc(), p = project(); const displayLogo = companyLogo() || logo; $('qCompany').textContent = p.settings.company || 'Reno Calc'; $('qTitle').textContent = t('quoteTitle'); $('qContact').textContent = [p.settings.address, [p.settings.phone, p.settings.email].filter(Boolean).join(' | ')].filter(Boolean).join('\n'); $('qClientContact').textContent = p.clientContact || ''; $('qClient').textContent = t('client') + ': ' + p.client; $('qProject').textContent = t('project') + ': ' + p.project; $('qMeta').textContent = p.quoteNo + '\n' + p.date; $('qRepeatIdentity').textContent = (p.settings.company || 'Reno Calc') + '  |  ' + p.quoteNo + '  |  ' + p.date; $('qLogo').style.display = displayLogo ? 'block' : 'none'; if (displayLogo) { if ($('qLogo').src !== displayLogo) $('qLogo').src = displayLogo } else $('qLogo').removeAttribute('src');['description', 'unit', 'qty', 'price', 'amount'].forEach((k, i) => $('qh' + i).textContent = t(k)); $('qRows').replaceChildren(); items.filter(r => r.description.trim() || num(r.price) > 0).forEach(r => { let tr = document.createElement('tr');[r.description, r.unit, r.qty, money(r.price), money(rnd(r.qty * r.price))].forEach(v => { let td = document.createElement('td'); td.textContent = v; tr.append(td) }); $('qRows').append(tr) }); $('qsLabel').textContent = t('subtotal'); $('qs').textContent = money(c.subtotal); $('qt1Label').textContent = $('taxLabel1').textContent; $('qt1Label').parentElement.style.display = num($('pRate1').value) > 0 ? '' : 'none'; $('qt1').textContent = money(c.tax1); $('qt2Label').textContent = $('taxLabel2').textContent; $('qt2Label').parentElement.style.display = num($('pRate2').value) > 0 ? '' : 'none'; $('qt2').textContent = money(c.tax2); $('qTotalLabel').textContent = t('total'); $('qTotal').textContent = money(c.total); $('qNotes').textContent = p.notes; $('qNotesTitle').textContent = t('notesTitle'); $('qNotesBlock').style.display = p.notes.trim() ? 'block' : 'none'; $('qPaymentSchedule').textContent = p.paymentSchedule || ''; $('qPaymentScheduleTitle').textContent = t('paymentSchedule'); $('qPaymentScheduleBlock').style.display = (p.paymentSchedule || '').trim() ? 'block' : 'none'; $('sign').textContent = t('signature'); $('signDate').textContent = t('date'); $('qDisclaimer').textContent = t('taxNote') }
const paperStyle = document.createElement('style');
function setPaperSize(v) { const size = v === 'A4' ? 'A4' : 'Letter'; paperStyle.textContent = '@media print{@page{size:' + size + ';margin:15mm 13mm 19mm 13mm;@bottom-right{content:"Page " counter(page) " of " counter(pages);font:9px Arial,sans-serif;color:#526c79;}}}'; try { localStorage.setItem('rc_paper_size', size) } catch (e) { } }
let lastValidation = [];
let liveValidationActive = false;
function clearValidationMarks() {
  document.querySelectorAll('.rc-invalid').forEach(el => { el.classList.remove('rc-invalid'); el.removeAttribute('aria-invalid') });
  document.querySelectorAll('.rc-error-note').forEach(el => el.remove());
  document.querySelectorAll('.rc-error-cell').forEach(el => el.classList.remove('rc-error-cell'));
}
function goToIssue(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  try { el.focus({ preventScroll: true }) } catch (e) { el.focus() }
}
function validateEstimate(show = true) {
  const fr = $('lang').value === 'fr', issues = [];
  const add = (el, message) => {
    issues.push({ el, message });
    if (!show || !el) return;
    el.classList.add('rc-invalid');
    el.setAttribute('aria-invalid', 'true');
    const parent = el.closest('td') || el.parentElement;
    if (parent) {
      parent.classList.add('rc-error-cell');
      const note = document.createElement('small');
      note.className = 'rc-error-note';
      note.textContent = message;
      parent.append(note);
    }
  };
  if (show) clearValidationMarks();
  if (!$('client').value.trim()) add($('client'), fr ? 'Nom du client manquant.' : 'Client name is missing.');
  if (!$('project').value.trim()) add($('project'), fr ? 'Nom du projet manquant.' : 'Project name is missing.');
  if (!$('quoteNo').value.trim()) add($('quoteNo'), fr ? 'Numéro de devis manquant.' : 'Estimate number is missing.');
  const trs = [...$('rows').children];
  items.forEach((r, i) => {
    const n = i + 1, inputs = trs[i]?.querySelectorAll('input,select') || [];
    if (!String(r.description || '').trim()) add(inputs[0], fr ? `Ligne ${n} : description manquante.` : `Row ${n}: description is missing.`);
    if (!String(r.unit || '').trim()) add(inputs[1], fr ? `Ligne ${n} : unité manquante.` : `Row ${n}: unit is missing.`);
    if (!Number.isFinite(Number(r.qty)) || Number(r.qty) <= 0) add(inputs[2], fr ? `Ligne ${n} : quantité invalide.` : `Row ${n}: quantity must be greater than zero.`);
    if (!Number.isFinite(Number(r.price)) || Number(r.price) <= 0) add(inputs[3], fr ? `Ligne ${n} : prix unitaire nul ou invalide.` : `Row ${n}: unit price is zero or invalid.`);
  });
  lastValidation = issues;
  const box = $('validationResults');
  if (show) {
    box.replaceChildren();
    box.style.display = 'block';
    box.style.borderColor = issues.length ? '#c88746' : '#087b80';
    const title = document.createElement('div');
    title.className = 'rc-check-title';
    title.textContent = issues.length ? (fr ? `Vérification : ${issues.length} problème(s).` : `Estimate check: ${issues.length} issue(s).`) : (fr ? 'Vérification réussie : aucun problème détecté.' : 'Estimate check passed: no issues found.');
    box.append(title);
    issues.forEach(issue => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rc-issue-link';
      b.textContent = issue.message;
      b.onclick = () => goToIssue(issue.el);
      box.append(b);
    });
    if (issues.length) {
      const first = document.createElement('button');
      first.type = 'button';
      first.textContent = fr ? 'Aller à la première erreur' : 'Go to first issue';
      first.onclick = () => goToIssue(issues[0].el);
      box.append(first);
    }
  }
  return issues.map(x => x.message);
}
// Recheck without stealing focus or scrolling, once a manual check has enabled
// inline validation. Keep the issue count and links synchronized with edits.
function refreshLiveValidation() {
  if (liveValidationActive) validateEstimate(true);
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireEstimate1() {
paperStyle.id = 'paperStyle';
document.head.append(paperStyle);
$('paperSize').value = (() => { try { return localStorage.getItem('rc_paper_size') === 'A4' ? 'A4' : 'Letter' } catch (e) { return 'Letter' } })();
setPaperSize($('paperSize').value);
$('paperSize').addEventListener('change', () => setPaperSize($('paperSize').value));
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireEstimate2() {
// Spreadsheet-style keyboard navigation for the four editable columns.
// Alt+Down preserves the native select menu for choosing units with the keyboard.
$('rows').addEventListener('keydown', function (event) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const current = event.target;
  if (!current.matches('input,select')) return;
  const cell = current.closest('td');
  const row = current.closest('tr');
  if (!cell || !row) return;
  const col = Array.from(row.children).indexOf(cell);
  if (col < 0 || col > 3) return;
  const allRows = Array.from($('rows').children);
  let rowIndex = allRows.indexOf(row);
  let targetCol = col;
  if (event.key === 'ArrowLeft') targetCol--;
  if (event.key === 'ArrowRight') targetCol++;
  if (event.key === 'ArrowUp') rowIndex--;
  if (event.key === 'ArrowDown') rowIndex++;
  // Wrap horizontally at the start/end of a row.
  if (targetCol < 0) { targetCol = 3; rowIndex-- }
  if (targetCol > 3) { targetCol = 0; rowIndex++ }
  if (rowIndex < 0 || rowIndex >= allRows.length) return;
  const next = allRows[rowIndex].children[targetCol]?.querySelector('input,select');
  if (!next) return;
  event.preventDefault();
  next.focus();
  if (next.tagName === 'INPUT' && next.type === 'text') next.select();
});
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireEstimate3() {
$('quoteNo').value = initialEstimateNumber();
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireEstimate4() {
applyProjectTaxes(settings());
['client', 'clientContact', 'project', 'quoteNo', 'date', 'notes', 'paymentSchedule'].forEach(id => $(id).addEventListener('input', queueDraft));
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireEstimate5() {
$('add').onclick = () => {
  items.push({ description: '', unit: '', qty: 1, price: 0 });
  render();
  // After Enter or click on Add work, place focus in the new row's Description cell.
  const lastRow = $('rows').lastElementChild;
  const firstCell = lastRow?.querySelector('td:first-child input');
  if (firstCell) { firstCell.focus(); firstCell.select() }
};
['pRate1', 'pRate2', 'pTax1', 'pTax2', 'currency'].forEach(k => $(k).addEventListener('input', update));
$('preview').onclick = () => {
  const el = $('quote'), show = !el.classList.contains('preview-visible');
  if (show) quote();
  el.classList.toggle('preview-visible', show);
  $('preview').textContent = show ? ($('lang').value === 'fr' ? 'Masquer l’aperçu' : 'Hide preview') : ($('lang').value === 'fr' ? 'Aperçu du devis' : 'Preview estimate');
  if (show) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
const estimatePanel = $('rows').closest('.panel');
estimatePanel.addEventListener('input', event => {
  if (!liveValidationActive) return;
  if (event.target.closest('#rows') || ['client', 'project', 'quoteNo'].includes(event.target.id)) {
    refreshLiveValidation();
  }
});
estimatePanel.addEventListener('change', event => {
  if (!liveValidationActive) return;
  if (event.target.closest('#rows')) {
    // A custom unit may rebuild the row synchronously in its change handler.
    queueMicrotask(refreshLiveValidation);
  }
});
// New or deleted work rows also need the current issue list refreshed.
$('add').addEventListener('click', () => queueMicrotask(refreshLiveValidation));
$('rows').addEventListener('click', event => {
  if (event.target.closest('button')) queueMicrotask(refreshLiveValidation);
});
// Revalidate when language changes, after the translated row controls are rebuilt.
$('lang').addEventListener('change', () => queueMicrotask(refreshLiveValidation));
$('validateEstimate').onclick = () => {
  liveValidationActive = true;
  const issues = validateEstimate(true);
  if (issues.length) goToIssue(lastValidation[0].el);
  else $('validationResults').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
$('pdf').onclick = async () => {
  const issues = validateEstimate(true);
  if (issues.length) {
    const fr = $('lang').value === 'fr';
    if (!confirm((fr ? 'Ce devis contient ' : 'This estimate has ') + issues.length + (fr ? ' problème(s). Continuer vers l’impression quand même ?' : ' issue(s). Continue to print anyway?'))) return;
  }
  quote();
  const img = $('qLogo');
  const data = companyLogo() || logo;
  if (data) {
    img.style.display = 'block';
    if (img.src !== data) img.src = data;
    try {
      if (!img.complete) await new Promise((resolve, reject) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', reject, { once: true });
      });
      if (img.decode) await img.decode();
    } catch (err) {
      alert($('lang').value === 'fr' ? 'Le logo ne peut pas être chargé pour l’impression. Vérifiez le fichier.' : 'Logo could not load for printing. Please check the image.');
      return;
    }
  }
  // Allow the browser to finish layout/painting before opening print preview.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  window.print();
};
}
