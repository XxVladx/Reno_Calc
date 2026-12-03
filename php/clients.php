<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
$method = requireMethod(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

if ($method === 'GET') {
    $id = positiveId($_GET['id'] ?? null);
    if ($id) {
        $q = $pdo->prepare('SELECT id, client_type, name, email, phone, billing_address, city, region, postal_code, country, notes, created_at, updated_at FROM clients WHERE id = ? AND company_id = ?');
        $q->execute([$id, $companyId]);
        $client = $q->fetch();
        if (!$client) jsonResponse(['success' => false, 'message' => 'Client not found.'], 404);
        jsonResponse(['success' => true, 'data' => $client]);
    }
    $q = $pdo->prepare('SELECT id, client_type, name, email, phone, billing_address, city, region, postal_code, country, notes, created_at, updated_at FROM clients WHERE company_id = ? ORDER BY name');
    $q->execute([$companyId]);
    jsonResponse(['success' => true, 'data' => $q->fetchAll()]);
}

$data = requestData();
if ($method === 'POST') {
    $name = trim((string)($data['name'] ?? ''));
    if ($name === '') jsonResponse(['success' => false, 'message' => 'Client name is required.'], 422);
    $q = $pdo->prepare('INSERT INTO clients (company_id, client_type, name, email, phone, billing_address, city, region, postal_code, country, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    $q->execute([$companyId, in_array(($data['client_type'] ?? 'individual'), ['individual','business'], true) ? $data['client_type'] : 'individual', $name, $data['email'] ?? null, $data['phone'] ?? null, $data['billing_address'] ?? null, $data['city'] ?? null, $data['region'] ?? null, $data['postal_code'] ?? null, $data['country'] ?? 'CA', $data['notes'] ?? null]);
    jsonResponse(['success' => true, 'id' => (int)$pdo->lastInsertId(), 'message' => 'Client created.'], 201);
}

$id = positiveId($_GET['id'] ?? $data['id'] ?? null);
if (!$id) jsonResponse(['success' => false, 'message' => 'A valid client id is required.'], 400);
if ($method === 'DELETE') {
    $q = $pdo->prepare('DELETE FROM clients WHERE id = ? AND company_id = ?');
    $q->execute([$id, $companyId]);
    if (!$q->rowCount()) jsonResponse(['success' => false, 'message' => 'Client not found.'], 404);
    jsonResponse(['success' => true, 'message' => 'Client deleted.']);
}
$name = trim((string)($data['name'] ?? ''));
if ($name === '') jsonResponse(['success' => false, 'message' => 'Client name is required.'], 422);
$q = $pdo->prepare('UPDATE clients SET client_type=?, name=?, email=?, phone=?, billing_address=?, city=?, region=?, postal_code=?, country=?, notes=? WHERE id=? AND company_id=?');
$q->execute([in_array(($data['client_type'] ?? 'individual'), ['individual','business'], true) ? $data['client_type'] : 'individual', $name, $data['email'] ?? null, $data['phone'] ?? null, $data['billing_address'] ?? null, $data['city'] ?? null, $data['region'] ?? null, $data['postal_code'] ?? null, $data['country'] ?? 'CA', $data['notes'] ?? null, $id, $companyId]);
jsonResponse(['success' => true, 'message' => 'Client updated.']);
