<?php
// AgroSadhan - CLI Upload Directory Migration Script

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('AgroSadhan upload migration script can only be run from the command line.' . PHP_EOL);
}

if (!defined('BASE_URL') && getenv('BASE_URL') === false) {
    define('BASE_URL', '');
}

require_once __DIR__ . '/../config/db.php';

$rootDir = realpath(__DIR__ . '/..');
$uploadsDir = $rootDir . '/uploads';
$productsDir = $uploadsDir . '/products';
$privateDir = $rootDir . '/uploads_private';

if (!is_dir($uploadsDir)) {
    exit("Uploads directory not found: $uploadsDir" . PHP_EOL);
}

if (!is_dir($productsDir)) {
    mkdir($productsDir, 0755, true);
}

if (!is_dir($privateDir)) {
    mkdir($privateDir, 0755, true);
}

$db = getDB();
$entries = scandir($uploadsDir);
if ($entries === false) {
    exit("Failed to scan uploads directory: $uploadsDir" . PHP_EOL);
}

$movedProducts = [];
$movedPrivateCount = 0;
$movedProductCount = 0;

foreach ($entries as $entry) {
    if ($entry === '.' || $entry === '..' || $entry === '.htaccess' || $entry === 'products') {
        continue;
    }

    $srcPath = $uploadsDir . '/' . $entry;
    if (!is_file($srcPath)) {
        continue;
    }

    if (str_starts_with($entry, 'prod_')) {
        $destPath = $productsDir . '/' . $entry;
        if (rename($srcPath, $destPath)) {
            echo "Moved: uploads/$entry -> uploads/products/$entry" . PHP_EOL;
            $movedProducts[] = $entry;
            $movedProductCount++;
        } else {
            echo "Failed to move: uploads/$entry" . PHP_EOL;
        }
    } elseif (
        str_starts_with($entry, 'cit_') ||
        str_starts_with($entry, 'land_') ||
        str_starts_with($entry, 'vdoc_') ||
        str_starts_with($entry, 'sample_')
    ) {
        $destPath = $privateDir . '/' . $entry;
        if (rename($srcPath, $destPath)) {
            echo "Moved: uploads/$entry -> uploads_private/$entry" . PHP_EOL;
            $movedPrivateCount++;
        } else {
            echo "Failed to move: uploads/$entry" . PHP_EOL;
        }
    } else {
        echo "Skipped: uploads/$entry (unrecognized prefix)" . PHP_EOL;
    }
}

$updatedDbRows = 0;
if (!empty($movedProducts)) {
    $findStmt = $db->prepare("SELECT id, image_url FROM products WHERE image_url LIKE ?");
    $updateStmt = $db->prepare("UPDATE products SET image_url = ? WHERE id = ?");

    foreach ($movedProducts as $prodFile) {
        $findStmt->execute(['%' . $prodFile]);
        $rows = $findStmt->fetchAll();

        foreach ($rows as $row) {
            $oldUrl = (string)$row['image_url'];
            if (str_contains($oldUrl, '/uploads/products/' . $prodFile)) {
                continue;
            }

            if (str_contains($oldUrl, '/uploads/' . $prodFile)) {
                $newUrl = str_replace('/uploads/' . $prodFile, '/uploads/products/' . $prodFile, $oldUrl);
            } else {
                $newUrl = BASE_URL . '/uploads/products/' . $prodFile;
            }

            $updateStmt->execute([$newUrl, $row['id']]);
            $updatedDbRows++;
            echo "Updated product #{$row['id']} image_url: $oldUrl -> $newUrl" . PHP_EOL;
        }
    }
}

echo "Migration complete. Private documents moved: $movedPrivateCount, Product images moved: $movedProductCount, Product rows updated: $updatedDbRows" . PHP_EOL;
