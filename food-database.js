// Food database modal
const foodSearchModal = document.getElementById("food-search-modal");
const foodSearchInput = document.getElementById("food-search-input");
const foodSearchMeal = document.getElementById("food-search-meal");
const closeFoodSearch = document.getElementById("close-food-search");
const foodSearchButton = document.getElementById("food-search-button");
const foodSearchResults = document.getElementById("food-search-results");

let selectedMeal = "";


// Add food button listeners
document.querySelectorAll(".add-food").forEach(button => {
    button.addEventListener("click", () => {
        selectedMeal = button.closest(".meal").dataset.meal;

        foodSearchMeal.textContent = `Adding to: ${selectedMeal}`;

        // Clear the previous search
        foodSearchInput.value = "";
        document.getElementById("food-search-results").innerHTML =
            "<p>Search for a food to get started.</p>";

        foodSearchModal.classList.remove("hidden");

        foodSearchInput.focus();
    });
});

// Close food search
closeFoodSearch.addEventListener("click", () => {
    foodSearchModal.classList.add("hidden");
});

// Search Open Food Facts
async function searchOpenFoodFacts() {
    const searchTerm = foodSearchInput.value.trim();

    if (!searchTerm) {
        foodSearchResults.textContent = "Please enter a food to search for.";
        return;
    }

    foodSearchResults.textContent = "Searching...";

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

        foodSearchResults.replaceChildren();

        const products = (data.products || []).filter(product =>
            product.product_name
        );

        if (products.length === 0) {
            foodSearchResults.textContent = "No matching products found. Try another search.";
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
        foodSearchResults.textContent =
            "Sorry, something went wrong. Please try again.";
        console.error("Food search error:", error);
    }
}

// Search button click
foodSearchButton.addEventListener("click", searchOpenFoodFacts);
