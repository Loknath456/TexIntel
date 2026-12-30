from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_is_public():
    response = client.get("/health")
    assert response.status_code == 200


def test_training_requires_service_auth():
    response = client.post("/train", json={"dataset_id": "demo", "csv_content": "date,material,price\n2025-01-01,cotton,10"})
    assert response.status_code in (401, 503)


def test_invalid_train_request_is_rejected(monkeypatch):
    import app.main as main

    monkeypatch.setattr(main, "API_TOKEN", "test-token")
    response = client.post(
        "/train",
        headers={"Authorization": "Bearer test-token"},
        json={"dataset_id": "", "csv_content": ""},
    )
    assert response.status_code == 422
