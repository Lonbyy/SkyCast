<?php

declare(strict_types=1);

namespace SkyCast;

/**
 * Service layer for interacting with Open-Meteo Geocoding and Forecast APIs.
 */
class WeatherService
{
    public const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
    public const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

    public const CURRENT_FIELDS = [
        'temperature_2m',
        'relative_humidity_2m',
        'apparent_temperature',
        'precipitation',
        'weather_code',
        'wind_speed_10m',
        'wind_direction_10m',
    ];

    public const HOURLY_FIELDS = [
        'temperature_2m',
        'precipitation_probability',
        'weather_code',
        'relative_humidity_2m',
        'wind_speed_10m',
        'uv_index',
    ];

    public const DAILY_FIELDS = [
        'weather_code',
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_probability_max',
        'sunrise',
        'sunset',
        'uv_index_max',
    ];

    private HttpClientInterface $httpClient;
    private int $timeoutSeconds;

    public function __construct(?HttpClientInterface $httpClient = null, int $timeoutSeconds = 10)
    {
        $this->httpClient = $httpClient ?? new CurlHttpClient();
        $this->timeoutSeconds = max(1, $timeoutSeconds);
    }

    /**
     * Build the Open-Meteo Geocoding API URL.
     */
    public function buildGeocodingUrl(string $query, int $count = 8): string
    {
        $params = [
            'name' => $query,
            'count' => max(1, min(20, $count)),
            'language' => 'en',
            'format' => 'json',
        ];

        return self::GEOCODING_ENDPOINT . '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    /**
     * Build the Open-Meteo Forecast API URL.
     */
    public function buildForecastUrl(float $latitude, float $longitude, string $timezone = 'auto'): string
    {
        $params = [
            'latitude' => $latitude,
            'longitude' => $longitude,
            'current' => implode(',', self::CURRENT_FIELDS),
            'hourly' => implode(',', self::HOURLY_FIELDS),
            'daily' => implode(',', self::DAILY_FIELDS),
            'timezone' => $timezone,
            'forecast_days' => 7,
        ];

        return self::FORECAST_ENDPOINT . '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    /**
     * Search for cities using the Open-Meteo Geocoding API.
     *
     * @return array<int, array{
     *     id: int|null,
     *     name: string,
     *     latitude: float,
     *     longitude: float,
     *     country: string,
     *     country_code: string|null,
     *     admin1: string|null,
     *     timezone: string
     * }>
     *
     * @throws WeatherServiceException
     */
    public function searchCities(string $query, int $count = 8): array
    {
        $trimmed = trim($query);
        if ($trimmed === '') {
            throw new WeatherServiceException('Kata kunci pencarian kota tidak boleh kosong.', 400);
        }

        if (mb_strlen($trimmed) > 100) {
            throw new WeatherServiceException('Kata kunci pencarian terlalu panjang (maksimal 100 karakter).', 400);
        }

        $url = $this->buildGeocodingUrl($trimmed, $count);
        $data = $this->fetchJson($url, 'geocoding');

        if (!isset($data['results']) || !is_array($data['results'])) {
            return [];
        }

        $cities = [];
        foreach ($data['results'] as $item) {
            if (
                !is_array($item)
                || !isset($item['name'], $item['latitude'], $item['longitude'])
                || !is_numeric($item['latitude'])
                || !is_numeric($item['longitude'])
            ) {
                continue;
            }

            $cities[] = [
                'id' => isset($item['id']) && is_numeric($item['id']) ? (int) $item['id'] : null,
                'name' => (string) $item['name'],
                'latitude' => (float) $item['latitude'],
                'longitude' => (float) $item['longitude'],
                'country' => isset($item['country']) ? (string) $item['country'] : '',
                'country_code' => isset($item['country_code']) ? (string) $item['country_code'] : null,
                'admin1' => isset($item['admin1']) && $item['admin1'] !== '' ? (string) $item['admin1'] : null,
                'timezone' => isset($item['timezone']) && $item['timezone'] !== '' ? (string) $item['timezone'] : 'auto',
            ];
        }

        return $cities;
    }

    /**
     * Fetch current, hourly, and 7-day daily weather forecast for given coordinates.
     *
     * @return array<string, mixed>
     *
     * @throws WeatherServiceException
     */
    public function getForecast(float $latitude, float $longitude, string $timezone = 'auto'): array
    {
        if (!is_finite($latitude) || $latitude < -90.0 || $latitude > 90.0) {
            throw new WeatherServiceException('Koordinat latitude tidak valid (harus di antara -90 dan 90).', 400);
        }

        if (!is_finite($longitude) || $longitude < -180.0 || $longitude > 180.0) {
            throw new WeatherServiceException('Koordinat longitude tidak valid (harus di antara -180 dan 180).', 400);
        }

        $safeTimezone = $this->sanitizeTimezone($timezone);
        $url = $this->buildForecastUrl($latitude, $longitude, $safeTimezone);
        $data = $this->fetchJson($url, 'forecast');

        $this->validateForecastStructure($data);

        return $data;
    }

    /**
     * Sanitize requested timezone string; falls back to 'auto' if invalid.
     */
    private function sanitizeTimezone(string $timezone): string
    {
        $trimmed = trim($timezone);
        if ($trimmed === '' || strtolower($trimmed) === 'auto') {
            return 'auto';
        }

        if (in_array($trimmed, timezone_identifiers_list(), true)) {
            return $trimmed;
        }

        return 'auto';
    }

    /**
     * Execute HTTP GET and decode JSON response with strict validation.
     *
     * @return array<string, mixed>
     *
     * @throws WeatherServiceException
     */
    private function fetchJson(string $url, string $context): array
    {
        $response = $this->httpClient->get($url, $this->timeoutSeconds);
        $status = $response['status'];
        $body = $response['body'];

        if ($status !== 200) {
            throw new WeatherServiceException(
                sprintf('Layanan %s Open-Meteo mengembalikan status HTTP %d.', $context, $status),
                502
            );
        }

        if (trim($body) === '') {
            throw new WeatherServiceException(
                sprintf('Respons kosong dari layanan %s Open-Meteo.', $context),
                502
            );
        }

        $decoded = json_decode($body, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
            throw new WeatherServiceException(
                sprintf('Format JSON dari layanan %s tidak valid.', $context),
                502
            );
        }

        if (isset($decoded['error']) && $decoded['error'] === true) {
            $reason = isset($decoded['reason']) ? (string) $decoded['reason'] : 'Permintaan ditolak oleh API.';
            throw new WeatherServiceException('Open-Meteo error: ' . $reason, 502);
        }

        return $decoded;
    }

    /**
     * Ensure required Open-Meteo forecast fields exist in the decoded payload.
     *
     * @param array<string, mixed> $data
     *
     * @throws WeatherServiceException
     */
    private function validateForecastStructure(array $data): void
    {
        if (
            !isset($data['current'], $data['hourly'], $data['daily'])
            || !is_array($data['current'])
            || !is_array($data['hourly'])
            || !is_array($data['daily'])
        ) {
            throw new WeatherServiceException(
                'Struktur data cuaca dari Open-Meteo tidak lengkap (current/hourly/daily tidak ditemukan).',
                502
            );
        }

        if (!array_key_exists('temperature_2m', $data['current']) || !array_key_exists('weather_code', $data['current'])) {
            throw new WeatherServiceException(
                'Data cuaca saat ini (current) tidak memiliki field yang diperlukan.',
                502
            );
        }

        if (
            !isset($data['hourly']['time'], $data['hourly']['temperature_2m'])
            || !is_array($data['hourly']['time'])
            || !is_array($data['hourly']['temperature_2m'])
        ) {
            throw new WeatherServiceException(
                'Data prakiraan per jam (hourly) tidak memiliki field yang diperlukan.',
                502
            );
        }

        if (
            !isset($data['daily']['time'], $data['daily']['temperature_2m_max'], $data['daily']['temperature_2m_min'])
            || !is_array($data['daily']['time'])
            || !is_array($data['daily']['temperature_2m_max'])
            || !is_array($data['daily']['temperature_2m_min'])
        ) {
            throw new WeatherServiceException(
                'Data prakiraan harian (daily) tidak memiliki field yang diperlukan.',
                502
            );
        }
    }
}
