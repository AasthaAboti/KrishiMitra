from sqlalchemy import select

from app.models.user import Role, User

FARMER = {"full_name": "  Ravi   Kumar ", "password": "strongpass1"}


def signup(client, **overrides):
    return client.post("/auth/signup", json={**FARMER, **overrides})


def login(client, name="ravi kumar", password="strongpass1"):  # capitals don't matter
    return client.post("/auth/login", data={"username": name, "password": password})


def test_signup_creates_farmer_and_sets_cookie(client, db):
    res = signup(client)
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["role"] == "farmer"
    assert body["user"]["full_name"] == "Ravi Kumar"  # spaces tidied
    assert "email" not in body["user"]
    assert "hashed_password" not in body["user"]
    assert "access_token" in res.cookies

    user = db.scalar(select(User))
    assert user.hashed_password != FARMER["password"]  # stored hashed, not plain


def test_signup_ignores_role_field(client):
    res = signup(client, role="admin")
    assert res.json()["user"]["role"] == "farmer"


def test_duplicate_name_rejected(client):
    signup(client)
    res = signup(client, full_name="RAVI KUMAR")
    assert res.status_code == 409
    assert "already taken" in res.json()["detail"]


def test_signup_needs_no_email(client):
    assert signup(client, email="ignored@example.com").status_code == 201


def test_short_password_rejected(client):
    assert signup(client, password="short").status_code == 422


def test_login_ok_and_me(client):
    signup(client)
    client.cookies.clear()
    res = login(client)
    assert res.status_code == 200
    token = res.json()["access_token"]

    # Bearer header works...
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.json()["full_name"] == "Ravi Kumar"
    # ...and so does the cookie set by /login.
    assert client.get("/auth/me").status_code == 200


def test_login_wrong_password_and_unknown_name_same_error(client):
    signup(client)
    wrong_pw = login(client, password="wrongpass1")
    no_user = login(client, name="Nobody Here")
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json()


def test_me_requires_login(client):
    assert client.get("/auth/me").status_code == 401


def test_tampered_token_rejected(client):
    token = signup(client).json()["access_token"]
    client.cookies.clear()
    bad = token[:-2] + ("aa" if not token.endswith("aa") else "bb")
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {bad}"}).status_code == 401


def test_logout_clears_cookie(client):
    signup(client)
    client.post("/auth/logout")
    assert client.get("/auth/me").status_code == 401


def test_admin_route_needs_admin_role(client, db):
    signup(client)
    assert client.get("/auth/admin/users").status_code == 403

    user = db.scalar(select(User))
    user.role = Role.admin
    db.commit()
    res = client.get("/auth/admin/users")
    assert res.status_code == 200
    assert len(res.json()) == 1
