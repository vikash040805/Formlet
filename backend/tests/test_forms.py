import csv
import io
import os
import tempfile
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

# Import the app only after selecting an isolated SQLite file.
storage = tempfile.TemporaryDirectory()
os.environ.update(
    DATABASE_URL="sqlite:///" + str(Path(storage.name) / "test.db"),
    SEED_DATA="false",
    ADMIN_PASSWORD="temporary-test-password",
)
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(
        app, headers={"Authorization": "Bearer temporary-test-password"}
    ) as client:
        yield client


def make(c, questions):
    r = c.post("/api/forms", json={"title": "Trial", "questions": questions})
    assert r.status_code == 201, r.text
    f = r.json()
    return f, "/api/forms/" + f["id"], "/api/public/forms/" + f["public_id"]


def send(c, url, answers, version=1, token=None):
    return c.post(
        url + "/responses",
        json={"revision": version, "token": token or str(uuid4()), "answers": answers},
        headers={"Authorization": ""},
    )


def test_access_and_draft(client):
    assert client.get("/api/forms", headers={"Authorization": ""}).status_code == 401
    f, path, url = make(client, [])
    assert client.get(url).status_code == 404
    assert client.post(path + "/publish", json={"revision": 1}).status_code == 422
    assert send(client, url, {}).status_code == 404
    assert client.get("/api/public/forms/not-a-form").status_code == 404
    assert client.patch(path, json={"revision": 1, "title": " "}).status_code == 422
    assert client.patch(path, json={"revision": 2, "title": "Stale"}).status_code == 409


@pytest.mark.parametrize(
    "kind,good,bad",
    [
        ("short", "A", 17),
        ("long", "A\nB", False),
        ("email", "ada@example.com", "ada@"),
        ("number", -1.5, "23"),
        ("yesno", "No", "no"),
        ("rating", 4, 6),
        ("rating", 2, 2.1),
        ("choice", "A", "C"),
        ("dropdown", "B", "X"),
    ],
)
def test_typed_answers(client, kind, good, bad):
    f, path, url = make(
        client, [dict(type=kind, title="Question", required=True, options=["A", "B"])]
    )
    q = f["questions"][0]["id"]
    assert client.post(path + "/publish", json={"revision": 1}).status_code == 200
    assert client.get(url, headers={"Authorization": ""}).status_code == 200
    for invalid in [{}, {q: bad}, {q: "  "}, {q: good, str(uuid4()): "unexpected"}]:
        assert send(client, url, invalid).status_code == 422
    assert client.get(path + "/responses").json() == []
    token = str(uuid4())
    r = send(client, url, {q: good}, token=token)
    assert r.status_code == 201, r.text
    assert send(client, url, {q: good}, token=token).json() == r.json()
    assert (
        client.get("/api/responses/" + r.json()["id"]).json()["answers"][0]["value"]
        == good
    )
    metrics = client.get(path + "/analytics").json()
    assert metrics["total"] == metrics["completed"] == 1
    item = metrics["questions"][0]
    if kind in ("choice", "dropdown", "yesno", "rating"):
        assert sum(d["count"] for d in item["distribution"]) == 1
    if kind in ("rating", "number"):
        assert item["average"] == good


def test_history_and_cascade(client):
    f, path, url = make(
        client,
        [
            dict(type="short", title="Name"),
            dict(type="choice", title="Color", options=["Red", "Blue"]),
        ],
    )
    a, b = f["questions"]
    assert client.post(path + "/publish", json={"revision": 1}).is_success
    r = send(client, url, {a["id"]: "=test", b["id"]: "Blue"}).json()
    changes = {
        "revision": 1,
        "questions": [dict(b, title="Pet", options=["Dog", "Cat"])],
    }
    assert client.patch(path, json=changes).is_success
    assert client.get(url).json()["questions"] == [a, b]
    assert send(client, url, {a["id"]: "Ali"}).is_success
    assert client.post(path + "/publish", json={"revision": 2}).is_success
    assert send(client, url, {}).status_code == 409
    assert send(client, url, {b["id"]: "Dog"}, 2).is_success
    assert len(client.get(path + "/analytics").json()["questions"]) == 3
    rows = list(csv.reader(io.StringIO(client.get(path + "/export").text)))
    assert len(rows) == 4 and "'=test" in rows[-1] and "Blue" in rows[-1]
    assert len(rows[0]) == 6
    copy = client.post(path + "/duplicate").json()
    assert copy["questions"][0]["id"] != b["id"]
    assert copy["status"] == "draft" and copy["responses"] == 0
    assert client.post(path + "/unpublish", json={"revision": 2}).is_success
    assert client.get(url).status_code == 404
    assert send(client, url, {}, 2).status_code == 404
    assert client.delete(path + "?revision=2").status_code == 204
    assert client.get("/api/responses/" + r["id"]).status_code == 404


def test_reorder_and_rollback(client):
    f, path, url = make(
        client,
        [dict(type="short", title="A"), dict(type="number", title="B", required=True)],
    )
    a, b = f["questions"]
    assert client.patch(path, json={"questions": [b, a], "revision": 1}).is_success
    assert client.get(path + "/questions").json() == [b, a]
    assert (
        client.patch(
            path, json={"questions": [b, b], "revision": 2, "title": "Bad"}
        ).status_code
        == 422
    )
    assert client.get(path).json()["title"] == "Trial"
    assert client.post(path + "/publish", json={"revision": 2}).is_success
    assert send(client, url, {b["id"]: 1, a["id"]: 123}, 2).status_code == 422
    assert not client.get(path + "/responses").json()
    assert client.post("/api/forms", json={"questions": [a]}).status_code == 409


def test_invalid_options(client):
    _, path, _ = make(
        client, [dict(type="dropdown", title="City", options=["Goa", "goa "])]
    )
    assert client.post(path + "/publish", json={"revision": 1}).status_code == 422


def test_question_operations(client):
    form, path, _ = make(client, [dict(type="short", title="Name")])
    a = form["questions"][0]["id"]
    b = client.post(path + "/questions?revision=1", json={"type": "email"}).json()[
        "questions"
    ][1]["id"]
    resource = "/api/questions/" + b
    assert client.patch(resource, json={"title": "Address", "revision": 2}).is_success
    assert (
        client.put(
            path + "/questions/reorder", json={"ids": [a, a], "revision": 3}
        ).status_code
        == 422
    )
    assert client.put(
        path + "/questions/reorder", json={"ids": [b, a], "revision": 3}
    ).is_success
    assert client.get(path + "/questions").json()[0]["title"] == "Address"
    assert len(client.delete(resource + "?revision=4").json()["questions"]) == 1
    assert client.delete(resource + "?revision=5").status_code == 404
    settings = client.get(path + "/settings").json()
    settings["theme"]["font"] = "Mono"
    assert client.patch(path + "/settings?revision=5", json=settings).is_success
    assert client.get(path + "/settings").json() == settings


def test_demo_workspace_isolation(client, monkeypatch):
    from app import access

    monkeypatch.setattr(access, "demo", True)
    monkeypatch.setattr(access, "seed_data", True)
    with TestClient(app, base_url="https://testserver") as alice, TestClient(
        app, base_url="https://testserver"
    ) as bob:
        examples = alice.get("/api/forms").json()
        assert sorted(f["responses"] for f in examples) == [0, 6, 12]
        assert len(bob.get("/api/forms").json()) == 3
        f, path, url = make(alice, [dict(type="short", title="Name")])
        q = f["questions"][0]["id"]
        assert alice.post(path + "/publish", json={"revision": 1}).is_success
        assert bob.get(url).is_success
        submission = send(bob, url, {q: "Ada"})
        assert submission.status_code == 201
        detail = "/api/responses/" + submission.json()["id"]
        assert alice.get(detail).json()["answers"][0]["value"] == "Ada"
        for route in [path, path + "/responses", path + "/analytics", path + "/export", detail]:
            assert bob.get(route).status_code == 404
        assert bob.delete(path + "?revision=1").status_code == 404
        assert bob.delete("/api/questions/" + q + "?revision=1").status_code == 404
        assert len(alice.get("/api/forms").json()) == 4
        assert len(bob.get("/api/forms").json()) == 3
    assert client.get(path).status_code == 404


def test_duplicate_preserves_cover_and_settings(client):
    data = {"cover": 2, "settings": {"welcome": {"title": "Hello", "enabled": True}}}
    form = client.post("/api/forms", json=data).json()
    copy = client.post("/api/forms/" + form["id"] + "/duplicate").json()
    assert copy["cover"] == 2
    assert copy["settings"] == form["settings"]
    assert copy["public_id"] != form["public_id"]
