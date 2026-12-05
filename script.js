
const meals = ["Breakfast", "Lunch", "Dinner", "Snacks"];

let selectedDate = new Date();

const dailyEntries = JSON.parse(localStorage.getItem("dailyEntries")) || {};

// Daily calorie target
let calorieTarget = Number(localStorage.getItem("calorieTarget")) || 2000;

// Format dates consistently
function getDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// Save food diary entries
function saveDailyEntries() {
    localStorage.setItem("dailyEntries", JSON.stringify(dailyEntries));
}

// Generate Monday to Sunday

function renderWeek() {
    const weekContainer = document.getElementById("week-dates");
    const monthLabel = document.getElementById("current-month");

monthLabel.textContent = selectedDate.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric"
});

    weekContainer.innerHTML = "";

    // Start three days before the selected date
    const startDate = new Date(selectedDate);
    startDate.setDate(selectedDate.getDate() - 3);

    // Generate seven dates, with selected date in the middle
    for (let i = 0; i < 7; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);

        const button = document.createElement("button");

        button.className = "date-button";

        if (getDateKey(date) === getDateKey(selectedDate)) {
            button.classList.add("active");
        }

const dateKey = getDateKey(date);
const dayData = dailyEntries[dateKey] || {};

const hasEntries = meals.some(mealName =>
    (dayData[mealName] || []).length > 0
);

button.innerHTML = `
    <span>${date.toLocaleDateString("en-GB", {
        weekday: "short"
    })}</span>

    <strong>${date.getDate()}</strong>

    ${hasEntries ? '<div class="date-dot"></div>' : ''}
`;

        button.addEventListener("click", () => {
            selectedDate = new Date(date);
            renderWeek();
            renderMeals();
        });

        weekContainer.appendChild(button);
    }
}

// Add a food entry
function addFood(mealName) {
    const key = getDateKey(selectedDate);

    if (!dailyEntries[key]) {
        dailyEntries[key] = {};
    }

    if (!dailyEntries[key][mealName]) {
        dailyEntries[key][mealName] = [];
    }

    dailyEntries[key][mealName].push({
        name: "",
        calories: 0
    });

    saveDailyEntries();

    renderMeals();

    const meal = document.querySelector(
        `[data-meal="${mealName}"]`
    );

    meal.querySelector(".food-name:last-of-type")?.focus();
}


// Add a food selected from the food database
function addDatabaseFood(mealName, foodName, calories) {
    const key = getDateKey(selectedDate);

    if (!dailyEntries[key]) {
        dailyEntries[key] = {};
    }

    if (!dailyEntries[key][mealName]) {
        dailyEntries[key][mealName] = [];
    }

    dailyEntries[key][mealName].push({
        name: foodName,
        calories: Math.round(calories)
    });

    saveDailyEntries();
    renderMeals();
}


// Render all meal sections
function renderMeals() {
    const key = getDateKey(selectedDate);
    const dayData = dailyEntries[key] || {};

    let dailyTotal = 0;

    meals.forEach(mealName => {
        const mealSection = document.querySelector(
            `[data-meal="${mealName}"]`
        );

        const foodList = mealSection.querySelector(".food-list");

        const foods = dayData[mealName] || [];

        foodList.innerHTML = "";

        let mealTotal = 0;

        foods.forEach((food, index) => {

            const item = document.createElement("div");

            item.className = "food-item";

            const nameInput = document.createElement("input");
            nameInput.type = "text";
            nameInput.placeholder = "Food name";
            nameInput.className = "food-name";
            nameInput.value = food.name;

nameInput.addEventListener("input", event => {
    food.name = event.target.value;
    saveDailyEntries();
});

const calorieInput = document.createElement("input");
calorieInput.type = "text";
calorieInput.inputMode = "numeric";
calorieInput.maxLength = 4;
calorieInput.placeholder = "Calories";
calorieInput.className = "food-calories";
calorieInput.value = food.calories || "";

calorieInput.addEventListener("input", event => {
    // Allow numbers only, with a maximum of 4 digits
    event.target.value = event.target.value
        .replace(/[^0-9]/g, "")
        .slice(0, 4);

    food.calories = Number(event.target.value) || 0;

    saveDailyEntries();

    // Update totals without rebuilding the input boxes
    updateTotals();
});

            const removeButton = document.createElement("button");
            removeButton.className = "remove-food";
            removeButton.textContent = "×";
            removeButton.type = "button";
            removeButton.title = "Remove food";

removeButton.addEventListener("click", () => {
    foods.splice(index, 1);
    saveDailyEntries();
    renderMeals();
});

            item.appendChild(nameInput);
            item.appendChild(calorieInput);
            item.appendChild(removeButton);

            foodList.appendChild(item);

            mealTotal += Number(food.calories) || 0;
        });

        mealSection.querySelector(".meal-calories").textContent =
            mealTotal.toLocaleString("en-GB");

               dailyTotal += mealTotal;
    });

    // Refresh daily calorie summary
    updateTotals();
}

// Initialise the application
renderWeek();
renderMeals();
updateTotals();


function updateTotals() {
    const key = getDateKey(selectedDate);
    const dayData = dailyEntries[key] || {};

    let dailyTotal = 0;

    meals.forEach(mealName => {
        const foods = dayData[mealName] || [];

        const mealTotal = foods.reduce(
            (total, food) => total + (Number(food.calories) || 0),
            0
        );

        document.querySelector(
            `[data-meal="${mealName}"] .meal-calories`
        ).textContent = mealTotal.toLocaleString("en-GB");

        dailyTotal += mealTotal;
    });

    // Update calorie summary
    document.getElementById("consumed-calories").textContent =
        dailyTotal.toLocaleString("en-GB");

    document.getElementById("calorie-target-display").textContent =
        `/ ${calorieTarget.toLocaleString("en-GB")} kcal`;

    const remaining = calorieTarget - dailyTotal;

    document.getElementById("remaining-calories").textContent =
        remaining >= 0
            ? `${remaining.toLocaleString("en-GB")} kcal remaining`
            : `${Math.abs(remaining).toLocaleString("en-GB")} kcal over target`;

    const percentage = (dailyTotal / calorieTarget) * 100;

    document.getElementById("calorie-progress-bar").style.width =
        `${Math.min(percentage, 100)}%`;

    document.getElementById("calorie-progress-percentage").textContent =
        `${Math.round(percentage)}% of daily target`;
}


// Dark and light mode toggle


const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

function updateThemeButton() {
    const isLightMode = document.body.classList.contains("light-mode");

    themeIcon.textContent = isLightMode ? "☀" : "☾";

    themeToggle.setAttribute(
        "aria-label",
        isLightMode ? "Switch to dark mode" : "Switch to light mode"
    );
}

themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("light-mode");
    updateThemeButton();
});

updateThemeButton();

// Custom calendar

const calendar = document.getElementById("custom-calendar");
const calendarButton = document.getElementById("date-picker-button");
const calendarMonth = document.getElementById("calendar-month");
const calendarGrid = document.getElementById("calendar-grid");

let calendarDate = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    1
);

// Open and close the calendar
calendarButton.addEventListener("click", () => {
    calendar.classList.toggle("hidden");

    if (!calendar.classList.contains("hidden")) {
        calendarDate = new Date(
            selectedDate.getFullYear(),
            selectedDate.getMonth(),
            1
        );

        renderCalendar();
    }
});


// Close calendar when clicking outside it
document.addEventListener("click", event => {
    const clickedInsideCalendar = calendar.contains(event.target);
    const clickedCalendarButton = calendarButton.contains(event.target);

    if (!clickedInsideCalendar && !clickedCalendarButton) {
        calendar.classList.add("hidden");
    }
});


// Previous month
document.getElementById("prev-month").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() - 1);
    renderCalendar();
});

// Next month
document.getElementById("next-month").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() + 1);
    renderCalendar();
});

// Today button
document.getElementById("today-button").addEventListener("click", () => {
    selectedDate = new Date();

    calendarDate = new Date(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        1
    );

    renderWeek();
    renderMeals();
    renderCalendar();

    calendar.classList.add("hidden");
});

// Return to today's date button
document.getElementById("return-today-button").addEventListener("click", () => {
    selectedDate = new Date();

    calendarDate = new Date(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        1
    );

    renderWeek();
    renderMeals();
    renderCalendar();
});

// Render the calendar
function renderCalendar() {
    calendarGrid.innerHTML = "";

    calendarMonth.textContent = calendarDate.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric"
    });

    // Add weekday headings
    const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    weekdays.forEach(day => {
        const heading = document.createElement("div");
        heading.className = "calendar-day weekday";
        heading.textContent = day;

        calendarGrid.appendChild(heading);
    });

    // Find the first day shown in the calendar
    const firstDay = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth(),
        1
    );

    const startingOffset = (firstDay.getDay() + 6) % 7;

    const startDate = new Date(firstDay);
    startDate.setDate(firstDay.getDate() - startingOffset);

    const todayKey = getDateKey(new Date());
    const selectedKey = getDateKey(selectedDate);

    // Generate 42 calendar dates
    for (let i = 0; i < 42; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);

        const dateKey = getDateKey(date);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        button.textContent = date.getDate();

        // Highlight selected date
        if (dateKey === selectedKey) {
            button.classList.add("selected");
        }

        // Highlight today's date
        if (dateKey === todayKey) {
            button.classList.add("today");
        }

        // Fade dates outside the current month
        if (date.getMonth() !== calendarDate.getMonth()) {
            button.classList.add("other-month");
        }

        // Check whether this date contains food entries
        const dayData = dailyEntries[dateKey] || {};

        const hasEntries = meals.some(mealName =>
            (dayData[mealName] || []).length > 0
        );

        if (hasEntries) {
            const dot = document.createElement("div");
            dot.className = "date-dot";
            button.appendChild(dot);
        }

        // Select a date
        button.addEventListener("click", () => {
            selectedDate = new Date(
                date.getFullYear(),
                date.getMonth(),
                date.getDate()
            );

            renderWeek();
            renderMeals();

            calendar.classList.add("hidden");
        });

        calendarGrid.appendChild(button);
    }
}


// Settings functionality

const settingsButton = document.getElementById("settings-button");
const settingsPanel = document.getElementById("settings-panel");
const closeSettings = document.getElementById("close-settings");
const saveSettings = document.getElementById("save-settings");
const calorieTargetInput = document.getElementById("calorie-target-input");

// Open settings
console.log("Settings button:", settingsButton);
console.log("Settings panel:", settingsPanel);

settingsButton.addEventListener("click", () => {
    calorieTargetInput.value = calorieTarget;
    settingsPanel.classList.remove("hidden");
});

// Close settings
closeSettings.addEventListener("click", () => {
    settingsPanel.classList.add("hidden");
});

// Save calorie target
saveSettings.addEventListener("click", () => {
    const newTarget = Number(calorieTargetInput.value);

    if (!Number.isFinite(newTarget) || newTarget <= 0 || !Number.isInteger(newTarget)) {
        alert("Please enter a valid whole-number calorie target.");
        return;
    }

    calorieTarget = newTarget;

    localStorage.setItem("calorieTarget", calorieTarget);

    updateTotals();

    settingsPanel.classList.add("hidden");
});

