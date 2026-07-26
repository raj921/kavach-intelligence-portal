import csv
import json
import os
import re
import secrets
import time
from collections import defaultdict
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from dotenv import load_dotenv, set_key
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, RedirectResponse
from pydantic import BaseModel, Field

ENV_FILE = os.path.join(os.path.dirname(__file__), ".env")
NCRB_FILE = Path(__file__).resolve().parents[1] / "dstrIPC_1.csv"
load_dotenv(ENV_FILE)

app = FastAPI(title="Kavach Intelligence Hub", version="1.0.0")
oauth_state: str | None = None
cached_access_token: str | None = os.getenv("ZOHO_ACCESS_TOKEN")
access_token_expires_at = 0.0

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RiskPredictionRequest(BaseModel):
    state: str
    district: str
    year: int = Field(ge=2001, le=2012)
    murder: int = Field(ge=0)
    attempt_to_murder: int = Field(ge=0)
    rape: int = Field(ge=0)
    kidnapping_abduction: int = Field(ge=0)
    robbery: int = Field(ge=0)
    burglary: int = Field(ge=0)
    theft: int = Field(ge=0)
    riots: int = Field(ge=0)
    cheating: int = Field(ge=0)
    hurt_grievous_hurt: int = Field(ge=0)
    other_ipc_crimes: int = Field(ge=0)
    total_ipc_crimes: int = Field(ge=0)


FEATURE_COLUMNS = {
    "murder": "MURDER",
    "attempt_to_murder": "ATTEMPT TO MURDER",
    "rape": "RAPE",
    "kidnapping_abduction": "KIDNAPPING & ABDUCTION",
    "robbery": "ROBBERY",
    "burglary": "BURGLARY",
    "theft": "THEFT",
    "riots": "RIOTS",
    "cheating": "CHEATING",
    "hurt_grievous_hurt": "HURT/GREVIOUS HURT",
    "other_ipc_crimes": "OTHER IPC CRIMES",
    "total_ipc_crimes": "TOTAL IPC CRIMES",
}

DISPLAY_NAMES = {
    "BANGALORE COMMR.": "Bengaluru City",
    "BANGALORE RURAL": "Bengaluru Rural",
    "BELGAUM": "Belagavi",
    "BELLARY": "Ballari",
    "CHICKMAGALUR": "Chikkamagaluru",
    "DAKSHIN KANNADA": "Dakshina Kannada",
    "DHARWAD COMMR.": "Dharwad City",
    "DHARWAD RURAL": "Dharwad Rural",
    "GULBARGA": "Kalaburagi",
    "MYSORE COMMR.": "Mysuru City",
    "MYSORE RURAL": "Mysuru Rural",
    "SHIMOGA": "Shivamogga",
}


def _as_int(value: str) -> int:
    return int(value.strip() or 0)


def _district_id(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def _is_district(name: str) -> bool:
    normalized = name.strip().upper()
    return "TOTAL" not in normalized and not normalized.startswith("RAILWAYS") and normalized != "CID"


with NCRB_FILE.open(newline="", encoding="utf-8-sig") as source_file:
    _all_ncrb_rows = list(csv.DictReader(source_file))

_district_rows = [row for row in _all_ncrb_rows if _is_district(row["DISTRICT"])]
_rows_by_unit: dict[tuple[str, str], list[dict[str, str]]] = defaultdict(list)
for _row in _district_rows:
    _rows_by_unit[(_row["STATE/UT"], _row["DISTRICT"])].append(_row)
for _rows in _rows_by_unit.values():
    _rows.sort(key=lambda row: _as_int(row["YEAR"]))

_next_year_totals = []
for _rows in _rows_by_unit.values():
    for _current, _following in zip(_rows, _rows[1:]):
        if _as_int(_following["YEAR"]) == _as_int(_current["YEAR"]) + 1:
            _next_year_totals.append(_as_int(_following["TOTAL IPC CRIMES"]))
_next_year_totals.sort()
_risk_low_cutoff = _next_year_totals[len(_next_year_totals) // 3]
_risk_high_cutoff = _next_year_totals[(2 * len(_next_year_totals)) // 3]


def _risk_tier(total: int) -> str:
    if total >= _risk_high_cutoff:
        return "High"
    if total >= _risk_low_cutoff:
        return "Medium"
    return "Low"


def _prediction_input(row: dict[str, str]) -> dict[str, str | int]:
    return {
        "state": row["STATE/UT"],
        "district": row["DISTRICT"],
        "year": _as_int(row["YEAR"]),
        **{name: _as_int(row[column]) for name, column in FEATURE_COLUMNS.items()},
    }


def _display_name(name: str) -> str:
    return DISPLAY_NAMES.get(name, name.title())


def _karnataka_dashboard(district_id: str | None) -> dict:
    units = {
        name: rows
        for (state, name), rows in _rows_by_unit.items()
        if state == "KARNATAKA"
    }
    ordered_names = sorted(units, key=_display_name)
    selected_name = next(
        (name for name in ordered_names if _district_id(name) == district_id),
        "BANGALORE COMMR.",
    )
    selected_rows = units[selected_name]
    latest = selected_rows[-1]
    previous = selected_rows[-2] if len(selected_rows) > 1 else latest

    districts = []
    for name in ordered_names:
        rows = units[name]
        current = rows[-1]
        prior = rows[-2] if len(rows) > 1 else current
        current_total = _as_int(current["TOTAL IPC CRIMES"])
        prior_total = _as_int(prior["TOTAL IPC CRIMES"])
        change = round((current_total - prior_total) * 100 / prior_total, 1) if prior_total else 0
        districts.append({
            "id": _district_id(name),
            "name": _display_name(name),
            "state": "Karnataka",
            "year": _as_int(current["YEAR"]),
            "total": current_total,
            "change_pct": change,
        })

    state_total = next(
        row for row in _all_ncrb_rows
        if row["STATE/UT"] == "KARNATAKA" and row["DISTRICT"] == "TOTAL" and row["YEAR"] == "2012"
    )
    prior_state_total = next(
        row for row in _all_ncrb_rows
        if row["STATE/UT"] == "KARNATAKA" and row["DISTRICT"] == "TOTAL" and row["YEAR"] == "2011"
    )
    state_total_value = _as_int(state_total["TOTAL IPC CRIMES"])
    prior_state_value = _as_int(prior_state_total["TOTAL IPC CRIMES"])
    state_change = round((state_total_value - prior_state_value) * 100 / prior_state_value, 1)
    busiest = max(districts, key=lambda item: item["total"])

    latest_total = _as_int(latest["TOTAL IPC CRIMES"])
    previous_total = _as_int(previous["TOTAL IPC CRIMES"])
    offence_mix = sorted(
        [
            {"label": label, "count": _as_int(latest[column])}
            for label, column in [
                ("Other IPC", "OTHER IPC CRIMES"),
                ("Theft", "THEFT"),
                ("Hurt / Grievous Hurt", "HURT/GREVIOUS HURT"),
                ("Burglary", "BURGLARY"),
                ("Riots", "RIOTS"),
                ("Cheating", "CHEATING"),
                ("Kidnapping / Abduction", "KIDNAPPING & ABDUCTION"),
                ("Murder", "MURDER"),
                ("Rape", "RAPE"),
                ("Robbery", "ROBBERY"),
            ]
        ],
        key=lambda item: item["count"],
        reverse=True,
    )

    forecast_current, forecast_following = next(
        (current, following)
        for current, following in reversed(list(zip(selected_rows, selected_rows[1:])))
        if _as_int(following["YEAR"]) == _as_int(current["YEAR"]) + 1
    )
    observed_total = _as_int(forecast_following["TOTAL IPC CRIMES"])

    return {
        "metadata": {
            "source": "NCRB district-wise IPC archive",
            "coverage": "2001–2012",
            "latest_year": 2012,
            "historical": True,
        },
        "overview": [
            {
                "label": "Karnataka IPC Crimes",
                "value": f"{state_total_value:,}",
                "detail": f"{state_change:+.1f}% vs 2011",
                "tone": "blue",
            },
            {
                "label": "Units Covered",
                "value": str(len(districts)),
                "detail": "district and commissionerate series",
                "tone": "green",
            },
            {
                "label": "Highest 2012 Load",
                "value": f"{busiest['total']:,}",
                "detail": busiest["name"],
                "tone": "amber",
            },
            {
                "label": "Latest Snapshot",
                "value": "2012",
                "detail": "official archive endpoint",
                "tone": "neutral",
            },
        ],
        "districts": districts,
        "selected": {
            "id": _district_id(selected_name),
            "name": _display_name(selected_name),
            "official_name": selected_name,
            "latest_year": _as_int(latest["YEAR"]),
            "summary": [
                {"label": "Total IPC Crimes", "value": latest_total},
                {"label": "Change vs prior year", "value": f"{((latest_total - previous_total) * 100 / previous_total):+.1f}%"},
                {"label": "Murder", "value": _as_int(latest["MURDER"])},
                {"label": "Theft", "value": _as_int(latest["THEFT"])},
            ],
            "annual_trend": [
                {"label": row["YEAR"], "count": _as_int(row["TOTAL IPC CRIMES"])}
                for row in selected_rows
            ],
            "highest_years": sorted(
                [
                    {"label": row["YEAR"], "count": _as_int(row["TOTAL IPC CRIMES"])}
                    for row in selected_rows
                ],
                key=lambda item: item["count"],
                reverse=True,
            )[:6],
            "offence_mix": offence_mix[:6],
            "forecast": {
                "input_year": _as_int(forecast_current["YEAR"]),
                "target_year": _as_int(forecast_following["YEAR"]),
                "observed_total": observed_total,
                "observed_tier": _risk_tier(observed_total),
                "input": _prediction_input(forecast_current),
            },
        },
    }


def _oauth_config() -> tuple[str, str, str]:
    client_id = os.getenv("ZOHO_CLIENT_ID")
    client_secret = os.getenv("ZOHO_CLIENT_SECRET")
    redirect_uri = os.getenv("ZOHO_REDIRECT_URI", "http://127.0.0.1:8000/oauth/callback")
    if not client_id or not client_secret:
        raise HTTPException(status_code=503, detail="Zoho OAuth client is not configured.")
    return client_id, client_secret, redirect_uri


def _token_request(parameters: dict[str, str]) -> dict:
    accounts_url = os.getenv("ZOHO_ACCOUNTS_URL", "https://accounts.zoho.in")
    request = Request(
        f"{accounts_url}/oauth/v2/token",
        data=urlencode(parameters).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=15) as response:
            result = json.load(response)
    except HTTPError as exc:
        message = exc.read().decode("utf-8", errors="replace")
        raise HTTPException(status_code=502, detail=f"Zoho token exchange failed: {message}") from exc
    except (URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="Zoho token service is unavailable.") from exc

    if "access_token" not in result:
        raise HTTPException(status_code=502, detail="Zoho did not return an access token.")
    return result


def _store_tokens(result: dict) -> None:
    global cached_access_token, access_token_expires_at

    cached_access_token = result["access_token"]
    access_token_expires_at = time.time() + int(result.get("expires_in", 3600)) - 60
    set_key(ENV_FILE, "ZOHO_ACCESS_TOKEN", cached_access_token)

    refresh_token = result.get("refresh_token")
    if refresh_token:
        os.environ["ZOHO_REFRESH_TOKEN"] = refresh_token
        set_key(ENV_FILE, "ZOHO_REFRESH_TOKEN", refresh_token)


def _get_access_token() -> str:
    if cached_access_token and time.time() < access_token_expires_at:
        return cached_access_token

    refresh_token = os.getenv("ZOHO_REFRESH_TOKEN")
    if not refresh_token:
        if cached_access_token:
            return cached_access_token
        raise HTTPException(status_code=503, detail="Zoho OAuth authorization is required.")

    client_id, client_secret, _ = _oauth_config()
    result = _token_request({
        "grant_type": "refresh_token",
        "client_id": client_id,
        "client_secret": client_secret,
        "refresh_token": refresh_token,
    })
    _store_tokens(result)
    return result["access_token"]


@app.get("/oauth/start")
def oauth_start():
    global oauth_state

    client_id, _, redirect_uri = _oauth_config()
    oauth_state = secrets.token_urlsafe(24)
    query = urlencode({
        "scope": os.getenv("ZOHO_OAUTH_SCOPE", "QuickML.deployment.READ"),
        "client_id": client_id,
        "response_type": "code",
        "access_type": "offline",
        "redirect_uri": redirect_uri,
        "prompt": "consent",
        "state": oauth_state,
    })
    accounts_url = os.getenv("ZOHO_ACCOUNTS_URL", "https://accounts.zoho.in")
    return RedirectResponse(f"{accounts_url}/oauth/v2/auth?{query}")


@app.get("/oauth/callback", response_class=HTMLResponse)
def oauth_callback(
    code: str | None = Query(default=None),
    state: str | None = Query(default=None),
    error: str | None = Query(default=None),
):
    global oauth_state

    if error:
        raise HTTPException(status_code=400, detail=f"Zoho authorization failed: {error}")
    if not code or not state or not oauth_state or not secrets.compare_digest(state, oauth_state):
        raise HTTPException(status_code=400, detail="Invalid OAuth callback.")

    client_id, client_secret, redirect_uri = _oauth_config()
    result = _token_request({
        "grant_type": "authorization_code",
        "client_id": client_id,
        "client_secret": client_secret,
        "redirect_uri": redirect_uri,
        "code": code,
    })
    oauth_state = None
    _store_tokens(result)
    return """
    <!doctype html>
    <html lang="en">
      <head><meta charset="utf-8"><title>Kavach OAuth</title></head>
      <body style="font-family:system-ui;padding:40px">
        <h1>Zoho QuickML connected</h1>
        <p>You can close this tab and run the QuickML forecast in Kavach.</p>
      </body>
    </html>
    """


@app.post("/api/predict-risk")
def predict_risk(payload: RiskPredictionRequest):
    endpoint_url = os.getenv("QUICKML_PREDICT_URL")
    endpoint_key = os.getenv("QUICKML_ENDPOINT_KEY")
    org_id = os.getenv("CATALYST_ORG")
    environment = os.getenv("CATALYST_ENVIRONMENT", "Development")

    if not all([endpoint_url, endpoint_key, org_id]):
        raise HTTPException(status_code=503, detail="QuickML is not configured on this server.")

    access_token = _get_access_token()
    request = Request(
        endpoint_url,
        data=json.dumps({"data": payload.model_dump()}).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-QUICKML-ENDPOINT-KEY": endpoint_key,
            "Authorization": f"Zoho-oauthtoken {access_token}",
            "CATALYST-ORG": org_id,
            "Environment": environment,
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=15) as response:
            result = json.load(response)
    except (HTTPError, URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="QuickML prediction request failed.") from exc

    return {
        "tier": result["result"][0],
        "confidence": result["likelihood_score"][0],
        "source": "Catalyst QuickML",
    }

@app.get("/api/dashboard")
def dashboard(district_id: str | None = None):
    return _karnataka_dashboard(district_id)
