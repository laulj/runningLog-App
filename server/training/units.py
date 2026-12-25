"""Whole metres and seconds, and how runners write them."""


def pace(distance_m, duration_s):
    """Seconds for a kilometre, rounded to the nearest one."""
    return (2000 * duration_s + distance_m) // (2 * distance_m)


def clock(seconds):
    """25:30, or 1:10:00 from an hour on."""
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{hours}:{minutes:02}:{seconds:02}" if hours else f"{minutes}:{seconds:02}"


def kilometres(metres):
    """Every metre, without zeros at the end: 5, 7.5, 21.097."""
    return f"{metres // 1000}.{metres % 1000:03}".rstrip("0").rstrip(".")
