<?php

declare(strict_types=1);

namespace SkyCast\Tests;

use PHPUnit\Framework\TestCase;
use SkyCast\HttpClientInterface;
use SkyCast\WeatherService;
use SkyCast\WeatherServiceException;

class WeatherServiceTest extends TestCase
{
    private string $rootDir;

    protected function setUp(): void
    {
        $this->rootDir = dirname(__DIR__);
    }

    public function testEssentialProjectFilesExist(): void
    {
        $requiredFiles = [
            'index.php',
            'composer.json',
            'phpunit.xml',
            'api/_bootstrap.php',
            'api/geocoding.php',
            'api/weather.php',
            'src/HttpClientInterface.php',
            'src/CurlHttpClient.php',
            'src/WeatherService.php',
            'src/WeatherServiceException.php',
            'assets/css/styles.css',
            'assets/js/app.js',
        ];

        foreach ($requiredFiles as $relativePath) {
            $fullPath = $this->rootDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
            $this->assertFileExists($fullPath, "File penting tidak ditemukan: {$relativePath}");
        }
    }

    public function testPhpSourceFilesHaveValidSyntax(): void
    {
        $phpFiles = [
            'index.php',
            'api/_bootstrap.php',
            'api/geocoding.php',
            'api/weather.php',
            'src/HttpClientInterface.php',
            'src/CurlHttpClient.php',
            'src/WeatherService.php',
            'src/WeatherServiceException.php',
        ];

        $phpBin = escapeshellarg(PHP_BINARY);

        foreach ($phpFiles as $relativePath) {
            $fullPath = $this->rootDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
            $output = [];
            $exitCode = 0;
            exec($phpBin . ' -l ' . escapeshellarg($fullPath) . ' 2>&1', $output, $exitCode);
            $this->assertSame(
                0,
                $exitCode,
                "Syntax error pada {$relativePath}: " . implode("\n", $output)
            );
        }
    }

    public function testApiServiceBuildsRequestUrlsWithExpectedParameters(): void
    {
        $capturedUrl = null;
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->expects($this->exactly(2))
            ->method('get')
            ->willReturnCallback(function (string $url) use (&$capturedUrl): array {
                $capturedUrl = $url;
                if (str_contains($url, 'geocoding-api.open-meteo.com')) {
                    return [
                        'status' => 200,
                        'body' => json_encode(['results' => []], JSON_THROW_ON_ERROR),
                    ];
                }
                return [
                    'status' => 200,
                    'body' => $this->sampleForecastJson(),
                ];
            });

        $service = new WeatherService($mockClient);

        $service->searchCities('Jakarta', 5);
        $this->assertNotNull($capturedUrl);
        $geoParts = parse_url($capturedUrl);
        $this->assertSame('https', $geoParts['scheme'] ?? null);
        $this->assertSame('geocoding-api.open-meteo.com', $geoParts['host'] ?? null);
        $this->assertSame('/v1/search', $geoParts['path'] ?? null);
        parse_str($geoParts['query'] ?? '', $geoQuery);
        $this->assertSame('Jakarta', $geoQuery['name'] ?? null);
        $this->assertSame('5', $geoQuery['count'] ?? null);
        $this->assertSame('json', $geoQuery['format'] ?? null);

        $service->getForecast(-6.2088, 106.8456, 'Asia/Jakarta');
        $forecastParts = parse_url($capturedUrl);
        $this->assertSame('https', $forecastParts['scheme'] ?? null);
        $this->assertSame('api.open-meteo.com', $forecastParts['host'] ?? null);
        $this->assertSame('/v1/forecast', $forecastParts['path'] ?? null);
        parse_str($forecastParts['query'] ?? '', $forecastQuery);
        $this->assertSame('-6.2088', $forecastQuery['latitude'] ?? null);
        $this->assertSame('106.8456', $forecastQuery['longitude'] ?? null);
        $this->assertSame('7', $forecastQuery['forecast_days'] ?? null);
        $this->assertSame('Asia/Jakarta', $forecastQuery['timezone'] ?? null);
        $this->assertStringContainsString('temperature_2m', (string) ($forecastQuery['current'] ?? ''));
        $this->assertStringContainsString('uv_index', (string) ($forecastQuery['hourly'] ?? ''));
        $this->assertStringContainsString('sunrise', (string) ($forecastQuery['daily'] ?? ''));
    }

    public function testValidGeocodingAndForecastJsonResponsesAreParsedCorrectly(): void
    {
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->method('get')
            ->willReturnCallback(function (string $url): array {
                if (str_contains($url, 'geocoding-api.open-meteo.com')) {
                    return [
                        'status' => 200,
                        'body' => json_encode([
                            'results' => [
                                [
                                    'id' => 1642911,
                                    'name' => 'Jakarta',
                                    'latitude' => -6.21462,
                                    'longitude' => 106.84513,
                                    'country' => 'Indonesia',
                                    'country_code' => 'ID',
                                    'admin1' => 'Jakarta',
                                    'timezone' => 'Asia/Jakarta',
                                ],
                                [
                                    'id' => 1642912,
                                    'name' => 'Jakarta Selatan',
                                    'latitude' => -6.2615,
                                    'longitude' => 106.8106,
                                    'country' => 'Indonesia',
                                    'country_code' => 'ID',
                                    'admin1' => 'Jakarta',
                                    'timezone' => 'Asia/Jakarta',
                                ],
                            ],
                        ], JSON_THROW_ON_ERROR),
                    ];
                }

                return [
                    'status' => 200,
                    'body' => $this->sampleForecastJson(),
                ];
            });

        $service = new WeatherService($mockClient);

        $cities = $service->searchCities('Jakarta');
        $this->assertCount(2, $cities);
        $this->assertSame('Jakarta', $cities[0]['name']);
        $this->assertSame('Indonesia', $cities[0]['country']);
        $this->assertSame('Jakarta', $cities[0]['admin1']);
        $this->assertSame(-6.21462, $cities[0]['latitude']);

        $forecast = $service->getForecast(-6.21462, 106.84513, 'Asia/Jakarta');
        $this->assertSame(30.2, $forecast['current']['temperature_2m']);
        $this->assertSame(72, $forecast['current']['relative_humidity_2m']);
        $this->assertCount(2, $forecast['hourly']['temperature_2m']);
        $this->assertCount(2, $forecast['daily']['time']);
    }

    public function testHttpErrorStatusThrowsWeatherServiceException(): void
    {
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->method('get')->willReturn([
            'status' => 503,
            'body' => 'Service Unavailable',
        ]);

        $service = new WeatherService($mockClient);

        $this->expectException(WeatherServiceException::class);
        $this->expectExceptionCode(502);
        $service->getForecast(-6.2, 106.8);
    }

    public function testMalformedJsonResponseThrowsWeatherServiceException(): void
    {
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->method('get')->willReturn([
            'status' => 200,
            'body' => '{invalid-json',
        ]);

        $service = new WeatherService($mockClient);

        $this->expectException(WeatherServiceException::class);
        $service->searchCities('Bandung');
    }

    public function testIncompleteForecastPayloadThrowsWeatherServiceException(): void
    {
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->method('get')->willReturn([
            'status' => 200,
            'body' => json_encode(['latitude' => -6.2, 'longitude' => 106.8], JSON_THROW_ON_ERROR),
        ]);

        $service = new WeatherService($mockClient);

        $this->expectException(WeatherServiceException::class);
        $service->getForecast(-6.2, 106.8);
    }

    public function testEmptySearchQueryThrowsValidationException(): void
    {
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->expects($this->never())->method('get');

        $service = new WeatherService($mockClient);

        $this->expectException(WeatherServiceException::class);
        $this->expectExceptionCode(400);
        $service->searchCities('   ');
    }

    public function testInvalidCoordinatesThrowValidationException(): void
    {
        $mockClient = $this->createMock(HttpClientInterface::class);
        $mockClient->expects($this->never())->method('get');

        $service = new WeatherService($mockClient);

        $this->expectException(WeatherServiceException::class);
        $this->expectExceptionCode(400);
        $service->getForecast(95.0, 106.8);
    }

    private function sampleForecastJson(): string
    {
        return json_encode([
            'latitude' => -6.2,
            'longitude' => 106.8,
            'timezone' => 'Asia/Jakarta',
            'timezone_abbreviation' => 'WIB',
            'current' => [
                'time' => '2026-12-09T12:00',
                'temperature_2m' => 30.2,
                'relative_humidity_2m' => 72,
                'apparent_temperature' => 34.1,
                'precipitation' => 0.0,
                'weather_code' => 2,
                'wind_speed_10m' => 11.5,
                'wind_direction_10m' => 240,
            ],
            'hourly' => [
                'time' => ['2026-12-09T12:00', '2026-12-09T13:00'],
                'temperature_2m' => [30.2, 31.0],
                'precipitation_probability' => [15, 25],
                'weather_code' => [2, 3],
                'relative_humidity_2m' => [72, 70],
                'wind_speed_10m' => [11.5, 12.2],
                'uv_index' => [7.4, 8.1],
            ],
            'daily' => [
                'time' => ['2026-12-09', '2026-12-10'],
                'weather_code' => [2, 61],
                'temperature_2m_max' => [32.0, 30.5],
                'temperature_2m_min' => [24.5, 24.0],
                'precipitation_probability_max' => [30, 80],
                'sunrise' => ['2026-12-09T05:31', '2026-12-10T05:31'],
                'sunset' => ['2026-12-09T18:02', '2026-12-10T18:02'],
                'uv_index_max' => [9.2, 7.5],
            ],
        ], JSON_THROW_ON_ERROR);
    }
}
