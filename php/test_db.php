<?php

require_once __DIR__ . '/db.php';

echo "<pre>";

echo "PDO connection: ";
var_dump(isset($pdo));

echo "Company ID: ";
var_dump(isset($companyId));

echo "requireMethod: ";
var_dump(function_exists('requireMethod'));

echo "positiveId: ";
var_dump(function_exists('positiveId'));

echo "jsonResponse: ";
var_dump(function_exists('jsonResponse'));

echo "requestData: ";
var_dump(function_exists('requestData'));

echo "</pre>";