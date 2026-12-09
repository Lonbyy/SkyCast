<?php

declare(strict_types=1);

namespace SkyCast;

use RuntimeException;
use Throwable;

/**
 * Custom exception for WeatherService errors with an associated HTTP status code.
 */
class WeatherServiceException extends RuntimeException
{
    private int $statusCode;

    public function __construct(string $message, int $statusCode = 500, ?Throwable $previous = null)
    {
        parent::__construct($message, $statusCode, $previous);
        $this->statusCode = $statusCode;
    }

    public function getStatusCode(): int
    {
        return $this->statusCode;
    }
}
