<?php

declare(strict_types=1);

ini_set('display_errors', '0');
error_reporting(E_ALL);

$vendorAutoload = __DIR__ . '/../vendor/autoload.php';
if (is_file($vendorAutoload)) {
    require_once $vendorAutoload;
} else {
    spl_autoload_register(static function (string $class): void {
        $prefix = 'SkyCast\\';
        if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
            return;
        }
        $relative = substr($class, strlen($prefix));
        $file = __DIR__ . '/../src/' . str_replace('\\', '/', $relative) . '.php';
        if (is_file($file)) {
            require_once $file;
        }
    });
}

use SkyCast\WeatherServiceException;

/**
 * Send a JSON response with the given HTTP status code and exit.
 *
 * @param array<string, mixed> $payload
 */
function sendJsonResponse(array $payload, int $statusCode = 200): void
{
    $json = json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );

    if ($json === false) {
        $statusCode = 500;
        $json = '{"success":false,"error":"Gagal mengkodekan respons JSON server."}';
    }

    if (!headers_sent()) {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    }

    echo $json;
}

/**
 * Execute an API handler with consistent method validation and safe error handling.
 *
 * @param callable(): array<string, mixed> $handler
 */
function runApiHandler(callable $handler): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        sendJsonResponse([
            'success' => false,
            'error' => 'Metode HTTP tidak diizinkan. Gunakan GET.',
        ], 405);
        return;
    }

    try {
        $payload = $handler();
        sendJsonResponse($payload, 200);
    } catch (WeatherServiceException $e) {
        sendJsonResponse([
            'success' => false,
            'error' => $e->getMessage(),
        ], $e->getStatusCode());
    } catch (Throwable $e) {
        sendJsonResponse([
            'success' => false,
            'error' => 'Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.',
        ], 500);
    }
}
