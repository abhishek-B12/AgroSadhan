<?php
// AgroSadhan - CLI Quota Model Migration Script

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('AgroSadhan quota migration script can only be run from the command line.' . PHP_EOL);
}

$rootDir = realpath(__DIR__ . '/..');
$logsDir = $rootDir . '/logs';
$doneFile = $logsDir . '/quota_migration.done';

if (file_exists($doneFile)) {
    echo "Refused: Quota migration has already been completed ({$doneFile} exists)." . PHP_EOL;
    exit(1);
}

if (!defined('BASE_URL') && getenv('BASE_URL') === false) {
    define('BASE_URL', '');
}

require_once __DIR__ . '/../config/db.php';

$db = getDB();

try {
    $db->beginTransaction();

    $pendingStmt = $db->query("
        SELECT id, scheme_id, requested_units
        FROM subsidy_applications
        WHERE status = 'pending' AND scheme_id IS NOT NULL
        ORDER BY id ASC
    ");
    $pendingApps = $pendingStmt->fetchAll();

    $lockSchemeStmt = $db->prepare("
        SELECT id, title, remaining_quota
        FROM schemes
        WHERE id = ?
        FOR UPDATE
    ");

    $updateSchemeStmt = $db->prepare("
        UPDATE schemes
        SET remaining_quota = GREATEST(0, remaining_quota - ?)
        WHERE id = ?
    ");

    $processedCount = 0;

    foreach ($pendingApps as $app) {
        $appId = (int)$app['id'];
        $schemeId = (int)$app['scheme_id'];
        $units = max(1, (int)$app['requested_units']);

        $lockSchemeStmt->execute([$schemeId]);
        $schemeRow = $lockSchemeStmt->fetch();
        if (!$schemeRow) {
            continue;
        }

        $beforeQuota = (int)$schemeRow['remaining_quota'];
        $afterQuota = max(0, $beforeQuota - $units);

        $updateSchemeStmt->execute([$units, $schemeId]);

        echo "Application #{$appId} -> Scheme #{$schemeId} ({$schemeRow['title']}): remaining_quota {$beforeQuota} -> {$afterQuota} (subtracted {$units}, floor 0)" . PHP_EOL;
        $processedCount++;
    }

    $db->commit();

    if (!is_dir($logsDir)) {
        mkdir($logsDir, 0755, true);
    }

    $markerContent = "AgroSadhan quota model migration completed at " . date('c') . PHP_EOL
        . "Pending applications processed: {$processedCount}" . PHP_EOL;

    if (file_put_contents($doneFile, $markerContent) === false) {
        fwrite(STDERR, "Warning: Migration updated database, but failed to write {$doneFile}." . PHP_EOL);
        exit(1);
    }

    echo "AgroSadhan quota migration complete. Processed {$processedCount} pending application(s). Marker written to logs/quota_migration.done." . PHP_EOL;
} catch (Exception $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, "Quota migration failed: " . $e->getMessage() . PHP_EOL);
    exit(1);
}
