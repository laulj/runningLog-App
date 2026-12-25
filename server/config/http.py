"""What every address under /api/ shares: JSON in, JSON out, and one shape of error."""
import json
from functools import wraps

from django.http import JsonResponse


class BadJson(Exception):
    """The body is not a JSON object."""


class NotFound(Exception):
    """It does not exist, or it belongs to someone else."""


def problem(message, status, fields=None):
    return JsonResponse({"error": message, "fields": fields or {}}, status=status)


def invalid(form):
    fields = {name: [str(error) for error in errors] for name, errors in form.errors.items()}
    return problem("Please check the marked fields.", 400, fields)


def unknown(request, *args, **kwargs):
    return problem("Not found.", 404)


def csrf_failure(request, reason=""):
    return problem("This page is out of date. Reload it and try again.", 403)


def read_json(request):
    try:
        data = json.loads(request.body)
    except (ValueError, RecursionError):
        raise BadJson
    if not isinstance(data, dict):
        raise BadJson
    return data


def as_text(data, *names):
    """The named values as the text that Django's forms expect."""
    result = {}
    for name in names:
        value = data.get(name)
        if value is None:
            value = ""
        if isinstance(value, bool) or not isinstance(value, (str, int, float)):
            raise BadJson
        result[name] = str(value)
        try:
            result[name].encode()
        except UnicodeEncodeError:  # half of a character, which no database can keep
            raise BadJson
    return result


def api(*methods, public=False):
    """Only these methods and, unless `public`, only for people who are signed in."""

    def decorator(view):
        @wraps(view)
        def wrapper(request, *args, **kwargs):
            if not public and not request.user.is_authenticated:
                return problem("Please sign in.", 401)
            if request.method not in methods:
                response = problem("This method is not allowed here.", 405)
                response["Allow"] = ", ".join(methods)
                return response
            try:
                return view(request, *args, **kwargs)
            except BadJson:
                return problem("The request must be a JSON object with plain values.", 400)
            except NotFound:
                return unknown(request)

        return wrapper

    return decorator
