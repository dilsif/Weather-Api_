
const API_KEY = "YOUR_API_KEY_HERE";

const WEATHER_URL =
    "https://weather.indianapi.in";

const FORECAST_URL =
    "https://www.7timer.info/bin/api.pl";

const GEO_URL =
    "https://geocoding-api.open-meteo.com/v1/search";

const cityInput = document.getElementById("cityInput");
const searchForm = document.getElementById("searchForm");
const weatherCard = document.getElementById("weatherCard");
const forecastList = document.getElementById("forecastList");
const weatherSection = document.getElementById("weatherSection");
const loading = document.getElementById("loading");
const errorMsg = document.getElementById("errorMsg");
const favoriteBtn = document.getElementById("favoriteBtn");
const favoritesList = document.getElementById("favoritesList");
const themeBtn = document.getElementById("themeBtn");
const suggestions = document.getElementById("suggestions");

let currentCity = "";
let debounceTimer;

// Fetch current weather
async function getWeather(city) {
    const url =
        `${WEATHER_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`;

    const response = await fetch(url);

    if (!response.ok) {
        if (response.status === 404) {
            throw new Error("City not found!");
        }

        if (response.status === 401) {
            throw new Error("Invalid API key!");
        }

        throw new Error("Weather request failed!");
    }

    const data = await response.json();

    return {
        city: data.name,
        country: data.sys.country,
        temp: Math.round(data.main.temp),
        feelsLike: Math.round(data.main.feels_like),
        description: data.weather[0].description,
        icon: data.weather[0].icon,
        humidity: data.main.humidity,
        windSpeed: data.wind.speed,
        pressure: data.main.pressure
    };
}

// Fetch 5-day forecast
async function getForecast(city) {
    const url =
        `${FORECAST_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Forecast request failed!");
    }

    const data = await response.json();

    // Select one forecast near midday for each day
    const daily = {};

    data.list.forEach(item => {
        const date = item.dt_txt.split(" ")[0];
        const hour = Number(item.dt_txt.split(" ")[1].slice(0, 2));

        if (
            !daily[date] ||
            Math.abs(hour - 12) < Math.abs(daily[date].hour - 12)
        ) {
            daily[date] = {
                item,
                hour
            };
        }
    });

    return Object.values(daily).slice(0, 5).map(({ item }) => ({
        date: item.dt_txt,
        temp: Math.round(item.main.temp),
        min: Math.round(item.main.temp_min),
        max: Math.round(item.main.temp_max),
        description: item.weather[0].description,
        icon: item.weather[0].icon
    }));
}

// Search weather
async function searchWeather(city) {
    city = city.trim();

    if (!city) {
        errorMsg.textContent = "Please enter a city name!";
        errorMsg.hidden = false;
        return;
    }

    if (API_KEY === "YOUR_API_KEY_HERE") {
        errorMsg.textContent = "Please add your OpenWeatherMap API key in script.js";
        errorMsg.hidden = false;
        return;
    }

    errorMsg.hidden = true;
    loading.hidden = false;
    weatherSection.hidden = true;

    try {
        const [weather, forecast] = await Promise.all([
            getWeather(city),
            getForecast(city)
        ]);

        currentCity = weather.city;

        displayWeather(weather);
        displayForecast(forecast);

        weatherSection.hidden = false;
        cityInput.value = weather.city;

    } catch (error) {
        errorMsg.textContent = error.message;
        errorMsg.hidden = false;

    } finally {
        loading.hidden = true;
    }
}

// Display current weather
function displayWeather(weather) {
    weatherCard.innerHTML = `
        <div class="weather-main">
            <img class="weather-icon"
                 src="https://openweathermap.org/img/wn/${weather.icon}@2x.png">

            <div>
                <h2>${weather.city}, ${weather.country}</h2>
                <p>${weather.description}</p>
                <div class="temperature">${weather.temp}°C</div>
            </div>
        </div>

        <div class="weather-details">
            <div class="detail">
                <p>Feels Like</p>
                <h3>${weather.feelsLike}°C</h3>
            </div>

            <div class="detail">
                <p>Humidity</p>
                <h3>${weather.humidity}%</h3>
            </div>

            <div class="detail">
                <p>Wind Speed</p>
                <h3>${weather.windSpeed} m/s</h3>
            </div>

            <div class="detail">
                <p>Pressure</p>
                <h3>${weather.pressure} hPa</h3>
            </div>
        </div>
    `;

    updateFavoriteButton();
}

// Display forecast
function displayForecast(days) {
    forecastList.innerHTML = days.map(day => {
        const date = new Date(day.date.replace(" ", "T"));

        const dayName = date.toLocaleDateString("en-US", {
            weekday: "short"
        });

        return `
            <div class="forecast-card">
                <h3>${dayName}</h3>

                <img src="https://openweathermap.org/img/wn/${day.icon}@2x.png">

                <p>${day.description}</p>

                <h3>${day.max}°C</h3>

                <p>Low ${day.min}°C</p>
            </div>
        `;
    }).join("");
}

// Get favorites from localStorage
function getFavorites() {
    return JSON.parse(
        localStorage.getItem("favorites")
    ) || [];
}

// Add favorite
function addFavorite(city) {
    const favorites = getFavorites();

    if (
        favorites.some(item =>
            item.toLowerCase() === city.toLowerCase()
        )
    ) {
        return;
    }

    favorites.push(city);

    localStorage.setItem(
        "favorites",
        JSON.stringify(favorites)
    );

    loadFavorites();
    updateFavoriteButton();
}

// Remove favorite
function removeFavorite(city) {
    const favorites = getFavorites().filter(
        item => item.toLowerCase() !== city.toLowerCase()
    );

    localStorage.setItem(
        "favorites",
        JSON.stringify(favorites)
    );

    loadFavorites();
    updateFavoriteButton();
}

// Display favorites
function loadFavorites() {
    const favorites = getFavorites();

    if (favorites.length === 0) {
        favoritesList.innerHTML =
            "<p>No favorite cities yet.</p>";
        return;
    }

    favoritesList.innerHTML = favorites.map(city => `
        <div class="favorite-item">
            <button class="favorite-city" data-city="${city}">
                ${city}
            </button>

            <button class="remove-btn" data-remove="${city}">
                ✕
            </button>
        </div>
    `).join("");
}

// Update favorite button
function updateFavoriteButton() {
    const favorites = getFavorites();

    const saved = favorites.some(
        city => city.toLowerCase() === currentCity.toLowerCase()
    );

    favoriteBtn.textContent = saved
        ? "♥ Saved"
        : "♡ Add to Favorites";
}

// Debounced city suggestions
async function fetchSuggestions(city) {
    if (city.length < 2 || API_KEY === "YOUR_API_KEY_HERE") {
        suggestions.innerHTML = "";
        return;
    }

    try {
        const url =
            `${GEO_URL}?q=${encodeURIComponent(city)}&limit=5&appid=${API_KEY}`;

        const response = await fetch(url);

        if (!response.ok) return;

        const data = await response.json();

        suggestions.innerHTML = data.map(place => {
            const label = `${place.name}, ${place.country}`;

            return `
                <button class="suggestion" type="button"
                    data-suggest="${label}">
                    ${label}
                </button>
            `;
        }).join("");

    } catch (error) {
        console.log(error);
    }
}

// Search form event
searchForm.addEventListener("submit", event => {
    event.preventDefault();
    suggestions.innerHTML = "";
    searchWeather(cityInput.value);
});

// Debounce: wait 500ms after typing stops
cityInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);

    debounceTimer = setTimeout(() => {
        fetchSuggestions(cityInput.value);
    }, 500);
});

// Click suggestion
suggestions.addEventListener("click", event => {
    const button = event.target.closest("[data-suggest]");

    if (!button) return;

    cityInput.value = button.dataset.suggest;
    suggestions.innerHTML = "";

    searchWeather(cityInput.value);
});

// Favorite button
favoriteBtn.addEventListener("click", () => {
    addFavorite(currentCity);
});

// Favorite city click or remove
favoritesList.addEventListener("click", event => {
    const cityButton = event.target.closest("[data-city]");
    const removeButton = event.target.closest("[data-remove]");

    if (cityButton) {
        searchWeather(cityButton.dataset.city);
    }

    if (removeButton) {
        removeFavorite(removeButton.dataset.remove);
    }
});

// Theme toggle
themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");

    const dark = document.body.classList.contains("dark");

    themeBtn.textContent = dark ? "☀ Light" : "🌙 Dark";

    localStorage.setItem(
        "theme",
        dark ? "dark" : "light"
    );
});

// Load saved theme
if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
    themeBtn.textContent = "☀ Light";
}

// Load favorites on page refresh
loadFavorites();
updateFavoriteButton();
