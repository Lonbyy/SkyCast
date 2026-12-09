<?php

declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

use SkyCast\WeatherService;
use SkyCast\WeatherServiceException;

runApiHandler(static function (): array {
    $latRaw = $_GET['lat'] ?? null;
    $lonRaw = $_GET['lon'] ?? null;
    $timezone = isset($_GET['tz']) ? (string) $_GET['tz'] : 'auto';

    if ($latRaw === null || $lonRaw === null || $latRaw === '' || $lonRaw === '') {
        throw new WeatherServiceException('Parameter koordinat lat dan lon wajib diisi.', 400);
    }

    if (!is_numeric($latRaw) || !is_numeric($lonRaw)) {
        throw new WeatherServiceException('Parameter koordinat lat dan lon harus berupa angka yang valid.', 400);
    }

    $latitude = (float) $latRaw;
    $longitude = (float) $lonRaw;

    $service = new WeatherService();
    $forecast = $service->getForecast($latitude, $longitude, $timezone);

    return [
        'success' => true,
        'data' => $forecast,
    ];
});
