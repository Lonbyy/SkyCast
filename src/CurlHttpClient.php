<?php

declare(strict_types=1);

namespace SkyCast;

/**
 * cURL-based HTTP client implementation.
 */
class CurlHttpClient implements HttpClientInterface
{
    /**
     * @inheritDoc
     */
    public function get(string $url, int $timeout = 10): array
    {
        if (!function_exists('curl_init')) {
            throw new WeatherServiceException('Ekstensi PHP cURL tidak tersedia di server.', 500);
        }

        $ch = curl_init();
        if ($ch === false) {
            throw new WeatherServiceException('Gagal menginisialisasi koneksi HTTP.', 500);
        }

        $timeout = max(1, $timeout);
        $connectTimeout = min(5, $timeout);

        curl_setopt_array($ch, [
            CURLOPT_URL => $url,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_ENCODING => '',
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => $connectTimeout,
            CURLOPT_HTTPHEADER => [
                'Accept: application/json',
                'User-Agent: SkyCast-WeatherDashboard/1.0',
            ],
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);

        $body = curl_exec($ch);
        $errno = curl_errno($ch);
        $errorMsg = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($body === false || $errno !== 0) {
            if ($errno === CURLE_OPERATION_TIMEDOUT) {
                throw new WeatherServiceException(
                    'Permintaan ke layanan cuaca melebihi batas waktu (timeout). Silakan coba lagi.',
                    504
                );
            }

            if (in_array($errno, [CURLE_SSL_CACERT, CURLE_SSL_CACERT_BADFILE, CURLE_PEER_FAILED_VERIFICATION, CURLE_SSL_CONNECT_ERROR], true)) {
                throw new WeatherServiceException(
                    'Gagal memverifikasi sertifikat SSL ke Open-Meteo (periksa konfigurasi curl.cainfo / openssl.cafile di PHP).',
                    502
                );
            }

            if ($errno === CURLE_COULDNT_RESOLVE_HOST) {
                throw new WeatherServiceException(
                    'Gagal menyelesaikan alamat host Open-Meteo (DNS). Periksa koneksi internet Anda.',
                    502
                );
            }

            $detail = $errorMsg !== '' ? " ({$errorMsg})" : '';
            throw new WeatherServiceException(
                'Tidak dapat terhubung ke layanan Open-Meteo' . $detail . '. Periksa koneksi internet Anda.',
                502
            );
        }

        return [
            'status' => $status,
            'body' => (string) $body,
        ];
    }
}
