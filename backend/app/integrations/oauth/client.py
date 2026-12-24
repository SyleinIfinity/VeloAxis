import base64
import hashlib
from dataclasses import dataclass
from typing import Literal
from urllib.parse import urlencode

import httpx

OAuthProvider = Literal["google", "facebook"]

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"

FACEBOOK_AUTH_URL = "https://www.facebook.com/v22.0/dialog/oauth"
FACEBOOK_TOKEN_URL = "https://graph.facebook.com/v22.0/oauth/access_token"
FACEBOOK_ME_URL = "https://graph.facebook.com/v22.0/me"


class OAuthClientError(Exception):
    """Raised when exchanging an OAuth code or fetching user info fails."""


@dataclass(frozen=True)
class OAuthProfile:
    provider: OAuthProvider
    subject: str
    full_name: str
    email: str | None
    email_verified: bool


def pkce_code_challenge(code_verifier: str) -> str:
    digest = hashlib.sha256(code_verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def build_authorize_url(
    provider: OAuthProvider,
    *,
    client_id: str,
    redirect_uri: str,
    state: str,
    code_challenge: str,
) -> str:
    if provider == "google":
        params = {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
            "prompt": "select_account",
        }
        return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "email,public_profile",
        "state": state,
    }
    return f"{FACEBOOK_AUTH_URL}?{urlencode(params)}"


def exchange_code_for_profile(
    provider: OAuthProvider,
    *,
    client_id: str,
    client_secret: str,
    redirect_uri: str,
    code: str,
    code_verifier: str | None = None,
) -> OAuthProfile:
    try:
        with httpx.Client(timeout=10.0) as client:
            if provider == "google":
                return _exchange_google(
                    client,
                    client_id=client_id,
                    client_secret=client_secret,
                    redirect_uri=redirect_uri,
                    code=code,
                    code_verifier=code_verifier,
                )
            return _exchange_facebook(
                client,
                client_id=client_id,
                client_secret=client_secret,
                redirect_uri=redirect_uri,
                code=code,
            )
    except httpx.HTTPError as exc:
        raise OAuthClientError(f"OAuth provider request failed: {exc}") from exc


def _exchange_google(
    client: httpx.Client,
    *,
    client_id: str,
    client_secret: str,
    redirect_uri: str,
    code: str,
    code_verifier: str | None,
) -> OAuthProfile:
    data: dict[str, str] = {
        "client_id": client_id,
        "client_secret": client_secret,
        "code": code,
        "grant_type": "authorization_code",
        "redirect_uri": redirect_uri,
    }
    if code_verifier:
        data["code_verifier"] = code_verifier

    token_resp = client.post(GOOGLE_TOKEN_URL, data=data)
    if token_resp.status_code != 200:
        raise OAuthClientError("Google token exchange failed")
    token_data = token_resp.json()
    access_token = token_data.get("access_token")
    if not isinstance(access_token, str) or not access_token:
        raise OAuthClientError("Google token response missing access_token")

    info_resp = client.get(
        GOOGLE_USERINFO_URL,
        headers={"Authorization": f"Bearer {access_token}"},
    )
    if info_resp.status_code != 200:
        raise OAuthClientError("Google userinfo lookup failed")
    info = info_resp.json()

    subject = str(info.get("sub") or "").strip()
    if not subject:
        raise OAuthClientError("Google userinfo missing sub")

    raw_email = str(info.get("email") or "").strip().lower()
    email = raw_email or None
    email_verified = bool(email and info.get("email_verified") is True)
    full_name = str(info.get("name") or "").strip() or (
        email.split("@")[0] if email else "Người dùng Google"
    )
    return OAuthProfile(
        provider="google",
        subject=subject,
        full_name=full_name,
        email=email,
        email_verified=email_verified,
    )


def _exchange_facebook(
    client: httpx.Client,
    *,
    client_id: str,
    client_secret: str,
    redirect_uri: str,
    code: str,
) -> OAuthProfile:
    token_resp = client.get(
        FACEBOOK_TOKEN_URL,
        params={
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
            "code": code,
        },
    )
    if token_resp.status_code != 200:
        raise OAuthClientError("Facebook token exchange failed")
    token_data = token_resp.json()
    access_token = token_data.get("access_token")
    if not isinstance(access_token, str) or not access_token:
        raise OAuthClientError("Facebook token response missing access_token")

    me_resp = client.get(
        FACEBOOK_ME_URL,
        params={"fields": "id,name,email", "access_token": access_token},
    )
    if me_resp.status_code != 200:
        raise OAuthClientError("Facebook profile lookup failed")
    info = me_resp.json()

    subject = str(info.get("id") or "").strip()
    if not subject:
        raise OAuthClientError("Facebook profile missing id")

    raw_email = str(info.get("email") or "").strip().lower()
    email = raw_email or None
    full_name = str(info.get("name") or "").strip() or (
        email.split("@")[0] if email else "Người dùng Facebook"
    )
    return OAuthProfile(
        provider="facebook",
        subject=subject,
        full_name=full_name,
        email=email,
        email_verified=False,
    )
