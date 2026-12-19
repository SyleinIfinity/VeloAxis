from google.api_core.exceptions import GoogleAPICallError
from google.auth.exceptions import DefaultCredentialsError
from google.cloud import storage

from app.core.config import Settings

bucket = Settings().gcs_bucket
if not bucket:
    raise SystemExit("Set GCS_BUCKET before running the storage check.")

try:
    next(iter(storage.Client().list_blobs(bucket, max_results=1)), None)
except (DefaultCredentialsError, GoogleAPICallError) as error:
    raise SystemExit(f"GCS object listing failed: {type(error).__name__}") from None

print("GCS object listing succeeded.")
