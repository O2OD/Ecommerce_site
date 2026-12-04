from fastapi import APIRouter

from app.api.v1 import (
    analytics,
    auth,
    cart,
    categories,
    chat,
    notifications,
    orders,
    products,
    reviews,
    settings,
    wishlist,
)

api_v1_router = APIRouter()
api_v1_router.include_router(analytics.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(categories.router)
api_v1_router.include_router(products.router)
api_v1_router.include_router(cart.router)
api_v1_router.include_router(wishlist.router)
api_v1_router.include_router(orders.router)
api_v1_router.include_router(reviews.router)
api_v1_router.include_router(notifications.router)
api_v1_router.include_router(chat.router)
api_v1_router.include_router(settings.router)
