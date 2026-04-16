"""Static product environment for SUBS simulations."""

PRODUCT = {
    "name": "TechFlow Pro Smartwatch",
    "price": 4999,
    "rating": 4.2,
    "reviews": 1240,
    "features": [
        "Heart rate monitoring",
        "GPS tracking",
        "7-day battery life",
        "Water resistant IP68",
        "Sleep analysis",
        "Stress monitoring",
    ],
    "discount": "15% off today only",
    "warranty": "1 year manufacturer warranty",
    "delivery": "Free delivery in 2-3 days",
}

STATES = [
    "landing_page",
    "feature_detail",
    "reviews_section",
    "price_comparison",
    "add_to_cart",
    "checkout",
    "CONVERTED",
    "ABANDONED",
]

VALID_ACTIONS = [
    "explore_features",
    "read_reviews",
    "check_price",
    "add_to_cart",
    "proceed_to_checkout",
    "complete_purchase",
    "abandon",
]

ACTION_TO_STATE = {
    "explore_features": "feature_detail",
    "read_reviews": "reviews_section",
    "check_price": "price_comparison",
    "add_to_cart": "add_to_cart",
    "proceed_to_checkout": "checkout",
    "complete_purchase": "CONVERTED",
    "abandon": "ABANDONED",
}

ALLOWED_TRANSITIONS = {
    "landing_page": {"explore_features", "read_reviews", "check_price", "add_to_cart", "abandon"},
    "feature_detail": {"read_reviews", "check_price", "add_to_cart", "explore_features", "abandon"},
    "reviews_section": {"check_price", "add_to_cart", "explore_features", "read_reviews", "abandon"},
    "price_comparison": {"add_to_cart", "read_reviews", "explore_features", "check_price", "abandon"},
    "add_to_cart": {"proceed_to_checkout", "check_price", "abandon"},
    "checkout": {"complete_purchase", "abandon"},
    "CONVERTED": set(),
    "ABANDONED": set(),
}

TERMINAL_ACTIONS = {"complete_purchase", "abandon"}
