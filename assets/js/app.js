/**
 * SkyCast — Weather Intelligence Dashboard Frontend
 */
(function () {
    'use strict';

    const DEFAULT_CITY = {
        id: 1642911,
        name: 'Jakarta',
        country: 'Indonesia',
        admin1: 'Jakarta',
        latitude: -6.2088,
        longitude: 106.8456,
        timezone: 'Asia/Jakarta',
    };

    const STORAGE_KEYS = {
        theme: 'skycast-theme',
        unit: 'skycast_temperature_unit',
        aqiScale: 'skycast_aqi_scale',
        city: 'skycast-active-city',
        favorites: 'skycast_favorite_cities',
        history: 'skycast_search_history',
    };

    const TEMPERATURE_UNITS = {
        celsius: 'celsius',
        fahrenheit: 'fahrenheit',
    };

    const AQI_SCALES = {
        eaqi: 'eaqi',
        usAqi: 'us_aqi',
    };

    const AIR_QUALITY_API_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
    const MAX_COMPARE_CITIES = 3;
    const MAX_SEARCH_HISTORY = 5;
    const API_TIMEOUT_MS = 15000;

    const API_BASE_URL = (function resolveApiBaseUrl() {
        try {
            const scriptEl = document.currentScript || document.querySelector('script[src*="assets/js/app.js"]');
            if (scriptEl && scriptEl.src) {
                return new URL('../../api/', scriptEl.src).href;
            }
        } catch (e) {
            // Fall back to document baseURI
        }
        return new URL('api/', document.baseURI).href;
    })();

    const state = {
        temperatureUnit: TEMPERATURE_UNITS.celsius,
        aqiScale: AQI_SCALES.eaqi,
        activeCity: null,
        forecast: null,
        airQuality: null,
        favoriteCities: [],
        searchHistory: [],
        comparedCities: [],
        tempChart: null,
        searchDebounce: null,
        compareDebounce: null,
        favoriteFeedbackTimer: null,
        historyFeedbackTimer: null,
        activeDropdownIndex: -1,
        activeWeatherController: null,
        activeAirQualityController: null,
    };

    /* ------------------------------------------------------------------
       DOM Elements
       ------------------------------------------------------------------ */
    const els = {
        unitCelsiusBtn: document.getElementById('unit-celsius-btn'),
        unitFahrenheitBtn: document.getElementById('unit-fahrenheit-btn'),
        themeToggleBtn: document.getElementById('theme-toggle-btn'),
        themeToggleLabel: document.getElementById('theme-toggle-label'),

        searchForm: document.getElementById('city-search-form'),
        searchInput: document.getElementById('city-search-input'),
        searchResults: document.getElementById('city-search-results'),

        globalAlert: document.getElementById('global-alert'),
        globalAlertMsg: document.getElementById('global-alert-message'),
        globalAlertRetry: document.getElementById('global-alert-retry'),
        loading: document.getElementById('dashboard-loading'),
        emptyState: document.getElementById('dashboard-empty'),
        dashboardContent: document.getElementById('dashboard-content'),

        favoritesCountBadge: document.getElementById('favorites-count-badge'),
        favoritesFeedback: document.getElementById('favorites-feedback'),
        favoritesList: document.getElementById('favorites-list'),
        toggleFavoriteBtn: document.getElementById('toggle-favorite-btn'),
        toggleFavoriteLabel: document.getElementById('toggle-favorite-label'),

        historyCountBadge: document.getElementById('history-count-badge'),
        historyFeedback: document.getElementById('history-feedback'),
        searchHistoryList: document.getElementById('search-history-list'),
        clearHistoryBtn: document.getElementById('clear-history-btn'),

        cityName: document.getElementById('current-city-name'),
        cityRegion: document.getElementById('current-city-region'),
        localDatetime: document.getElementById('current-local-datetime'),
        weatherIcon: document.getElementById('current-weather-icon'),
        temperature: document.getElementById('current-temperature'),
        condition: document.getElementById('current-condition'),
        feelsLike: document.getElementById('current-feels-like'),
        sunrise: document.getElementById('current-sunrise'),
        sunset: document.getElementById('current-sunset'),
        timezone: document.getElementById('current-timezone'),

        metricHumidity: document.getElementById('metric-humidity'),
        metricHumidityNote: document.getElementById('metric-humidity-note'),
        metricWindSpeed: document.getElementById('metric-wind-speed'),
        metricWindDirection: document.getElementById('metric-wind-direction'),
        metricUvIndex: document.getElementById('metric-uv-index'),
        metricUvNote: document.getElementById('metric-uv-note'),
        metricPrecipitation: document.getElementById('metric-precipitation'),
        metricPrecipitationNote: document.getElementById('metric-precipitation-note'),

        aqiScaleEaqiBtn: document.getElementById('aqi-scale-eaqi-btn'),
        aqiScaleUsBtn: document.getElementById('aqi-scale-us-btn'),
        aqiLoading: document.getElementById('aqi-loading'),
        aqiError: document.getElementById('aqi-error'),
        aqiErrorMsg: document.getElementById('aqi-error-message'),
        aqiRetryBtn: document.getElementById('aqi-retry-btn'),
        aqiContent: document.getElementById('aqi-content'),
        aqiHeroBox: document.getElementById('aqi-hero-box'),
        aqiStandardLabel: document.getElementById('aqi-standard-label'),
        aqiCategoryBadge: document.getElementById('aqi-category-badge'),
        aqiMainValue: document.getElementById('aqi-main-value'),
        aqiAltIndex: document.getElementById('aqi-alt-index'),
        aqiUpdatedTime: document.getElementById('aqi-updated-time'),
        aqiMeterFill: document.getElementById('aqi-meter-fill'),
        aqiMeterLabels: document.getElementById('aqi-meter-labels'),
        aqiDescription: document.getElementById('aqi-description'),
        aqiPm25Val: document.getElementById('aqi-pm25-val'),
        aqiPm10Val: document.getElementById('aqi-pm10-val'),
        aqiO3Val: document.getElementById('aqi-o3-val'),
        aqiNo2Val: document.getElementById('aqi-no2-val'),
        aqiCoVal: document.getElementById('aqi-co-val'),

        hourlyList: document.getElementById('hourly-scroll-list'),
        dailyList: document.getElementById('daily-forecast-list'),
        analyticsSubtitle: document.getElementById('analytics-subtitle'),
        chartCanvas: document.getElementById('hourly-temp-chart'),

        addCurrentCompareBtn: document.getElementById('add-current-compare-btn'),
        compareForm: document.getElementById('compare-search-form'),
        compareInput: document.getElementById('compare-search-input'),
        compareResults: document.getElementById('compare-search-results'),
        compareNotice: document.getElementById('compare-status-message'),
        compareGrid: document.getElementById('compare-grid'),
    };

    /* ------------------------------------------------------------------
       WMO Weather Codes & SVG Icons
       ------------------------------------------------------------------ */
    function getWeatherInfo(code) {
        const map = {
            0: { label: 'Cerah', icon: 'sun' },
            1: { label: 'Cerah Berawan', icon: 'partly-cloudy' },
            2: { label: 'Berawan Sebagian', icon: 'partly-cloudy' },
            3: { label: 'Mendung', icon: 'cloudy' },
            45: { label: 'Berkabut', icon: 'fog' },
            48: { label: 'Kabut Beku', icon: 'fog' },
            51: { label: 'Gerimis Ringan', icon: 'drizzle' },
            53: { label: 'Gerimis Sedang', icon: 'drizzle' },
            55: { label: 'Gerimis Lebat', icon: 'rain' },
            56: { label: 'Gerimis Beku Ringan', icon: 'drizzle' },
            57: { label: 'Gerimis Beku Lebat', icon: 'rain' },
            61: { label: 'Hujan Ringan', icon: 'rain' },
            63: { label: 'Hujan Sedang', icon: 'rain' },
            65: { label: 'Hujan Lebat', icon: 'heavy-rain' },
            66: { label: 'Hujan Beku Ringan', icon: 'rain' },
            67: { label: 'Hujan Beku Lebat', icon: 'heavy-rain' },
            71: { label: 'Salju Ringan', icon: 'snow' },
            73: { label: 'Salju Sedang', icon: 'snow' },
            75: { label: 'Salju Lebat', icon: 'snow' },
            77: { label: 'Butiran Salju', icon: 'snow' },
            80: { label: 'Hujan Lokal Ringan', icon: 'rain' },
            81: { label: 'Hujan Lokal Sedang', icon: 'rain' },
            82: { label: 'Hujan Lokal Deras', icon: 'heavy-rain' },
            85: { label: 'Hujan Salju Ringan', icon: 'snow' },
            86: { label: 'Hujan Salju Lebat', icon: 'snow' },
            95: { label: 'Badai Petir', icon: 'thunder' },
            96: { label: 'Badai Petir & Hujan Es', icon: 'thunder' },
            99: { label: 'Badai Petir Kuat', icon: 'thunder' },
        };

        if (code === null || code === undefined || !Object.prototype.hasOwnProperty.call(map, code)) {
            return { label: 'Tidak Diketahui', icon: 'cloudy' };
        }
        return map[code];
    }

    function getWeatherSvg(iconType) {
        const svgs = {
            sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4.5" fill="currentColor" fill-opacity="0.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.93 4.93l1.55 1.55M17.52 17.52l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.93 19.07l1.55-1.55M17.52 6.48l1.55-1.55" stroke-linecap="round"/></svg>',
            'partly-cloudy': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="9" r="3.5" fill="currentColor" fill-opacity="0.2"/><path d="M9 3.5V2M4.5 9H3m2.1-3.9L4 4M12.9 5.1L14 4" stroke-linecap="round"/><path d="M8.5 19h9.5a3.5 3.5 0 0 0 .5-6.96 5 5 0 0 0-9.66-1.1A3.5 3.5 0 0 0 8.5 19Z" fill="currentColor" fill-opacity="0.16" stroke-linejoin="round"/></svg>',
            cloudy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 19h10.5a4 4 0 0 0 .5-7.97 5.5 5.5 0 0 0-10.6-1.3A4 4 0 0 0 7 19Z" fill="currentColor" fill-opacity="0.18" stroke-linejoin="round"/></svg>',
            fog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6.5 13h11a3.5 3.5 0 0 0 .4-6.98 4.8 4.8 0 0 0-9.2-1.15A3.4 3.4 0 0 0 6.5 13Z" fill="currentColor" fill-opacity="0.15"/><path d="M4 16.5h16M6 20h12" stroke-linecap="round"/></svg>',
            drizzle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 15h10a3.5 3.5 0 0 0 .4-6.98 5 5 0 0 0-9.6-1.1A3.5 3.5 0 0 0 7 15Z" fill="currentColor" fill-opacity="0.16"/><path d="M9 18.5v2M12.5 18.5v2M16 18.5v2" stroke-linecap="round"/></svg>',
            rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 14.5h10a3.5 3.5 0 0 0 .4-6.98 5 5 0 0 0-9.6-1.1A3.5 3.5 0 0 0 7 14.5Z" fill="currentColor" fill-opacity="0.18"/><path d="M9 17.5l-1 3.5M13 17.5l-1 3.5M17 17.5l-1 3.5" stroke-linecap="round"/></svg>',
            'heavy-rain': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 14h10a3.5 3.5 0 0 0 .4-6.98 5 5 0 0 0-9.6-1.1A3.5 3.5 0 0 0 7 14Z" fill="currentColor" fill-opacity="0.22"/><path d="M8 17l-1.5 4.5M12 17l-1.5 4.5M16 17l-1.5 4.5M19 17l-1.2 3.5" stroke-linecap="round"/></svg>',
            snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 14h10a3.5 3.5 0 0 0 .4-6.98 5 5 0 0 0-9.6-1.1A3.5 3.5 0 0 0 7 14Z" fill="currentColor" fill-opacity="0.16"/><circle cx="9" cy="18.5" r="1" fill="currentColor"/><circle cx="12.5" cy="20" r="1" fill="currentColor"/><circle cx="16" cy="18.5" r="1" fill="currentColor"/></svg>',
            thunder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 14h10a3.5 3.5 0 0 0 .4-6.98 5 5 0 0 0-9.6-1.1A3.5 3.5 0 0 0 7 14Z" fill="currentColor" fill-opacity="0.2"/><path d="M13 14l-2.5 4.5h3l-2 4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        };
        return svgs[iconType] || svgs.cloudy;
    }

    /* ------------------------------------------------------------------
       Theme Management
       ------------------------------------------------------------------ */
    function getCurrentTheme() {
        return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    function applyTheme(theme, persist = true) {
        const normalized = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', normalized);
        if (persist) {
            try {
                localStorage.setItem(STORAGE_KEYS.theme, normalized);
            } catch (e) {
                // Ignore storage quota/privacy mode errors
            }
        }
        const isDark = normalized === 'dark';
        els.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
        els.themeToggleLabel.textContent = isDark ? 'Dark' : 'Light';

        if (state.forecast) {
            renderTemperatureChart(state.forecast);
        }
    }

    function initTheme() {
        applyTheme(getCurrentTheme(), false);

        els.themeToggleBtn.addEventListener('click', function () {
            const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
            applyTheme(next, true);
        });

        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
                try {
                    if (!localStorage.getItem(STORAGE_KEYS.theme)) {
                        applyTheme(e.matches ? 'dark' : 'light', false);
                    }
                } catch (err) {
                    applyTheme(e.matches ? 'dark' : 'light', false);
                }
            });
        }
    }

    /* ------------------------------------------------------------------
       Centralized Temperature Unit Converter (°C <-> °F)
       Base forecast values in state are strictly kept in Celsius (°C).
       ------------------------------------------------------------------ */
    function celsiusToFahrenheit(celsius) {
        return (Number(celsius) * 9) / 5 + 32;
    }

    function fahrenheitToCelsius(fahrenheit) {
        return ((Number(fahrenheit) - 32) * 5) / 9;
    }

    function normalizeTemperatureUnit(unit) {
        return unit === TEMPERATURE_UNITS.fahrenheit
            ? TEMPERATURE_UNITS.fahrenheit
            : TEMPERATURE_UNITS.celsius;
    }

    function loadTemperatureUnitFromStorage() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.unit);
            return normalizeTemperatureUnit(saved);
        } catch (e) {
            return TEMPERATURE_UNITS.celsius;
        }
    }

    function convertTemperatureValue(celsiusVal) {
        if (celsiusVal === null || celsiusVal === undefined || Number.isNaN(Number(celsiusVal))) {
            return null;
        }
        const c = Number(celsiusVal);
        if (state.temperatureUnit === TEMPERATURE_UNITS.fahrenheit) {
            return celsiusToFahrenheit(c);
        }
        return c;
    }

    function getTemperatureUnitSymbol(compact = false) {
        if (compact) {
            return '°';
        }
        return state.temperatureUnit === TEMPERATURE_UNITS.fahrenheit ? '°F' : '°C';
    }

    function updateTemperatureUnitButtons() {
        const isFahrenheit = state.temperatureUnit === TEMPERATURE_UNITS.fahrenheit;

        if (els.unitCelsiusBtn) {
            els.unitCelsiusBtn.classList.toggle('is-active', !isFahrenheit);
            els.unitCelsiusBtn.setAttribute('aria-pressed', String(!isFahrenheit));
        }
        if (els.unitFahrenheitBtn) {
            els.unitFahrenheitBtn.classList.toggle('is-active', isFahrenheit);
            els.unitFahrenheitBtn.setAttribute('aria-pressed', String(isFahrenheit));
        }
        if (els.analyticsSubtitle) {
            const unitLabel = isFahrenheit ? '°F' : '°C';
            els.analyticsSubtitle.textContent = `Grafik perubahan suhu per jam (24 jam, ${unitLabel})`;
        }
    }

    function reRenderTemperatureViews() {
        if (state.activeCity && state.forecast) {
            const hourlyTimes = state.forecast.hourly && Array.isArray(state.forecast.hourly.time)
                ? state.forecast.hourly.time
                : [];
            const currentIso = state.forecast.current && state.forecast.current.time
                ? state.forecast.current.time
                : null;
            const startHourIdx = findStartingHourIndex(hourlyTimes, currentIso);

            renderHero(state.activeCity, state.forecast);
            renderHourlyForecast(state.forecast, startHourIdx);
            renderDailyForecast(state.forecast);
            renderTemperatureChart(state.forecast);
        }

        if (state.comparedCities.length > 0) {
            renderCompareGrid();
        }
    }

    function setTemperatureUnit(unit, persist = true) {
        const normalized = normalizeTemperatureUnit(unit);
        const changed = state.temperatureUnit !== normalized;
        state.temperatureUnit = normalized;

        if (persist) {
            try {
                localStorage.setItem(STORAGE_KEYS.unit, normalized);
            } catch (e) {
                // Ignore storage quota/privacy mode errors
            }
        }

        updateTemperatureUnitButtons();

        if (changed) {
            reRenderTemperatureViews();
        }
    }

    function initTemperatureUnit() {
        state.temperatureUnit = loadTemperatureUnitFromStorage();
        updateTemperatureUnitButtons();

        if (els.unitCelsiusBtn) {
            els.unitCelsiusBtn.addEventListener('click', function () {
                setTemperatureUnit(TEMPERATURE_UNITS.celsius, true);
            });
        }

        if (els.unitFahrenheitBtn) {
            els.unitFahrenheitBtn.addEventListener('click', function () {
                setTemperatureUnit(TEMPERATURE_UNITS.fahrenheit, true);
            });
        }
    }

    /* ------------------------------------------------------------------
       Formatting Helpers
       ------------------------------------------------------------------ */
    function formatTemp(celsiusVal, compact = false) {
        const converted = convertTemperatureValue(celsiusVal);
        if (converted === null) {
            return '—';
        }
        return `${Math.round(converted)}${getTemperatureUnitSymbol(compact)}`;
    }

    function getWindDirectionLabel(degrees) {
        if (degrees === null || degrees === undefined || Number.isNaN(Number(degrees))) {
            return 'Tidak tersedia';
        }
        const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
        const idx = Math.round(((Number(degrees) % 360) / 45)) % 8;
        return `${dirs[idx]} (${Math.round(Number(degrees))}°)`;
    }

    function getUvCategory(uv) {
        if (uv === null || uv === undefined || Number.isNaN(Number(uv))) {
            return 'Tidak tersedia';
        }
        const n = Number(uv);
        if (n < 3) return 'Rendah';
        if (n < 6) return 'Sedang';
        if (n < 8) return 'Tinggi';
        if (n < 11) return 'Sangat Tinggi';
        return 'Ekstrem';
    }

    function formatLocalDateTime(timezone) {
        try {
            const now = new Date();
            return new Intl.DateTimeFormat('id-ID', {
                timeZone: timezone || undefined,
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
            }).format(now);
        } catch (e) {
            return new Date().toLocaleString('id-ID');
        }
    }

    function formatTimeOnly(isoStr) {
        if (!isoStr || typeof isoStr !== 'string') return '—';
        const parts = isoStr.split('T');
        return parts[1] ? parts[1].slice(0, 5) : isoStr;
    }

    function formatDayLabel(dateStr, index) {
        if (index === 0) return 'Hari Ini';
        if (index === 1) return 'Besok';
        try {
            const [y, m, d] = dateStr.split('-').map(Number);
            const dt = new Date(Date.UTC(y, m - 1, d));
            return new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'UTC' }).format(dt);
        } catch (e) {
            return dateStr;
        }
    }

    function formatShortDate(dateStr) {
        try {
            const [y, m, d] = dateStr.split('-').map(Number);
            const dt = new Date(Date.UTC(y, m - 1, d));
            return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(dt);
        } catch (e) {
            return dateStr;
        }
    }

    /* ------------------------------------------------------------------
       City Identity & Favorite Cities Management
       ------------------------------------------------------------------ */
    function isValidCityObject(city) {
        return Boolean(
            city &&
            typeof city === 'object' &&
            typeof city.name === 'string' &&
            city.name.trim() !== '' &&
            Number.isFinite(Number(city.latitude)) &&
            Number.isFinite(Number(city.longitude)) &&
            Number(city.latitude) >= -90 &&
            Number(city.latitude) <= 90 &&
            Number(city.longitude) >= -180 &&
            Number(city.longitude) <= 180
        );
    }

    function normalizeCity(city) {
        if (!isValidCityObject(city)) {
            return null;
        }
        const lat = Number(city.latitude);
        const lon = Number(city.longitude);
        const numericId = city.id !== null && city.id !== undefined && Number.isFinite(Number(city.id))
            ? Number(city.id)
            : null;
        const stableKey = numericId !== null
            ? `id:${numericId}`
            : `coord:${lat.toFixed(4)},${lon.toFixed(4)}`;

        return {
            id: numericId,
            stableKey: stableKey,
            name: city.name.trim(),
            country: typeof city.country === 'string' ? city.country.trim() : '',
            admin1: typeof city.admin1 === 'string' && city.admin1.trim() !== '' ? city.admin1.trim() : null,
            latitude: lat,
            longitude: lon,
            timezone: typeof city.timezone === 'string' && city.timezone.trim() !== '' ? city.timezone.trim() : 'auto',
        };
    }

    function isSameCity(a, b) {
        if (!a || !b) return false;
        if (a.id !== null && a.id !== undefined && b.id !== null && b.id !== undefined) {
            return Number(a.id) === Number(b.id);
        }
        return Math.abs(Number(a.latitude) - Number(b.latitude)) < 0.01 &&
            Math.abs(Number(a.longitude) - Number(b.longitude)) < 0.01;
    }

    function loadCityListFromStorage(storageKey, maxItems = null) {
        try {
            const raw = localStorage.getItem(storageKey);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];

            const deduped = [];
            for (let i = 0; i < parsed.length; i++) {
                const normalized = normalizeCity(parsed[i]);
                if (normalized && !deduped.some((existing) => isSameCity(existing, normalized))) {
                    deduped.push(normalized);
                    if (maxItems !== null && deduped.length >= maxItems) {
                        break;
                    }
                }
            }
            return deduped;
        } catch (e) {
            return [];
        }
    }

    function loadFavoriteCitiesFromStorage() {
        return loadCityListFromStorage(STORAGE_KEYS.favorites);
    }

    function saveFavoriteCitiesToStorage() {
        try {
            localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(state.favoriteCities));
            return true;
        } catch (e) {
            showFavoriteFeedback('Gagal menyimpan kota favorit ke penyimpanan browser.', true);
            return false;
        }
    }

    function isCityFavorited(city) {
        if (!city) return false;
        return state.favoriteCities.some((fav) => isSameCity(fav, city));
    }

    function showFavoriteFeedback(message, isRemoved = false) {
        if (!els.favoritesFeedback) return;
        clearTimeout(state.favoriteFeedbackTimer);
        els.favoritesFeedback.textContent = message;
        els.favoritesFeedback.classList.toggle('is-removed', Boolean(isRemoved));
        els.favoritesFeedback.hidden = false;

        state.favoriteFeedbackTimer = setTimeout(function () {
            els.favoritesFeedback.hidden = true;
        }, 3200);
    }

    function updateFavoriteButtonState() {
        if (!els.toggleFavoriteBtn || !els.toggleFavoriteLabel) return;
        const active = state.activeCity;
        const favorited = isCityFavorited(active);

        els.toggleFavoriteBtn.disabled = !active;
        els.toggleFavoriteBtn.classList.toggle('is-favorited', favorited);
        els.toggleFavoriteBtn.setAttribute('aria-pressed', String(favorited));
        els.toggleFavoriteBtn.setAttribute(
            'aria-label',
            favorited ? 'Hapus kota ini dari favorit' : 'Simpan kota ini ke favorit'
        );
        els.toggleFavoriteLabel.textContent = favorited ? 'Tersimpan di Favorit' : 'Simpan Favorit';
    }

    function addFavoriteCity(city) {
        const normalized = normalizeCity(city);
        if (!normalized) return;

        if (isCityFavorited(normalized)) {
            showFavoriteFeedback(`${normalized.name} sudah ada di daftar favorit.`, false);
            updateFavoriteButtonState();
            return;
        }

        state.favoriteCities.unshift(normalized);
        if (saveFavoriteCitiesToStorage()) {
            renderFavoriteCities();
            updateFavoriteButtonState();
            showFavoriteFeedback(`${normalized.name} ditambahkan ke Kota Favorit.`, false);
        }
    }

    function removeFavoriteCity(targetCity) {
        const idx = state.favoriteCities.findIndex((fav) => isSameCity(fav, targetCity));
        if (idx === -1) return;

        const [removed] = state.favoriteCities.splice(idx, 1);
        if (saveFavoriteCitiesToStorage()) {
            renderFavoriteCities();
            updateFavoriteButtonState();
            showFavoriteFeedback(`${removed.name} dihapus dari Kota Favorit.`, true);
        }
    }

    function toggleCurrentCityFavorite() {
        if (!state.activeCity) return;
        if (isCityFavorited(state.activeCity)) {
            removeFavoriteCity(state.activeCity);
        } else {
            addFavoriteCity(state.activeCity);
        }
    }

    function renderFavoriteCities() {
        if (!els.favoritesList) return;

        const total = state.favoriteCities.length;
        if (els.favoritesCountBadge) {
            els.favoritesCountBadge.textContent = `${total} tersimpan`;
        }

        els.favoritesList.innerHTML = '';

        if (total === 0) {
            const empty = document.createElement('div');
            empty.className = 'favorites-empty';
            empty.textContent = 'Belum ada kota favorit. Klik tombol "Simpan Favorit" pada kota aktif untuk menyimpannya di sini.';
            els.favoritesList.appendChild(empty);
            return;
        }

        const fragment = document.createDocumentFragment();
        state.favoriteCities.forEach((favCity) => {
            const isCurrent = isSameCity(state.activeCity, favCity);

            const chip = document.createElement('div');
            chip.className = 'favorite-chip' + (isCurrent ? ' is-active' : '');
            chip.setAttribute('role', 'listitem');

            const selectBtn = document.createElement('button');
            selectBtn.type = 'button';
            selectBtn.className = 'favorite-select-btn';
            selectBtn.setAttribute('aria-label', `Tampilkan cuaca ${favCity.name}`);
            if (isCurrent) {
                selectBtn.setAttribute('aria-current', 'true');
            }

            const nameSpan = document.createElement('span');
            nameSpan.className = 'favorite-city-name';
            nameSpan.textContent = favCity.name;

            const metaParts = [];
            if (favCity.admin1 && favCity.admin1 !== favCity.name) metaParts.push(favCity.admin1);
            if (favCity.country) metaParts.push(favCity.country);
            const metaSpan = document.createElement('span');
            metaSpan.className = 'favorite-city-meta';
            metaSpan.textContent = metaParts.join(', ') || `${favCity.latitude.toFixed(2)}, ${favCity.longitude.toFixed(2)}`;

            selectBtn.append(nameSpan, metaSpan);
            selectBtn.addEventListener('click', function () {
                if (!isSameCity(state.activeCity, favCity)) {
                    els.searchInput.value = `${favCity.name}${favCity.country ? ', ' + favCity.country : ''}`;
                    loadCityWeather(favCity);
                }
            });

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'favorite-remove-btn';
            removeBtn.setAttribute('aria-label', `Hapus ${favCity.name} dari favorit`);
            removeBtn.title = `Hapus ${favCity.name} dari favorit`;
            removeBtn.textContent = '×';
            removeBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                removeFavoriteCity(favCity);
            });

            chip.append(selectBtn, removeBtn);
            fragment.appendChild(chip);
        });

        els.favoritesList.appendChild(fragment);
    }

    function initFavorites() {
        state.favoriteCities = loadFavoriteCitiesFromStorage();
        renderFavoriteCities();
        updateFavoriteButtonState();

        if (els.toggleFavoriteBtn) {
            els.toggleFavoriteBtn.addEventListener('click', toggleCurrentCityFavorite);
        }
    }

    /* ------------------------------------------------------------------
       Weather Search History Management (Max 5 Recent Unique Cities)
       ------------------------------------------------------------------ */
    function loadSearchHistoryFromStorage() {
        return loadCityListFromStorage(STORAGE_KEYS.history, MAX_SEARCH_HISTORY);
    }

    function saveSearchHistoryToStorage() {
        try {
            localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.searchHistory));
            return true;
        } catch (e) {
            showHistoryFeedback('Gagal menyimpan riwayat pencarian ke penyimpanan browser.', true);
            return false;
        }
    }

    function showHistoryFeedback(message, isRemoved = false) {
        if (!els.historyFeedback) return;
        clearTimeout(state.historyFeedbackTimer);
        els.historyFeedback.textContent = message;
        els.historyFeedback.classList.toggle('is-removed', Boolean(isRemoved));
        els.historyFeedback.hidden = false;

        state.historyFeedbackTimer = setTimeout(function () {
            els.historyFeedback.hidden = true;
        }, 3000);
    }

    function recordSearchHistory(city) {
        const normalized = normalizeCity(city);
        if (!normalized) return;

        const filtered = state.searchHistory.filter((item) => !isSameCity(item, normalized));
        filtered.unshift(normalized);
        state.searchHistory = filtered.slice(0, MAX_SEARCH_HISTORY);

        if (saveSearchHistoryToStorage()) {
            renderSearchHistory();
        }
    }

    function removeSearchHistoryItem(targetCity) {
        const idx = state.searchHistory.findIndex((item) => isSameCity(item, targetCity));
        if (idx === -1) return;

        const [removed] = state.searchHistory.splice(idx, 1);
        if (saveSearchHistoryToStorage()) {
            renderSearchHistory();
            showHistoryFeedback(`${removed.name} dihapus dari riwayat pencarian.`, true);
        }
    }

    function clearAllSearchHistory() {
        if (state.searchHistory.length === 0) return;

        const confirmed = window.confirm('Hapus seluruh riwayat pencarian kota?');
        if (!confirmed) return;

        state.searchHistory = [];
        if (saveSearchHistoryToStorage()) {
            renderSearchHistory();
            showHistoryFeedback('Seluruh riwayat pencarian berhasil dihapus.', true);
        }
    }

    function renderSearchHistory() {
        if (!els.searchHistoryList) return;

        const total = state.searchHistory.length;
        if (els.historyCountBadge) {
            els.historyCountBadge.textContent = `${total} / ${MAX_SEARCH_HISTORY}`;
        }
        if (els.clearHistoryBtn) {
            els.clearHistoryBtn.hidden = total === 0;
        }

        els.searchHistoryList.innerHTML = '';

        if (total === 0) {
            const empty = document.createElement('div');
            empty.className = 'favorites-empty';
            empty.textContent = 'Belum ada riwayat pencarian. Cari nama kota pada kolom pencarian di atas untuk mulai mencatat riwayat.';
            els.searchHistoryList.appendChild(empty);
            return;
        }

        const fragment = document.createDocumentFragment();
        state.searchHistory.forEach((historyCity) => {
            const isCurrent = isSameCity(state.activeCity, historyCity);

            const chip = document.createElement('div');
            chip.className = 'favorite-chip' + (isCurrent ? ' is-active' : '');
            chip.setAttribute('role', 'listitem');

            const selectBtn = document.createElement('button');
            selectBtn.type = 'button';
            selectBtn.className = 'favorite-select-btn';
            selectBtn.setAttribute('aria-label', `Cari ulang cuaca ${historyCity.name}`);
            if (isCurrent) {
                selectBtn.setAttribute('aria-current', 'true');
            }

            const nameSpan = document.createElement('span');
            nameSpan.className = 'favorite-city-name';
            nameSpan.textContent = historyCity.name;

            const metaParts = [];
            if (historyCity.admin1 && historyCity.admin1 !== historyCity.name) metaParts.push(historyCity.admin1);
            if (historyCity.country) metaParts.push(historyCity.country);
            const metaSpan = document.createElement('span');
            metaSpan.className = 'favorite-city-meta';
            metaSpan.textContent = metaParts.join(', ') || `${historyCity.latitude.toFixed(2)}, ${historyCity.longitude.toFixed(2)}`;

            selectBtn.append(nameSpan, metaSpan);
            selectBtn.addEventListener('click', function () {
                els.searchInput.value = `${historyCity.name}${historyCity.country ? ', ' + historyCity.country : ''}`;
                loadCityWeather(historyCity, { recordHistory: true });
            });

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'favorite-remove-btn';
            removeBtn.setAttribute('aria-label', `Hapus ${historyCity.name} dari riwayat pencarian`);
            removeBtn.title = `Hapus ${historyCity.name} dari riwayat`;
            removeBtn.textContent = '×';
            removeBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                removeSearchHistoryItem(historyCity);
            });

            chip.append(selectBtn, removeBtn);
            fragment.appendChild(chip);
        });

        els.searchHistoryList.appendChild(fragment);
    }

    function initSearchHistory() {
        state.searchHistory = loadSearchHistoryFromStorage();
        renderSearchHistory();

        if (els.clearHistoryBtn) {
            els.clearHistoryBtn.addEventListener('click', clearAllSearchHistory);
        }
    }

    /* ------------------------------------------------------------------
       API Calls (Weather & Air Quality)
       ------------------------------------------------------------------ */
    function buildApiUrl(endpoint, params) {
        const url = new URL(endpoint, API_BASE_URL);
        if (params) {
            url.search = params.toString();
        }
        return url.href;
    }

    async function fetchJson(url, options = {}) {
        const timeoutMs = options.timeoutMs || API_TIMEOUT_MS;
        const externalSignal = options.signal || null;
        const networkErrorMsg = options.networkErrorMsg
            || 'Tidak dapat terhubung ke server lokal. Pastikan Apache atau PHP server berjalan.';
        const controller = new AbortController();
        let timedOut = false;

        const onExternalAbort = function () {
            controller.abort();
        };

        if (externalSignal) {
            if (externalSignal.aborted) {
                const abortErr = new Error('Permintaan dibatalkan.');
                abortErr.isAborted = true;
                throw abortErr;
            }
            externalSignal.addEventListener('abort', onExternalAbort, { once: true });
        }

        const timeoutId = setTimeout(function () {
            timedOut = true;
            controller.abort();
        }, timeoutMs);

        let res;
        try {
            res = await fetch(url, {
                method: 'GET',
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
        } catch (err) {
            if (err && err.name === 'AbortError') {
                if (timedOut) {
                    throw new Error('Permintaan ke server melebihi batas waktu. Silakan coba lagi.');
                }
                const abortErr = new Error('Permintaan dibatalkan.');
                abortErr.isAborted = true;
                throw abortErr;
            }
            throw new Error(networkErrorMsg);
        } finally {
            clearTimeout(timeoutId);
            if (externalSignal) {
                externalSignal.removeEventListener('abort', onExternalAbort);
            }
        }

        const rawText = await res.text();
        let payload;
        try {
            payload = JSON.parse(rawText);
        } catch (e) {
            throw new Error(`Respons server tidak valid (HTTP ${res.status}).`);
        }

        if (!res.ok || !payload || payload.success === false || payload.error === true) {
            const message = (payload && (payload.reason || payload.error))
                ? String(payload.reason || payload.error)
                : `Permintaan gagal (HTTP ${res.status}).`;
            throw new Error(message);
        }

        return payload;
    }

    async function searchCitiesApi(query) {
        const params = new URLSearchParams({ q: query, count: '8' });
        return fetchJson(buildApiUrl('geocoding.php', params));
    }

    async function getWeatherApi(city, signal) {
        const params = new URLSearchParams({
            lat: String(city.latitude),
            lon: String(city.longitude),
            tz: city.timezone || 'auto',
        });
        return fetchJson(buildApiUrl('weather.php', params), { signal });
    }

    async function getAirQualityApi(city, signal) {
        const url = new URL(AIR_QUALITY_API_URL);
        url.search = new URLSearchParams({
            latitude: String(city.latitude),
            longitude: String(city.longitude),
            current: 'european_aqi,us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,ozone',
            hourly: 'european_aqi,us_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,ozone',
            timezone: 'auto',
            forecast_days: '1',
        }).toString();

        return fetchJson(url.href, {
            signal,
            networkErrorMsg: 'Tidak dapat terhubung ke layanan Open-Meteo Air Quality API.',
        });
    }

    /* ------------------------------------------------------------------
       Air Quality Classification & Rendering (EAQI & US AQI)
       EAQI and US AQI have strictly separate scales and categories.
       ------------------------------------------------------------------ */
    function classifyEuropeanAqi(value) {
        if (value === null || value === undefined || Number.isNaN(Number(value))) {
            return {
                label: 'Tidak Tersedia',
                levelClass: 'aqi-level-unknown',
                percent: 0,
                description: 'Data European AQI tidak tersedia untuk lokasi ini saat ini.',
            };
        }
        const v = Number(value);
        if (v <= 20) {
            return {
                label: 'Good (Baik)',
                levelClass: 'aqi-level-good',
                percent: Math.max(8, Math.min(20, (v / 20) * 20)),
                description: 'Kualitas udara sangat baik (EAQI 0–20). Bebas melakukan aktivitas luar ruang tanpa risiko polusi.',
            };
        }
        if (v <= 40) {
            return {
                label: 'Fair (Cukup Baik)',
                levelClass: 'aqi-level-fair',
                percent: 20 + ((v - 20) / 20) * 20,
                description: 'Kualitas udara cukup baik (EAQI 21–40). Aman untuk aktivitas normal di luar ruangan.',
            };
        }
        if (v <= 60) {
            return {
                label: 'Moderate (Sedang)',
                levelClass: 'aqi-level-moderate',
                percent: 40 + ((v - 40) / 20) * 20,
                description: 'Kualitas udara sedang (EAQI 41–60). Kelompok sensitif sebaiknya mengurangi aktivitas berat di luar.',
            };
        }
        if (v <= 80) {
            return {
                label: 'Poor (Buruk)',
                levelClass: 'aqi-level-poor',
                percent: 60 + ((v - 60) / 20) * 18,
                description: 'Kualitas udara buruk (EAQI 61–80). Pertimbangkan mengurangi aktivitas fisik intensif di luar ruangan.',
            };
        }
        if (v <= 100) {
            return {
                label: 'Very Poor (Sangat Buruk)',
                levelClass: 'aqi-level-very-poor',
                percent: 78 + ((v - 80) / 20) * 14,
                description: 'Kualitas udara sangat buruk (EAQI 81–100). Batasi waktu berada di luar ruang dan gunakan masker pelindung.',
            };
        }
        return {
            label: 'Extremely Poor (Ekstrem)',
            levelClass: 'aqi-level-hazardous',
            percent: 100,
            description: 'Kualitas udara sangat ekstrem (EAQI > 100). Hindari aktivitas luar ruang karena berisiko tinggi bagi kesehatan.',
        };
    }

    function classifyUsAqi(value) {
        if (value === null || value === undefined || Number.isNaN(Number(value))) {
            return {
                label: 'Tidak Tersedia',
                levelClass: 'aqi-level-unknown',
                percent: 0,
                description: 'Data US AQI tidak tersedia untuk lokasi ini saat ini.',
            };
        }
        const v = Number(value);
        if (v <= 50) {
            return {
                label: 'Good (Baik)',
                levelClass: 'aqi-level-good',
                percent: Math.max(8, (v / 50) * 20),
                description: 'Kualitas udara baik (US AQI 0–50). Polusi udara menimbulkan risiko minimal atau tidak ada sama sekali.',
            };
        }
        if (v <= 100) {
            return {
                label: 'Moderate (Sedang)',
                levelClass: 'aqi-level-moderate',
                percent: 20 + ((v - 50) / 50) * 20,
                description: 'Kualitas udara dapat diterima (US AQI 51–100). Individu yang sangat sensitif terhadap polusi dapat terdampak ringan.',
            };
        }
        if (v <= 150) {
            return {
                label: 'Unhealthy for Sensitive Groups',
                levelClass: 'aqi-level-poor',
                percent: 40 + ((v - 100) / 50) * 20,
                description: 'Tidak sehat bagi kelompok sensitif (US AQI 101–150). Anak-anak, lansia, dan penderita asma perlu membatasi aktivitas luar.',
            };
        }
        if (v <= 200) {
            return {
                label: 'Unhealthy (Tidak Sehat)',
                levelClass: 'aqi-level-very-poor',
                percent: 60 + ((v - 150) / 50) * 18,
                description: 'Tidak sehat (US AQI 151–200). Setiap orang dapat mulai merasakan dampak kesehatan; kurangi aktivitas luar ruang.',
            };
        }
        if (v <= 300) {
            return {
                label: 'Very Unhealthy (Sangat Tidak Sehat)',
                levelClass: 'aqi-level-hazardous',
                percent: 78 + ((v - 200) / 100) * 14,
                description: 'Peringatan kesehatan (US AQI 201–300). Risiko gangguan pernapasan meningkat bagi seluruh populasi.',
            };
        }
        return {
            label: 'Hazardous (Berbahaya)',
            levelClass: 'aqi-level-hazardous',
            percent: 100,
            description: 'Kondisi darurat kesehatan (US AQI 301–500). Hindari seluruh aktivitas fisik di luar ruangan.',
        };
    }

    function resolveAirQualitySnapshot(aqPayload) {
        if (!aqPayload || typeof aqPayload !== 'object') {
            return null;
        }
        const current = aqPayload.current || {};
        const hourly = aqPayload.hourly || {};
        const hourlyTimes = Array.isArray(hourly.time) ? hourly.time : [];
        const fallbackIdx = findStartingHourIndex(hourlyTimes, current.time || null);

        function pickMetric(key) {
            if (current[key] !== null && current[key] !== undefined && !Number.isNaN(Number(current[key]))) {
                return Number(current[key]);
            }
            if (Array.isArray(hourly[key]) && hourly[key][fallbackIdx] !== null && hourly[key][fallbackIdx] !== undefined) {
                const n = Number(hourly[key][fallbackIdx]);
                return Number.isNaN(n) ? null : n;
            }
            return null;
        }

        return {
            time: current.time || (hourlyTimes[fallbackIdx] || null),
            european_aqi: pickMetric('european_aqi'),
            us_aqi: pickMetric('us_aqi'),
            pm2_5: pickMetric('pm2_5'),
            pm10: pickMetric('pm10'),
            carbon_monoxide: pickMetric('carbon_monoxide'),
            nitrogen_dioxide: pickMetric('nitrogen_dioxide'),
            ozone: pickMetric('ozone'),
        };
    }

    function formatPollutantValue(val, decimals = 1) {
        if (val === null || val === undefined || Number.isNaN(Number(val))) {
            return '—';
        }
        return Number(val).toFixed(decimals);
    }

    function setAirQualityLoading(isLoading) {
        if (!els.aqiLoading) return;
        els.aqiLoading.hidden = !isLoading;
        if (isLoading) {
            if (els.aqiError) els.aqiError.hidden = true;
            if (els.aqiContent) els.aqiContent.hidden = true;
        }
    }

    function showAirQualityError(message) {
        if (!els.aqiError || !els.aqiErrorMsg) return;
        els.aqiErrorMsg.textContent = message;
        els.aqiError.hidden = false;
        if (els.aqiLoading) els.aqiLoading.hidden = true;
        if (els.aqiContent) els.aqiContent.hidden = true;
    }

    function updateAqiScaleButtons() {
        const isUs = state.aqiScale === AQI_SCALES.usAqi;
        if (els.aqiScaleEaqiBtn) {
            els.aqiScaleEaqiBtn.classList.toggle('is-active', !isUs);
            els.aqiScaleEaqiBtn.setAttribute('aria-pressed', String(!isUs));
        }
        if (els.aqiScaleUsBtn) {
            els.aqiScaleUsBtn.classList.toggle('is-active', isUs);
            els.aqiScaleUsBtn.setAttribute('aria-pressed', String(isUs));
        }
    }

    function renderAirQuality(aqPayload) {
        if (!els.aqiContent) return;

        const snapshot = resolveAirQualitySnapshot(aqPayload);
        if (!snapshot) {
            showAirQualityError('Data kualitas udara tidak tersedia untuk lokasi ini.');
            return;
        }

        const isUsScale = state.aqiScale === AQI_SCALES.usAqi;
        const primaryValue = isUsScale ? snapshot.us_aqi : snapshot.european_aqi;
        const secondaryValue = isUsScale ? snapshot.european_aqi : snapshot.us_aqi;
        const classification = isUsScale
            ? classifyUsAqi(primaryValue)
            : classifyEuropeanAqi(primaryValue);

        if (els.aqiHeroBox) {
            els.aqiHeroBox.className = `aqi-hero-box ${classification.levelClass}`;
        }
        if (els.aqiStandardLabel) {
            els.aqiStandardLabel.textContent = isUsScale
                ? 'US EPA Air Quality Index'
                : 'European AQI (EAQI)';
        }
        if (els.aqiCategoryBadge) {
            els.aqiCategoryBadge.textContent = classification.label;
        }
        if (els.aqiMainValue) {
            els.aqiMainValue.textContent = primaryValue !== null ? String(Math.round(primaryValue)) : '—';
        }
        if (els.aqiAltIndex) {
            const altLabel = isUsScale ? 'EAQI' : 'US AQI';
            const altText = secondaryValue !== null ? String(Math.round(secondaryValue)) : '—';
            els.aqiAltIndex.textContent = `${altLabel}: ${altText}`;
        }
        if (els.aqiUpdatedTime) {
            els.aqiUpdatedTime.textContent = snapshot.time
                ? `Pukul ${formatTimeOnly(snapshot.time)}`
                : 'Real-time';
        }
        if (els.aqiMeterFill) {
            els.aqiMeterFill.style.width = `${Math.max(0, Math.min(100, classification.percent))}%`;
        }
        if (els.aqiMeterLabels) {
            els.aqiMeterLabels.innerHTML = isUsScale
                ? '<span>0 (Good)</span><span>100</span><span>200</span><span>300+</span>'
                : '<span>0 (Good)</span><span>40</span><span>80</span><span>100+</span>';
        }
        if (els.aqiDescription) {
            els.aqiDescription.textContent = classification.description;
        }

        if (els.aqiPm25Val) els.aqiPm25Val.textContent = formatPollutantValue(snapshot.pm2_5, 1);
        if (els.aqiPm10Val) els.aqiPm10Val.textContent = formatPollutantValue(snapshot.pm10, 1);
        if (els.aqiO3Val) els.aqiO3Val.textContent = formatPollutantValue(snapshot.ozone, 1);
        if (els.aqiNo2Val) els.aqiNo2Val.textContent = formatPollutantValue(snapshot.nitrogen_dioxide, 1);
        if (els.aqiCoVal) els.aqiCoVal.textContent = formatPollutantValue(snapshot.carbon_monoxide, 0);

        if (els.aqiError) els.aqiError.hidden = true;
        if (els.aqiLoading) els.aqiLoading.hidden = true;
        els.aqiContent.hidden = false;
    }

    async function loadAirQuality(city) {
        const normalizedCity = normalizeCity(city);
        if (!normalizedCity) return;

        if (state.activeAirQualityController) {
            state.activeAirQualityController.abort();
        }
        const controller = new AbortController();
        state.activeAirQualityController = controller;

        setAirQualityLoading(true);

        try {
            const aqData = await getAirQualityApi(normalizedCity, controller.signal);
            state.airQuality = aqData;
            renderAirQuality(aqData);
        } catch (err) {
            if (err && err.isAborted) {
                return;
            }
            state.airQuality = null;
            showAirQualityError(
                err && err.message
                    ? err.message
                    : 'Gagal memuat data kualitas udara untuk lokasi ini.'
            );
        } finally {
            if (state.activeAirQualityController === controller) {
                state.activeAirQualityController = null;
            }
        }
    }

    function setAqiScale(scale, persist = true) {
        const normalized = scale === AQI_SCALES.usAqi ? AQI_SCALES.usAqi : AQI_SCALES.eaqi;
        state.aqiScale = normalized;

        if (persist) {
            try {
                localStorage.setItem(STORAGE_KEYS.aqiScale, normalized);
            } catch (e) {
                // Ignore storage errors
            }
        }

        updateAqiScaleButtons();
        if (state.airQuality) {
            renderAirQuality(state.airQuality);
        }
    }

    function initAirQuality() {
        try {
            const savedScale = localStorage.getItem(STORAGE_KEYS.aqiScale);
            if (savedScale === AQI_SCALES.usAqi || savedScale === AQI_SCALES.eaqi) {
                state.aqiScale = savedScale;
            }
        } catch (e) {
            // Keep default EAQI
        }

        updateAqiScaleButtons();

        if (els.aqiScaleEaqiBtn) {
            els.aqiScaleEaqiBtn.addEventListener('click', function () {
                setAqiScale(AQI_SCALES.eaqi, true);
            });
        }

        if (els.aqiScaleUsBtn) {
            els.aqiScaleUsBtn.addEventListener('click', function () {
                setAqiScale(AQI_SCALES.usAqi, true);
            });
        }

        if (els.aqiRetryBtn) {
            els.aqiRetryBtn.addEventListener('click', function () {
                if (state.activeCity) {
                    loadAirQuality(state.activeCity);
                }
            });
        }
    }

    /* ------------------------------------------------------------------
       Dashboard Rendering
       ------------------------------------------------------------------ */
    function setLoading(isLoading) {
        els.loading.hidden = !isLoading;
    }

    function showError(message) {
        els.globalAlertMsg.textContent = message;
        els.globalAlert.hidden = false;
    }

    function hideError() {
        els.globalAlert.hidden = true;
    }

    function findStartingHourIndex(hourlyTimes, currentIso) {
        if (!Array.isArray(hourlyTimes) || hourlyTimes.length === 0) return 0;
        if (!currentIso) return 0;
        const currentHourPrefix = currentIso.slice(0, 13);
        const idx = hourlyTimes.findIndex((t) => typeof t === 'string' && t.startsWith(currentHourPrefix));
        return idx >= 0 ? idx : 0;
    }

    function renderHero(city, data) {
        const current = data.current || {};
        const daily = data.daily || {};
        const weatherInfo = getWeatherInfo(current.weather_code);

        const regionParts = [];
        if (city.admin1 && city.admin1 !== city.name) regionParts.push(city.admin1);
        if (city.country) regionParts.push(city.country);

        els.cityName.textContent = city.name;
        els.cityRegion.textContent = regionParts.join(', ') || `${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}`;
        els.localDatetime.textContent = formatLocalDateTime(data.timezone || city.timezone);

        els.weatherIcon.innerHTML = getWeatherSvg(weatherInfo.icon);
        els.temperature.textContent = formatTemp(current.temperature_2m, false);
        els.condition.textContent = weatherInfo.label;
        els.feelsLike.textContent = `Terasa seperti ${formatTemp(current.apparent_temperature, false)}`;

        const sunriseVal = Array.isArray(daily.sunrise) && daily.sunrise[0] ? formatTimeOnly(daily.sunrise[0]) : '—';
        const sunsetVal = Array.isArray(daily.sunset) && daily.sunset[0] ? formatTimeOnly(daily.sunset[0]) : '—';

        els.sunrise.textContent = sunriseVal;
        els.sunset.textContent = sunsetVal;
        els.timezone.textContent = data.timezone_abbreviation || data.timezone || 'UTC';
    }

    function renderMetrics(data, startHourIdx) {
        const current = data.current || {};
        const hourly = data.hourly || {};
        const daily = data.daily || {};

        const humidity = current.relative_humidity_2m;
        els.metricHumidity.textContent = humidity !== null && humidity !== undefined ? `${Math.round(humidity)}%` : '—';
        els.metricHumidityNote.textContent = humidity !== null && humidity !== undefined
            ? (humidity >= 75 ? 'Udara cukup lembap' : (humidity <= 35 ? 'Udara kering' : 'Kelembapan nyaman'))
            : 'Data kelembapan tidak tersedia';

        const windSpeed = current.wind_speed_10m;
        const windDir = current.wind_direction_10m;
        els.metricWindSpeed.textContent = windSpeed !== null && windSpeed !== undefined
            ? `${Number(windSpeed).toFixed(1)} km/h`
            : '—';
        els.metricWindDirection.textContent = `Arah: ${getWindDirectionLabel(windDir)}`;

        const hourlyUv = Array.isArray(hourly.uv_index) ? hourly.uv_index[startHourIdx] : null;
        const dailyMaxUv = Array.isArray(daily.uv_index_max) ? daily.uv_index_max[0] : null;
        els.metricUvIndex.textContent = hourlyUv !== null && hourlyUv !== undefined
            ? `${Number(hourlyUv).toFixed(1)} (${getUvCategory(hourlyUv)})`
            : '—';
        els.metricUvNote.textContent = dailyMaxUv !== null && dailyMaxUv !== undefined
            ? `Maks hari ini: ${Number(dailyMaxUv).toFixed(1)}`
            : 'Maks hari ini: Tidak tersedia';

        const precip = current.precipitation;
        const precipProb = Array.isArray(hourly.precipitation_probability)
            ? hourly.precipitation_probability[startHourIdx]
            : null;
        els.metricPrecipitation.textContent = precip !== null && precip !== undefined
            ? `${Number(precip).toFixed(1)} mm`
            : '—';
        els.metricPrecipitationNote.textContent = precipProb !== null && precipProb !== undefined
            ? `Peluang hujan jam ini: ${Math.round(precipProb)}%`
            : 'Curah hujan saat ini';
    }

    function renderHourlyForecast(data, startHourIdx) {
        const hourly = data.hourly || {};
        const times = Array.isArray(hourly.time) ? hourly.time : [];
        const temps = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
        const codes = Array.isArray(hourly.weather_code) ? hourly.weather_code : [];
        const probs = Array.isArray(hourly.precipitation_probability) ? hourly.precipitation_probability : [];

        const endIdx = Math.min(times.length, startHourIdx + 24);
        const fragment = document.createDocumentFragment();

        for (let i = startHourIdx; i < endIdx; i++) {
            const card = document.createElement('div');
            card.className = 'hourly-card' + (i === startHourIdx ? ' is-now' : '');

            const timeEl = document.createElement('div');
            timeEl.className = 'hourly-time';
            timeEl.textContent = i === startHourIdx ? 'Sekarang' : formatTimeOnly(times[i]);

            const info = getWeatherInfo(codes[i]);
            const iconEl = document.createElement('div');
            iconEl.className = 'hourly-icon';
            iconEl.setAttribute('aria-label', info.label);
            iconEl.innerHTML = getWeatherSvg(info.icon);

            const tempEl = document.createElement('div');
            tempEl.className = 'hourly-temp';
            tempEl.textContent = formatTemp(temps[i], true);

            const precipEl = document.createElement('div');
            precipEl.className = 'hourly-precip';
            precipEl.textContent = probs[i] !== null && probs[i] !== undefined ? `${Math.round(probs[i])}%` : '—';

            card.append(timeEl, iconEl, tempEl, precipEl);
            fragment.appendChild(card);
        }

        els.hourlyList.innerHTML = '';
        els.hourlyList.appendChild(fragment);
    }

    function renderDailyForecast(data) {
        const daily = data.daily || {};
        const times = Array.isArray(daily.time) ? daily.time : [];
        const codes = Array.isArray(daily.weather_code) ? daily.weather_code : [];
        const maxTemps = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
        const minTemps = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];
        const probs = Array.isArray(daily.precipitation_probability_max) ? daily.precipitation_probability_max : [];

        const fragment = document.createDocumentFragment();

        for (let i = 0; i < times.length; i++) {
            const row = document.createElement('div');
            row.className = 'daily-row';

            const dayCol = document.createElement('div');
            dayCol.className = 'daily-day';
            const dayName = document.createElement('span');
            dayName.className = 'daily-day-name';
            dayName.textContent = formatDayLabel(times[i], i);
            const dateSub = document.createElement('span');
            dateSub.className = 'daily-date';
            dateSub.textContent = formatShortDate(times[i]);
            dayCol.append(dayName, dateSub);

            const info = getWeatherInfo(codes[i]);
            const iconCol = document.createElement('div');
            iconCol.className = 'daily-icon';
            iconCol.title = info.label;
            iconCol.innerHTML = getWeatherSvg(info.icon);

            const condCol = document.createElement('div');
            condCol.className = 'daily-condition-wrap';
            const condText = document.createElement('span');
            condText.className = 'daily-condition-text';
            condText.textContent = info.label;
            const precipText = document.createElement('span');
            precipText.className = 'daily-precip';
            precipText.textContent = probs[i] !== null && probs[i] !== undefined
                ? `Hujan ${Math.round(probs[i])}%`
                : 'Peluang hujan —';
            condCol.append(condText, precipText);

            const tempCol = document.createElement('div');
            tempCol.className = 'daily-temps';
            const maxEl = document.createElement('span');
            maxEl.className = 'daily-temp-max';
            maxEl.textContent = formatTemp(maxTemps[i], true);
            const minEl = document.createElement('span');
            minEl.className = 'daily-temp-min';
            minEl.textContent = formatTemp(minTemps[i], true);
            tempCol.append(maxEl, minEl);

            row.append(dayCol, iconCol, condCol, tempCol);
            fragment.appendChild(row);
        }

        els.dailyList.innerHTML = '';
        els.dailyList.appendChild(fragment);
    }

    function renderTemperatureChart(data) {
        if (typeof window.Chart === 'undefined') {
            return;
        }

        const hourly = data.hourly || {};
        const times = Array.isArray(hourly.time) ? hourly.time : [];
        const temps = Array.isArray(hourly.temperature_2m) ? hourly.temperature_2m : [];
        const currentIso = data.current && data.current.time ? data.current.time : null;
        const startIdx = findStartingHourIndex(times, currentIso);
        const endIdx = Math.min(times.length, startIdx + 24);
        const unitSymbol = getTemperatureUnitSymbol(false);

        const labels = [];
        const values = [];
        for (let i = startIdx; i < endIdx; i++) {
            labels.push(formatTimeOnly(times[i]));
            const converted = convertTemperatureValue(temps[i]);
            values.push(converted !== null ? Number(converted.toFixed(1)) : null);
        }

        const isDark = getCurrentTheme() === 'dark';
        const lineColor = isDark ? '#38bdf8' : '#2563eb';
        const fillTop = isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(37, 99, 235, 0.22)';
        const fillBottom = isDark ? 'rgba(56, 189, 248, 0.0)' : 'rgba(37, 99, 235, 0.0)';
        const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.07)';
        const tickColor = isDark ? '#94a3b8' : '#64748b';

        const ctx = els.chartCanvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, 290);
        gradient.addColorStop(0, fillTop);
        gradient.addColorStop(1, fillBottom);

        if (state.tempChart) {
            state.tempChart.destroy();
        }

        state.tempChart = new window.Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: `Temperatur (${unitSymbol})`,
                    data: values,
                    borderColor: lineColor,
                    backgroundColor: gradient,
                    borderWidth: 2.5,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    pointBackgroundColor: lineColor,
                    fill: true,
                    tension: 0.35,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                plugins: {
                    legend: {
                        display: false,
                    },
                    tooltip: {
                        backgroundColor: isDark ? '#1e293b' : '#0f172a',
                        titleColor: '#f8fafc',
                        bodyColor: '#f8fafc',
                        padding: 10,
                        cornerRadius: 10,
                        displayColors: false,
                        callbacks: {
                            label: function (context) {
                                return `Suhu: ${context.parsed.y}${unitSymbol}`;
                            },
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: tickColor,
                            maxTicksLimit: 8,
                            font: { family: "'JetBrains Mono', monospace", size: 11 },
                        },
                    },
                    y: {
                        grid: { color: gridColor },
                        ticks: {
                            color: tickColor,
                            font: { family: "'JetBrains Mono', monospace", size: 11 },
                            callback: function (value) {
                                return `${value}°`;
                            },
                        },
                    },
                },
            },
        });
    }

    async function loadCityWeather(city, options = {}) {
        const normalizedCity = normalizeCity(city);
        if (!normalizedCity) return;

        const shouldRecordHistory = Boolean(options.recordHistory);

        if (state.activeWeatherController) {
            state.activeWeatherController.abort();
        }
        const controller = new AbortController();
        state.activeWeatherController = controller;

        state.activeCity = normalizedCity;
        updateFavoriteButtonState();
        renderFavoriteCities();
        renderSearchHistory();
        hideError();
        setLoading(true);
        els.emptyState.hidden = true;

        // Fetch Air Quality in parallel using the selected city's coordinates
        loadAirQuality(normalizedCity);

        try {
            const response = await getWeatherApi(normalizedCity, controller.signal);
            const data = response && response.data ? response.data : null;
            if (!data || !data.current) {
                throw new Error('Data cuaca dari server tidak lengkap.');
            }
            state.forecast = data;

            try {
                localStorage.setItem(STORAGE_KEYS.city, JSON.stringify(normalizedCity));
            } catch (e) {
                // Ignore storage errors
            }

            if (shouldRecordHistory) {
                recordSearchHistory(normalizedCity);
            }

            const hourlyTimes = data.hourly && Array.isArray(data.hourly.time) ? data.hourly.time : [];
            const currentIso = data.current && data.current.time ? data.current.time : null;
            const startHourIdx = findStartingHourIndex(hourlyTimes, currentIso);

            renderHero(normalizedCity, data);
            renderMetrics(data, startHourIdx);
            renderHourlyForecast(data, startHourIdx);
            renderDailyForecast(data);
            renderTemperatureChart(data);

            els.dashboardContent.hidden = false;
        } catch (err) {
            if (err && err.isAborted) {
                return;
            }
            showError(err && err.message ? err.message : 'Gagal memuat data cuaca.');
            if (!state.forecast) {
                els.dashboardContent.hidden = true;
                els.emptyState.hidden = false;
            }
        } finally {
            if (state.activeWeatherController === controller) {
                state.activeWeatherController = null;
                setLoading(false);
            }
        }
    }

    /* ------------------------------------------------------------------
       City Search Dropdown (Main & Comparison)
       ------------------------------------------------------------------ */
    function renderDropdownState(container, message, isError = false) {
        container.innerHTML = '';
        const div = document.createElement('div');
        div.className = 'search-state-msg' + (isError ? ' is-error' : '');
        div.textContent = message;
        container.appendChild(div);
        container.hidden = false;
    }

    function renderDropdownResults(container, inputEl, results, onSelect) {
        container.innerHTML = '';
        state.activeDropdownIndex = -1;

        if (!results || results.length === 0) {
            renderDropdownState(container, 'Kota tidak ditemukan. Coba kata kunci lain.');
            inputEl.setAttribute('aria-expanded', 'true');
            return;
        }

        const fragment = document.createDocumentFragment();
        results.forEach((city, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'search-result-item';
            btn.setAttribute('role', 'option');
            btn.setAttribute('aria-selected', 'false');
            btn.dataset.index = String(idx);

            const main = document.createElement('div');
            main.className = 'search-result-main';

            const nameSpan = document.createElement('span');
            nameSpan.className = 'search-result-city';
            nameSpan.textContent = city.name;

            const metaParts = [];
            if (city.admin1 && city.admin1 !== city.name) metaParts.push(city.admin1);
            if (city.country) metaParts.push(city.country);
            const metaSpan = document.createElement('span');
            metaSpan.className = 'search-result-meta';
            metaSpan.textContent = metaParts.join(', ') || 'Wilayah tidak diketahui';

            main.append(nameSpan, metaSpan);

            const coordsSpan = document.createElement('span');
            coordsSpan.className = 'search-result-coords';
            coordsSpan.textContent = `${Number(city.latitude).toFixed(2)}, ${Number(city.longitude).toFixed(2)}`;

            btn.append(main, coordsSpan);
            btn.addEventListener('click', function () {
                container.hidden = true;
                inputEl.setAttribute('aria-expanded', 'false');
                onSelect(city);
            });

            fragment.appendChild(btn);
        });

        container.appendChild(fragment);
        container.hidden = false;
        inputEl.setAttribute('aria-expanded', 'true');
    }

    async function performCitySearch(query, container, inputEl, onSelect) {
        const trimmed = query.trim();
        if (trimmed === '') {
            renderDropdownState(container, 'Masukkan nama kota terlebih dahulu.', true);
            inputEl.setAttribute('aria-expanded', 'true');
            return;
        }

        renderDropdownState(container, 'Mencari kota...');
        inputEl.setAttribute('aria-expanded', 'true');

        try {
            const data = await searchCitiesApi(trimmed);
            renderDropdownResults(container, inputEl, data.results || [], onSelect);
        } catch (err) {
            renderDropdownState(container, err.message || 'Gagal mencari kota.', true);
        }
    }

    function setupDropdownKeyboard(inputEl, dropdownEl) {
        inputEl.addEventListener('keydown', function (e) {
            if (dropdownEl.hidden) return;
            const items = dropdownEl.querySelectorAll('.search-result-item');
            if (items.length === 0) {
                if (e.key === 'Escape') {
                    dropdownEl.hidden = true;
                    inputEl.setAttribute('aria-expanded', 'false');
                }
                return;
            }

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                state.activeDropdownIndex = (state.activeDropdownIndex + 1) % items.length;
                updateDropdownSelection(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                state.activeDropdownIndex = (state.activeDropdownIndex - 1 + items.length) % items.length;
                updateDropdownSelection(items);
            } else if (e.key === 'Enter' && state.activeDropdownIndex >= 0) {
                e.preventDefault();
                items[state.activeDropdownIndex].click();
            } else if (e.key === 'Escape') {
                dropdownEl.hidden = true;
                inputEl.setAttribute('aria-expanded', 'false');
            }
        });
    }

    function updateDropdownSelection(items) {
        items.forEach((item, idx) => {
            const selected = idx === state.activeDropdownIndex;
            item.setAttribute('aria-selected', String(selected));
            if (selected) {
                item.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    function handleMainCitySelected(city) {
        els.searchInput.value = `${city.name}${city.country ? ', ' + city.country : ''}`;
        loadCityWeather(city, { recordHistory: true });
    }

    function initSearch() {
        els.searchForm.addEventListener('submit', function (e) {
            e.preventDefault();
            clearTimeout(state.searchDebounce);
            performCitySearch(els.searchInput.value, els.searchResults, els.searchInput, handleMainCitySelected);
        });

        els.searchInput.addEventListener('input', function () {
            clearTimeout(state.searchDebounce);
            const val = els.searchInput.value.trim();
            if (val.length < 2) {
                els.searchResults.hidden = true;
                els.searchInput.setAttribute('aria-expanded', 'false');
                return;
            }
            state.searchDebounce = setTimeout(function () {
                performCitySearch(val, els.searchResults, els.searchInput, handleMainCitySelected);
            }, 350);
        });

        setupDropdownKeyboard(els.searchInput, els.searchResults);

        document.addEventListener('click', function (e) {
            if (!e.target.closest('.search-wrapper')) {
                els.searchResults.hidden = true;
                els.searchInput.setAttribute('aria-expanded', 'false');
            }
            if (!e.target.closest('.compare-search-wrapper')) {
                els.compareResults.hidden = true;
                els.compareInput.setAttribute('aria-expanded', 'false');
            }
        });
    }

    /* ------------------------------------------------------------------
       City Comparison (Max 3 Cities, Real API Data)
       ------------------------------------------------------------------ */
    function showCompareNotice(message) {
        els.compareNotice.textContent = message;
        els.compareNotice.hidden = false;
    }

    function hideCompareNotice() {
        els.compareNotice.hidden = true;
    }

    async function addCityToComparison(city) {
        hideCompareNotice();

        if (state.comparedCities.some((item) => isSameCity(item.city, city))) {
            showCompareNotice(`${city.name} sudah ada di daftar perbandingan.`);
            return;
        }

        if (state.comparedCities.length >= MAX_COMPARE_CITIES) {
            showCompareNotice(`Maksimal ${MAX_COMPARE_CITIES} kota dapat dibandingkan. Hapus salah satu kota terlebih dahulu.`);
            return;
        }

        showCompareNotice(`Mengambil data cuaca aktual untuk ${city.name}...`);

        try {
            let forecastData;
            if (state.activeCity && isSameCity(state.activeCity, city) && state.forecast) {
                forecastData = state.forecast;
            } else {
                const res = await getWeatherApi(city);
                forecastData = res.data;
            }

            state.comparedCities.push({
                city: city,
                forecast: forecastData,
            });
            hideCompareNotice();
            renderCompareGrid();
        } catch (err) {
            showCompareNotice(err.message || `Gagal memuat data cuaca untuk ${city.name}.`);
        }
    }

    function renderCompareGrid() {
        els.compareGrid.innerHTML = '';

        if (state.comparedCities.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'compare-empty';
            empty.innerHTML = 'Belum ada kota yang dibandingkan. Klik <strong>+ Bandingkan Kota Ini</strong> atau cari kota di atas (maksimal 3 kota).';
            els.compareGrid.appendChild(empty);
            return;
        }

        const fragment = document.createDocumentFragment();
        state.comparedCities.forEach((entry, index) => {
            const { city, forecast } = entry;
            const current = forecast.current || {};
            const info = getWeatherInfo(current.weather_code);

            const card = document.createElement('article');
            card.className = 'compare-card';

            const top = document.createElement('div');
            top.className = 'compare-card-top';

            const titleWrap = document.createElement('div');
            const nameEl = document.createElement('h3');
            nameEl.className = 'compare-city-name';
            nameEl.textContent = city.name;
            const countryEl = document.createElement('p');
            countryEl.className = 'compare-city-country';
            countryEl.textContent = [city.admin1, city.country].filter(Boolean).join(', ');
            titleWrap.append(nameEl, countryEl);

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'compare-remove-btn';
            removeBtn.setAttribute('aria-label', `Hapus ${city.name} dari perbandingan`);
            removeBtn.textContent = '×';
            removeBtn.addEventListener('click', function () {
                state.comparedCities.splice(index, 1);
                hideCompareNotice();
                renderCompareGrid();
            });

            top.append(titleWrap, removeBtn);

            const tempRow = document.createElement('div');
            tempRow.className = 'compare-temp-row';
            const iconDiv = document.createElement('div');
            iconDiv.className = 'compare-icon';
            iconDiv.innerHTML = getWeatherSvg(info.icon);
            const tempWrap = document.createElement('div');
            const tempVal = document.createElement('div');
            tempVal.className = 'compare-temp';
            tempVal.textContent = formatTemp(current.temperature_2m, false);
            const condVal = document.createElement('div');
            condVal.className = 'compare-cond';
            condVal.textContent = info.label;
            tempWrap.append(tempVal, condVal);
            tempRow.append(iconDiv, tempWrap);

            const stats = document.createElement('div');
            stats.className = 'compare-stats';

            const humDiv = document.createElement('div');
            const humLabel = document.createElement('div');
            humLabel.className = 'compare-stat-label';
            humLabel.textContent = 'Kelembapan';
            const humVal = document.createElement('div');
            humVal.className = 'compare-stat-val';
            humVal.textContent = current.relative_humidity_2m !== null && current.relative_humidity_2m !== undefined
                ? `${Math.round(current.relative_humidity_2m)}%`
                : '—';
            humDiv.append(humLabel, humVal);

            const windDiv = document.createElement('div');
            const windLabel = document.createElement('div');
            windLabel.className = 'compare-stat-label';
            windLabel.textContent = 'Kecepatan Angin';
            const windVal = document.createElement('div');
            windVal.className = 'compare-stat-val';
            windVal.textContent = current.wind_speed_10m !== null && current.wind_speed_10m !== undefined
                ? `${Number(current.wind_speed_10m).toFixed(1)} km/h`
                : '—';
            windDiv.append(windLabel, windVal);

            stats.append(humDiv, windDiv);

            card.append(top, tempRow, stats);
            fragment.appendChild(card);
        });

        els.compareGrid.appendChild(fragment);
    }

    function initComparison() {
        els.addCurrentCompareBtn.addEventListener('click', function () {
            if (state.activeCity) {
                addCityToComparison(state.activeCity);
            }
        });

        els.compareForm.addEventListener('submit', function (e) {
            e.preventDefault();
            clearTimeout(state.compareDebounce);
            performCitySearch(els.compareInput.value, els.compareResults, els.compareInput, function (city) {
                els.compareInput.value = '';
                addCityToComparison(city);
            });
        });

        els.compareInput.addEventListener('input', function () {
            clearTimeout(state.compareDebounce);
            const val = els.compareInput.value.trim();
            if (val.length < 2) {
                els.compareResults.hidden = true;
                els.compareInput.setAttribute('aria-expanded', 'false');
                return;
            }
            state.compareDebounce = setTimeout(function () {
                performCitySearch(val, els.compareResults, els.compareInput, function (city) {
                    els.compareInput.value = '';
                    addCityToComparison(city);
                });
            }, 350);
        });

        setupDropdownKeyboard(els.compareInput, els.compareResults);
    }

    /* ------------------------------------------------------------------
       Initialization
       ------------------------------------------------------------------ */
    function getInitialCity() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.city);
            if (raw) {
                const parsed = normalizeCity(JSON.parse(raw));
                if (parsed) {
                    return parsed;
                }
            }
        } catch (e) {
            // Fall back to default city
        }
        return DEFAULT_CITY;
    }

    function init() {
        initTheme();
        initTemperatureUnit();
        initAirQuality();
        initFavorites();
        initSearchHistory();
        initSearch();
        initComparison();

        els.globalAlertRetry.addEventListener('click', function () {
            loadCityWeather(state.activeCity || getInitialCity());
        });

        loadCityWeather(getInitialCity());
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();