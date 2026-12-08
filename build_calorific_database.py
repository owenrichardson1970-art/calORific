"""Build a reviewable JavaScript food database from the UK CoFID 2021 workbook.

Keep this script and the workbook in the same folder, then run:
    py build_calorific_database.py

The script deliberately writes to food-data-generated.js rather than
food-data.js, so the existing calORific database is never overwritten.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

import openpyxl

BASE_DIR = Path(__file__).resolve().parent

WORKBOOK = BASE_DIR / "McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021. (1).xlsx"
SHEET_NAME = "1.3 Proximates"
OUTPUT = BASE_DIR.parent / "data" / "food-data-generated.js"
TARGET_COUNT = 220
MINIMUM_REQUIRED = 100

# Category matching uses specific terms and stems. Keep pulses before vegetables
# so terms such as chickpea/peanut are not accidentally classified as vegetables.

CATEGORY_RULES = [
    ("Fruit", [
        "apple", "pear", "banana", "orange", "lemon", "lime", "grape",
        "melon", "strawberry", "blueberry", "raspberry", "blackberry",
        "cherry", "peach", "plum", "apricot", "mango", "pineapple",
        "kiwi", "date", "fig", "nectarine", "clementine", "tangerine",
    ]),
    ("Pulses & Nuts", [
        "lentil", "chickpea", "hummus", "peanut", "almond", "cashew",
        "walnut", "hazelnut", "pistachio", "pecan", "macadamia",
        "seed", "tofu", "soya", "soybean", "kidney bean",
        "baked bean", "haricot bean", "butter bean",
    ]),
    ("Vegetables", [
        "potato", "carrot", "broccoli", "cauliflower", "cabbage",
        "spinach", "lettuce", "tomato", "cucumber", "pepper",
        "onion", "garlic", "peas", "sweetcorn", "courgette",
        "aubergine", "mushroom", "leek", "parsnip", "swede",
        "turnip", "pumpkin", "squash", "asparagus", "celery",
        "beetroot", "radish", "green bean",
    ]),
    ("Meat", [
        "beef", "steak", "mince", "lamb", "pork", "bacon", "ham",
        "sausage", "chicken", "turkey", "duck", "venison", "liver",
        "kidney",
    ]),
    ("Fish & Seafood", [
        "salmon", "tuna", "cod", "haddock", "hake", "trout",
        "mackerel", "sardine", "anchovy", "prawn", "shrimp", "crab",
        "lobster", "mussel", "oyster", "scallop", "squid",
        "swordfish", "pollock", "sea bass",
    ]),
    ("Dairy", [
        "milk", "cheese", "yogurt", "yoghurt", "cream", "butter",
        "egg", "custard", "whey", "fromage frais",
    ]),
    ("Bakery", [
        "bread", "toast", "bagel", "roll", "bun", "croissant",
        "crumpet", "muffin", "pitta", "pita", "wrap", "tortilla",
        "pastry", "scone", "naan", "chapati",
    ]),
    
    ("Breakfast", [
    "porridge",
    "cornflake",
    "muesli",
    "granola",
    "wheat biscuit",
    "breakfast cereal",
    "bran flake",
    "shredded wheat",
    "ready-to-eat cereal",
    "rice cereal",
    "puffed wheat",
    "puffed rice",
    "oatcake",
    "oatcakes",
    ]),

    ("Grains", [
        "rice", "pasta", "noodle", "spaghetti", "macaroni",
        "couscous", "quinoa", "oat", "barley", "wheat", "bulgur",
        "polenta", "semolina",
    ]),
    ("Snacks & Sweets", [
        "chocolate", "crisps", "crisp", "sugar", "jam", "honey",
        "syrup", "ice cream", "pudding", "dessert", "popcorn",
        "confectionery", "fudge", "biscuit", "cookie", "cake",
        "fig roll", "fruit pastille", "fruit gum",
    ]),
    ("Sauces & Condiments", [
        "sauce", "ketchup", "mayonnaise", "mayo", "mustard",
        "dressing", "gravy", "pickle", "chutney", "stock",
        "paste", "relish", "lemon curd",
    ]),
]

# These are approximate everyday serving defaults, not official CoFID serving sizes.
# Anything without a confident match falls back to a 100g portion.

SERVING_HINTS = [
    (["egg"], ("egg", 50)),
    (["bread", "toast"], ("slice", 40)),
    (["banana"], ("medium banana", 118)),
    (["apple"], ("medium apple", 182)),
    (["orange"], ("medium orange", 130)),
    (["clementine", "tangerine"], ("clementine", 75)),
    (["potato"], ("medium potato", 150)),
    (["bagel"], ("bagel", 90)),
    (["croissant"], ("croissant", 60)),
    (["crumpet"], ("crumpet", 55)),
    (["muffin"], ("muffin", 60)),
    (["roll", "bun"], ("roll", 60)),
    (["sausage"], ("sausage", 60)),
    (["bacon", "rasher"], ("rasher", 25)),
    (["cheese"], ("slice", 20)),
    (["yogurt", "yoghurt"], ("pot", 150)),
    (["oat", "porridge"], ("40g portion", 40)),
    (["cornflake", "cereal"], ("30g bowl", 30)),
    (["milk"], ("100ml", 103)),
    (["rice"], ("150g portion", 150)),
    (["pasta", "spaghetti", "macaroni", "noodle"], ("75g dry portion", 75)),
    (["tomato"], ("medium tomato", 100)),
    (["carrot"], ("medium carrot", 60)),
    (["pear"], ("medium pear", 170)),
    (["peach"], ("medium peach", 150)),
    (["plum"], ("plum", 65)),
    (["strawberry"], ("strawberry", 12)),
    (["blueberry"], ("50g handful", 50)),
    (["grape"], ("100g handful", 100)),
    (["chocolate"], ("30g portion", 30)),
    (["crisp"], ("25g bag", 25)),
]


ALCOHOL_PATTERN = re.compile(
    r"\b(beer|lager|ale|wine|cider|spirits|whisky|whiskey|vodka|gin|rum|liqueur)\b",
    re.IGNORECASE,
)


def clean_text(value: object) -> str:
    text = unicodedata.normalize("NFKD", str(value or ""))
    text = "".join(char for char in text if not unicodedata.combining(char))
    return re.sub(r"\s+", " ", text).strip()


def normalise(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.casefold())


def slug(value: str) -> str:
    result = clean_text(value).lower()
    result = re.sub(r"[^a-z0-9]+", "-", result).strip("-")
    return result or "food"


def find_header_columns(ws: openpyxl.worksheet.worksheet.Worksheet):
    """Use the verified CoFID 2021 worksheet layout."""
    header_row = 3
    food_col = 1   # Column B: Food Name
    kcal_col = 12  # Column M: Energy (kcal)

    print("Using verified CoFID columns: Food Name = B, Energy (kcal) = M.")
    return header_row, food_col, kcal_col



def category_for(name: str):
    low = name.casefold()

    exclusions = [
        "lemonade",
        "melon seeds",
    ]

    if any(item in low for item in exclusions):
        return None

    for category, terms in CATEGORY_RULES:
        for term in terms:
            pattern = (
                r"(?<![a-z])"
                + re.escape(term)
                + r"(?:s)?(?![a-z])"
            )

            if re.search(pattern, low):
                return category

    return None

def serving_for(name: str):
    low = name.casefold()
    for terms, serving in SERVING_HINTS:
        if any(term in low for term in terms):
            return {"name": serving[0], "weight": serving[1]}
    return {"name": "100g portion", "weight": 100}


def kcal_number(value):
    if value is None:
        return None
    try:
        number = float(str(value).replace(",", "").strip())
    except (TypeError, ValueError):
        return None
    if number < 0 or number > 1000:
        return None
    return round(number, 1)


def quality_score(name: str):
    """Prefer readable, everyday entries over highly detailed preparations."""
    score = len(name)
    score += name.count(",") * 18
    score += name.count("(") * 12
    score += name.count("/") * 8
    low = name.casefold()
    for detail in ("deep fried", "battered", "restaurant", "takeaway", "branded", "with added"):
        if detail in low:
            score += 30
    return score


def main():
    if not WORKBOOK.exists():
        raise SystemExit(
            "Workbook not found. Put this script in the same folder as:\n"
            f"  {WORKBOOK.name}"
        )

    wb = openpyxl.load_workbook(WORKBOOK, read_only=True, data_only=True)
    try:
        if SHEET_NAME not in wb.sheetnames:
            raise SystemExit(
                f"Worksheet '{SHEET_NAME}' was not found. Available sheets: {', '.join(wb.sheetnames)}"
            )

        ws = wb[SHEET_NAME]
        header_row, name_col, kcal_col = find_header_columns(ws)
        print(f"Reading '{SHEET_NAME}' (food names: column {name_col + 1}; kcal: column {kcal_col + 1}).")

        candidates = []
        seen_names = set()
        skipped_no_kcal = 0
        duplicate_names = 0

        
        for row in ws.iter_rows(min_row=header_row + 1, values_only=True):
            if len(row) <= max(name_col, kcal_col):
                continue

            name = clean_text(row[name_col])
            calories = kcal_number(row[kcal_col])

            if not name:
                continue
            if calories is None:
                skipped_no_kcal += 1
                continue
            if ALCOHOL_PATTERN.search(name):
                continue

            category = category_for(name)

            if category is None:
                category = "Other"

            key = normalise(name)
            if key in seen_names:
                duplicate_names += 1
                continue
            seen_names.add(key)

            aliases = []
            simplified = re.sub(r",.*$", "", name).strip()

            if simplified and simplified.casefold() != name.casefold():
                aliases.append(simplified.casefold())

            candidates.append({
                "id": slug(name),
                "name": name,
                "category": category,
                "caloriesPer100g": calories,
                "serving": serving_for(name),
                "aliases": aliases,
                "_quality": quality_score(name),
            })


       
        # Prepare candidates for filtering and selection.


        # Existing foods already included in calORific.
        existing_foods = {
            "egg",
            "white bread",
            "banana",
            "chicken breast",
            "white rice cooked",
            "pasta cooked",
            "broccoli",
            "potato boiled",
            "semi skimmed milk",
            "cheddar cheese",
            "porridge oats",
            "cornflakes",
            "wheat biscuits",
            "granola",
            "muesli",
            "wholemeal bread",
            "plain bagel",
            "croissant",
            "natural yoghurt",
            "greek style yoghurt",
            "strawberries",
            "blueberries",
        }

        existing_keys = {normalise(name) for name in existing_foods}


        print(f"\nTotal unique CoFID candidates collected: {len(candidates)}")

        # Remove existing foods and count how many were skipped.
        filtered_candidates = []
        skipped_existing = 0

        for item in candidates:
            name_key = normalise(item["name"])

            if name_key in existing_keys:
                skipped_existing += 1
                continue

            filtered_candidates.append(item)

        print(f"Existing foods skipped: {skipped_existing}")

        
        # Sort all suitable foods together, regardless of category.
        selected = sorted(
            filtered_candidates,
            key=lambda item: (
                item["_quality"],
                item["name"].casefold(),
            ),
        )

        # Keep the overall database size within the target.
        selected = selected[:TARGET_COUNT]
        print(f"Candidates remaining after filtering: {len(filtered_candidates)}")
        print(f"Candidates selected for output: {len(selected)}")

        if len(filtered_candidates) > TARGET_COUNT:
            print(
                f"NOTE: {len(filtered_candidates) - TARGET_COUNT} candidates "
                "were left out by the target limit."
            )


        if len(selected) < MINIMUM_REQUIRED:
            raise SystemExit(
                f"Only {len(selected)} suitable foods were found. "
                "No output was written; review the category rules."
            )


        # Make IDs unique, then remove the internal ranking field.
        used_ids = set()
        for item in selected:
            base = item["id"]
            candidate_id = base
            suffix = 2
            while candidate_id in used_ids:
                candidate_id = f"{base}-{suffix}"
                suffix += 1
            item["id"] = candidate_id
            used_ids.add(candidate_id)
            item.pop("_quality", None)

        # A separate variable and filename protect the current 22-entry database.
        js = (
            "// REVIEW FILE: generated from the UK CoFID 2021 dataset.\n"
            "// Energy values are kcal per 100g from the Proximates worksheet.\n"
            "// Serving weights are approximate defaults added by this script; review before use.\n"
            "// This is a candidate list and does NOT replace the existing calORific database.\n"
            "const generatedFoodDatabase = "
            + json.dumps(selected, ensure_ascii=False, indent=4)
            + ";\n"
        )
        OUTPUT.write_text(js, encoding="utf-8")

        counts = Counter(item["category"] for item in selected)
        print(f"\nCreated {OUTPUT} with {len(selected)} candidate foods.")
        print("Category counts:")
        for category, count in sorted(counts.items()):
            print(f"  {category}: {count}")
        print("\nReview notes:")
        print("  - Compare candidates with the existing 22 foods before merging.")
        print("  - Check names, calorie values and serving weights in the generated file.")
        print("  - The source values are per 100g; serving weights are approximate defaults.")
        print(f"  - Rows skipped (missing/unusable kcal): {skipped_no_kcal}")
        print(f"  - Foods assigned to Other: {counts.get('Other', 0)}")
        print(f"  - Duplicate names skipped: {duplicate_names}")
        if len(selected) < TARGET_COUNT:
            print(f"  - NOTE: target was {TARGET_COUNT}; only {len(selected)} suitable records were found.")

    finally:
        wb.close()


if __name__ == "__main__":
    main()
