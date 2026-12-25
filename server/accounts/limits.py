"""Slows down password guessing: 10 wrong tries a minute from one address."""
from django.conf import settings
from django.core.cache import cache

TRIES = 10
SECONDS = 60


def address(request):
    """The visitor's address, read past as many web servers as NUM_PROXIES says."""
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")
    if 0 < settings.NUM_PROXIES <= len(forwarded):
        return forwarded[-settings.NUM_PROXIES].strip()
    return request.META.get("REMOTE_ADDR", "")


def key(request):
    return f"wrong-sign-ins:{address(request)}"


def too_many(request):
    return cache.get(key(request), 0) >= TRIES


def count_wrong(request):
    if not cache.add(key(request), 1, SECONDS):
        try:
            cache.incr(key(request))
        except ValueError:  # the minute ended between the two lines
            cache.set(key(request), 1, SECONDS)
