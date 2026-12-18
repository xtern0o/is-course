#!/usr/bin/env python3

import argparse
import csv
import json
import os
import secrets
import sys
import time
from pathlib import Path
from urllib import error, parse, request


PROJECT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_ENV_FILE = PROJECT_DIR / ".env"
DEFAULT_USERS_FILE = (
    PROJECT_DIR / "src" / "gatling" / "resources" / "load-users.csv"
)


def load_environment(path: Path) -> None:
    if not path.exists():
        return

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        name, value = line.split("=", 1)
        os.environ.setdefault(name.strip(), value.strip().strip("\"'"))


def required_environment(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Environment variable {name} is required")
    return value


def generate_users(path: Path, count: int) -> None:
    if count < 1:
        raise ValueError("User count must be greater than zero")
    if path.exists():
        raise RuntimeError(
            f"{path} already exists. Remove it explicitly before generating a new file",
        )

    path.parent.mkdir(parents=True, exist_ok=True)
    number_width = max(2, len(str(count)))

    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=["username", "password"])
        writer.writeheader()
        for number in range(1, count + 1):
            writer.writerow(
                {
                    "username": f"gatling-user-{number:0{number_width}d}",
                    "password": secrets.token_urlsafe(18),
                },
            )

    path.chmod(0o600)
    print(f"Generated {count} users in {path}")


def read_users(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        raise RuntimeError(
            f"{path} does not exist. Create it or use --generate COUNT",
        )

    with path.open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))

    if not rows:
        raise RuntimeError(f"{path} does not contain users")

    users: list[dict[str, str]] = []
    usernames: set[str] = set()
    for line_number, row in enumerate(rows, start=2):
        username = (row.get("username") or "").strip()
        password = (row.get("password") or "").strip()

        if not username or not password:
            raise RuntimeError(
                f"Both username and password are required at CSV line {line_number}",
            )
        if username in usernames:
            raise RuntimeError(f"Duplicate username in CSV: {username}")

        usernames.add(username)
        users.append({"username": username, "password": password})

    return users


class KeycloakAdminClient:
    def __init__(
        self,
        base_url: str,
        realm: str,
        admin_realm: str,
        client_id: str,
        username: str,
        password: str,
        retries: int,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.realm = realm
        self.retries = retries
        self.admin_realm = admin_realm
        self.client_id = client_id
        self.username = username
        self.password = password
        self.token = self._request_token(
            admin_realm=admin_realm,
            client_id=client_id,
            username=username,
            password=password,
        )

    def provision(self, username: str, password: str, role: dict) -> bool:
        user = self._find_user(username)
        created = user is None
        user_representation = self._user_representation(username)

        if created:
            self._request(
                "POST",
                self._admin_url("users"),
                payload={
                    **user_representation,
                    "credentials": [self._password_credential(password)],
                },
                expected_statuses={201},
            )
            user = self._find_user(username)
            if user is None:
                raise RuntimeError(f"Keycloak did not return created user {username}")

        self._request(
            "PUT",
            self._admin_url(f"users/{user['id']}"),
            payload={
                **user_representation,
                "id": user["id"],
            },
            expected_statuses={204},
        )
        self._request(
            "PUT",
            self._admin_url(f"users/{user['id']}/reset-password"),
            payload=self._password_credential(password),
            expected_statuses={204},
        )

        self._request(
            "POST",
            self._admin_url(f"users/{user['id']}/role-mappings/realm"),
            payload=[role],
            expected_statuses={204},
        )
        return created

    def get_realm_role(self, role_name: str) -> dict:
        encoded_role = parse.quote(role_name, safe="")
        return self._request(
            "GET",
            self._admin_url(f"roles/{encoded_role}"),
            expected_statuses={200},
        )

    def _find_user(self, username: str) -> dict | None:
        query = parse.urlencode(
            {
                "username": username,
                "exact": "true",
                "max": 2,
            },
        )
        users = self._request(
            "GET",
            f"{self._admin_url('users')}?{query}",
            expected_statuses={200},
        )

        exact_users = [user for user in users if user.get("username") == username]
        if len(exact_users) > 1:
            raise RuntimeError(f"Keycloak returned duplicate user {username}")
        return exact_users[0] if exact_users else None

    def _request_token(
        self,
        admin_realm: str,
        client_id: str,
        username: str,
        password: str,
    ) -> str:
        token_url = (
            f"{self.base_url}/realms/{parse.quote(admin_realm, safe='')}"
            "/protocol/openid-connect/token"
        )
        response = self._request(
            "POST",
            token_url,
            form={
                "client_id": client_id,
                "grant_type": "password",
                "username": username,
                "password": password,
            },
            expected_statuses={200},
            authenticated=False,
        )
        return response["access_token"]

    def _admin_url(self, path: str) -> str:
        encoded_realm = parse.quote(self.realm, safe="")
        return f"{self.base_url}/admin/realms/{encoded_realm}/{path}"

    def _request(
        self,
        method: str,
        url: str,
        *,
        payload=None,
        form: dict[str, str] | None = None,
        expected_statuses: set[int],
        authenticated: bool = True,
        refresh_token_on_unauthorized: bool = True,
    ):
        headers = {"Accept": "application/json"}
        body = None

        if authenticated:
            headers["Authorization"] = f"Bearer {self.token}"
        if payload is not None:
            headers["Content-Type"] = "application/json"
            body = json.dumps(payload).encode("utf-8")
        elif form is not None:
            headers["Content-Type"] = "application/x-www-form-urlencoded"
            body = parse.urlencode(form).encode("utf-8")

        http_request = request.Request(
            url=url,
            data=body,
            headers=headers,
            method=method,
        )

        for attempt in range(1, self.retries + 1):
            try:
                with request.urlopen(http_request, timeout=30) as response:
                    response_body = response.read().decode("utf-8")
                    if response.status not in expected_statuses:
                        raise RuntimeError(
                            f"Unexpected Keycloak response status: {response.status}",
                        )
                    return json.loads(response_body) if response_body else None
            except error.HTTPError as exception:
                response_body = exception.read().decode("utf-8", errors="replace")
                if (
                    exception.code == 401
                    and authenticated
                    and refresh_token_on_unauthorized
                ):
                    print("Admin token expired, refreshing it...")
                    self.token = self._request_token(
                        admin_realm=self.admin_realm,
                        client_id=self.client_id,
                        username=self.username,
                        password=self.password,
                    )
                    return self._request(
                        method,
                        url,
                        payload=payload,
                        form=form,
                        expected_statuses=expected_statuses,
                        authenticated=authenticated,
                        refresh_token_on_unauthorized=False,
                    )
                if exception.code not in {429, 502, 503, 504}:
                    raise RuntimeError(
                        f"Keycloak request failed with status {exception.code}: "
                        f"{response_body or exception.reason}",
                    ) from exception
                reason = f"status {exception.code}"
            except (error.URLError, TimeoutError) as exception:
                reason = str(getattr(exception, "reason", exception))

            if attempt == self.retries:
                raise RuntimeError(
                    f"Cannot connect to Keycloak after {self.retries} attempts: "
                    f"{reason}",
                )

            delay = attempt * 2
            print(
                f"Keycloak request failed ({reason}), retrying in {delay}s "
                f"[{attempt}/{self.retries}]",
                file=sys.stderr,
            )
            time.sleep(delay)

        raise RuntimeError("Keycloak request failed")

    @staticmethod
    def _password_credential(password: str) -> dict[str, object]:
        return {
            "type": "password",
            "value": password,
            "temporary": False,
        }

    @staticmethod
    def _user_representation(username: str) -> dict[str, object]:
        return {
            "username": username,
            "enabled": True,
            "firstName": "Gatling",
            "lastName": "Load Test",
            "email": f"{username}@load-test.invalid",
            "emailVerified": True,
            "requiredActions": [],
        }


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Create Gatling load-test users in Keycloak from CSV",
    )
    parser.add_argument(
        "--generate",
        type=int,
        metavar="COUNT",
        help="generate a new CSV with COUNT users before provisioning",
    )
    parser.add_argument(
        "--env-file",
        type=Path,
        default=DEFAULT_ENV_FILE,
    )
    parser.add_argument(
        "--users-file",
        type=Path,
        default=DEFAULT_USERS_FILE,
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=5,
        help="number of users to provision before a pause (default: 5)",
    )
    parser.add_argument(
        "--batch-delay",
        type=float,
        default=5,
        help="pause between batches in seconds (default: 5)",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=3,
        help="number of attempts for transient Keycloak errors (default: 3)",
    )
    return parser.parse_args()


def main() -> int:
    arguments = parse_arguments()
    load_environment(arguments.env_file)

    if arguments.batch_size < 1:
        raise ValueError("Batch size must be greater than zero")
    if arguments.batch_delay < 0:
        raise ValueError("Batch delay cannot be negative")
    if arguments.retries < 1:
        raise ValueError("Retry count must be greater than zero")

    if arguments.generate is not None:
        generate_users(arguments.users_file, arguments.generate)

    users = read_users(arguments.users_file)
    client = KeycloakAdminClient(
        base_url=required_environment("KEYCLOAK_URL"),
        realm=os.environ.get("KEYCLOAK_REALM", "trace"),
        admin_realm=os.environ.get("KEYCLOAK_ADMIN_REALM", "master"),
        client_id=os.environ.get("KEYCLOAK_ADMIN_CLIENT_ID", "admin-cli"),
        username=required_environment("KEYCLOAK_ADMIN_USERNAME"),
        password=required_environment("KEYCLOAK_ADMIN_PASSWORD"),
        retries=arguments.retries,
    )
    role_name = os.environ.get("KEYCLOAK_LOAD_ROLE", "USER")
    role = client.get_realm_role(role_name)

    created_count = 0
    for index, user in enumerate(users, start=1):
        created = client.provision(user["username"], user["password"], role)
        created_count += int(created)
        action = "created" if created else "updated"
        print(f"[{index}/{len(users)}] {user['username']}: {action}")

        if index % arguments.batch_size == 0 and index < len(users):
            print(
                f"Batch completed, waiting {arguments.batch_delay:g}s...",
            )
            time.sleep(arguments.batch_delay)

    print(
        f"Provisioning completed: {created_count} created, "
        f"{len(users) - created_count} updated",
    )
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, ValueError) as exception:
        print(f"Error: {exception}", file=sys.stderr)
        sys.exit(1)
