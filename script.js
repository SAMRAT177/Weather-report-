/**
 * SkyCast Pro - Core Logic
 * Author: Antigravity AI
 */

const API_KEY = 'f9eced3d4de3d3efa364945ef3ea9c0a';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';
const AIR_POLLUTION_URL = 'https://api.openweathermap.org/data/2.5/air_pollution';

// Selectors
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const weatherCard = document.getElementById('weather-card');
const loader = document.getElementById('loader');
const errorMessage = document.getElementById('error-message');
const forecastSection = document.getElementById('forecast-section');
const forecastContainer = document.getElementById('forecast-container');
const previewBanner = document.getElementById('preview-banner');


// Value Placeholders
const cityName = document.getElementById('city-name');
const countryCode = document.getElementById('country-code');
const tempElement = document.getElementById('temp');
const weatherIcon = document.getElementById('weather-icon');
const weatherCondition = document.getElementById('weather-condition');
const feelsLike = document.getElementById('feels-like');
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('wind-speed');

/**
 * Initialize Live Clock
 */
function updateClock() {
    const now = new Date();
    const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
    const dateOptions = { weekday: 'long', month: 'short', day: '2-digit' };

    document.getElementById('live-time').textContent = now.toLocaleTimeString('en-US', timeOptions);
    document.getElementById('live-date').textContent = now.toLocaleDateString('en-US', dateOptions);
}

setInterval(updateClock, 1000);
updateClock();

/**
 * Main Data Orchestrator
 */
async function fetchWeatherData(city) {
    // Stage Transitions
    loader.classList.remove('hidden');
    weatherCard.classList.add('hidden');
    forecastSection.classList.add('hidden');
    errorMessage.classList.add('hidden');
    previewBanner.classList.add('hidden');


    try {
        // Fetch weather data first to get coordinates
        const weatherRes = await fetch(`${BASE_URL}?q=${city}&appid=${API_KEY}&units=metric&_=${Date.now()}`);

        console.log('Weather API Response Status:', weatherRes.status);

        if (weatherRes.status === 401) {
            throw new Error('API_KEY_INVALID');
        }

        if (!weatherRes.ok) throw new Error('CITY_NOT_FOUND');

        const weatherData = await weatherRes.json();
        console.log('Weather Data:', weatherData);

        // Get coordinates for air quality
        const lat = weatherData.coord.lat;
        const lon = weatherData.coord.lon;

        // Fetch forecast and air quality in parallel
        const [forecastRes, airQualityRes] = await Promise.all([
            fetch(`${FORECAST_URL}?q=${city}&appid=${API_KEY}&units=metric&_=${Date.now()}`),
            fetch(`${AIR_POLLUTION_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&_=${Date.now()}`)
        ]);

        const forecastData = await forecastRes.json();
        const airQualityData = airQualityRes.ok ? await airQualityRes.json() : null;

        updateCurrentWeatherUI(weatherData);
        updateForecastUI(forecastData);
        updateAirQualityUI(airQualityData);

    } catch (error) {
        console.error("SkyCast Error:", error);
        if (error.message === 'API_KEY_INVALID') {
            // Loading Demo Mode seamlessly
            console.log('API Key invalid - loading demo data');
            loadDemoData(city);
            // Show subtle top banner instead of full screen error
            previewBanner.classList.remove('hidden');
            errorMessage.classList.add('hidden');
        } else {
            showErrorStage(error.message);
            previewBanner.classList.add('hidden');
        }
    } finally {
        loader.classList.add('hidden');
    }
}




/**
 * Update Main Weather Dashboard
 */
function updateCurrentWeatherUI(data) {
    cityName.textContent = data.name;
    countryCode.textContent = data.sys.country;
    weatherCondition.textContent = data.weather[0].description;

    humidity.textContent = `${data.main.humidity}%`;
    windSpeed.textContent = `${data.wind.speed} km/h`;
    feelsLike.textContent = `${Math.round(data.main.feels_like)}°C`;
    document.getElementById('pressure').textContent = `${data.main.pressure} hPa`;
    document.getElementById('visibility').textContent = `${(data.visibility / 1000).toFixed(1)} km`;

    // Sunrise & Sunset
    const sunriseTime = new Date(data.sys.sunrise * 1000);
    const sunsetTime = new Date(data.sys.sunset * 1000);
    document.getElementById('sunrise').textContent = sunriseTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    document.getElementById('sunset').textContent = sunsetTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    // Dynamic Icon
    const iconCode = data.weather[0].icon;
    weatherIcon.src = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;

    // Premium Animation
    animateTemperature(tempElement, 0, Math.round(data.main.temp), 1200);

    // Contextual Theme Change
    applyDynamicTheme(data.weather[0].main);

    weatherCard.classList.remove('hidden');
}

/**
 * Update 5-Day Forecast Grid
 */
function updateForecastUI(data) {
    forecastContainer.innerHTML = '';

    // Process list to get daily representative samples (usually 12:00 PM)
    const dailyForecasts = data.list.filter(item => item.dt_txt.includes('12:00:00'));

    dailyForecasts.forEach((day, index) => {
        const date = new Date(day.dt * 1000);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });

        const row = document.createElement('div');
        row.className = 'forecast-row';
        row.style.animationDelay = `${index * 0.1}s`;

        row.innerHTML = `
            <div class="f-day">${dayName}</div>
            <div class="f-icon">
                <img src="https://openweathermap.org/img/wn/${day.weather[0].icon}.png" alt="icon">
            </div>
            <div class="f-temp">${Math.round(day.main.temp)}°C</div>
        `;
        forecastContainer.appendChild(row);
    });

    forecastSection.classList.remove('hidden');
}

/**
 * Update Air Quality UI
 */
function updateAirQualityUI(data) {
    const aqiValue = document.getElementById('aqi-value');
    const aqiLabel = document.getElementById('aqi-label');
    const pm25 = document.getElementById('pm25');
    const pm10 = document.getElementById('pm10');

    if (!data || !data.list || data.list.length === 0) {
        aqiValue.textContent = '--';
        aqiLabel.textContent = 'Unavailable';
        pm25.textContent = '-- μg/m³';
        pm10.textContent = '-- μg/m³';
        return;
    }

    const aqi = data.list[0].main.aqi;
    const components = data.list[0].components;

    // AQI Scale: 1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor
    const aqiLabels = {
        1: { text: 'Good', color: '#22c55e' },
        2: { text: 'Fair', color: '#84cc16' },
        3: { text: 'Moderate', color: '#eab308' },
        4: { text: 'Poor', color: '#f97316' },
        5: { text: 'Very Poor', color: '#ef4444' }
    };

    const aqiInfo = aqiLabels[aqi] || { text: 'Unknown', color: '#9ca3af' };

    aqiValue.textContent = aqi;
    aqiValue.style.color = aqiInfo.color;
    aqiLabel.textContent = aqiInfo.text;
    aqiLabel.style.color = aqiInfo.color;

    pm25.textContent = components.pm2_5.toFixed(1) + ' μg/m³';
    pm10.textContent = components.pm10.toFixed(1) + ' μg/m³';
}

/**
 * Dynamic Theme Engine
 */
function applyDynamicTheme(condition) {
    const body = document.body;
    let gradient = "var(--bg-default)";

    switch (condition.toLowerCase()) {
        case 'clear': gradient = "var(--bg-clear)"; break;
        case 'clouds': gradient = "var(--bg-clouds)"; break;
        case 'rain':
        case 'drizzle':
        case 'thunderstorm': gradient = "var(--bg-rain)"; break;
    }

    body.style.background = gradient;
}

/**
 * Numeric Counting Animation
 */
let currentAnimationFrame = null;

function animateTemperature(element, start, end, duration) {
    // Cancel any existing animation
    if (currentAnimationFrame) {
        cancelAnimationFrame(currentAnimationFrame);
    }

    // Reset to starting value immediately for visible feedback
    element.textContent = start;

    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        element.textContent = Math.floor(progress * (end - start) + start);
        if (progress < 1) {
            currentAnimationFrame = window.requestAnimationFrame(step);
        }
    };
    currentAnimationFrame = window.requestAnimationFrame(step);
}

/**
 * Error Handling
 */
function showErrorStage(errorCode) {
    const errorTitle = document.getElementById('error-title');
    const errorDesc = document.getElementById('error-desc');

    if (errorCode === 'API_KEY_INVALID') {
        errorTitle.textContent = 'API Key Error';
        errorDesc.innerHTML = `This key is not active yet.<br><small>OpenWeather keys can take 2 hours to activate.</small><br><button id="demo-btn" class="retry-btn" style="margin-top: 10px; background: #10b981;">View UI Demo</button>`;

        // Add listener for demo button
        setTimeout(() => {
            const demoBtn = document.getElementById('demo-btn');
            if (demoBtn) demoBtn.onclick = loadDemoData;
        }, 100);

    } else {
        errorTitle.textContent = 'Location Not Found';
        errorDesc.textContent = "We couldn't find that city. Please check the spelling.";
    }

    errorMessage.classList.remove('hidden');
    document.body.style.background = "var(--bg-error)";
}

/**
 * Load Mock Data for UI Demonstration
 * @param {string} city
 */
function loadDemoData(city = "Bangalore") {
    errorMessage.classList.add('hidden');
    weatherCard.classList.remove('hidden');
    forecastSection.classList.remove('hidden');
    document.body.style.background = "var(--bg-default)";

    // Capitalize city
    const displayCity = city.charAt(0).toUpperCase() + city.slice(1);

    const mockWeather = {
        name: displayCity,
        sys: { country: "IN", sunrise: 1705632000, sunset: 1705675200 },
        weather: [{ description: "partly cloudy", main: "Clouds", icon: "02d" }],
        main: { temp: 28, feels_like: 30, humidity: 55, pressure: 1013 },
        wind: { speed: 12.5 },
        visibility: 10000,
        coord: { lat: 12.9716, lon: 77.5946 }
    };

    const mockForecast = {
        list: [
            { dt: Date.now() / 1000 + 86400, dt_txt: "12:00:00", main: { temp: 29 }, weather: [{ icon: "01d", main: "Clear" }] },
            { dt: Date.now() / 1000 + 172800, dt_txt: "12:00:00", main: { temp: 27 }, weather: [{ icon: "02d", main: "Clouds" }] },
            { dt: Date.now() / 1000 + 259200, dt_txt: "12:00:00", main: { temp: 26 }, weather: [{ icon: "03d", main: "Clouds" }] },
            { dt: Date.now() / 1000 + 345600, dt_txt: "12:00:00", main: { temp: 28 }, weather: [{ icon: "01d", main: "Clear" }] },
            { dt: Date.now() / 1000 + 432000, dt_txt: "12:00:00", main: { temp: 30 }, weather: [{ icon: "01d", main: "Clear" }] }
        ]
    };

    const mockAirQuality = {
        list: [{
            main: { aqi: 2 },
            components: { pm2_5: 15.5, pm10: 32.8 }
        }]
    };

    updateCurrentWeatherUI(mockWeather);
    updateForecastUI(mockForecast);
    updateAirQualityUI(mockAirQuality);
}




/**
 * Search Handler
 */
function handleCitySearch() {
    const city = cityInput.value.trim();
    console.log('Searching for city:', city);
    if (city) {
        fetchWeatherData(city);
    }
}

// Global Listeners
searchBtn.addEventListener('click', handleCitySearch);
cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleCitySearch();
});

// Boot Application
window.addEventListener('DOMContentLoaded', () => {
    fetchWeatherData('Bangalore');
});
