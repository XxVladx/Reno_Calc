
<?php

// Database configuration
$host = "localhost";
$dbname = "reno_calc";
$username = "root";
$password = ""; // Default XAMPP MySQL password

// Create database connection
try {

    $pdo = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $username,
        $password
    );

    // Enable PDO error reporting
    $pdo->setAttribute(
        PDO::ATTR_ERRMODE,
        PDO::ERRMODE_EXCEPTION
    );

    // Return database results as associative arrays
    $pdo->setAttribute(
        PDO::ATTR_DEFAULT_FETCH_MODE,
        PDO::FETCH_ASSOC
    );

} catch (PDOException $e) {

    // Log technical details privately
    error_log($e->getMessage());

    http_response_code(500);

    die(json_encode([
        "success" => false,
        "message" => "Database connection failed."
    ]));

}
