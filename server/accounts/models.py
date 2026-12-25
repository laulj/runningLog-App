from django.contrib.auth.models import AbstractUser


class User(AbstractUser):
    @classmethod
    def normalize_username(cls, username):
        """Always lower case, so that Bob and bob are one person, whichever they type."""
        username = super().normalize_username(username)
        return username.lower() if isinstance(username, str) else username
