<?php
// AgroSadhan - Read-only CLI Audit for Privileged PHP Portal Accounts
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    echo "This audit script can only be run from the command line.\n";
    exit(1);
}

require_once __DIR__ . '/../config/db.php';

$db = getDB();
$stmt = $db->query("
    SELECT id, email, role, created_at, municipality_code
    FROM users
    WHERE UPPER(role) IN ('ADMIN', 'OFFICER', 'MUNICIPALITY')
    ORDER BY id ASC
");
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo "AgroSadhan PHP Privileged Users (" . count($rows) . "):\n";
foreach ($rows as $row) {
    echo sprintf(
        "id=%s | email=%s | role=%s | created_at=%s | municipality_code=%s\n",
        $row['id'],
        $row['email'],
        $row['role'],
        $row['created_at'],
        $row['municipality_code'] ?? 'NULL'
    );
}
