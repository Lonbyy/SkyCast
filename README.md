# SkyCast — Weather Intelligence Dashboard

## Persyaratan Sistem

- PHP 8.2+ / 8.3+ (dengan ekstensi `curl` dan `json` aktif)
- Composer
- Koneksi internet untuk mengakses Open-Meteo API

## Cara Instalasi

1. Buka terminal pada direktori root project `SkyCast`.
2. Install dependensi PHP (termasuk PHPUnit 11):

```bash
composer install
```

> Catatan: Jika menggunakan XAMPP di Windows dan `php` belum ada di `PATH`, gunakan `C:\xampp\php\php.exe`.

## Cara Menjalankan Aplikasi

1. Jalankan PHP built-in web server dari direktori root project:

```bash
php -S localhost:8000
```

2. Buka browser dan akses:

```
http://localhost:8000
```

## Menjalankan Pengujian (PHPUnit)

Jalankan test suite dengan perintah:

```bash
vendor/bin/phpunit
```

Atau di Windows PowerShell / CMD:

```bash
php vendor/bin/phpunit
```
## Continuous Integration

SkyCast menggunakan GitHub Actions untuk menjalankan pemeriksaan sintaks PHP dan pengujian PHPUnit secara otomatis pada setiap push dan pull request yang ditujukan ke branch `main`.
Pengujian CI juga dilakukan melalui Pull Request sebelum perubahan digabungkan ke branch main.
