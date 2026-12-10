<?php

declare(strict_types=1);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="SkyCast — Weather Intelligence Dashboard modern dengan data cuaca dan kualitas udara real-time dari Open-Meteo API.">
    <title>SkyCast — Weather Intelligence Dashboard</title>

    <!-- Prevent theme flash (FOUC) before CSS loads -->
    <script>
        (function () {
            try {
                var saved = localStorage.getItem('skycast-theme');
                var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                var theme = (saved === 'light' || saved === 'dark') ? saved : (prefersDark ? 'dark' : 'light');
                document.documentElement.setAttribute('data-theme', theme);
            } catch (e) {
                document.documentElement.setAttribute('data-theme', 'light');
            }
        })();
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/css/styles.css">
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js" defer></script>
    <script src="assets/js/app.js" defer></script>
</head>
<body>
    <header class="navbar" role="banner">
        <div class="container navbar-inner">
            <a href="./" class="brand" aria-label="SkyCast Beranda">
                <span class="brand-icon" aria-hidden="true">
                    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="14" cy="13" r="6" fill="currentColor" opacity="0.9"/>
                        <path d="M10 24h12a5 5 0 0 0 1-9.9A7 7 0 0 0 9.4 12.6 4.5 4.5 0 0 0 10 24Z" fill="currentColor" opacity="0.35"/>
                        <path d="M10 24h12a5 5 0 0 0 1-9.9A7 7 0 0 0 9.4 12.6 4.5 4.5 0 0 0 10 24Z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
                    </svg>
                </span>
                <span class="brand-text">
                    <span class="brand-name">SkyCast</span>
                    <span class="brand-tag">Weather Intelligence</span>
                </span>
            </a>

            <div class="search-wrapper" role="search">
                <form id="city-search-form" class="search-form" autocomplete="off" novalidate>
                    <label for="city-search-input" class="sr-only">Cari kota</label>
                    <span class="search-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="7"/>
                            <path d="m20 20-3.5-3.5" stroke-linecap="round"/>
                        </svg>
                    </span>
                    <input
                        type="search"
                        id="city-search-input"
                        class="search-input"
                        placeholder="Cari kota (mis. Jakarta, Tokyo, London)..."
                        aria-label="Cari nama kota"
                        aria-autocomplete="list"
                        aria-controls="city-search-results"
                        aria-expanded="false"
                    >
                    <button type="submit" class="search-submit-btn" aria-label="Cari kota">
                        Cari
                    </button>
                </form>

                <div
                    id="city-search-results"
                    class="search-dropdown"
                    role="listbox"
                    aria-label="Hasil pencarian kota"
                    hidden
                ></div>
            </div>

            <div class="navbar-actions">
                <div class="unit-toggle" role="group" aria-label="Pilih satuan suhu">
                    <button
                        type="button"
                        id="unit-celsius-btn"
                        class="unit-toggle-btn is-active"
                        data-unit="celsius"
                        aria-pressed="true"
                        title="Tampilkan suhu dalam Celsius (°C)"
                    >
                        °C
                    </button>
                    <button
                        type="button"
                        id="unit-fahrenheit-btn"
                        class="unit-toggle-btn"
                        data-unit="fahrenheit"
                        aria-pressed="false"
                        title="Tampilkan suhu dalam Fahrenheit (°F)"
                    >
                        °F
                    </button>
                </div>

                <button
                    type="button"
                    id="theme-toggle-btn"
                    class="theme-toggle"
                    aria-label="Ganti tema tampilan"
                    aria-pressed="false"
                    title="Ganti Light / Dark Mode"
                >
                    <span class="theme-icon theme-icon-sun" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="4"/>
                            <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" stroke-linecap="round"/>
                        </svg>
                    </span>
                    <span class="theme-icon theme-icon-moon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </span>
                    <span class="theme-label" id="theme-toggle-label">Mode</span>
                </button>
            </div>
        </div>
    </header>

    <main class="container main-content" id="main-content">
        <!-- Global Status / Error Banner -->
        <div id="global-alert" class="alert-banner" role="alert" hidden>
            <div class="alert-content">
                <span class="alert-icon" aria-hidden="true">!</span>
                <span id="global-alert-message"></span>
            </div>
            <button type="button" id="global-alert-retry" class="btn btn-sm btn-ghost">Coba Lagi</button>
        </div>

        <!-- Loading Skeleton / State -->
        <div id="dashboard-loading" class="loading-overlay" aria-live="polite" hidden>
            <div class="spinner" aria-hidden="true"></div>
            <p>Memuat data intelijen cuaca terbaru...</p>
        </div>

        <!-- Empty State (if no city loaded) -->
        <section id="dashboard-empty" class="card empty-state-card" hidden>
            <h2>Pilih Kota untuk Memulai</h2>
            <p>Gunakan kolom pencarian di atas untuk mencari kota di seluruh dunia dan melihat prakiraan cuaca lengkap.</p>
        </section>

        <!-- Saved Collections: Favorite Cities & Search History -->
        <div class="saved-cities-row">
            <!-- Favorite Cities -->
            <section class="card favorites-section" aria-labelledby="favorites-heading">
                <div class="favorites-header">
                    <div class="favorites-title-group">
                        <span class="favorites-heading-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12 2.75l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.31l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93L12 2.75z"/>
                            </svg>
                        </span>
                        <div>
                            <h2 id="favorites-heading" class="section-title">Kota Favorit</h2>
                            <p class="section-subtitle">Akses cepat cuaca kota tersimpan</p>
                        </div>
                    </div>
                    <span id="favorites-count-badge" class="favorites-count-badge">0 tersimpan</span>
                </div>

                <div id="favorites-feedback" class="favorites-feedback" role="status" aria-live="polite" hidden></div>

                <div id="favorites-list" class="favorites-list" role="list" aria-label="Daftar kota favorit"></div>
            </section>

            <!-- Search History (Max 5 Recent Cities) -->
            <section class="card history-section" aria-labelledby="history-heading">
                <div class="history-header">
                    <div class="history-title-group">
                        <span class="history-heading-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="9"/>
                                <path d="M12 7v5l3 2" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        </span>
                        <div>
                            <h2 id="history-heading" class="section-title">Riwayat Pencarian</h2>
                            <p class="section-subtitle">5 pencarian kota terakhir Anda</p>
                        </div>
                    </div>
                    <div class="history-header-actions">
                        <span id="history-count-badge" class="favorites-count-badge">0 / 5</span>
                        <button
                            type="button"
                            id="clear-history-btn"
                            class="btn btn-sm btn-danger-soft"
                            aria-label="Hapus semua riwayat pencarian"
                            hidden
                        >
                            Hapus Semua
                        </button>
                    </div>
                </div>

                <div id="history-feedback" class="favorites-feedback" role="status" aria-live="polite" hidden></div>

                <div id="search-history-list" class="favorites-list" role="list" aria-label="Daftar riwayat pencarian kota"></div>
            </section>
        </div>

        <!-- Main Dashboard Content -->
        <div id="dashboard-content" class="dashboard-grid">
            <!-- Hero Current Weather -->
            <section class="card hero-card" aria-labelledby="current-city-name">
                <div class="hero-top">
                    <div class="hero-location">
                        <div class="location-badge">
                            <span class="pulse-dot" aria-hidden="true"></span>
                            <span>Lokasi Aktif</span>
                        </div>
                        <h1 id="current-city-name" class="city-title">—</h1>
                        <p id="current-city-region" class="city-subtitle">—</p>
                        <p id="current-local-datetime" class="local-datetime">—</p>
                    </div>
                    <div class="hero-actions">
                        <button
                            type="button"
                            id="toggle-favorite-btn"
                            class="btn btn-favorite btn-sm"
                            aria-pressed="false"
                        >
                            <span class="fav-btn-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M12 2.75l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.31l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93L12 2.75z" stroke-linejoin="round"/>
                                </svg>
                            </span>
                            <span id="toggle-favorite-label">Simpan Favorit</span>
                        </button>
                        <button type="button" id="add-current-compare-btn" class="btn btn-outline btn-sm">
                            + Bandingkan Kota Ini
                        </button>
                    </div>
                </div>

                <div class="hero-main">
                    <div class="hero-temp-group">
                        <div id="current-weather-icon" class="hero-weather-icon" aria-hidden="true"></div>
                        <div class="hero-temp-readout">
                            <div id="current-temperature" class="hero-temp">—°</div>
                            <div id="current-condition" class="hero-condition">—</div>
                            <div id="current-feels-like" class="hero-feels-like">Terasa seperti —°</div>
                        </div>
                    </div>

                    <div class="hero-sun-pills">
                        <div class="sun-pill">
                            <span class="sun-pill-label">Terbit</span>
                            <span id="current-sunrise" class="sun-pill-value">—</span>
                        </div>
                        <div class="sun-pill">
                            <span class="sun-pill-label">Terbenam</span>
                            <span id="current-sunset" class="sun-pill-value">—</span>
                        </div>
                        <div class="sun-pill">
                            <span class="sun-pill-label">Zona Waktu</span>
                            <span id="current-timezone" class="sun-pill-value">—</span>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Weather Metrics (4 Cards) -->
            <section class="metrics-section" aria-label="Metrik Cuaca Utama">
                <article class="card metric-card">
                    <div class="metric-header">
                        <span class="metric-title">Kelembapan</span>
                        <span class="metric-icon-badge" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
                            </svg>
                        </span>
                    </div>
                    <div id="metric-humidity" class="metric-value">—</div>
                    <div id="metric-humidity-note" class="metric-sub">Relatif udara</div>
                </article>

                <article class="card metric-card">
                    <div class="metric-header">
                        <span class="metric-title">Angin</span>
                        <span class="metric-icon-badge" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2" stroke-linecap="round"/>
                            </svg>
                        </span>
                    </div>
                    <div id="metric-wind-speed" class="metric-value">—</div>
                    <div id="metric-wind-direction" class="metric-sub">Arah: —</div>
                </article>

                <article class="card metric-card">
                    <div class="metric-header">
                        <span class="metric-title">Indeks UV</span>
                        <span class="metric-icon-badge" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="4"/>
                                <path d="M12 3v2m0 14v2M3 12h2m14 0h2m-3.64-6.36-1.41 1.41M7.05 16.95l-1.41 1.41m0-12.72 1.41 1.41m9.9 9.9 1.41 1.41" stroke-linecap="round"/>
                            </svg>
                        </span>
                    </div>
                    <div id="metric-uv-index" class="metric-value">—</div>
                    <div id="metric-uv-note" class="metric-sub">Maks hari ini: —</div>
                </article>

                <article class="card metric-card">
                    <div class="metric-header">
                        <span class="metric-title">Presipitasi</span>
                        <span class="metric-icon-badge" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M16 14v6m-4-4v6m-4-6v6" stroke-linecap="round"/>
                            </svg>
                        </span>
                    </div>
                    <div id="metric-precipitation" class="metric-value">—</div>
                    <div id="metric-precipitation-note" class="metric-sub">Curah hujan saat ini</div>
                </article>
            </section>

            <!-- Air Quality Index & Pollutants Section -->
            <section class="card aqi-section" aria-labelledby="aqi-heading">
                <div class="section-header aqi-header">
                    <div class="aqi-title-group">
                        <span class="aqi-heading-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        </span>
                        <div>
                            <h2 id="aqi-heading" class="section-title">Kualitas Udara (Air Quality)</h2>
                            <p id="aqi-subtitle" class="section-subtitle">Indeks polusi udara &amp; konsentrasi partikulat real-time</p>
                        </div>
                    </div>

                    <div class="aqi-scale-toggle" role="group" aria-label="Pilih standar indeks kualitas udara">
                        <button
                            type="button"
                            id="aqi-scale-eaqi-btn"
                            class="aqi-scale-btn is-active"
                            data-scale="eaqi"
                            aria-pressed="true"
                            title="European Air Quality Index (Skala 0–100+)"
                        >
                            European AQI
                        </button>
                        <button
                            type="button"
                            id="aqi-scale-us-btn"
                            class="aqi-scale-btn"
                            data-scale="us_aqi"
                            aria-pressed="false"
                            title="US EPA Air Quality Index (Skala 0–500)"
                        >
                            US AQI
                        </button>
                    </div>
                </div>

                <!-- AQI Loading State -->
                <div id="aqi-loading" class="aqi-state-box" aria-live="polite" hidden>
                    <div class="spinner" aria-hidden="true"></div>
                    <span>Memuat data kualitas udara...</span>
                </div>

                <!-- AQI Error State -->
                <div id="aqi-error" class="aqi-error-box" role="alert" hidden>
                    <span id="aqi-error-message">Gagal memuat data kualitas udara.</span>
                    <button type="button" id="aqi-retry-btn" class="btn btn-sm btn-ghost">Muat Ulang</button>
                </div>

                <!-- AQI Content -->
                <div id="aqi-content" class="aqi-body">
                    <div class="aqi-overview-grid">
                        <div id="aqi-hero-box" class="aqi-hero-box aqi-level-unknown">
                            <div class="aqi-hero-top">
                                <span id="aqi-standard-label" class="aqi-standard-label">European AQI (EAQI)</span>
                                <span id="aqi-category-badge" class="aqi-category-badge">—</span>
                            </div>

                            <div class="aqi-score-row">
                                <div id="aqi-main-value" class="aqi-main-value">—</div>
                                <div class="aqi-secondary-info">
                                    <span id="aqi-alt-index" class="aqi-alt-index">US AQI: —</span>
                                    <span id="aqi-updated-time" class="aqi-updated-time">Pembaruan: —</span>
                                </div>
                            </div>

                            <div class="aqi-meter-wrap" aria-hidden="true">
                                <div class="aqi-meter-track">
                                    <div id="aqi-meter-fill" class="aqi-meter-fill" style="width: 0%;"></div>
                                </div>
                                <div id="aqi-meter-labels" class="aqi-meter-labels">
                                    <span>0 (Baik)</span>
                                    <span>40</span>
                                    <span>80</span>
                                    <span>100+</span>
                                </div>
                            </div>

                            <p id="aqi-description" class="aqi-description">
                                Memuat informasi dampak kualitas udara terhadap aktivitas luar ruang...
                            </p>
                        </div>

                        <div class="aqi-pollutants-grid" aria-label="Rincian Konsentrasi Polutan Udara">
                            <article class="aqi-pollutant-card">
                                <div class="aqi-pollutant-head">
                                    <span class="aqi-pollutant-code">PM2.5</span>
                                    <span class="aqi-pollutant-name">Partikulat Halus</span>
                                </div>
                                <div id="aqi-pm25-val" class="aqi-pollutant-value">—</div>
                                <div class="aqi-pollutant-unit">μg/m³</div>
                            </article>

                            <article class="aqi-pollutant-card">
                                <div class="aqi-pollutant-head">
                                    <span class="aqi-pollutant-code">PM10</span>
                                    <span class="aqi-pollutant-name">Partikulat Kasar</span>
                                </div>
                                <div id="aqi-pm10-val" class="aqi-pollutant-value">—</div>
                                <div class="aqi-pollutant-unit">μg/m³</div>
                            </article>

                            <article class="aqi-pollutant-card">
                                <div class="aqi-pollutant-head">
                                    <span class="aqi-pollutant-code">O₃</span>
                                    <span class="aqi-pollutant-name">Ozon Permukaan</span>
                                </div>
                                <div id="aqi-o3-val" class="aqi-pollutant-value">—</div>
                                <div class="aqi-pollutant-unit">μg/m³</div>
                            </article>

                            <article class="aqi-pollutant-card">
                                <div class="aqi-pollutant-head">
                                    <span class="aqi-pollutant-code">NO₂</span>
                                    <span class="aqi-pollutant-name">Nitrogen Dioksida</span>
                                </div>
                                <div id="aqi-no2-val" class="aqi-pollutant-value">—</div>
                                <div class="aqi-pollutant-unit">μg/m³</div>
                            </article>

                            <article class="aqi-pollutant-card">
                                <div class="aqi-pollutant-head">
                                    <span class="aqi-pollutant-code">CO</span>
                                    <span class="aqi-pollutant-name">Karbon Monoksida</span>
                                </div>
                                <div id="aqi-co-val" class="aqi-pollutant-value">—</div>
                                <div class="aqi-pollutant-unit">μg/m³</div>
                            </article>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Hourly Forecast -->
            <section class="card hourly-section" aria-labelledby="hourly-heading">
                <div class="section-header">
                    <div>
                        <h2 id="hourly-heading" class="section-title">Prakiraan Per Jam</h2>
                        <p class="section-subtitle">Proyeksi 24 jam ke depan</p>
                    </div>
                </div>
                <div id="hourly-scroll-list" class="hourly-scroll" tabindex="0" aria-label="Daftar prakiraan cuaca per jam"></div>
            </section>

            <!-- Weather Analytics Chart + 7-Day Forecast -->
            <div class="analytics-daily-row">
                <section class="card chart-section" aria-labelledby="analytics-heading">
                    <div class="section-header">
                        <div>
                            <h2 id="analytics-heading" class="section-title">Analitik Temperatur</h2>
                            <p id="analytics-subtitle" class="section-subtitle">Grafik perubahan suhu per jam (24 jam)</p>
                        </div>
                    </div>
                    <div class="chart-container">
                        <canvas id="hourly-temp-chart" aria-label="Grafik temperatur per jam"></canvas>
                    </div>
                </section>

                <section class="card daily-section" aria-labelledby="daily-heading">
                    <div class="section-header">
                        <div>
                            <h2 id="daily-heading" class="section-title">Prakiraan 7 Hari</h2>
                            <p class="section-subtitle">Rentang suhu harian &amp; peluang hujan</p>
                        </div>
                    </div>
                    <div id="daily-forecast-list" class="daily-list"></div>
                </section>
            </div>

            <!-- City Comparison (Max 3 Cities) -->
            <section class="card comparison-section" aria-labelledby="comparison-heading">
                <div class="section-header comparison-header">
                    <div>
                        <h2 id="comparison-heading" class="section-title">Perbandingan Kota</h2>
                        <p class="section-subtitle">Bandingkan kondisi cuaca real-time hingga 3 kota sekaligus</p>
                    </div>

                    <div class="compare-search-wrapper">
                        <form id="compare-search-form" class="compare-search-form" autocomplete="off" novalidate>
                            <label for="compare-search-input" class="sr-only">Tambah kota untuk dibandingkan</label>
                            <input
                                type="search"
                                id="compare-search-input"
                                class="compare-input"
                                placeholder="Tambah kota pembanding..."
                                aria-label="Cari kota untuk dibandingkan"
                                aria-autocomplete="list"
                                aria-controls="compare-search-results"
                                aria-expanded="false"
                            >
                            <button type="submit" class="btn btn-primary btn-sm">Tambah</button>
                        </form>
                        <div
                            id="compare-search-results"
                            class="search-dropdown compare-dropdown"
                            role="listbox"
                            aria-label="Hasil pencarian kota pembanding"
                            hidden
                        ></div>
                    </div>
                </div>

                <div id="compare-status-message" class="compare-notice" role="status" hidden></div>

                <div id="compare-grid" class="compare-grid">
                    <div class="compare-empty">
                        Belum ada kota yang dibandingkan. Klik <strong>+ Bandingkan Kota Ini</strong> atau cari kota di atas (maksimal 3 kota).
                    </div>
                </div>
            </section>
        </div>
    </main>

    <footer class="site-footer" role="contentinfo">
        <div class="container footer-inner">
            <p class="footer-brand">
                <strong>SkyCast</strong> — Weather Intelligence Dashboard
            </p>
            <p class="footer-attribution">
                Weather &amp; Air Quality data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a>
                under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.
            </p>
        </div>
    </footer>
</body>
</html>