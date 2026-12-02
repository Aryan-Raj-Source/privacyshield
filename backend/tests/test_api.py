import logging
import pytest
from app import create_app


@pytest.fixture()
def client():
    app = create_app({"TESTING": True, "MAX_CONTENT_LENGTH": 2048})
    return app.test_client()


def valid_compute_payload(task_id="hybrid_financial_advisory"):
    return {
        "task_id": task_id,
        "execution_mode": "HYBRID" if task_id == "hybrid_financial_advisory" else "REMOTE",
        "consent_granted": True,
        "features": {
            "pseudonym_id": "ps_a1b2c3d4e5f67890",
            "income_bracket": "middle",
            "dti_band": "moderate",
            "savings_rate_band": "adequate",
            "expense_ratio_band": "balanced",
            "age_group": "26-35",
            "region_tier": "tier_2_city",
            "risk_appetite": "moderate",
        },
    }


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "healthy"
    assert data["zero_raw_pii_policy"] is True


def test_valid_remote_computation_hybrid(client):
    res = client.post("/api/compute", json=valid_compute_payload("hybrid_financial_advisory"))
    assert res.status_code == 200
    data = res.get_json()
    assert data["task_id"] == "hybrid_financial_advisory"
    assert "recommendation_code" in data
    assert "resilience_index" in data
    assert data["cohort_benchmark"]["income_bracket"] == "middle"


def test_valid_remote_computation_benchmark(client):
    res = client.post("/api/compute", json=valid_compute_payload("remote_cohort_benchmark"))
    assert res.status_code == 200
    data = res.get_json()
    assert "cohort_percentile" in data


def test_invalid_task_identifier_rejected(client):
    payload = valid_compute_payload()
    payload["task_id"] = "unknown_arbitrary_task"
    res = client.post("/api/compute", json=payload)
    assert res.status_code == 422
    assert res.get_json()["code"] == "VALIDATION_ERROR"


def test_unexpected_sensitive_fields_rejected(client):
    payload = valid_compute_payload()
    payload["features"]["email"] = "leak@example.test"
    payload["features"]["ssn"] = "000-12-3456"
    res = client.post("/api/compute", json=payload)
    assert res.status_code == 422
    data = res.get_json()
    assert data["code"] == "SENSITIVE_FIELD_REJECTED"
    assert "email" in data["rejected_fields"]
    assert "ssn" in data["rejected_fields"]


def test_consent_required(client):
    payload = valid_compute_payload()
    payload["consent_granted"] = False
    res = client.post("/api/compute", json=payload)
    assert res.status_code == 422


def test_empty_and_malformed_payloads(client):
    res_empty = client.post("/api/compute", json={})
    assert res_empty.status_code == 400
    assert res_empty.get_json()["code"] == "MALFORMED_PAYLOAD"

    res_bad_ct = client.post("/api/compute", data="not json", content_type="text/plain")
    assert res_bad_ct.status_code == 400
    assert res_bad_ct.get_json()["code"] == "INVALID_CONTENT_TYPE"


def test_oversized_payload_rejected(client):
    oversized = valid_compute_payload()
    oversized["features"]["pseudonym_id"] = "ps_" + ("a" * 3000)
    res = client.post("/api/compute", json=oversized)
    assert res.status_code == 413
    assert res.get_json()["code"] == "PAYLOAD_TOO_LARGE"


def test_metrics_endpoint_no_pii(client):
    client.post("/api/compute", json=valid_compute_payload())
    res = client.get("/api/metrics")
    assert res.status_code == 200
    data = res.get_json()
    assert data["pii_retained"] is False
    assert data["compute_requests"] >= 1


def test_no_raw_data_logged(client, caplog):
    with caplog.at_level(logging.INFO):
        payload = valid_compute_payload()
        payload["features"]["email"] = "secret.person@example.test"
        client.post("/api/compute", json=payload)
    assert "secret.person@example.test" not in caplog.text
