"""Build data/hillman-categories.json from the Shopify collection exports in data/raw/.

Output tree: store -> main category -> sub-category -> collections.

Each collection is matched against an ordered list of rules (first match wins).
Rules look at the collection handle and title (lower-cased), so localized titles
(BG, DE, FR, RO) are covered through their handles and local keywords.

Also writes data/taxonomy.json: every category with its name in all languages.
Both files are the seed for Payload CMS (scripts/import-to-payload.ts), which is
where the data is edited afterwards.

Run:  python3 scripts/build_categories.py
"""

import csv
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "hillman-categories.json"
TAXONOMY_OUT = ROOT / "data" / "taxonomy.json"

STORES = [
    {"code": "USA", "name": "Hillman USA", "language": "en"},
    {"code": "UK", "name": "Hillman UK", "language": "en"},
    {"code": "INTL", "name": "Hillman International", "language": "en"},
    {"code": "DE", "name": "Hillman Germany", "language": "de"},
    {"code": "FR", "name": "Hillman France", "language": "fr"},
    {"code": "RO", "name": "Hillman Romania", "language": "ro"},
    {"code": "BG", "name": "Hillman Bulgaria", "language": "bg"},
]

# Main categories -> ordered sub-categories (display order).
# The first sub-category is always the "All ..." one: it holds every collection of the
# main category, including general ones that fit no specific sub-category.
# The first six mirror the columns of the Hillman shop menu. Sub-categories that are
# not in the menu are marked "extra"; they hold collections with no menu slot.
TAXONOMY = {
    "Jackets & Tops": [
        "All Jackets & Tops",
        "Insulated Jackets",
        "Rain Jackets",
        "Down Jackets & Insulators",
        "Wool Jackets & Tops",
        "Softshell & Fleece",
        "Shirts & T-Shirts",
    ],
    "Pants & Bottoms": [
        "All Pants & Bottoms",
        "Insulated Waterproof Pants",
        "Waterproof Rain Pants",
        "Upland Hunting Pants",
        "Base Layer Bottoms",
        "Summer & Lightweight Pants",  # extra
    ],
    "Performance Gear": [
        "All Performance Gear",
        "All Camo Gear",
        "Insulated Camo Jackets",
        "Camo Rain Jackets & Tops",
        "Camo Pants & Bottoms",
        "Outer Layers",
        "Mid-Layers",
        "Base Layers",
        "Headwear",
    ],
    "Shop by Condition": [
        "All Conditions",
        "Hot",
        "Warm",
        "Rain",
        "Cold",
        "Freezing",
        "Heated Gear",  # extra
    ],
    "Shop by Pursuit": [
        "All Pursuits",
        "Elk Hunting",
        "Whitetail",
        "Turkey",
        "Upland",
        "Waterfowl",
        "Bow Hunting",
        "Big Game",  # extra
        "Season's Best Gear",  # extra
    ],
    "Footwear": [
        "All Footwear",
        "Hunting Boots for Men",
        "Insulated Hunting Boots",
        "Waterproof Hunting Boots",
        "Lightweight Hunting Boots",
        "Wide Fit (EE) Hunting Boots",  # extra
        "Hunting Trainers",  # extra
        "Hunting Socks",  # extra
    ],
    "Gear & Accessories": [
        "All Gear & Accessories",
        "Hunting Backpacks & Bags",
        "Cartridge Belts & Pouches",
        "Gun Cases",
        "Raincovers",
        "Safety Gear (Blaze / Hi-Vis)",
    ],
    "Gamewear 3D (Wildlife T-Shirts & Towels)": [
        "All Gamewear 3D",
        "Short Sleeve T-Shirts Europe",
        "Long Sleeve T-Shirts Europe",
        "T-Shirts America",
        "DGT T-Shirts",
        "Hoodies",
        "Towels",
        "Wildlife Themes",
    ],
    "Product Lines & Collections": [
        "All Product Lines & Collections",
        "5WL Alpha Collection",
        "Fusion Collection",
        "DGT Collection",
        "XPR",
        "Summer Collection",
    ],
    "New, Best Sellers & Pre-Order": [
        "All New, Best Sellers & Pre-Order",
        "New Arrivals",
        "Best Sellers",
        "Hot Products",
        "Pre-Order",
    ],
    "Deals": [
        "All Deals",
        "Outlet & Clearance",
        "Hunting Gear Deals",
        "Hunting Sale",
        "Camo Sale (50% Off)",
        "Size Clearance",
        "Black Friday",
        "Christmas & Gifts",
    ],
    "All Products & Feeds (Internal)": [
        "All Products & Feeds",
        "All Products",
        "Marketing Feeds",
        "Other / Uncategorized",
    ],
}

# Menu item -> target collection handle from the menu design (None = no handle given).
# A collection using one of these handles always lands in that menu item.
MENU = {
    ("Jackets & Tops", "All Jackets & Tops"): "hunting-jackets-vests-tops",
    ("Jackets & Tops", "Insulated Jackets"): "insulated-hunting-jackets-cold-weather-camo-gear",
    ("Jackets & Tops", "Rain Jackets"): "waterproof-hunting-jackets-camo-rain-gear",
    ("Jackets & Tops", "Down Jackets & Insulators"): "hunting-down-jackets-puffers-insulation",
    ("Jackets & Tops", "Wool Jackets & Tops"): "wool-hunting-jackets-merino-clothes",
    ("Jackets & Tops", "Softshell & Fleece"): "hunting-softshell-fleece-jackets",
    ("Jackets & Tops", "Shirts & T-Shirts"): "hunting-shirts-camo-t-shirts",
    ("Pants & Bottoms", "All Pants & Bottoms"): "hunting-pants-bibs",
    ("Pants & Bottoms", "Insulated Waterproof Pants"): "insulated-hunting-pants-bibs",
    ("Pants & Bottoms", "Waterproof Rain Pants"): "waterproof-hunting-pants-bibs",
    ("Pants & Bottoms", "Upland Hunting Pants"): "upland-hunting-pants-brush-brier-proof-gear",
    ("Pants & Bottoms", "Base Layer Bottoms"): "hunting-long-johns-base-layer-bottoms",
    ("Performance Gear", "All Camo Gear"): "camo-clothes-hunting-gear",
    ("Performance Gear", "Insulated Camo Jackets"): None,
    ("Performance Gear", "Camo Rain Jackets & Tops"): "camo-jackets-hunting-clothes",
    ("Performance Gear", "Camo Pants & Bottoms"): "camo-pants-hunting-bibs",
    ("Performance Gear", "Outer Layers"): "waterproof-hunting-jackets-pants",
    ("Performance Gear", "Mid-Layers"): "extreme-cold-weather-hunting-clothes-mid-layers",
    ("Performance Gear", "Base Layers"): "hunting-base-layers-merino-wool",
    ("Performance Gear", "Headwear"): "hunting-hats-caps-headwear",
    ("Shop by Condition", "Hot"): "hot-weather-hunting-clothes-gear",
    ("Shop by Condition", "Warm"): "warm-weather-hunting-clothes-gear",
    ("Shop by Condition", "Rain"): "hunting-rain-gear-waterproof-clothes",
    ("Shop by Condition", "Cold"): "cold-weather-hunting-gear-insulated-clothes",
    ("Shop by Condition", "Freezing"): "warmest-hunting-clothes-gear",
    ("Shop by Pursuit", "Elk Hunting"): "elk-hunting-gear-clothes-boots",
    ("Shop by Pursuit", "Whitetail"): "whitetail-deer-hunting-gear",
    ("Shop by Pursuit", "Turkey"): "turkey-hunting-gear-camo-clothes-boots",
    ("Shop by Pursuit", "Upland"): "upland-hunting-gear-boots-clothing",
    ("Shop by Pursuit", "Waterfowl"): "duck-hunting-gear-clothes",
    ("Shop by Pursuit", "Bow Hunting"): "bow-hunting-gear-clothing",
    ("Footwear", "Hunting Boots for Men"): "hunting-boots-men-s-hunt-footwear",
    ("Footwear", "Insulated Hunting Boots"): "insulated-hunting-boots",
    ("Footwear", "Waterproof Hunting Boots"): "waterproof-hunting-boots",
    ("Footwear", "Lightweight Hunting Boots"): "best-lightweight-hunting-boots",
}
MENU_BY_HANDLE = {handle: target for target, handle in MENU.items() if handle}

# Category names per store language. The wording follows the collection titles in each
# store's CSV; headings with no matching title are translated. English stores use the key.
LANGUAGES = ("de", "fr", "ro", "bg")
NAMES = {
    "All Jackets & Tops": ("Alle Jagdjacken & Oberteile", "Toutes les vestes & hauts", "Toate gecile și topurile", "Всички якета и горнища"),
    "All Pants & Bottoms": ("Alle Jagdhosen", "Tous les pantalons", "Toți pantalonii", "Всички панталони"),
    "All Performance Gear": ("Alle Funktionsbekleidung", "Tous les vêtements techniques", "Toată îmbrăcămintea tehnică", "Всичко функционално облекло"),
    "All Conditions": ("Alle Wetterbedingungen", "Toutes les conditions météo", "Toate condițiile de vreme", "Всички метеорологични условия"),
    "All Pursuits": ("Alle Jagdarten", "Tous les types de chasse", "Toate tipurile de vânătoare", "Всички видове лов"),
    "All Footwear": ("Alle Jagdstiefel & Jagdschuhe", "Toutes les chaussures & bottes", "Toată încălțămintea", "Всички обувки"),
    "All Gear & Accessories": ("Alles Jagdzubehör & Jagdausrüstung", "Tout l'équipement & les accessoires", "Toate echipamentele și accesoriile", "Всичко оборудване и аксесоари"),
    "All Product Lines & Collections": ("Alle Kollektionen", "Toutes les collections", "Toate colecțiile", "Всички колекции"),
    "All New, Best Sellers & Pre-Order": ("Alle Neuheiten, Bestseller & Vorbestellungen", "Toutes les nouveautés, meilleures ventes & précommandes", "Toate noutățile, cele mai vândute și precomenzile", "Всички нови, най-продавани и предварителни поръчки"),
    "All Deals": ("Alle Angebote", "Toutes les bonnes affaires & promotions", "Toate ofertele și reducerile", "Всички промо оферти и разпродажби"),
    "All Products & Feeds": ("Alle Produkte & Feeds", "Tous les produits & flux", "Toate produsele și feedurile", "Всички продукти и фийдове"),
    "Jackets & Tops": ("Jagdjacken & Oberteile", "Vestes & Hauts", "Geci și topuri", "Якета и горнища"),
    "Insulated Jackets": ("Winter-Jagdjacken", "Vestes de chasse grand froid", "Geci de vânătoare pentru iarnă", "Зимни ловни якета"),
    "Rain Jackets": ("Regenjacken", "Vestes de pluie", "Geci impermeabile", "Водоустойчиви ловни якета"),
    "Down Jackets & Insulators": ("Daunen- und Steppjacken", "Doudounes & isolation", "Geci și veste cu puf", "Пухени якета и изолация"),
    "Wool Jackets & Tops": ("Loden-, Woll- und Merinobekleidung", "Vestes & hauts en laine mérinos", "Îmbrăcăminte din lână merinos", "Вълнено и мерино облекло"),
    "Softshell & Fleece": ("Softshell- und Fleecejacken", "Softshell & polaire", "Polare și geci softshell", "Софтшел якета и полари"),
    "Shirts & T-Shirts": ("Jagdhemden & T-Shirts", "Chemises & T-shirts", "Bluze și tricouri", "Тениски, блузи и ризи"),
    "Pants & Bottoms": ("Jagdhosen", "Pantalons", "Pantaloni", "Панталони"),
    "Insulated Waterproof Pants": ("Winter-Jagdhosen & Ansitzhosen", "Pantalons isolés & imperméables", "Pantaloni și salopete pentru iarnă", "Зимни панталони и гащеризони"),
    "Waterproof Rain Pants": ("Wasserdichte Regenhosen", "Pantalons de pluie imperméables", "Pantaloni impermeabili", "Водоустойчиви ловни панталони"),
    "Upland Hunting Pants": ("Dornenfeste Jagdhosen", "Pantalons résistants aux broussailles", "Pantaloni rezistenți la tufișuri și spini", "Панталони за храсталаци и тръни"),
    "Base Layer Bottoms": ("Lange Unterhosen & Thermounterhosen", "Caleçons longs", "Colanți termici", "Термо клинове"),
    "Summer & Lightweight Pants": ("Sommer-Jagdhosen", "Pantalons d'été", "Pantaloni de vară", "Летни ловни панталони"),
    "Performance Gear": ("Funktionsbekleidung", "Vêtements techniques", "Îmbrăcăminte tehnică", "Функционално облекло"),
    "All Camo Gear": ("Tarnbekleidung", "Tout le camouflage", "Îmbrăcăminte camuflaj", "Камуфлажно облекло"),
    "Insulated Camo Jackets": ("Winter-Tarnjacken", "Vestes camouflage isolées", "Geci camuflaj pentru iarnă", "Зимни камуфлажни якета"),
    "Camo Rain Jackets & Tops": ("Tarnjacken & Oberteile", "Vestes & hauts camouflage", "Jachete și topuri camuflaj", "Камуфлажни ловни якета"),
    "Camo Pants & Bottoms": ("Tarnhosen", "Pantalons camouflage", "Pantaloni și salopete camuflaj", "Камуфлажни панталони"),
    "Outer Layers": ("Äußere Schichten", "Couches extérieures", "Straturi exterioare", "Външни слоеве"),
    "Mid-Layers": ("Mittlere Schichten", "Couches intermédiaires", "Straturi intermediare", "Междинни слоеве"),
    "Base Layers": ("Thermounterwäsche", "Couches de base", "Straturi de bază", "Базови слоеве и термо бельо"),
    "Headwear": ("Jagdhüte, Caps & Mützen", "Couvre-chefs", "Căciuli și șepci", "Шапки и маски"),
    "Shop by Condition": ("Nach Wetter", "Selon la météo", "În funcție de vreme", "Според времето"),
    "Hot": ("Heißes Wetter", "Temps chaud", "Vreme caldă", "Лятно ловно облекло"),
    "Warm": ("Warmes Wetter", "Été / Automne", "Vreme blândă", "Топло време"),
    "Rain": ("Regenbekleidung", "Vêtements de pluie", "Haine impermeabile", "Водоустойчиви ловни дрехи"),
    "Cold": ("Kaltes Wetter", "Hiver", "Îmbrăcăminte iarnă", "Зимно ловно облекло"),
    "Freezing": ("Extreme Kälte", "Grand froid", "Frig extrem", "Екстремен студ"),
    "Heated Gear": ("Beheizbare Jagdbekleidung", "Vêtements chauffants", "Îmbrăcăminte încălzită", "Облекло с подгряване"),
    "Shop by Pursuit": ("Nach Jagdart", "Par type de chasse", "După tipul de vânătoare", "По вид лов"),
    "Elk Hunting": ("Elchjagd", "Chasse à l'élan", "Vânătoare de elan", "Лов на лос"),
    "Whitetail": ("Hirschjagd", "Chasse au cerf", "Vânătoare de cerb", "Лов на елен"),
    "Turkey": ("Truthahnjagd", "Chasse à la dinde", "Vânătoare de curcan", "Лов на пуйка"),
    "Upland": ("Niederwildjagd", "Chasse au petit gibier", "Vânătoare de vânat mic", "Лов на дребен дивеч"),
    "Waterfowl": ("Entenjagd", "Gibier d'eau", "Vânătoare de rațe", "Лов на патици"),
    "Bow Hunting": ("Bogenjagd", "Chasse à l'arc", "Vânătoare cu arcul", "Лов с лък"),
    "Big Game": ("Hochwildjagd", "Grand gibier", "Vânat mare", "Едър дивеч"),
    "Season's Best Gear": ("Das Beste der Saison", "Le meilleur de la saison", "Echipament esențial pentru sezon", "За всеки ловен сезон"),
    "Footwear": ("Jagdstiefel & Jagdschuhe", "Chaussures & Bottes", "Încălțăminte", "Обувки"),
    "Hunting Boots for Men": ("Jagdstiefel für Herren", "Chaussures & bottes de chasse", "Bocanci și ghete de vânătoare", "Ловни обувки"),
    "Insulated Hunting Boots": ("Isolierte Jagdstiefel", "Bottes de chasse isolées", "Bocanci de vânătoare izolați", "Зимни ловни обувки"),
    "Waterproof Hunting Boots": ("Wasserdichte Jagdstiefel", "Bottes de chasse imperméables", "Bocanci de vânătoare impermeabili", "Водоустойчиви ловни обувки"),
    "Lightweight Hunting Boots": ("Leichte Jagdstiefel", "Bottes de chasse légères", "Bocanci de vânătoare ușori", "Леки ловни обувки"),
    "Wide Fit (EE) Hunting Boots": ("Jagdstiefel für breite Füße (EE)", "Bottes et chaussures larges (EE)", "Bocanci pentru picior lat (EE)", "Обувки за широко ходило (ЕЕ)"),
    "Hunting Trainers": ("Jagd-Sportschuhe", "Baskets de chasse", "Pantofi sport de vânătoare", "Ловни маратонки"),
    "Hunting Socks": ("Jagdsocken", "Chaussettes de chasse", "Șosete de vânătoare", "Ловни чорапи"),
    "Gear & Accessories": ("Jagdzubehör & Jagdausrüstung", "Équipement & Accessoires", "Echipament și accesorii", "Оборудване и аксесоари"),
    "Hunting Backpacks & Bags": ("Jagdrucksäcke", "Sacs à dos", "Rucsacuri de vânătoare", "Ловни раници"),
    "Cartridge Belts & Pouches": ("Patronengürtel & Patronenetuis", "Porte-cartouches", "Cartușiere", "Паласки и патрондаши"),
    "Gun Cases": ("Gewehrfutterale", "Étuis à fusil", "Huse pentru armă", "Калъфи за оръжие"),
    "Raincovers": ("Regenhüllen", "Housses de pluie", "Huse de ploaie", "Дъждобрани"),
    "Safety Gear (Blaze / Hi-Vis)": ("Sicherheitsausrüstung", "Équipement de sécurité", "Echipament de siguranță", "Оборудване за безопасност"),
    "Gamewear 3D (Wildlife T-Shirts & Towels)": ("Gamewear 3D (Wildtier-T-Shirts & Handtücher)", "Gamewear 3D (T-shirts et serviettes)", "Gamewear 3D (tricouri și prosoape)", "Gamewear 3D (тениски и хавлии с дивеч)"),
    "All Gamewear 3D": ("Alle Gamewear 3D", "Tout Gamewear 3D", "Toate Gamewear 3D", "Всички Gamewear 3D"),
    "Short Sleeve T-Shirts Europe": ("Kurzarm-T-Shirts Europa", "T-shirts manches courtes Europe", "Tricouri mânecă scurtă Europa", "Тениски къс ръкав Европа"),
    "Long Sleeve T-Shirts Europe": ("Langarmshirts Europa", "T-shirts manches longues Europe", "Tricouri mânecă lungă Europa", "Тениски дълъг ръкав Европа"),
    "T-Shirts America": ("T-Shirts Amerika", "T-shirts America", "Tricouri America", "Тениски Америка"),
    "DGT T-Shirts": ("DGT T-Shirts", "T-shirts DGT", "Tricouri DGT", "Тениски DGT"),
    "Hoodies": ("Hoodies", "Hoodies", "Hanorace", "Суитшърти с качулка"),
    "Towels": ("Handtücher", "Serviettes", "Prosoape", "Хавлии"),
    "Wildlife Themes": ("Wildtier-Motive", "Faune sauvage", "Animale sălbatice", "Теми с дивеч"),
    "Product Lines & Collections": ("Kollektionen", "Collections", "Colecții", "Колекции"),
    "5WL Alpha Collection": ("5WL Alpha Kollektion", "Collection 5WL Alpha", "Colecția 5WL Alpha", "Колекция 5WL Алфа"),
    "Fusion Collection": ("Fusion Collection", "Fusion Collection", "Fusion Collection", "Колекция Fusion"),
    "DGT Collection": ("DGT Kollektion", "DGT Collection", "Colecția DGT", "DGT колекция"),
    "XPR": ("XPR", "XPR", "XPR", "XPR"),
    "Summer Collection": ("Sommerkollektion", "Collection Été", "Colecția de vară", "Лятна колекция"),
    "New, Best Sellers & Pre-Order": ("Neuheiten, Bestseller & Vorbestellung", "Nouveautés, Meilleures ventes & Précommande", "Noutăți, cele mai vândute și precomenzi", "Нови, най-продавани и предварителни поръчки"),
    "New Arrivals": ("Neue Jagdausrüstung", "Nouveaux équipements", "Echipament nou", "Нова ловна екипировка"),
    "Best Sellers": ("Bestseller", "Meilleures ventes", "Cele mai vândute", "Най-продавани"),
    "Hot Products": ("HOT Products", "Produits phares", "Produse populare", "Горещи продукти"),
    "Pre-Order": ("Vorbesteller-Kollektion", "Collection Précommande", "Precomandă", "Предварителна поръчка"),
    "Deals": ("Angebote", "Bonnes affaires & Promotions", "Oferte și reduceri", "Промо оферти и разпродажби"),
    "Outlet & Clearance": ("Outlet & Sale", "Fins de série", "Outlet", "Аутлет"),
    "Hunting Gear Deals": ("Top-Angebote für Jäger", "Bonnes affaires chasse", "Oferte de vânătoare", "Промо оферти"),
    "Hunting Sale": ("Hunting Sale", "Hunting Sale", "Reduceri de vânătoare", "Ловна разпродажба"),
    "Camo Sale (50% Off)": ("Camo Sale (-50 %)", "Liquidation camouflage (-50 %)", "Vânzare finală de camuflaj (-50%)", "Разпродажба на камуфлаж (-50%)"),
    "Size Clearance": ("Restgrößen", "Promotions par taille", "Lichidare pe mărimi", "Разпродажба по размер"),
    "Black Friday": ("Black Friday", "Black Friday", "Black Friday", "Черен петък"),
    "Christmas & Gifts": ("Weihnachts- und Neujahrsgeschenke", "Cadeaux de Noël et du Nouvel An", "Cadouri de Crăciun și Anul Nou", "Коледни и новогодишни подаръци"),
    "All Products & Feeds (Internal)": ("Alle Produkte & Feeds (intern)", "Tous les produits & flux (interne)", "Toate produsele și feedurile (intern)", "Всички продукти и фийдове (вътрешни)"),
    "All Products": ("Alle Produkte", "Tous les produits", "Toate produsele", "Всички продукти"),
    "Marketing Feeds": ("Marketing-Feeds", "Flux marketing", "Feeduri de marketing", "Маркетингови фийдове"),
    "Other / Uncategorized": ("Sonstiges", "Autres", "Altele", "Други"),
}


def local_name(name: str, language: str) -> str:
    return name if language == "en" else NAMES[name][LANGUAGES.index(language)]


J = "Jackets & Tops"
P = "Pants & Bottoms"
PG = "Performance Gear"
W = "Shop by Condition"
HT = "Shop by Pursuit"
F = "Footwear"
A = "Gear & Accessories"
G = "Gamewear 3D (Wildlife T-Shirts & Towels)"
L = "Product Lines & Collections"
N = "New, Best Sellers & Pre-Order"
SA = "Deals"
X = "All Products & Feeds (Internal)"

# Exact handle -> (main, sub). Checked before the regex rules.
EXACT = {
    "all": (X, "All Products"),
    "main-related": (X, "Other / Uncategorized"),
    "thighs": (X, "Other / Uncategorized"),
    "tieniska": (J, "Shirts & T-Shirts"),
    "t-shirt": (J, "Shirts & T-Shirts"),
    "shirt": (J, "Shirts & T-Shirts"),
    "shirts": (J, "Shirts & T-Shirts"),
    "smart-collection": (J, "Shirts & T-Shirts"),
    "smart-collection-2": (J, "Shirts & T-Shirts"),
    "shirts-t-shirts": (J, "Shirts & T-Shirts"),
    "hoodie": (J, "Softshell & Fleece"),
    "vests": (J, "All Jackets & Tops"),
    "jackets": (J, "All Jackets & Tops"),
    "jackets-coats": (J, "All Jackets & Tops"),
    "pants": (P, "All Pants & Bottoms"),
    "pants-shorts": (P, "All Pants & Bottoms"),
    "hunting-pants": (P, "All Pants & Bottoms"),
    "summer-pants": (P, "Summer & Lightweight Pants"),
    "winter": (W, "Cold"),
    "summer": (W, "Hot"),
    "summer-outffit": (L, "Summer Collection"),
    "hunting-gear": (A, "All Gear & Accessories"),
    "underwear": (PG, "Base Layers"),
    "underwear-1": (PG, "Base Layers"),
    "merino": (J, "Wool Jackets & Tops"),
    "boots": (F, "Hunting Boots for Men"),
    "footwear": (F, "Hunting Boots for Men"),
    "big-game": (HT, "Big Game"),
    "waterfowls": (HT, "Waterfowl"),
    "wind": (PG, "Outer Layers"),
    "insulation": (J, "Down Jackets & Insulators"),
    "insulation-windproof": (J, "Down Jackets & Insulators"),
    "insulation-down": (J, "Down Jackets & Insulators"),
    "insulation-bottoms": (P, "Insulated Waterproof Pants"),
    "concealment": (PG, "All Camo Gear"),
    "concealment-1": (PG, "All Camo Gear"),
    "fleece": (J, "Softshell & Fleece"),
    "towels": (G, "Towels"),
    "towel": (G, "Towels"),
    "european-wildlife": (G, "Wildlife Themes"),
    "wolf": (G, "Wildlife Themes"),
    "cheetah": (G, "Wildlife Themes"),
    "gamewear-3d": (G, "All Gamewear 3D"),
    "gamewear-3d-1": (G, "All Gamewear 3D"),
    "all-t-shirts": (G, "All Gamewear 3D"),
    "hot": (N, "Hot Products"),
    "50": (SA, "Camo Sale (50% Off)"),
    "2025": (N, "New Arrivals"),
    "2026": (N, "New Arrivals"),
    "allsizes": (SA, "Outlet & Clearance"),
    "custom-collection": (F, "Wide Fit (EE) Hunting Boots"),
    "custom-collection-1": (SA, "Christmas & Gifts"),
    "discount-hunting-gear-sale": (N, "Pre-Order"),
    "base-layers": (PG, "Base Layers"),
    "s-base-layers": (PG, "Base Layers"),
    "all-base-layers": (PG, "Base Layers"),
    "cartridge-belts": (A, "Cartridge Belts & Pouches"),
    "raincover": (A, "Raincovers"),
    "guncase": (A, "Gun Cases"),
    "guncases": (A, "Gun Cases"),
    "accessories": (A, "All Gear & Accessories"),
    "all-accessories": (A, "All Gear & Accessories"),
    "safety-gear": (A, "Safety Gear (Blaze / Hi-Vis)"),
    "safety-gear-w": (A, "Safety Gear (Blaze / Hi-Vis)"),
    "s-safety": (A, "Safety Gear (Blaze / Hi-Vis)"),
    "w-headwear": (PG, "Headwear"),
    "s-headwear": (PG, "Headwear"),
    "headwear": (PG, "Headwear"),
    "merino-beanie": (PG, "Headwear"),
    "hunting-gear-deals": (SA, "Hunting Gear Deals"),
    "deals": (SA, "Hunting Gear Deals"),
    "best-gear-for-elk-deer-turkey-duck-hunting-season-dates-essentials": (HT, "Season's Best Gear"),
    "grosser-camo-sale-50-gunstiger": (SA, "Camo Sale (50% Off)"),
    "mens-hunting-suit-camo-clothes-set": (PG, "All Camo Gear"),
    "hunting-camo-jackets-pants-best-camouflage-clothes-and-waterproof-gear": (PG, "All Camo Gear"),
    "camo-clothes-gear": (PG, "All Camo Gear"),
    "hunting-camo-clothes-camouflage": (PG, "All Camo Gear"),
    "tarnbekleidung-jagd": (PG, "All Camo Gear"),
    "tarnbekleidung-jagd-tarnjacken-camouflage-jagdbekleidung": (PG, "All Camo Gear"),
    "kamuflazhni-lovni-yaketa": (PG, "Camo Rain Jackets & Tops"),
    "beste-outdoor-ausruestung-camouflage-tarnkleidung-jagd-wildschweine-entenjagd-damen-herren-hillman": (HT, "Season's Best Gear"),
    "evtini-lovni-drehi-oborudvane-lov-pantaloni-teniski-iake-yake-vseki-loven-sezon": (HT, "Season's Best Gear"),
    "le-meilleur-de-la-saison-equipement-essentiel-pour-la-chasse-a-lelan-au-cerf-au-chevreuil-au-sanglier-a-la-dinde-et-au-canard": (HT, "Season's Best Gear"),
    "outdoor-jagdbekleidung-sommer-jagdhosen-langarmshirts-jagd-t-shirts-damen-herren-hillman": (W, "Hot"),
    "termo-izolatori-lovni-drehi": (PG, "Base Layers"),
    "jagdbekleidung-fur-extremes-kaltes-wetter-mittlere-schichten": (PG, "Mid-Layers"),
    "extreme-cold-weather-hunting-clothes-mid-layers": (PG, "Mid-Layers"),
    "vulneno-lovno-obleklo": (J, "Wool Jackets & Tops"),
    "jagd-lodenjacken-herren-jagdpullover-woll-jagdbekleidung": (J, "Wool Jackets & Tops"),
    "lovni-drehi-vodoustoichivi": (W, "Rain"),
    "summer-autumn-1": (W, "Warm"),
    "spring-autumn-1": (W, "Warm"),
    "lyatno-lovno-obleklo": (W, "Hot"),
    "all-winter-gear": (W, "Cold"),
    "zimno-lovno-obleklo-lovni-drehi-zima": (W, "Cold"),
    "fusion-junior": (L, "Fusion Collection"),
    "dgt-collection": (L, "DGT Collection"),
    # weather-themed collections whose handles mention pants/jackets
    "best-warm-hot-weather-hunting-clothes-gear-pants-vests-jackets-t-shirts": (W, "Hot"),
    "summer-hunting-jacket-trousers-vests-shirts-uk": (W, "Hot"),
    "vetements-et-equipements-de-chasse-pour-temps-chaud-et-tempere-pantalons-gilets-vestes-chemises-et-t-shirts": (W, "Hot"),
    "cele-mai-bune-haine-vanatoare-vreme-calda-pantaloni-geci-jachete-bluze-tricouri": (W, "Hot"),
    "summer-hunting-pants-hot-weather-gear": (W, "Hot"),
    "lightweight-hunting-pants-warm-weather-clothes": (W, "Warm"),
    # general rain gear (not jacket-specific)
    "hunting-rain-gear-waterproof-clothes": (W, "Rain"),
    "lightweight-waterproof-hunting-rain-gear-camo-shooting-clothes-camouflage-rainwear": (W, "Rain"),
    "waterproof-gear-hunting-clothes": (W, "Rain"),
    "regenbekleidung-jagdbekleidung": (W, "Rain"),
    "vetements-de-pluie-de-chasse-ultra-legers-et-impermeables-vetements-de-chasse-camouflage-durables-et-impermeables": (W, "Rain"),
    "rain-protection": (W, "Rain"),
    # jackets
    "hunting-jackets-men-s": (J, "All Jackets & Tops"),
    "s-jackets-and-vests": (J, "All Jackets & Tops"),
    # pants
    "insulated-waterproof-hunting-trousers": (P, "Insulated Waterproof Pants"),
    "waterproof-insulated-hunting-pants-camo-bibs-cold-weather-overalls": (P, "Insulated Waterproof Pants"),
    "best-waterproof-insulated-hunting-pants-camo-bibs-cold-weather-overalls": (P, "Insulated Waterproof Pants"),
    "waterproof-hunting-pants-camo-rain-gear": (P, "Waterproof Rain Pants"),
    # shirts that also mention base layers
    "camo-hunting-t-shirts-merino-wool-base-layers-thermal-underwear": (J, "Shirts & T-Shirts"),
    "hunting-t-shirts-merino-wool-base-layers-thermal-underwear": (J, "Shirts & T-Shirts"),
    # accessories
    "beste-jagdausruestung-jagdzubehoer-jaeger-hochwertig-ausruestung-jagd-ausruestung-patronenetui-patronenguertel-testsieger-jagdmesser": (A, "All Gear & Accessories"),
    "lovno-oborudvane-kalaf-puska-carabina-patrondash-ranici-lov": (A, "All Gear & Accessories"),
    "best-hunting-equipment-quality-accessories-shotgun-rifle-pouch-cartridge-belts-stock-protector": (A, "All Gear & Accessories"),
    # base layers / mid layers
    "sous-vetements-de-chasse-en-laine-merinos-sous-vetements-les-plus-chauds-sous-couches-thermiques": (PG, "Base Layers"),
    "haine-vanatoare-lana-merino-cel-mai-bun-strat-intermediar-de-izolare": (PG, "Mid-Layers"),
    # gamewear t-shirts & towels combined
    "gamewear-wildlife-t-shirts-towels-elk-red-deer-roe-deer-wild-boar": (G, "All Gamewear 3D"),
    "haine-game-tricouri-vanatoare-fauna-salbatica-prosoape-cerb-caprioara-mistret": (G, "All Gamewear 3D"),
    # insulated camo jackets (the remaining camo jackets fall under rain jackets & tops)
    "camo-hunting-jackets": (PG, "Insulated Camo Jackets"),
    "camo-mens-hunting-jacket": (PG, "Insulated Camo Jackets"),
    "tarnjacken-tarnkleidung-winter": (PG, "Insulated Camo Jackets"),
    # titled "Waterproof Hunting Outer Layers" in the USA store
    "waterproof-hunting-clothes": (PG, "Outer Layers"),
    # general winter clothing whose handle mentions jackets
    "winter-shooting-clothing-uk-waterproof-hunting-jackets": (W, "Cold"),
    # merino thermal underwear
    "thermounterwaesche-merino-wolle-herren-jagdbekleidung": (PG, "Base Layers"),
    # footwear
    "wide-fit-hunting-boots": (F, "Hunting Boots for Men"),
}

# Ordered regex rules: (main, sub, pattern). Matched against "handle | title" lower-cased.
RULES = [
    # --- internal feeds ---
    (X, "Marketing Feeds", r"fb-feed|facebook-feed|gads-|google-feed"),
    # --- sales & promotions ---
    (SA, "Black Friday", r"black-friday|cheren-petak"),
    (SA, "Christmas & Gifts", r"christmas|noel|craciun|weihnacht|gifts-for-hunters|cadeaux|cadouri"),
    (SA, "Camo Sale (50% Off)", r"camo-blow-out|liquidation-camouflage|vanzare-finala-de-camuflaj|discount-camo-gear"),
    (SA, "Size Clearance", r"^(s|m|l|xl|2xl|3xl|4xl)\s*\|"),
    (SA, "Hunting Sale", r"^(hunting-sale|sale2020|big-spring-sale)\b"),
    (SA, "Hunting Gear Deals", r"bonnes-affaires|top-angebote|promo-oferti"),
    (SA, "Outlet & Clearance", r"outlet|clearance|liquidation|magasins-de-chasse|hunting-gear-sale"),
    # --- new / bestsellers / preorder ---
    (N, "Pre-Order", r"pre-?order|precommande|vorbesteller"),
    (N, "Best Sellers", r"best-?sell"),
    (N, "New Arrivals", r"newest|new-hunting-gear|nouveaux-equipements|novi-produkti|neue-jagdausruestung|nou-echipament|new-arrivals"),
    # --- product lines ---
    (L, "5WL Alpha Collection", r"5wl-alpha"),
    # Hillman layering system (1UL-6OL) -> matching menu layer
    (PG, "Base Layers", r"^(1ul|2bl)-"),
    (PG, "Mid-Layers", r"^3ml-"),
    (J, "Down Jackets & Insulators", r"^4il-"),
    (PG, "Outer Layers", r"^(5wl|6ol)-"),
    (L, "Fusion Collection", r"fusion"),
    (L, "XPR", r"^xpr"),
    (L, "Summer Collection", r"^summer-collection"),
    # --- gamewear 3d ---
    (G, "Towels", r"towel|prosoape|30x50|140x70|160x100"),
    (G, "Hoodies", r"gamewear-3d-hoodies"),
    (G, "T-Shirts America", r"gamewear-3d.*america"),
    (G, "DGT T-Shirts", r"dgt|wildlife-shirt"),
    (G, "Long Sleeve T-Shirts Europe", r"gamewear-3d-(long|europa-lunga)"),
    (G, "Short Sleeve T-Shirts Europe", r"gamewear-3d-short"),
    (G, "All Gamewear 3D", r"gamewear"),
    # --- heated ---
    (W, "Heated Gear", r"heated|beheiz"),
    # --- shop by hunt ---
    (HT, "Season's Best Gear", r"seasons?-best|best-gear-for"),
    (HT, "Elk Hunting", r"elk-hunting|elchjagd"),
    (HT, "Whitetail", r"deer-hunting|hirschjagd"),
    (HT, "Turkey", r"turkey-hunting|truthahnjagd"),
    (HT, "Upland", r"upland-hunting-gear|niederwildjagd"),
    (HT, "Waterfowl", r"duck-hunting|entenjagd"),
    (HT, "Bow Hunting", r"bow-hunting|bogenjagd"),
    # --- footwear ---
    (F, "Wide Fit (EE) Hunting Boots", r"wide|breite|larges|picior-lat"),
    (F, "Hunting Socks", r"socks"),
    (F, "Hunting Trainers", r"trainers"),
    (F, "Insulated Hunting Boots", r"(insulated|cold-weather|winter)-hunting-boots"),
    (F, "Lightweight Hunting Boots", r"lightweight-hunting-boots"),
    (F, "Waterproof Hunting Boots", r"waterproof-hunting-boots|bocanci-vanatoare-ghete"),
    (F, "Hunting Boots for Men", r"boot|footwear|shoes|stiefel|chaussures|bottes|bocanci|ghete|obuvki"),
    # --- accessories ---
    (A, "Hunting Backpacks & Bags", r"backpack|rucks|sacs-a-dos|ranici|rucsac"),
    (A, "Cartridge Belts & Pouches", r"cartridge|patronen|ammo"),
    (A, "All Gear & Accessories", r"accessor|zubehoer|equipement-de-chasse-et|lovno-oborudvane|echipament-vanatoare-accesorii|hunting-equipment"),
    # --- headwear ---
    (PG, "Headwear", r"hats|headwear|muetzen|beanie"),
    # --- merino (before base layers / jackets) ---
    (J, "Wool Jackets & Tops", r"merino-wool-hunting-jacket|merino-jagd-unterwaesche|herren-jagdjacken-damen-oberteile|vestes-hauts-et-sous-vetements|merino-wool-hunting-jackets-tops"),
    (J, "Wool Jackets & Tops", r"merino-wool-hunting-cloth|merino-jagdbekleidung|merino-valna|merino-wool-hunting-clothes|best-merino-wool-hunting-clothes|vetements-de-chasse-en-laine|haine-vanatoare-lana-merino|imbracaminte-de-vanatoare-din-lana|merino-wolle-herren"),
    # --- base layers ---
    (PG, "Base Layers", r"summer-autumn-base"),
    (P, "Base Layer Bottoms", r"long-johns|bottoms|unterhosen|unterteile|calecons|leggings|colanti|klin|strat-de-baza|pantalons-de-base"),
    (PG, "Mid-Layers", r"mid-?layer|intermediaires"),
    (PG, "Base Layers", r"base-layers|underwear|unterwaesche|termo-belio|lovno-belyo|sous-vetements-de-chasse"),
    # --- pants (before jackets, handles like 'jackets-pants' are caught by camo rule) ---
    (PG, "All Camo Gear", r"camo-jackets-pants|camo-gear"),
    (PG, "All Camo Gear", r"suit"),
    (PG, "Outer Layers", r"windproof-pants"),
    (PG, "Camo Pants & Bottoms", r"camo.*(pants|trousers)|tarnhosen|pantalons-salopettes|pantaloni-salopete-si-combinezoane|pantaloni-salopete-și-combinezoane|pantaloni-kamuflazh"),
    (P, "Upland Hunting Pants", r"upland|briar|dornen|pantaloni-pentru-vanatoare-in-teren|pantalon-de-chasse-upland"),
    (P, "Summer & Lightweight Pants", r"lightweight-hunting-pants|summer.*(pants|jagdhosen)|sommer-jagdhosen|letni-lovni|s-pants"),
    (P, "Waterproof Rain Pants", r"waterproof.*(pants|trousers)|regenhosen|pantalon-de-(pluie|chasse-impermeable)|pantalons-impermeables|waterproof-pants|pantaloni-vanatoare-impermeabili|lovni-pantaloni-za-lov|hunting-trousers"),
    (P, "Insulated Waterproof Pants", r"insulated.*(pants|trousers)|winter.*(pants|hosen)|ansitzhosen|w-pants|zimni-lovni-pantaloni|pantalons-de-chasse-impermeables-et-isoles|pantaloni-si-salopete|waterproof-insulated-hunting-pants"),
    (P, "All Pants & Bottoms", r"pants|trousers|jagdhosen|pantalon|pantaloni"),
    # --- jackets ---
    (J, "All Jackets & Tops", r"youth-jackets"),
    (PG, "Outer Layers", r"windproof-jackets"),
    (PG, "Camo Rain Jackets & Tops", r"camo.*jacket|tarnjack|jagd-herren-tarnjacken|vestes-et-hauts-camouflage|jachete-si-topuri-camuflaj|jachete-și-topuri-camuflaj"),
    (J, "Down Jackets & Insulators", r"down|puff|daunen|duvet|puf"),
    (J, "Softshell & Fleece", r"fleece|softshell|polar|faserpelz"),
    (J, "Rain Jackets", r"rain|regen|pluie|waterproof-jacket|lovni-yaketa-za-lov|wasserdichte-.*jagdjacken"),
    (J, "Insulated Jackets", r"winter.*jacke|cold-weather-hunting-jackets|insulated-hunting-jackets|zimni-lovni-yaketa|geaca-vanatoare-iarna|vestes-de-chasse-vetements-dhiver|winter-shooting-jackets|winter-hunting-jackets|ansitzjacken|w-jackets"),
    (J, "All Jackets & Tops", r"vests"),
    (J, "All Jackets & Tops", r"jacket|jagdjacken|jachete|yaket|s-jackets"),
    # --- shirts ---
    (J, "Shirts & T-Shirts", r"long-sleeve|langarm"),
    (J, "Shirts & T-Shirts", r"short-sleeve"),
    (J, "Shirts & T-Shirts", r"shirt|jagdhemden|teniski|bluze|chemises"),
    # --- season & weather ---
    (W, "Freezing", r"extrem|grands-froids|extreme-cold"),
    (W, "Hot", r"hot-weather|heisses|vreme-calda|temps-chaud"),
    (W, "Warm", r"warm-weather|warmes-wetter"),
    (W, "Rain", r"waterproof|wasserdicht|impermeab|rainwear|regenbekleidung"),
    (W, "Cold", r"winter|cold-weather|kaltes|iarna|hiver"),
]

COMPILED = [(m, s, re.compile(p)) for m, s, p in RULES]


def classify(handle: str, title: str):
    if handle in MENU_BY_HANDLE:
        return MENU_BY_HANDLE[handle]
    if handle in EXACT:
        return EXACT[handle]
    key = f"{handle} | {title}".lower()
    for main, sub, rx in COMPILED:
        if rx.search(key):
            return main, sub
    return X, "Other / Uncategorized"


def read_store(code: str):
    path = RAW / f"{code}.csv"
    with path.open(encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            norm = {k.strip().lower().replace(" ", ""): (v or "").strip() for k, v in row.items()}
            gid = norm.get("id") or norm.get("collectionid", "")
            count = norm.get("productcount")
            yield {
                "id": gid,
                "numericId": gid.rsplit("/", 1)[-1],
                "store": code,
                "title": norm.get("title", ""),
                "handle": norm.get("handle", ""),
                "description": norm.get("description") or None,
                "updatedAt": norm.get("updatedat") or None,
                "productCount": int(count) if count and count.isdigit() else None,
            }


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def all_names(name: str) -> dict:
    return {lang: local_name(name, lang) for lang in ("en", *LANGUAGES)}


def build_taxonomy() -> list:
    return [
        {
            "key": slug(main_name),
            "names": all_names(main_name),
            "categories": [
                {
                    "key": f"{slug(main_name)}--{slug(sub)}",
                    "names": all_names(sub),
                    "isAll": i == 0,
                    "inMenu": (main_name, sub) in MENU,
                    "menuHandle": MENU.get((main_name, sub)),
                }
                for i, sub in enumerate(subs)
            ],
        }
        for main_name, subs in TAXONOMY.items()
    ]


def build_categories(store: dict, tree: dict) -> list:
    """Main categories -> sub-categories -> collections for one store (empty ones are skipped)."""
    categories = []
    for main_name, subs in tree.items():
        # The first sub-category ("All ...") repeats every collection of the main category.
        all_sub = next(iter(subs))
        all_cols = [c for cols in subs.values() for c in cols]
        subs = {**subs, all_sub: all_cols}
        main_id = f"{store['code'].lower()}--{slug(main_name)}"
        sub_list = [
            {
                "id": f"{main_id}--{slug(sub)}",
                "name": local_name(sub, store["language"]),
                "nameEn": sub,
                "isAll": sub == all_sub,
                "inMenu": (main_name, sub) in MENU,
                "menuHandle": MENU.get((main_name, sub)),
                "collectionCount": len(cols),
                "collections": sorted(cols, key=lambda c: c["title"].lower()),
            }
            for sub, cols in subs.items()
            if cols
        ]
        if sub_list:
            categories.append(
                {
                    "id": main_id,
                    "name": local_name(main_name, store["language"]),
                    "nameEn": main_name,
                    "collectionCount": len(all_cols),
                    "subcategories": sub_list,
                }
            )
    return categories


def main():
    # Validate rule targets against the taxonomy.
    for main_name, sub, *_ in list(RULES) + list(EXACT.values()) + list(MENU):
        if sub not in TAXONOMY.get(main_name, []):
            sys.exit(f"Rule target not in taxonomy: {main_name} > {sub}")
    missing = [n for m, subs in TAXONOMY.items() for n in [m, *subs] if n not in NAMES]
    if missing:
        sys.exit(f"Missing local names: {missing}")

    stores = []
    for store in STORES:
        tree = {m: {s: [] for s in subs} for m, subs in TAXONOMY.items()}
        for col in read_store(store["code"]):
            main_name, sub = classify(col["handle"], col["title"])
            tree[main_name][sub].append(col)
        categories = build_categories(store, tree)
        stores.append(
            {
                **store,
                "collectionCount": sum(c["collectionCount"] for c in categories),
                "categories": categories,
            }
        )

    data = {
        "generatedAt": date.today().isoformat(),
        "source": "Shopify collection exports (data/raw/*.csv)",
        "totalCollections": sum(s["collectionCount"] for s in stores),
        "stores": stores,
    }
    TAXONOMY_OUT.write_text(json.dumps(build_taxonomy(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)}: {data['totalCollections']} collections, {len(stores)} stores")


if __name__ == "__main__":
    main()
