<?php
/** Reno Calc API bootstrap. Local XAMPP defaults; use environment variables in production. */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$host = getenv('DB_HOST') ?: '127.0.0.1';
$dbname = getenv('DB_NAME') ?: 'reno_calc';
$username = getenv('DB_USER') ?: 'root';
$password = getenv('DB_PASS') ?: '';

try {
    $pdo = new PDO(
        "mysql:host={$host};dbname={$dbname};charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    error_log('Reno Calc DB connection: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database connection failed. Check php/db.php settings and that MySQL is running.']);
    exit;
}

// Local single-company development default. Change RENO_COMPANY_ID when using seeded company data.
$companyId = (int)(getenv('RENO_COMPANY_ID') ?: 1);

function jsonResponse(array $payload, int $status = 200): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function requestData(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') return [];
    $data = json_decode($raw, true);
    if (!is_array($data)) jsonResponse(['success' => false, 'message' => 'Request body must be valid JSON.'], 400);
    return $data;
}

function requireMethod(array $allowed): string {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if (!in_array($method, $allowed, true)) {
        header('Allow: ' . implode(', ', $allowed));
        jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
    }
    return $method;
}

function positiveId(mixed $value): ?int {
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    return $id === false ? null : $id;
}

function ensureDefaultCompany(PDO $pdo, int $companyId): void {
    $check = $pdo->prepare('SELECT id FROM companies WHERE id = ?');
    $check->execute([$companyId]);
    if (!$check->fetch()) {
        if ($companyId !== 1) jsonResponse(['success' => false, 'message' => 'Configured company does not exist.'], 500);
        $insert = $pdo->prepare('INSERT INTO companies (id, name, email, country, currency, language) VALUES (1, ?, ?, ?, ?, ?)');
        $insert->execute(['Reno Calc Demo Company', 'demo@example.local', 'CA', 'CAD', 'en']);
    }
}

ensureDefaultCompany($pdo, $companyId);
