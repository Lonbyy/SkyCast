<?php

declare(strict_types=1);

namespace SkyCast;

/**
 * HTTP client abstraction to allow deterministic testing via mocks or stubs.
 */
interface HttpClientInterface
{
    /**
     * Perform an HTTP GET request.
     *
     * @param string $url     Target URL.
     * @param int    $timeout Timeout in seconds.
     *
     * @return array{status: int, body: string}
     *
     * @throws WeatherServiceException When the request fails or times out.
     */
    public function get(string $url, int $timeout = 10): array;
}
