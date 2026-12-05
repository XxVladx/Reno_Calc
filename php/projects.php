<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
$method = requireMethod(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

if ($method === 'GET') {
    $id = positiveId($_GET['id'] ?? null);
    if ($id) {
        $q = $pdo->prepare('SELECT * FROM projects WHERE id=? AND company_id=?');
        $q->execute([$id, $companyId]);
        $project = $q->fetch();
        if (!$project) jsonResponse(['success' => false, 'message' => 'Project not found.'], 404);
        $items = $pdo->prepare('SELECT description, unit, quantity AS qty, unit_price AS price, material_cost AS materialCost, labor_cost AS laborCost FROM project_items WHERE project_id=? ORDER BY sort_order, id');
        $items->execute([$id]);
        $project['items'] = $items->fetchAll();
        $project['project_data'] = $project['project_data'] ? json_decode($project['project_data'], true) : null;
        jsonResponse(['success' => true, 'data' => $project]);
    }
    $q = $pdo->prepare('SELECT id, client_id, project_name, project_number, quote_number, status, estimate_date, start_date, expected_end_date, subtotal, total, currency, updated_at, project_data FROM projects WHERE company_id=? ORDER BY updated_at DESC');
    $q->execute([$companyId]);
    $rows = $q->fetchAll();
    foreach ($rows as &$row) $row['project_data'] = $row['project_data'] ? json_decode($row['project_data'], true) : null;
    unset($row);
    jsonResponse(['success' => true, 'data' => $rows]);
}

$data = requestData();
$payload = isset($data['data']) && is_array($data['data']) ? $data['data'] : $data; // supports current localStorage {updatedAt,data} wrapper
$recordId = isset($data['id']) ? (string)$data['id'] : null;
$projectName = trim((string)($payload['project'] ?? $payload['project_name'] ?? ''));
if ($method !== 'DELETE' && $projectName === '') jsonResponse(['success' => false, 'message' => 'Project name is required.'], 422);

if ($method === 'DELETE') {
    $id = positiveId($_GET['id'] ?? $data['id'] ?? null);
    if (!$id) jsonResponse(['success' => false, 'message' => 'A valid numeric project id is required.'], 400);
    $q = $pdo->prepare('DELETE FROM projects WHERE id=? AND company_id=?'); $q->execute([$id, $companyId]);
    if (!$q->rowCount()) jsonResponse(['success' => false, 'message' => 'Project not found.'], 404);
    jsonResponse(['success' => true, 'message' => 'Project deleted.']);
}

$items = $payload['items'] ?? [];
if (!is_array($items) || count($items) > 1000) jsonResponse(['success' => false, 'message' => 'Project items must be an array with at most 1000 entries.'], 422);
$taxes = is_array($payload['projectTaxes'] ?? null) ? $payload['projectTaxes'] : [];
$settings = is_array($payload['settings'] ?? null) ? $payload['settings'] : [];
$currency = strtoupper((string)($settings['currency'] ?? 'CAD'));
if (!preg_match('/^[A-Z]{3}$/', $currency)) $currency = 'CAD';
$tax1Rate = (float)($taxes['rate1'] ?? 0); $tax2Rate = (float)($taxes['rate2'] ?? 0);
$subtotal = 0.0; $costTotal = 0.0;
foreach ($items as $item) { $qty=(float)($item['qty'] ?? 0); $price=(float)($item['price'] ?? 0); $subtotal += $qty*$price; $costTotal += $qty*((float)($item['materialCost'] ?? 0)+(float)($item['laborCost'] ?? 0)); }
$tax1 = $subtotal * $tax1Rate / 100; $tax2 = ($subtotal + $tax1) * $tax2Rate / 100; $total = $subtotal + $tax1 + $tax2;
$margin = isset($payload['targetMargin']) ? (float)$payload['targetMargin'] : 0;
$status = !empty($payload['finalizedAt']) ? 'approved' : 'draft';
$projectJson = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
if ($projectJson === false) jsonResponse(['success' => false, 'message' => 'Estimate data could not be encoded.'], 422);
$isLocked = !empty($payload['finalizedAt']) ? 1 : 0;
$lockedAt = $isLocked ? date('Y-m-d H:i:s', strtotime((string)$payload['finalizedAt'])) : null;
$clientId = positiveId($payload['client_id'] ?? null);
$quoteNo = trim((string)($payload['quoteNo'] ?? '')) ?: null;
$date = $payload['date'] ?? null;
$notes = trim((string)($payload['notes'] ?? ''));
$paymentSchedule = trim((string)($payload['paymentSchedule'] ?? ''));
$clientContact = trim((string)($payload['clientContact'] ?? ''));

try {
    $pdo->beginTransaction();
    if ($method === 'POST') {
        $q = $pdo->prepare('INSERT INTO projects (company_id, client_id, project_name, quote_number, status, client_contact_snapshot, estimate_date, notes, payment_schedule, currency, tax1_name, tax1_rate, tax2_name, tax2_rate, subtotal, tax1_amount, tax2_amount, total, project_data, is_locked, locked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $q->execute([$companyId,$clientId,$projectName,$quoteNo,$status,$clientContact,$date ?: null,$notes,$paymentSchedule,$currency,$taxes['tax1'] ?? null,$tax1Rate,$taxes['tax2'] ?? null,$tax2Rate,$subtotal,$tax1,$tax2,$total,$projectJson,$isLocked,$lockedAt]);
        $id = (int)$pdo->lastInsertId();
    } else {
        $id = positiveId($_GET['id'] ?? $data['db_id'] ?? null);
        if (!$id) jsonResponse(['success' => false, 'message' => 'For updates, pass the numeric database project id as ?id= or db_id.'], 400);
        $q = $pdo->prepare('UPDATE projects SET client_id=?, project_name=?, quote_number=?, status=?, client_contact_snapshot=?, estimate_date=?, notes=?, payment_schedule=?, currency=?, tax1_name=?, tax1_rate=?, tax2_name=?, tax2_rate=?, subtotal=?, tax1_amount=?, tax2_amount=?, total=?, project_data=?, is_locked=?, locked_at=? WHERE id=? AND company_id=?');
        $q->execute([$clientId,$projectName,$quoteNo,$status,$clientContact,$date ?: null,$notes,$paymentSchedule,$currency,$taxes['tax1'] ?? null,$tax1Rate,$taxes['tax2'] ?? null,$tax2Rate,$subtotal,$tax1,$tax2,$total,$projectJson,$isLocked,$lockedAt,$id,$companyId]);
        if (!$q->rowCount() && !$pdo->query('SELECT 1')->fetchColumn()) { /* no-op: rowCount can be zero for unchanged data */ }
        $check = $pdo->prepare('SELECT id FROM projects WHERE id=? AND company_id=?'); $check->execute([$id,$companyId]);
        if (!$check->fetch()) { $pdo->rollBack(); jsonResponse(['success' => false, 'message' => 'Project not found.'], 404); }
        $pdo->prepare('DELETE FROM project_items WHERE project_id=?')->execute([$id]);
    }
    $insertItem = $pdo->prepare('INSERT INTO project_items (project_id, sort_order, description, unit, quantity, unit_price, material_cost, labor_cost, line_subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    foreach ($items as $index => $item) {
        $qty=(float)($item['qty'] ?? 0); $price=(float)($item['price'] ?? 0); $mat=(float)($item['materialCost'] ?? 0); $labor=(float)($item['laborCost'] ?? 0);
        $insertItem->execute([$id,$index,trim((string)($item['description'] ?? '')),(string)($item['unit'] ?? ''),$qty,$price,$mat,$labor,$qty*$price]);
    }
    $pdo->commit();
    jsonResponse(['success' => true, 'id' => $id, 'quoteNo' => $quoteNo, 'subtotal' => round($subtotal,2), 'estimatedCost' => round($costTotal,2), 'total' => round($total,2), 'message' => 'Project saved.'], $method === 'POST' ? 201 : 200);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('Reno Calc projects API: ' . $e->getMessage());
    jsonResponse(['success' => false, 'message' => 'Could not save project. Check required fields and database schema.'], 500);
}
