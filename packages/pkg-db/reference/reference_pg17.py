"""Bring up a new isolated PostgreSQL 17 Odoo 20 reference, and tear it down.

The interface is this file. Callers pass every target explicitly. The tool
never guesses a source, an environment, a name, a port, or a directory. It
fails closed for a reused target, a nonlocal address, an in-repo path, or a
source checkout that is not clean Odoo 20.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import secrets
import socket
import stat
import subprocess
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import NoReturn

OWNER_LABEL = "odoo-reference-owner"
MARKER = ".odoo-reference-owned"
ENV_NAME = "ODOO_REFERENCE_DATABASE_URL"
IMAGE = "postgres:17@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9"

FORBIDDEN_PORTS = frozenset({5432, 55432, 55439})
RESERVED_DBS = frozenset({"postgres", "template0", "template1", "odoo"})
SAFE_DB = re.compile(r"^[a-z][a-z0-9_]{2,48}$")
SAFE_CONTAINER = re.compile(r"^[a-z][a-z0-9-]{2,60}$")
SAFE_USER = re.compile(r"^[a-z][a-z0-9_]{0,30}$")
SAFE_PASSWORD = re.compile(r"^[A-Za-z0-9_.~+-]{1,128}$")
STRICT_URL = re.compile(
    r"^postgresql://(?P<user>[a-z][a-z0-9_]{0,30}):"
    r"(?P<password>[A-Za-z0-9_.~+-]{1,128})@"
    r"127\.0\.0\.1:(?P<port>\d{2,5})/(?P<db>[a-z][a-z0-9_]{2,48})$"
)
RUN_ID = re.compile(r"^[0-9a-f]{24}$")
CONTAINER_ID = re.compile(r"^[0-9a-f]{64}$")
SAFE_ENV_KEYS = ("PATH", "HOME", "LANG", "LC_ALL")
PROFILES = {
    "base": (),
    "stock": ("stock",),
    "core": ("account", "sale", "stock", "sale_management"),
}
SECRETS: set[str] = set()


class Refused(Exception):
    """A guard failed closed. The message never carries a secret."""


def refuse(reason: str) -> NoReturn:
    raise Refused(reason)


def child_env(*, with_db: bool = False, password: str | None = None) -> dict[str, str]:
    """Build an allowlisted environment; never copy unrelated user tokens."""
    env = {key: os.environ[key] for key in SAFE_ENV_KEYS if key in os.environ}
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    if with_db:
        env["PGHOST"] = "127.0.0.1"
        if password:
            env["PGPASSWORD"] = password
    return env


def safe_error(exc: BaseException, secrets: tuple[str, ...] = ()) -> str:
    """Render a failure without printing a credential or a full command."""
    if isinstance(exc, subprocess.CalledProcessError):
        lines = (exc.stderr or "").strip().splitlines()
        text = f"child command failed with exit {exc.returncode}"
        if lines:
            text += ": " + " | ".join(lines[-3:])
    else:
        text = str(exc)
    for secret in set(secrets) | SECRETS:
        if secret:
            text = text.replace(secret, "[redacted]")
    return text


# --- pure guards -----------------------------------------------------------


def database_name_is_safe(name: str) -> bool:
    """Accept only a new, well-formed reference database name."""
    return (
        bool(SAFE_DB.fullmatch(name))
        and name not in RESERVED_DBS
        and "stable" not in name
    )


def container_name_is_safe(name: str, existing: set[str]) -> bool:
    """Accept only a new container name owned by nobody yet."""
    if not SAFE_CONTAINER.fullmatch(name):
        return False
    return not ("stable" in name or name in existing)


def port_is_safe(port: int, occupied: set[int]) -> bool:
    """Refuse the persistent instance, common local servers, and used ports."""
    return (
        1024 <= port <= 65535 and port not in FORBIDDEN_PORTS and port not in occupied
    )


def parse_reference_url(url: str) -> dict[str, str | int] | None:
    """Parse one exact local shape; reject options, encoding, and ambiguity.

    This is a shape check only. It cannot prove that the server at the address
    is owned by this tool; use the private binding file for that.
    """
    if not isinstance(url, str) or any(char in url for char in ("%", "?", "#", "\\")):
        return None
    match = STRICT_URL.fullmatch(url)
    if not match:
        return None
    if not SAFE_USER.fullmatch(match["user"]):
        return None
    if not SAFE_PASSWORD.fullmatch(match["password"]):
        return None
    port = int(match["port"])
    if not port_is_safe(port, set()):
        return None
    if not database_name_is_safe(match["db"]):
        return None
    return {
        "user": match["user"],
        "password": match["password"],
        "port": port,
        "database": match["db"],
    }


def reference_url_is_safe(url: str) -> bool:
    return parse_reference_url(url) is not None


def is_within(path: Path, parent: Path) -> bool:
    """Report whether path sits inside parent, including parent itself."""
    try:
        path.resolve().relative_to(parent.resolve())
    except (ValueError, OSError):
        return False
    return True


def has_symlink_component(path: Path) -> bool:
    """Report whether any existing path component is a symbolic link."""
    current = Path(path.anchor)
    for part in path.parts[1:]:
        current = current / part
        if current.is_symlink():
            return True
        if not current.exists():
            break
    return False


def data_dir_is_safe(data_dir: Path, roots: list[Path]) -> bool:
    """Accept only a new plain directory outside every forbidden root."""
    if not data_dir.is_absolute() or data_dir.exists():
        return False
    if len(data_dir.parts) < 3 or has_symlink_component(data_dir):
        return False
    if any(is_within(data_dir, root) or is_within(root, data_dir) for root in roots):
        return False
    return data_dir.parent.is_dir()


def profile_is_known(name: str) -> bool:
    return name in PROFILES


# --- helpers ---------------------------------------------------------------


def run(
    argv: list[str],
    *,
    env: dict[str, str] | None = None,
    cwd: Path | None = None,
    check: bool = True,
) -> subprocess.CompletedProcess[str]:
    """Run a command, capture its output, and keep it out of our own logs."""
    return subprocess.run(
        argv,
        env=env if env is not None else child_env(),
        cwd=cwd,
        capture_output=True,
        text=True,
        check=check,
    )


def git_source(source: Path, *args: str) -> str:
    return run(["git", "-C", str(source), *args]).stdout.strip()


def repository_root(start: Path) -> Path:
    """Find the real git top level, not a guessed parent index."""
    out = run(["git", "-C", str(start), "rev-parse", "--show-toplevel"], check=False)
    if out.returncode != 0 or not out.stdout.strip():
        refuse("cannot find the repository root")
    return Path(out.stdout.strip()).resolve()


def forbidden_roots(source: Path, repo: Path) -> list[Path]:
    """Collect this repo, the source, and every known git worktree."""
    roots = {source.resolve(), repo.resolve()}
    for start in (source, repo):
        out = run(
            ["git", "-C", str(start), "worktree", "list", "--porcelain"], check=False
        )
        if out.returncode != 0:
            refuse("git worktree list failed; refusing to omit protected worktrees")
        found = [
            line for line in out.stdout.splitlines() if line.startswith("worktree ")
        ]
        if not found:
            refuse("git worktree list returned no worktree; refusing to guess")
        roots.update(Path(line.split(" ", 1)[1]).resolve() for line in found)
    return sorted(roots)


def source_commit(source: Path) -> str:
    commit = git_source(source, "rev-parse", "HEAD")
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        refuse("source has no readable 40-character commit id")
    return commit


def source_is_clean(source: Path) -> None:
    """Check tracked and untracked non-ignored files only.

    Git's default porcelain status omits ignored files, so ignored addon files
    are not covered by this check.
    """
    if not (source / "odoo-bin").is_file():
        refuse("source has no odoo-bin")
    if git_source(source, "status", "--porcelain"):
        refuse("source has tracked or untracked edits; refusing to use it as evidence")


def verify_source_unchanged(source: Path, initial_commit: str) -> None:
    """Require the same commit and the same clean state at the end of a run."""
    if source_commit(source) != initial_commit:
        refuse("source commit changed during the run")
    source_is_clean(source)


def python_version(python: Path) -> str:
    if not python.is_absolute() or not os.access(python, os.X_OK):
        refuse("python must be an absolute path to an executable")
    if not (python.parent.parent / "pyvenv.cfg").is_file():
        refuse("python must come from a virtual environment")
    probe = run(
        [str(python), "-c", "import sys, psycopg2; print(sys.version.split()[0])"],
        env=child_env(),
    ).stdout.strip()
    if not re.fullmatch(r"\d+\.\d+\.\d+", probe):
        refuse("python environment cannot import psycopg2 or report a version")
    major, minor = (int(part) for part in probe.split(".")[:2])
    if (major, minor) < (3, 10):
        refuse("python environment is older than Odoo 20 requires")
    return probe


def odoo_version(python: Path, source: Path) -> str:
    return run(
        [str(python), "-c", "import odoo.release; print(odoo.release.version)"],
        env=child_env(),
        cwd=source,
    ).stdout.strip()


def open_private(path: Path):
    """Open a new 0600 file from the first instant."""
    return os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w")


def write_private(path: Path, content: str) -> None:
    """Create a 0600 file; never overwrite a caller's file."""
    with open_private(path) as handle:
        handle.write(content)


def redacted_tail(path: Path, limit: int = 15) -> str:
    """Return a short log tail with every generated secret removed."""
    try:
        lines = path.read_text().splitlines()
    except OSError:
        return ""
    text = "\n".join(lines[-limit:])
    for secret in SECRETS:
        text = text.replace(secret, "[redacted]")
    return text


def existing_containers() -> set[str]:
    out = run(["docker", "ps", "-a", "--format", "{{.Names}}"]).stdout
    return {line.strip() for line in out.splitlines() if line.strip()}


def port_is_bound(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind(("127.0.0.1", port))
        except OSError:
            return True
    return False


def docker_inspect_field(resource: str, template: str) -> str:
    out = run(["docker", "inspect", "--format", template, resource], check=False)
    if out.returncode != 0:
        return ""
    return out.stdout.strip()


def docker_remove(container_id: str) -> None:
    run(["docker", "rm", "-f", container_id])


def docker_exec(container: str, *command: str) -> str:
    return run(["docker", "exec", container, *command]).stdout.strip()


def query(container: str, database: str, sql: str) -> list[str]:
    out = docker_exec(container, "psql", "-U", "odoo", "-d", database, "-Atqc", sql)
    return [line for line in out.splitlines() if line]


def read_marker(data_dir: Path) -> dict[str, str | int]:
    """Read and validate the per-run ownership record."""
    path = data_dir / MARKER
    try:
        mode = stat.S_IMODE(path.stat().st_mode)
        marker = json.loads(path.read_text())
    except (OSError, json.JSONDecodeError):
        refuse("data directory has no readable ownership marker; nothing was removed")
    if mode != 0o600 or not isinstance(marker, dict):
        refuse("ownership marker is not a private 0600 record")
    if not RUN_ID.fullmatch(str(marker.get("run_id", ""))):
        refuse("ownership marker has no valid run id")
    if not CONTAINER_ID.fullmatch(str(marker.get("container_id", ""))):
        refuse("ownership marker has no valid container id")
    return marker


# --- commands --------------------------------------------------------------


def command_up(args: argparse.Namespace) -> None:
    raw_data_dir = Path(args.data_dir)
    if not all(
        path.is_absolute()
        for path in (Path(args.source), Path(args.python), raw_data_dir)
    ):
        refuse("source, python and data directory must be absolute paths")
    if has_symlink_component(raw_data_dir):
        refuse("data directory path traverses a symlink")
    source = Path(args.source).resolve()
    python = Path(args.python)
    data_dir = raw_data_dir.resolve()
    repo = repository_root(Path(__file__).resolve().parent)

    initial_commit = source_commit(source)
    source_is_clean(source)
    py_version = python_version(python)
    odoo_ver = odoo_version(python, source)
    if not odoo_ver.startswith("20.0"):
        refuse("source is not Odoo 20; refusing to record it as a reference")
    if not profile_is_known(args.profile):
        refuse(f"unknown addon profile: {args.profile}")
    if not database_name_is_safe(args.database):
        refuse("database name is reserved or malformed")
    roots = forbidden_roots(source, repo)
    if not data_dir_is_safe(data_dir, roots):
        refuse("data directory exists, has a symlink, or sits in a source or worktree")
    if not port_is_safe(args.port, set()) or port_is_bound(args.port):
        refuse("local port is reserved or already in use")
    if not container_name_is_safe(args.container, existing_containers()):
        refuse("container name is reserved or already exists")

    password = secrets.token_urlsafe(24)
    SECRETS.add(password)
    run_id = secrets.token_hex(12)
    url = f"postgresql://odoo:{password}@127.0.0.1:{args.port}/{args.database}"
    addons_path = f"{source / 'odoo' / 'addons'},{source / 'addons'}"
    container_id = ""
    data_dir.mkdir(mode=0o700, parents=True)
    try:
        write_private(data_dir / "docker.env", f"POSTGRES_PASSWORD={password}\n")
        write_private(
            data_dir / "reference.env",
            f"{ENV_NAME}={url}\nPGPASSWORD={password}\n",
        )
        write_private(
            data_dir / "odoo.conf",
            "\n".join(
                [
                    "[options]",
                    "db_host = 127.0.0.1",
                    f"db_port = {args.port}",
                    "db_user = odoo",
                    f"db_password = {password}",
                    f"data_dir = {data_dir}",
                    f"addons_path = {addons_path}",
                    "",
                ]
            ),
        )

        created = run(
            [
                "docker",
                "run",
                "-d",
                "--name",
                args.container,
                "--label",
                f"{OWNER_LABEL}={run_id}",
                "--label",
                f"odoo-reference-database={args.database}",
                "--label",
                f"odoo-reference-port={args.port}",
                "--env-file",
                str(data_dir / "docker.env"),
                "-e",
                "POSTGRES_USER=odoo",
                "-e",
                "POSTGRES_DB=postgres",
                "--tmpfs",
                "/var/lib/postgresql/data",
                "-p",
                f"127.0.0.1:{args.port}:5432",
                IMAGE,
            ]
        ).stdout.strip()
        if not CONTAINER_ID.fullmatch(created):
            refuse("docker did not return a full container id")
        if docker_inspect_field(created, "{{.Id}}") != created:
            refuse("created container id does not match the inspected id")
        container_id = created
        write_private(
            data_dir / MARKER,
            json.dumps(
                {
                    "run_id": run_id,
                    "container_id": container_id,
                    "container_name": args.container,
                    "database": args.database,
                    "port": args.port,
                    "data_dir": str(data_dir),
                    "source_commit": initial_commit,
                    "odoo_version": odoo_ver,
                    "created_at": datetime.now(UTC).isoformat(),
                },
                indent=2,
                sort_keys=True,
            )
            + "\n",
        )

        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            ready = subprocess.run(
                [
                    "docker",
                    "exec",
                    container_id,
                    "pg_isready",
                    "-U",
                    "odoo",
                    "-d",
                    "postgres",
                ],
                env=child_env(),
                capture_output=True,
                text=True,
                check=False,
            )
            if ready.returncode == 0:
                break
            time.sleep(0.5)
        else:
            refuse("new PostgreSQL server did not become ready")

        if query(
            container_id,
            "postgres",
            f"SELECT 1 FROM pg_database WHERE datname='{args.database}'",
        ):
            refuse("target database already exists on the new server")

        env = child_env(with_db=True, password=password)
        env["PGPORT"] = str(args.port)
        odoo_bin = str(source / "odoo-bin")
        config = str(data_dir / "odoo.conf")
        with open_private(data_dir / "init.log") as log:
            process = subprocess.run(
                [
                    python,
                    odoo_bin,
                    f"--addons-path={addons_path}",
                    "db",
                    "-c",
                    config,
                    "init",
                    args.database,
                    "--language",
                    "en_US",
                ],
                env=env,
                stdout=log,
                stderr=subprocess.STDOUT,
                check=False,
            )
        if process.returncode != 0:
            refuse(
                "database initialization failed: "
                + redacted_tail(data_dir / "init.log")
            )

        addons = PROFILES[args.profile]
        if addons:
            with open_private(data_dir / "install.log") as log:
                process = subprocess.run(
                    [
                        python,
                        odoo_bin,
                        f"--addons-path={addons_path}",
                        "module",
                        "install",
                        "-c",
                        config,
                        "-d",
                        args.database,
                        "-D",
                        str(data_dir),
                        *addons,
                    ],
                    env=env,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                    check=False,
                )
            if process.returncode != 0:
                refuse(
                    "addon installation failed: "
                    + redacted_tail(data_dir / "install.log")
                )

        states = dict(
            row.split("\t", 1)
            for row in query(
                container_id,
                args.database,
                "SELECT name || chr(9) || state FROM ir_module_module WHERE name IN "
                f"({', '.join(repr(name) for name in (*addons, 'base'))}) ORDER BY name",
            )
        )
        pending = query(
            container_id,
            args.database,
            "SELECT name FROM ir_module_module WHERE state IN "
            "('failed', 'to install', 'to upgrade', 'to remove') ORDER BY name",
        )
        demo_count = query(
            container_id,
            args.database,
            "SELECT count(*) FROM ir_module_module WHERE demo",
        )[0]
        if pending or any(
            states.get(name) != "installed" for name in (*addons, "base")
        ):
            refuse(
                "profile installation status is not clean; no reference was captured"
            )
        if demo_count != "0":
            refuse("demo data is present; no reference was captured")
        verify_source_unchanged(source, initial_commit)

        server = query(container_id, args.database, "SELECT version()")[0]
        installed = query(
            container_id,
            args.database,
            "SELECT name || chr(9) || latest_version FROM ir_module_module "
            "WHERE state = 'installed' ORDER BY name",
        )
        counts = query(
            container_id,
            args.database,
            "SELECT (SELECT count(*) FROM information_schema.tables "
            "WHERE table_schema = 'public' AND table_type = 'BASE TABLE') || chr(9) || "
            "(SELECT count(*) FROM information_schema.columns c JOIN information_schema.tables t "
            "USING (table_catalog, table_schema, table_name) "
            "WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE') || chr(9) || "
            "(SELECT count(*) FROM information_schema.views WHERE table_schema = 'public')",
        )[0].split("\t")
        metadata = {
            "provenance": {
                "source_commit": initial_commit,
                "source_porcelain_clean": True,
                "source_ignored_files_covered": False,
                "odoo_version": odoo_ver,
                "python_version": py_version,
                "postgresql_server": server,
                "image": IMAGE,
                "profile": args.profile,
                "requested_addons": list(addons),
                "without_demo": True,
            },
            "installation": {
                "requested_addon_states": states,
                "pending_or_failed": pending,
                "installed_addons": dict(row.split("\t", 1) for row in installed),
            },
            "structure": {
                "base_tables": int(counts[0]),
                "base_table_columns": int(counts[1]),
                "views": int(counts[2]),
            },
            "run": {
                "run_id": run_id,
                "container_id": container_id,
                "container": args.container,
                "database": args.database,
                "port": args.port,
                "data_dir": str(data_dir),
                "credentials_file_mode": "0600",
            },
        }
        write_private(
            data_dir / "metadata.json",
            json.dumps(metadata, indent=2, sort_keys=True) + "\n",
        )
    except BaseException:
        if (
            container_id
            and docker_inspect_field(container_id, "{{.Id}}") == container_id
        ):
            docker_remove(container_id)
        print(f"up: data directory retained for review at {data_dir}", file=sys.stderr)
        raise

    print(f"up: run={run_id} profile={args.profile} container={args.container}")
    print(
        f"up: installed addons={len(installed)} base tables={counts[0]} views={counts[2]}"
    )
    print(f"up: metadata={data_dir / 'metadata.json'}")
    print(
        f"up: {ENV_NAME} was written to a 0600 file under {data_dir}; its value is not printed"
    )
    print("up: data directory is retained; down removes only the owned container")


def command_down(args: argparse.Namespace) -> None:
    data_dir = Path(args.data_dir).resolve()
    marker = read_marker(data_dir)
    owner = docker_inspect_field(
        args.container, '{{index .Config.Labels "' + OWNER_LABEL + '"}}'
    )
    if not owner or owner != marker["run_id"]:
        refuse("container label does not match this run; nothing was removed")
    container_id = docker_inspect_field(args.container, "{{.Id}}")
    if not container_id or container_id != marker["container_id"]:
        refuse("container id does not match this run; nothing was removed")
    database = docker_inspect_field(
        args.container, '{{index .Config.Labels "odoo-reference-database"}}'
    )
    port = docker_inspect_field(
        args.container, '{{index .Config.Labels "odoo-reference-port"}}'
    )
    if database != marker["database"] or port != str(marker["port"]):
        refuse("container target labels do not match this run; nothing was removed")
    docker_remove(container_id)
    print(f"down: removed owned container {container_id}")
    print(f"down: data directory retained at {data_dir}; remove it only after review")


def command_check_env(args: argparse.Namespace) -> None:
    url = os.environ.get(ENV_NAME)
    if not url:
        refuse(f"{ENV_NAME} is not set in the environment")
    if not reference_url_is_safe(url):
        refuse(f"{ENV_NAME} is not a single explicit local PostgreSQL URL")
    if getattr(args, "env_file", None):
        path = Path(args.env_file).resolve()
        try:
            mode = stat.S_IMODE(path.stat().st_mode)
            lines = path.read_text().splitlines()
        except OSError:
            refuse("binding file is unreadable")
        if mode != 0o600:
            refuse("binding file is not 0600")
        bound = next(
            (
                line.split("=", 1)[1]
                for line in lines
                if line.startswith(ENV_NAME + "=")
            ),
            None,
        )
        if bound is None or bound != url:
            refuse(f"{ENV_NAME} does not match the private binding file")
        print(
            "check-env: local URL shape and private binding both match; value not printed"
        )
    else:
        print(
            "check-env: local URL shape is valid; shape alone does not prove "
            "server ownership; value not printed"
        )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="command", required=True)

    up = subs.add_parser("up", help="create a new isolated PG17 reference")
    up.add_argument(
        "--source", required=True, help="absolute Odoo 20 source path (read-only)"
    )
    up.add_argument(
        "--python", required=True, help="absolute path to a compatible venv python"
    )
    up.add_argument("--profile", required=True, choices=sorted(PROFILES))
    up.add_argument("--container", required=True, help="new, unique container name")
    up.add_argument("--database", required=True, help="new, unique database name")
    up.add_argument("--port", required=True, type=int, help="free local TCP port")
    up.add_argument("--data-dir", required=True, help="new absolute data directory")
    up.set_defaults(func=command_up)

    down = subs.add_parser("down", help="remove only the container this run created")
    down.add_argument("--container", required=True)
    down.add_argument("--data-dir", required=True)
    down.set_defaults(func=command_down)

    check = subs.add_parser(
        "check-env", help=f"validate {ENV_NAME} from env without printing it"
    )
    check.add_argument(
        "--env-file",
        help="optional 0600 file this tool wrote, to bind the URL to a run",
    )
    check.set_defaults(func=command_check_env)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        args.func(args)
    except (Refused, subprocess.CalledProcessError, OSError) as exc:
        print(f"refused: {safe_error(exc)}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
