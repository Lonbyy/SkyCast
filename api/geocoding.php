<?php

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

use SkyCast\WeatherService;
use SkyCast\WeatherServiceException;

runApiHandler(static function (): array {
    $query = isset($_GET['q']) ? (string) $_GET['q'] : '';
    $countParam = $_GET['count'] ?? 8;

    if (!is_numeric($countParam)) {
        throw new WeatherServiceException('Parameter count harus berupa angka.', 400);
    }

    $count = (int) $countParam;
    $service = new WeatherService();
    $results = $service->searchCities($query, $count);

    return [
        'success' => true,
        'query' => trim($query),
        'count' => count($results),
        'results' => $results,
    ];
});
