// Food database modal
const foodSearchModal = document.getElementById("food-search-modal");
const foodSearchInput = document.getElementById("food-search-input");
const foodSearchMeal = document.getElementById("food-search-meal");
const closeFoodSearch = document.getElementById("close-food-search");
const foodSearchButton = document.getElementById("food-search-button");
const foodSearchResults = document.getElementById("food-search-results");

let selectedMeal = "";

// Manual food entry elements
const openManualFood = document.getElementById("open-manual-food");
const manualFoodForm = document.getElementById("manual-food-form");
const manualFoodName = document.getElementById("manual-food-name");
const manualFoodCalories = document.getElementById("manual-food-calories");
const addManualFood = document.getElementById("add-manual-food");

// Open manual food form
openManualFood.addEventListener("click", () => {
    manualFoodName.value = "";
    manualFoodCalories.value = "";

    manualFoodForm.classList.remove("hidden");
    manualFoodName.focus();
});

// Add manually entered food to diary
addManualFood.addEventListener("click", () => {
    const foodName = manualFoodName.value.trim();
    const calories = Number(manualFoodCalories.value);

    if (!foodName || manualFoodCalories.value === "" || !Number.isFinite(calories) || calories < 0 || !Number.isInteger(calories)) {
        alert("Please enter a food name and a valid whole-number calorie value.");
        return;
    }

    addDatabaseFood(selectedMeal, foodName, calories);

    foodSearchModal.classList.add("hidden");
});

// Add food button listeners
document.querySelectorAll(".add-food").forEach(button => {
    button.addEventListener("click", () => {
        selectedMeal = button.closest(".meal").dataset.meal;

        foodSearchMeal.textContent = `Adding to: ${selectedMeal}`;

        // Clear the previous search
        foodSearchInput.value = "";
        document.getElementById("food-search-results").innerHTML =
            "<p>Search for a food to get started.</p>";

        // Reset manual food entry
        manualFoodName.value = "";
        manualFoodCalories.value = "";
        manualFoodForm.classList.add("hidden");

        foodSearchModal.classList.remove("hidden");

        foodSearchInput.focus();
    });
});

// Close food search
closeFoodSearch.addEventListener("click", () => {
    foodSearchModal.classList.add("hidden");
});

// Combine the original and generated food databases
const allFoodDatabase = [
    ...foodDatabase,
    ...generatedFoodDatabase
];

// Search internal food database
function searchInternalFoodDatabase(searchTerm) {
    const normalisedSearch = searchTerm.toLowerCase().trim();

    return allFoodDatabase.filter(food => {
        const searchableNames = [
            food.name,
            ...food.aliases
        ].map(name => name.toLowerCase());

        return searchableNames.some(name =>
            name.includes(normalisedSearch)
        );
    });
}

// Search Open Food Facts
async function searchOpenFoodFacts() {
const searchTerm = foodSearchInput.value.trim();
foodSearchResults.replaceChildren();

if (!searchTerm) {
    foodSearchResults.textContent = "Please enter a food to search for.";
    return;
}

// Search internal database first
const internalResults = searchInternalFoodDatabase(searchTerm);

internalResults.forEach(food => {
    const result = document.createElement("div");
    result.classList.add("food-result");
    result.style.cursor = "pointer";

    const name = document.createElement("strong");
    name.textContent = food.name;

    const category = document.createElement("p");
    category.textContent = food.category;

    const calories = document.createElement("p");
    calories.textContent = `${food.caloriesPer100g} kcal per 100g`;

    const serving = document.createElement("p");
    serving.textContent = `Serving: ${food.serving.name}`;

    result.append(name, category, calories, serving);

    result.addEventListener("click", () => {
        showFoodQuantityCalculator(
            food.name,
            food.caloriesPer100g,
            food.serving
        );
    });

    foodSearchResults.appendChild(result);
});


const loadingMessage = document.createElement("p");
loadingMessage.textContent = "Searching branded products...";
foodSearchResults.appendChild(loadingMessage);

    try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(searchTerm)}&search_simple=1&action=process&json=1&page_size=10&fields=product_name,brands,nutriments,code`;

        let response;

for (let attempt = 1; attempt <= 2; attempt++) {
    response = await fetch(url);

    if (response.ok) {
        break;
    }

    if (![502, 503, 504].includes(response.status) || attempt === 2) {
        throw new Error(`Open Food Facts returned HTTP ${response.status}`);
    }

    await new Promise(resolve => setTimeout(resolve, 1500));
}

const data = await response.json();
loadingMessage.remove();

// Filter products and calculate relevance scores
const searchWords = searchTerm.toLowerCase().split(/\s+/).filter(Boolean);

const uniqueProducts = new Map();

(data.products || [])
    .filter(product => product.product_name)
    .forEach(product => {
        const name = product.product_name.toLowerCase().trim();
        const brand = (product.brands || "").toLowerCase().trim();

        let score = 0;

        // Exact product name match
        if (name === searchTerm.toLowerCase()) {
            score += 100;
        }
        // Product name starts with search term
        else if (name.startsWith(searchTerm.toLowerCase())) {
            score += 80;
        }
        // Product name contains every search word
        else if (searchWords.every(word => name.includes(word))) {
            score += 60;
        }
        // Partial product name match
        else if (searchWords.some(word => name.includes(word))) {
            score += 30;
        }

        // Brand matching
        if (brand.includes(searchTerm.toLowerCase())) {
            score += 20;
        }

        // Ignore products with no relevant name or brand match
        if (score === 0) {
             return;
        }

        // Slight preference for products with calorie information
        const kcal = product.nutriments?.["energy-kcal_100g"];

        if (kcal != null && Number.isFinite(Number(kcal))) {
            score += 5;
        }

        // Remove duplicate products with the same name and brand
        const productKey = `${name}|${brand}`;

        const existingProduct = uniqueProducts.get(productKey);

        if (!existingProduct || score > existingProduct.score) {
            uniqueProducts.set(productKey, {
                product,
                score
            });
        }
    });

// Sort products from most relevant to least relevant
const products = Array.from(uniqueProducts.values())
    .sort((a, b) => b.score - a.score)
    .map(item => item.product);


if (products.length === 0) {
    const noResults = document.createElement("p");
    noResults.textContent = "No matching branded products found.";
    foodSearchResults.appendChild(noResults);
    return;
}

        

products.forEach(product => {
    const result = document.createElement("div");
    result.classList.add("food-result");
    result.style.cursor = "pointer";

    const name = document.createElement("strong");
    name.textContent = product.product_name;

    const brand = document.createElement("p");
    brand.textContent = product.brands || "Brand not listed";

    const calories = document.createElement("p");
    const kcal = product.nutriments?.["energy-kcal_100g"];

    calories.textContent = kcal != null
        ? `${kcal} kcal per 100g`
        : "Calorie information unavailable";

    result.append(name, brand, calories);

    // Select a food product
    result.addEventListener("click", () => {
        if (kcal == null || !Number.isFinite(Number(kcal))) {
            alert("Calorie information is unavailable for this product.");
            return;
        }

        foodSearchResults.replaceChildren();

        const selectedName = document.createElement("h3");
        selectedName.textContent = product.product_name;

        const calorieInfo = document.createElement("p");
        calorieInfo.textContent = `${kcal} kcal per 100g`;

        const quantityLabel = document.createElement("label");
        quantityLabel.textContent = "Quantity (grams)";

const quantityWrapper = document.createElement("div");
quantityWrapper.classList.add("quantity-wrapper");

const quantityInput = document.createElement("input");
quantityInput.type = "number";
quantityInput.min = "1";
quantityInput.step = "1";
quantityInput.placeholder = "e.g. 150";

const quantityUnit = document.createElement("span");
quantityUnit.textContent = "g";

quantityWrapper.append(quantityInput, quantityUnit);

const calculatedCalories = document.createElement("div");
calculatedCalories.classList.add("calorie-calculation");

const calculationLabel = document.createElement("span");
calculationLabel.textContent = "Calculated calories";

const calculationValue = document.createElement("strong");
calculationValue.textContent = "—";

calculatedCalories.append(calculationLabel, calculationValue);

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.textContent = "Add to diary";
        addButton.disabled = true;

        quantityInput.addEventListener("input", () => {
            const grams = Number(quantityInput.value);

            if (!Number.isFinite(grams) || grams <= 0) {
                calculationValue.textContent = "—";
                addButton.disabled = true;
                return;
            }

            const totalCalories = Math.round(
                (Number(kcal) / 100) * grams
            );

            calculationValue.textContent = `${totalCalories} kcal`;

            addButton.disabled = false;

            addButton.onclick = () => {
                addDatabaseFood(
                    selectedMeal,
                    product.product_name,
                    totalCalories
                );

                foodSearchModal.classList.add("hidden");
            };
        });

        // Display the quantity calculator
        foodSearchResults.append(
            selectedName,
            calorieInfo,
            quantityLabel,
            quantityWrapper,
            calculatedCalories,
            addButton
        );
    });

    // Display the product in the search results
    foodSearchResults.appendChild(result);
});


    } catch (error) {
    loadingMessage.remove();

    const errorMessage = document.createElement("p");
    errorMessage.textContent = "Branded product search is temporarily unavailable.";

    foodSearchResults.appendChild(errorMessage);

    console.error("Food search error:", error);
    }
}

// Search button click
foodSearchButton.addEventListener("click", searchOpenFoodFacts);


function showFoodQuantityCalculator(foodName, caloriesPer100g, serving = null) {
    foodSearchResults.replaceChildren();

    const selectedName = document.createElement("h3");
    selectedName.textContent = foodName;

    const calorieInfo = document.createElement("p");
    calorieInfo.textContent = `${caloriesPer100g} kcal per 100g`;

    const quantityLabel = document.createElement("label");
    quantityLabel.textContent = serving
        ? `Quantity (${serving.name})`
        : "Quantity (grams)";

    const quantityWrapper = document.createElement("div");
    quantityWrapper.classList.add("quantity-wrapper");

    const quantityInput = document.createElement("input");
    quantityInput.type = "number";
    quantityInput.min = "1";
    quantityInput.step = "1";
    quantityInput.placeholder = serving
        ? `e.g. 2`
        : "e.g. 150";

    const quantityUnit = document.createElement("span");
    quantityUnit.textContent = serving ? "units" : "g";

    quantityWrapper.append(quantityInput, quantityUnit);

    const calculatedCalories = document.createElement("div");
    calculatedCalories.classList.add("calorie-calculation");

    const calculationLabel = document.createElement("span");
    calculationLabel.textContent = "Calculated calories";

    const calculationValue = document.createElement("strong");
    calculationValue.textContent = "—";

    calculatedCalories.append(calculationLabel, calculationValue);

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.textContent = "Add to diary";
    addButton.disabled = true;

    quantityInput.addEventListener("input", () => {
        const quantity = Number(quantityInput.value);

        if (!Number.isFinite(quantity) || quantity <= 0) {
            calculationValue.textContent = "—";
            addButton.disabled = true;
            return;
        }

        const grams = serving
            ? quantity * serving.weight
            : quantity;

        const totalCalories = Math.round(
            (Number(caloriesPer100g) / 100) * grams
        );

        calculationValue.textContent = `${totalCalories} kcal`;
        addButton.disabled = false;

        addButton.onclick = () => {
            addDatabaseFood(selectedMeal, foodName, totalCalories);
            foodSearchModal.classList.add("hidden");
        };
    });

    foodSearchResults.append(
        selectedName,
        calorieInfo,
        quantityLabel,
        quantityWrapper,
        calculatedCalories,
        addButton
    );
}

