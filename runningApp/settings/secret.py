import os
import secrets
from pathlib import Path


def load_secret_key(path):
    """
    Return SECRET_KEY from the environment, or else the key kept in `path`.

    The file is created on the first start and is ignored by git. Keeping one
    key means that a restart no longer signs everyone out.
    """
    key = os.environ.get("SECRET_KEY", "").strip()
    if key:
        return key

    path = Path(path)
    try:
        handle = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        key = path.read_text(encoding="utf-8").strip()
        if not key:
            raise RuntimeError(f"{path} is empty. Delete it, or set SECRET_KEY.")
        return key

    key = secrets.token_urlsafe(50)
    with os.fdopen(handle, "w", encoding="utf-8") as file:
        file.write(key)
    return key
