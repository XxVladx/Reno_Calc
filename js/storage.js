/* Reno Calc - js/storage.js
   Saved data: localStorage keys, auto-saved draft, estimate numbering, backup and restore.
   Plain script (not an ES module): every page loads all js/ files, then layout.js calls rcStart(). */

function storeSettings() { try { const s = settings(); if (s.phone.trim() !== '' && !PHONE_RE.test(s.phone.trim())) { try { s.phone = JSON.parse(localStorage.getItem('rc_settings') || '{}').phone || '' } catch (e) { s.phone = '' } } else s.phone = s.phone.trim(); localStorage.setItem('rc_settings', JSON.stringify({ ...s, logo })); return true } catch (e) { alert(t('storageError')); return false } }
function companyLogo() { try { const saved = JSON.parse(localStorage.getItem('rc_settings') || '{}'); return typeof saved.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(saved.logo) ? saved.logo : '' } catch (e) { return '' } }
const PROJECTS_KEY = 'rc_projects_v2';
const PROJECTS_API = location.pathname.includes('/pages/') ? '../php/projects.php' : 'php/projects.php';
let projectsApiReady = false;
async function projectsApi(method = 'GET', body = null, id = null) {
  const url = PROJECTS_API + (id ? '?id=' + encodeURIComponent(id) : '');
  const response = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  let result;
  try { result = await response.json(); } catch (_) { throw new Error('The projects API returned an invalid response.'); }
  if (!response.ok || !result.success) throw new Error(result.message || ('Projects API error (' + response.status + ').'));
  return result;
}
function databaseProjectId(id, entry) { return Number(entry?.dbId || (String(id).startsWith('db_') ? String(id).slice(3) : 0)) || null; }
function normalizeDatabaseProject(row) {
  const id = 'db_' + row.id;
  const data = row.project_data && typeof row.project_data === 'object' ? row.project_data : {
    client: '', clientContact: row.client_contact_snapshot || '', project: row.project_name || '', quoteNo: row.quote_number || '', date: row.estimate_date || '', notes: row.notes || '', paymentSchedule: row.payment_schedule || '', items: row.items || [], projectTaxes: { tax1: row.tax1_name || '', rate1: row.tax1_rate || 0, tax2: row.tax2_name || '', rate2: row.tax2_rate || 0 }, settings: { currency: row.currency || 'CAD' }
  };
  return [id, { dbId: Number(row.id), updatedAt: row.updated_at || new Date().toISOString(), data }];
}
async function syncProjectsFromDatabase() {
  const result = await projectsApi('GET');
  const previous = allProjects();
  const projects = Object.fromEntries((result.data || []).map(normalizeDatabaseProject));
  // Keep legacy browser-only projects visible until they are explicitly saved/imported to MySQL.
  for (const [legacyId, entry] of Object.entries(previous)) if (!databaseProjectId(legacyId, entry)) projects[legacyId] = entry;
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  projectsApiReady = true;
  refreshProjects();
  return projects;
}
// Sequential numbering: ignore legacy random IDs and contaminated old counters.
const ESTIMATE_SEQ_KEY = 'rc_estimate_next_sequential_v032';
function numberLabel(n) { return 'RC-' + String(n).padStart(3, '0') }
function estimateNumberValue(value) { const match = /^RC-(\d+)$/i.exec(String(value || '').trim()); return match ? Number(match[1]) : null }
function sequentialHistory() {
  const projects = allProjects();
  const numbers = Object.values(projects).map(entry => estimateNumberValue(entry?.data?.quoteNo)).filter(n => Number.isSafeInteger(n) && n >= 1).sort((a, b) => a - b);
  // An old randomly generated six-digit number is not evidence of sequential history.
  // Accept the continuous run beginning at 1; preserve the next counter separately.
  let contiguous = 0;
  for (const n of numbers) { if (n === contiguous + 1) contiguous++; else if (n > contiguous + 1) break }
  return { numbers, contiguous };
}
function nextAvailableEstimateNumber() {
  const { numbers, contiguous } = sequentialHistory();
  let stored = 1;
  try { stored = Number(localStorage.getItem(ESTIMATE_SEQ_KEY) || 1) } catch (e) { }
  if (!Number.isSafeInteger(stored) || stored < 1) stored = 1;
  // A newly initialized counter resumes after the legitimate sequential run.
  let candidate = Math.max(stored, contiguous + 1);
  const used = new Set(numbers);
  while (used.has(candidate)) candidate++;
  return numberLabel(candidate);
}
function initialEstimateNumber() { return nextAvailableEstimateNumber() }
function nextEstimateNumber() { return nextAvailableEstimateNumber() }
function markEstimateNumberUsed() {
  const used = estimateNumberValue($('quoteNo').value);
  if (!Number.isSafeInteger(used) || used < 1) return;
  // Manual or legacy numbers must not jump the automatic sequence.
  const next = estimateNumberValue(nextAvailableEstimateNumber());
  if (used >= next || used < 1) return;
  try { localStorage.setItem(ESTIMATE_SEQ_KEY, String(next)) } catch (e) { }
}
// Local crash-recovery draft, independent of explicitly saved projects.
const DRAFT_KEY = 'rc_draft_042';
let draftTimer = null, lastDraftSignature = '', draftWriteFailed = false, suspendDraft = false;
function draftSignature() { const p = project(); return JSON.stringify({ activeProjectId, client: p.client, clientContact: p.clientContact, project: p.project, quoteNo: p.quoteNo, date: p.date, notes: p.notes, paymentSchedule: p.paymentSchedule, items: p.items, targetMargin: p.targetMargin, projectTaxes: p.projectTaxes }) }
function draftHasContent() { return Boolean($('client').value.trim() || $('clientContact').value.trim() || $('project').value.trim() || $('notes').value.trim() || $('paymentSchedule').value.trim() || items.some(r => r.description.trim() || Number(r.price) > 0 || r.unit || Number(r.qty) !== 1)) }
function flushDraft() { if (suspendDraft) return; clearTimeout(draftTimer); draftTimer = null; try { const signature = draftSignature(); if (!draftHasContent()) { localStorage.removeItem(DRAFT_KEY); lastDraftSignature = signature; draftWriteFailed = false; setDraftIndicator('saved'); return } localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), activeProjectId, data: project() })); lastDraftSignature = signature; draftWriteFailed = false; setDraftIndicator('saved') } catch (e) { draftWriteFailed = true; setDraftIndicator('failed') } }
function setDraftIndicator(state) {
  const fr = $('lang').value === 'fr';
  $('draftStatus').textContent = state === 'pending' ? (fr ? 'Enregistrement…' : 'Saving...') : state === 'saved' ? (fr ? 'Toutes les modifications sont enregistrées localement.' : 'All changes saved locally.') : state === 'failed' ? (fr ? 'Échec de l’enregistrement automatique. Exportez une copie JSON.' : 'Auto-save failed. Export a JSON backup.') : '';
}
function queueDraft() { if (suspendDraft) return; clearTimeout(draftTimer); draftTimer = setTimeout(flushDraft, 650); setDraftIndicator('pending') }
function clearDraft() { clearTimeout(draftTimer); draftTimer = null; try { localStorage.removeItem(DRAFT_KEY) } catch (e) { } lastDraftSignature = draftSignature(); draftWriteFailed = false; $('draftStatus').textContent = '' }
function showDraftStatus() { if (!draftWriteFailed) setDraftIndicator('saved') }
function recoverDraft(silent) { let d; try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') } catch (e) { return } if (!d?.data || !Array.isArray(d.data.items)) return; const fr = $('lang').value === 'fr'; const when = d.savedAt ? new Date(d.savedAt).toLocaleString(fr ? 'fr-CA' : 'en-CA') : ''; const yes = silent || confirm(fr ? 'Un brouillon non confirmé a été trouvé (' + when + '). Voulez-vous le récupérer ?' : 'An auto-saved draft was found (' + when + '). Restore it?'); if (yes) { try { suspendDraft = true; restoreProject(d.data); activeProjectId = d.activeProjectId && allProjects()[d.activeProjectId] ? d.activeProjectId : null; refreshProjects(); suspendDraft = false; lastDraftSignature = draftSignature(); showDraftStatus() } catch (e) { suspendDraft = false; alert(fr ? 'Impossible de récupérer le brouillon.' : 'Could not restore draft.') } } else { clearDraft() } }
// Full-library backups. Existing saved projects are never silently overwritten.
const BACKUP_FORMAT = 'reno-calc-all-projects', BACKUP_VERSION = 1;
function allInvoices() { try { const r = JSON.parse(localStorage.getItem('rc_invoices_v1') || '{}'); return r && typeof r === 'object' && !Array.isArray(r) ? r : {} } catch (e) { return {} } }
function updateBackupStatus() {
  const el = $('backupStatus'); if (!el) return;
  if (!Object.keys(allProjects()).length && !Object.keys(allInvoices()).length) { el.textContent = ''; el.classList.remove('warning'); return }
  let last = null; try { last = localStorage.getItem('rc_last_backup') } catch (e) { }
  const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / 864e5) : null, stale = days === null || days >= 7;
  el.classList.toggle('warning', stale);
  el.textContent = days === null ? backupText('Aucune sauvegarde effectuée. Cliquez sur « Sauvegarder tous les devis » pour protéger vos devis et factures.', 'No backup yet. Click “Backup all projects” to protect your estimates and invoices.')
    : stale ? backupText('Dernière sauvegarde il y a ' + days + ' jours. Pensez à en faire une nouvelle.', 'Last backup was ' + days + ' days ago. Consider making a new one.')
    : backupText('Dernière sauvegarde : ' + new Date(last).toLocaleDateString('fr-CA') + '.', 'Last backup: ' + new Date(last).toLocaleDateString('en-CA') + '.');
}
function backupText(fr, en) { return $('lang').value === 'fr' ? fr : en }
function downloadBackup(name, data) { const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000) }
function exportAllProjects() {
  const projects = allProjects(), invoices = allInvoices(), count = Object.keys(projects).length, invCount = Object.keys(invoices).length;
  if (!count && !invCount) { alert(backupText('Aucun devis enregistré à sauvegarder.', 'There are no saved estimates to back up.')); return }
  const data = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), projects, invoices, settings: JSON.parse(localStorage.getItem('rc_settings') || 'null'), estimateSequence: localStorage.getItem(ESTIMATE_SEQ_KEY), paperSize: localStorage.getItem('rc_paper_size') };
  const day = new Date().toISOString().slice(0, 10);
  downloadBackup('reno-calc-all-projects-' + day + '.json', data);
  try { localStorage.setItem('rc_last_backup', new Date().toISOString()) } catch (e) { } updateBackupStatus();
  alert(backupText('Sauvegarde créée : ' + count + ' devis et ' + invCount + ' facture(s). Conservez le fichier en lieu sûr.', 'Backup downloaded: ' + count + ' estimates and ' + invCount + ' invoice(s). Keep the file in a safe place.'));
}
function validBackup(x) {
  if (!x || x.format !== BACKUP_FORMAT || x.version !== BACKUP_VERSION || !x.projects || typeof x.projects !== 'object' || Array.isArray(x.projects)) throw Error(backupText('Ce fichier n’est pas une sauvegarde complète Reno Calc compatible.', 'This is not a compatible Reno Calc full backup.'));
  const entries = Object.entries(x.projects);
  if (entries.length > 10000) throw Error('Too many projects');
  for (const [id, entry] of entries) { if (!id || id === '__proto__' || id === 'constructor' || !entry || typeof entry !== 'object' || !entry.data || !Array.isArray(entry.data.items) || entry.data.items.length > 10000 || typeof entry.data.quoteNo !== 'string') throw Error(backupText('Sauvegarde invalide : devis endommagé.', 'Invalid backup: damaged estimate.')) }
  if (x.invoices !== undefined) {
    if (!x.invoices || typeof x.invoices !== 'object' || Array.isArray(x.invoices) || Object.keys(x.invoices).length > 10000) throw Error(backupText('Sauvegarde invalide : factures endommagées.', 'Invalid backup: damaged invoices.'));
    for (const [id, r] of Object.entries(x.invoices)) { if (!id || id === '__proto__' || id === 'constructor' || !r || typeof r !== 'object' || !Array.isArray(r.rows) || r.rows.length > 10000 || typeof r.number !== 'string') throw Error(backupText('Sauvegarde invalide : facture endommagée.', 'Invalid backup: damaged invoice.')) }
  }
  return entries;
}
function uniqueImportedId(existing) { let id; do { id = 'import_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10) } while (Object.hasOwn(existing, id)); return id }
async function restoreAllProjects(file) {
  if (!file || file.size > 40 * 1024 * 1024) throw Error(backupText('Fichier absent ou trop volumineux (maximum 40 Mo).', 'Missing or oversized file (40 MB maximum).'));
  const data = JSON.parse(await file.text()); const entries = validBackup(data);
  const existing = allProjects(); const currentNumbers = new Set(Object.values(existing).map(e => String(e?.data?.quoteNo || '').trim().toUpperCase()));
  const additions = Object.create(null); let skipped = 0;
  for (const [id, entry] of entries) { const number = String(entry.data.quoteNo).trim().toUpperCase(); if (number && currentNumbers.has(number)) { skipped++; continue } let target = id; if (Object.hasOwn(existing, target) || Object.hasOwn(additions, target)) target = uniqueImportedId({ ...existing, ...additions }); additions[target] = entry; if (number) currentNumbers.add(number) }
  const existingInv = allInvoices(), invAdd = Object.create(null), invNumbers = new Set(Object.values(existingInv).map(r => String(r?.number || '').trim().toUpperCase())); let invSkipped = 0;
  for (const [id, r] of Object.entries(data.invoices || {})) { const n = String(r.number).trim().toUpperCase(); if ((n && invNumbers.has(n)) || Object.hasOwn(existingInv, id)) { invSkipped++; continue } invAdd[id] = r; if (n) invNumbers.add(n) }
  const count = Object.keys(additions).length, invCount = Object.keys(invAdd).length; skipped += invSkipped;
  if (!count && !invCount) { alert(backupText('Aucun nouveau devis à restaurer. ' + skipped + ' doublon(s) ignoré(s).', 'No new estimates to restore. ' + skipped + ' duplicate(s) skipped.')); return }
  const yes = confirm(backupText('Restaurer ' + count + ' devis et ' + invCount + ' facture(s) ? ' + skipped + ' doublon(s) ignoré(s). Les devis existants ne seront pas remplacés.', 'Restore ' + count + ' estimates and ' + invCount + ' invoice(s)? ' + skipped + ' duplicate(s) skipped. Existing estimates will not be overwritten.'));
  if (!yes) return;
  const merged = { ...existing, ...additions };
  try { localStorage.setItem(PROJECTS_KEY, JSON.stringify(merged)); if (invCount) localStorage.setItem('rc_invoices_v1', JSON.stringify({ ...existingInv, ...invAdd })) } catch (e) { throw Error(backupText('Espace de stockage insuffisant. Aucun devis existant n’a été effacé.', 'Not enough browser storage. No existing estimates were deleted.')) }
  // Do not replace local company settings or active draft. Existing numbering logic scans saved estimates.
  refreshProjects(); if (window.rcRefreshInvoices) window.rcRefreshInvoices(); alert(backupText(count + ' devis et ' + invCount + ' facture(s) restaurés. ' + skipped + ' doublon(s) ignoré(s).', count + ' estimates and ' + invCount + ' invoice(s) restored. ' + skipped + ' duplicate(s) skipped.'));
}
function allProjects() { try { const x = JSON.parse(localStorage.getItem(PROJECTS_KEY) || '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {} } catch (e) { return {} } }

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireStorage1() {
window.addEventListener('beforeunload', e => { if (draftWriteFailed) { e.preventDefault(); e.returnValue = '' } });
window.addEventListener('pagehide', () => { if (draftTimer !== null) flushDraft() });
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireStorage2() {
// Run after all startup handlers are installed.
clearTimeout(draftTimer);
draftTimer = null;
recoverDraft(true);
}
