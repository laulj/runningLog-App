import datetime

from django.utils import timezone
from django.utils.dateparse import parse_datetime


def local_day_bounds(moment, submitted=None):
    """
    Return the calendar day of `moment` and the start and end of that day.

    The day is the runner's own: `submitted` is the date text sent by the
    client, and its UTC offset says which day it is where the runner is.
    Without an offset, the day is read in UTC.
    """
    offset = datetime.timezone.utc
    if isinstance(submitted, str):
        parsed = parse_datetime(submitted)
        if parsed is not None and timezone.is_aware(parsed):
            offset = parsed.tzinfo

    local = moment.astimezone(offset)
    start = local.replace(hour=0, minute=0, second=0, microsecond=0)
    return local.date(), start, start + datetime.timedelta(days=1)
