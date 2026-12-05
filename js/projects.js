/* Reno Calc - js/projects.js
   Saved projects: save / open / delete, finalize & unlock, backups.
   Plain script (not an ES module): every page loads all js/ files, then layout.js calls rcStart(). */

function refreshProjects() { const s = $('savedProjects'); if (!s) return; const current = s.value; s.replaceChildren(); const first = document.createElement('option'); first.value = ''; first.textContent = t('selectProject'); s.append(first); const projects = allProjects(); Object.entries(projects).sort((a, b) => (b[1].updatedAt || '').localeCompare(a[1].updatedAt || '')).forEach(([id, entry]) => { const o = document.createElement('option'); o.value = id; o.textContent = (entry.data?.finalizedAt ? '🔒 ' : '') + (entry.data?.quoteNo || id) + ' — ' + (entry.data?.client || entry.data?.project || '—'); s.append(o) }); s.value = projects[current] ? current : projects[activeProjectId] ? activeProjectId : ''; updateBackupStatus() }
async function saveProjectToDatabase(data, existingId = null) {
  const projects = allProjects();
  const current = existingId ? projects[existingId] : null;
  const dbId = current ? databaseProjectId(existingId, current) : null;
  const result = await projectsApi(dbId ? 'PUT' : 'POST', dbId ? { db_id: dbId, data } : { data });
  const id = 'db_' + result.id;
  projects[id] = { dbId: Number(result.id), updatedAt: new Date().toISOString(), data };
  if (existingId && existingId !== id) delete projects[existingId];
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  activeProjectId = id;
  return id;
}
const lockText = (fr, en) => $('lang').value === 'fr' ? fr : en;
function isLocked() { return !!(activeProjectId && allProjects()[activeProjectId]?.data?.finalizedAt) }
function applyLock() {
  const locked = isLocked();
  for (const id of ['client', 'clientContact', 'project', 'quoteNo', 'date', 'notes', 'pTax1', 'pRate1', 'pTax2', 'pRate2', 'targetMargin', 'applySuggested', 'add', 'saveLocal', 'save', 'deleteLocal']) { const el = $(id); if (el) el.disabled = locked }
  $('rows').querySelectorAll('input,select,textarea,button').forEach(el => el.disabled = locked); $('costRows').querySelectorAll('input').forEach(el => el.disabled = locked);
  $('finalizeEstimate').hidden = locked;
  $('unlockEstimate').hidden = !locked;
  $('lockStatus').textContent = locked ? lockText('🔒 Devis finalisé — lecture seule', '🔒 Finalized — read only') : lockText('Brouillon — modifiable', 'Draft — editable');
}
const costLockObserver = new MutationObserver(() => { if (isLocked()) $('costRows').querySelectorAll('input').forEach(el => el.disabled = true) });
const lockObserver = new MutationObserver(() => { if (isLocked()) $('rows').querySelectorAll('input,select,textarea,button').forEach(el => el.disabled = true) });
async function saveLocalConfirmed() {
  if (isLocked()) { alert(lockText('Déverrouillez le devis avant de le modifier.', 'Unlock the estimate before editing.')); return; }
  const data = project(), projects = allProjects();
  const duplicate = Object.entries(projects).some(([id, entry]) => id !== activeProjectId && String(entry?.data?.quoteNo || '').trim().toUpperCase() === String(data.quoteNo || '').trim().toUpperCase());
  if (duplicate) { alert($('lang').value === 'fr' ? 'Ce numéro de devis existe déjà. Choisissez un numéro unique.' : 'This estimate number is already used. Choose a unique number.'); return; }
  try {
    const id = await saveProjectToDatabase(data, activeProjectId);
    markEstimateNumberUsed(); refreshProjects(); clearDraft(); showStatus('saved'); applyLock();
  } catch (e) { console.error(e); alert(( $('lang').value === 'fr' ? 'Échec de l’enregistrement dans la base de données : ' : 'Database save failed: ') + e.message); }
}
async function deleteProjectConfirmed(id) {
  const projects = allProjects(), entry = projects[id];
  if (entry?.data?.finalizedAt) { alert(lockText('Déverrouillez le devis avant de le supprimer.', 'Unlock the estimate before deleting it.')); return; }
  if (!entry) { showStatus('noProject'); return; }
  try {
    const dbId = databaseProjectId(id, entry);
    if (!dbId) throw new Error('This project has no database ID. Refresh the project list and try again.');
    await projectsApi('DELETE', { id: dbId }, dbId);
    delete projects[id]; localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
    if (activeProjectId === id) activeProjectId = null;
    refreshProjects(); showStatus('deleted');
  } catch (e) { console.error(e); alert(( $('lang').value === 'fr' ? 'Échec de la suppression : ' : 'Delete failed: ') + e.message); }
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireProjects1() {
$('backupAll').onclick = () => { try { exportAllProjects() } catch (e) { alert(e.message) } };
$('restoreAll').onclick = () => $('backupFile').click();
$('backupFile').onchange = async e => { const file = e.target.files?.[0]; if (!file) return; try { await restoreAllProjects(file) } catch (err) { alert(backupText('Échec de restauration : ', 'Restore failed: ') + err.message) } finally { e.target.value = '' } };
$('lang').addEventListener('change', () => { $('backupAll').textContent = backupText('Sauvegarder tous les devis', 'Backup all projects'); $('restoreAll').textContent = backupText('Restaurer une sauvegarde', 'Restore backup'); updateBackupStatus() });
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireProjects2() {
costLockObserver.observe($('costRows'), { childList: true, subtree: true });
lockObserver.observe($('rows'), { childList: true, subtree: true });
$('finalizeEstimate').onclick = async () => {
  if (!activeProjectId) { alert(lockText('Enregistrez d’abord le devis.', 'Save the estimate first.')); return }
  if (isLocked()) return;
  if (!confirm(lockText('Finaliser et verrouiller ce devis ? Il restera consultable et imprimable.', 'Finalize and lock this estimate? It will remain viewable and printable.'))) return;
  const projects = allProjects(), entry = projects[activeProjectId]; if (!entry) return;
  const data = project(); data.finalizedAt = new Date().toISOString();
  try { await saveProjectToDatabase(data, activeProjectId); clearDraft(); refreshProjects(); applyLock(); }
  catch (e) { alert(lockText('Échec de l’enregistrement : ', 'Could not save the finalized estimate: ') + e.message); }
};
$('unlockEstimate').onclick = async () => {
  if (!isLocked()) return;
  if (!confirm(lockText('Déverrouiller ce devis pour le modifier ?', 'Unlock this estimate for editing?'))) return;
  const projects = allProjects(), data = { ...projects[activeProjectId].data }; delete data.finalizedAt;
  try { await saveProjectToDatabase(data, activeProjectId); refreshProjects(); applyLock(); }
  catch (e) { alert(lockText('Impossible de déverrouiller le devis : ', 'Could not unlock the estimate: ') + e.message); }
};
$('lang').addEventListener('change', () => { $('finalizeEstimate').textContent = lockText('Finaliser le devis', 'Finalize estimate'); $('unlockEstimate').textContent = lockText('Déverrouiller le devis', 'Unlock estimate'); applyLock() });
$('saveLocal').onclick = () => { if (!activeProjectId) { showActionDialog('save', () => saveLocalConfirmed()); return } saveLocalConfirmed() };
$('openLocal').onclick = async () => { if (draftTimer !== null || draftHasContent() && draftSignature() !== lastDraftSignature) { if (!confirm($('lang').value === 'fr' ? 'Abandonner les modifications non enregistrées du devis actuel ?' : 'Discard unsaved changes to the current estimate?')) return } clearDraft(); const id = $('savedProjects').value; try { await syncProjectsFromDatabase(); } catch (e) { alert(e.message); return; } const p = allProjects()[id]; if (!p) { showStatus('noProject'); return } try { restoreProject(p.data); activeProjectId = id; refreshProjects(); applyLock(); showStatus('opened') } catch (e) { alert(e.message) } };
$('deleteLocal').onclick = () => { const id = $('savedProjects').value, projects = allProjects(); if (!id || !projects[id]) { showStatus('noProject'); return } showActionDialog('delete', () => deleteProjectConfirmed(id)); };
$('newProject').onclick = () => {
  if (!confirm(t('confirmNew'))) return; clearDraft(); activeProjectId = null; applyLock(); items = [{ description: '', unit: '', qty: 1, price: 0 }]; $('targetMargin').value = 30; for (const k of ['client', 'clientContact', 'project', 'notes']) $(k).value = ''; $('quoteNo').value = nextEstimateNumber();
  $('date').value = new Date().toLocaleDateString('en-CA'); applyProjectTaxes(settings()); render(); refreshProjects(); $('projectStatus').textContent = ''
};
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireProjects3() {
$('save').onclick = () => $('saveLocal').click();
$('loadBtn').onclick = () => { const id = $('savedProjects').value; if (id) { $('openLocal').click(); document.getElementById('client').focus() } else { if ($('load')) $('load').click(); else $('openLocal').click() } };
if ($('exportJson')) $('exportJson').onclick = () => { let url = URL.createObjectURL(new Blob([JSON.stringify(project(), null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = 'reno-calc-project.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) };
if ($('load')) $('load').onchange = async e => { try { const f = e.target.files[0]; if (!f || f.size > 5000000) throw Error(rcExtraTranslations[$('lang').value === 'fr' ? 'fr' : 'en'].invalidFile); const p = JSON.parse(await f.text()); if (!Array.isArray(p.items)) throw Error(rcExtraTranslations[$('lang').value === 'fr' ? 'fr' : 'en'].invalidProjectImport); if (p.settings && typeof p.settings === 'object') Object.entries(p.settings).forEach(([k, v]) => { if (k !== 'region' && $(k) && ['country', 'tax1', 'rate1', 'tax2', 'rate2', 'currency', 'company', 'email', 'phone', 'address', 'lang'].includes(k)) $(k).value = v }); populateRegionOptions(p.settings?.region); rcShowTaxReferenceNotice(); for (let k of ['client', 'clientContact', 'project', 'quoteNo', 'date', 'notes', 'paymentSchedule']) $(k).value = p[k] || ''; items = p.items.slice(0, 10000).map(r => ({ description: String(r.description || ''), unit: String(r.unit || ''), qty: num(r.qty), price: num(r.price), materialCost: num(r.materialCost), laborCost: num(r.laborCost) })); $('targetMargin').value = validMargin(p.targetMargin); logo = p.logo || ''; activeProjectId = null; translate(); queueDraft() } catch (err) { alert(err.message) } e.target.value = '' };
}

/* Startup wiring, called by rcStart() in common.js. Kept in the original order on purpose. */
function wireProjects4() {
$('finalizeEstimate').textContent = lockText('Finaliser le devis', 'Finalize estimate');
$('unlockEstimate').textContent = lockText('Déverrouiller le devis', 'Unlock estimate');
applyLock();
syncProjectsFromDatabase().catch(e => { console.error(e); $('projectStatus').textContent = ( $('lang').value === 'fr' ? 'Connexion aux projets impossible : ' : 'Could not load projects from database: ') + e.message; });
$('backupAll').textContent = backupText('Sauvegarder tous les devis', 'Backup all projects');
$('restoreAll').textContent = backupText('Restaurer une sauvegarde', 'Restore backup');
}
