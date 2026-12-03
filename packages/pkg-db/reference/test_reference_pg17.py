"""Guards and lifecycle tests. No Docker, network, or source checkout is needed."""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import tempfile
import unittest
from contextlib import ExitStack, contextmanager
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

import reference_pg17 as ref

REPO = Path(__file__).resolve().parents[3]
GOOD_URL = "postgresql://odoo:synthetic-secret@127.0.0.1:55617/odoo_ref_demo"


def up_args(data_dir: Path, **overrides) -> argparse.Namespace:
    values = {
        "source": str(REPO / "source-stub"),
        "python": "/venv-stub/bin/python",
        "profile": "stock",
        "container": "odoo-ref-pg17-demo",
        "database": "odoo_ref_pg17_demo",
        "port": 55617,
        "data_dir": str(data_dir),
    }
    values.update(overrides)
    return argparse.Namespace(**values)


@contextmanager
def patch_preflight():
    """Stub every command dependency that must run before target validation."""
    stubs = (
        ("source_commit", "0" * 40),
        ("source_is_clean", None),
        ("python_version", "3.13.1"),
        ("odoo_version", "20.0"),
        ("profile_is_known", True),
        ("database_name_is_safe", True),
        ("port_is_safe", True),
        ("port_is_bound", False),
        ("container_name_is_safe", True),
        ("existing_containers", set()),
        ("forbidden_roots", [REPO, REPO / "source-stub"]),
    )
    with ExitStack() as stack:
        for name, value in stubs:
            stack.enter_context(patch.object(ref, name, return_value=value))
        yield


class UrlGuardTests(unittest.TestCase):
    def test_exact_query_override_reproduction(self):
        url = "postgresql://u:p@127.0.0.1:55617/odoo_ref_demo?host=192.0.2.10"
        self.assertFalse(ref.reference_url_is_safe(url))

    def test_encoded_fragment_and_ambiguous_inputs(self):
        for url in (
            "postgresql://u:p@127.0.0.1:55617/odoo_ref_demo#host=192.0.2.10",
            "postgresql://u:p@127.0.0.1%3a5432:55617/odoo_ref_demo",
            "postgresql://u:p@127.0.0.1:55617/odoo%5fref%5fdemo",
            "postgresql://u:p@127.0.0.1:55617//odoo_ref_demo",
            "postgresql://u:p@127.0.0.1/odoo_ref_demo",
            "postgresql://u:p@localhost:55617/odoo_ref_demo",
            "postgresql://u:p@192.0.2.10:55617/odoo_ref_demo",
            "postgresql://u:p@127.0.0.1:55432/odoo_ref_demo",
            "postgresql://u:p@127.0.0.1:55617/postgres",
            "POSTGRESQL://u:p@127.0.0.1:55617/odoo_ref_demo",
            "postgresql://u:p@x@127.0.0.1:55617/odoo_ref_demo",
        ):
            with self.subTest(url=url):
                self.assertFalse(ref.reference_url_is_safe(url))

    def test_explicit_local_url_is_accepted(self):
        self.assertTrue(ref.reference_url_is_safe(GOOD_URL))

    def test_check_env_command_refuses_query_override(self):
        url = "postgresql://u:p@127.0.0.1:55617/odoo_ref_demo?host=192.0.2.10"
        with (
            patch.dict(os.environ, {ref.ENV_NAME: url}),
            self.assertRaises(ref.Refused),
        ):
            ref.command_check_env(None)


class PathGuardTests(unittest.TestCase):
    def test_repository_root_is_git_toplevel(self):
        self.assertEqual(ref.repository_root(Path(__file__).resolve().parent), REPO)

    def test_relative_source_is_refused_before_preflight(self):
        with (
            tempfile.TemporaryDirectory() as root,
            patch.object(ref, "source_commit") as source_commit,
            self.assertRaises(ref.Refused),
        ):
            ref.command_up(up_args(Path(root) / "ref-data", source="relative-source"))
        source_commit.assert_not_called()

    def test_data_dir_under_apps_refused_at_command_level(self):
        target = REPO / "apps" / "odoo-ref-demo"
        with (
            patch_preflight(),
            patch.object(
                ref,
                "write_private",
                side_effect=AssertionError("command accepted an in-repo data dir"),
            ),
            patch.object(ref, "repository_root", return_value=REPO),
            self.assertRaises(ref.Refused),
        ):
            ref.command_up(up_args(target))

    def test_data_dir_inside_source_or_repo_refused(self):
        roots = [REPO, REPO / "source-stub"]
        self.assertFalse(ref.data_dir_is_safe(REPO / "apps" / "ref-data", roots))
        self.assertFalse(ref.data_dir_is_safe(REPO / "source-stub" / "data", roots))
        self.assertTrue(
            ref.data_dir_is_safe(Path("/tmp/opencode/ref-data-unique"), roots)
        )

    def test_symlink_escape_refused(self):
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            real = base / "repo"
            real.mkdir()
            link = base / "escape"
            link.symlink_to(real, target_is_directory=True)
            self.assertFalse(ref.data_dir_is_safe(link / "ref-data", [real]))


class OwnershipTests(unittest.TestCase):
    def test_new_reference_uses_ephemeral_postgres_storage(self):
        with (
            tempfile.TemporaryDirectory() as root,
            patch_preflight(),
            patch.object(ref, "repository_root", return_value=REPO),
            patch.object(
                ref, "run", side_effect=ref.Refused("capture docker arguments")
            ) as run,
            self.assertRaises(ref.Refused),
        ):
            ref.command_up(up_args(Path(root) / "ref-data"))
        arguments = run.call_args.args[0]
        self.assertEqual(arguments[:2], ["docker", "run"])
        self.assertIn("--tmpfs", arguments)
        self.assertEqual(
            arguments[arguments.index("--tmpfs") + 1], "/var/lib/postgresql/data"
        )

    def test_down_refuses_container_id_mismatch(self):
        with tempfile.TemporaryDirectory() as root:
            data_dir = Path(root) / "ref-data"
            data_dir.mkdir()
            marker = {
                "run_id": "a" * 24,
                "container_id": "a" * 64,
                "container_name": "ref-a",
                "database": "odoo_ref_a",
                "port": 55617,
            }
            ref.write_private(data_dir / ref.MARKER, ref.json.dumps(marker))
            with (
                patch.object(
                    ref, "docker_inspect_field", side_effect=["a" * 24, "b" * 64]
                ),
                patch.object(ref, "docker_remove") as remove,
                self.assertRaises(ref.Refused),
            ):
                ref.command_down(
                    argparse.Namespace(container="ref-a", data_dir=str(data_dir))
                )
            remove.assert_not_called()

    def test_down_never_removes_the_data_directory(self):
        with tempfile.TemporaryDirectory() as root:
            data_dir = Path(root) / "ref-data"
            data_dir.mkdir()
            marker = {
                "run_id": "b" * 24,
                "container_id": "a" * 64,
                "container_name": "ref-b",
                "database": "odoo_ref_b",
                "port": 55617,
            }
            ref.write_private(data_dir / ref.MARKER, ref.json.dumps(marker))
            with (
                patch.object(
                    ref,
                    "docker_inspect_field",
                    side_effect=["b" * 24, "a" * 64, "odoo_ref_b", "55617"],
                ),
                patch.object(ref, "docker_remove") as remove,
            ):
                ref.command_down(
                    argparse.Namespace(container="ref-b", data_dir=str(data_dir))
                )
                remove.assert_called_once()
            self.assertTrue(data_dir.is_dir())

    def test_up_failure_keeps_data_directory(self):
        with tempfile.TemporaryDirectory() as root:
            data_dir = Path(root) / "ref-data"
            with (
                patch_preflight(),
                patch.object(ref, "repository_root", return_value=REPO),
                patch.object(
                    ref,
                    "write_private",
                    side_effect=AssertionError("reached file creation"),
                ),
                self.assertRaises(AssertionError),
            ):
                ref.command_up(up_args(data_dir))
            self.assertTrue(data_dir.is_dir())

    def test_check_env_binding_file_mismatch_refused(self):
        with tempfile.TemporaryDirectory() as root:
            env_file = Path(root) / "reference.env"
            ref.write_private(env_file, f"{ref.ENV_NAME}={GOOD_URL}\nPGPASSWORD=x\n")
            other = GOOD_URL.replace("55617", "55618")
            with (
                patch.dict(os.environ, {ref.ENV_NAME: other}),
                self.assertRaises(ref.Refused),
            ):
                ref.command_check_env(argparse.Namespace(env_file=str(env_file)))


class SecretTests(unittest.TestCase):
    def test_called_process_error_is_redacted(self):
        secret = "generated-db-password"
        error = subprocess.CalledProcessError(
            1,
            ["docker", "run", "-e", f"POSTGRES_PASSWORD={secret}"],
            stderr=f"bad {secret}",
        )
        text = ref.safe_error(error, (secret,))
        self.assertNotIn(secret, text)

    def test_child_env_is_an_allowlist(self):
        with patch.dict(
            os.environ,
            {
                "EXPLABS_API_KEY": "leak-me",
                "TURBO_TOKEN": "leak-me-too",
                "PATH": "/bin",
            },
            clear=True,
        ):
            env = ref.child_env(with_db=True, password="synthetic-secret")
        self.assertNotIn("EXPLABS_API_KEY", env)
        self.assertNotIn("TURBO_TOKEN", env)
        self.assertEqual(env["PGPASSWORD"], "synthetic-secret")
        self.assertEqual(env["PYTHONDONTWRITEBYTECODE"], "1")

    def test_source_version_must_be_odoo_20(self):
        with tempfile.TemporaryDirectory() as root:
            data_dir = Path(root) / "ref-data"
            with patch_preflight(), self.assertRaises(ref.Refused):
                ref.odoo_version.return_value = "19.0"
                ref.command_up(up_args(data_dir))


class LifecycleGapTests(unittest.TestCase):
    def test_outside_repo_symlink_data_dir_refused_at_command_level(self):
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            real = base / "real"
            real.mkdir()
            link = base / "escape"
            link.symlink_to(real, target_is_directory=True)
            target = link / "fresh"
            with (
                patch_preflight(),
                patch.object(ref, "repository_root", return_value=REPO),
                patch.object(
                    ref,
                    "write_private",
                    side_effect=AssertionError("symlink path was accepted"),
                ),
                self.assertRaises(ref.Refused),
            ):
                ref.command_up(up_args(target))
            self.assertFalse((real / "fresh").exists())

    def test_symlink_inside_repo_targeting_outside_refused_at_command_level(self):
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            fake_repo = base / "repo"
            fake_repo.mkdir()
            outside = base / "outside"
            outside.mkdir()
            link = fake_repo / "escape"
            link.symlink_to(outside, target_is_directory=True)
            with (
                patch_preflight(),
                patch.object(ref, "repository_root", return_value=fake_repo),
                patch.object(
                    ref,
                    "write_private",
                    side_effect=AssertionError("in-repo symlink was accepted"),
                ),
                self.assertRaises(ref.Refused),
            ):
                ref.command_up(up_args(link / "fresh"))
            self.assertFalse((outside / "fresh").exists())

    def test_in_repo_symlink_to_in_repo_target_refused_at_command_level(self):
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            fake_repo = base / "repo"
            apps = fake_repo / "apps"
            apps.mkdir(parents=True)
            link = fake_repo / "apps-link"
            link.symlink_to(apps, target_is_directory=True)
            with (
                patch_preflight(),
                patch.object(ref, "repository_root", return_value=fake_repo),
                patch.object(
                    ref,
                    "write_private",
                    side_effect=AssertionError("in-repo symlink was accepted"),
                ),
                self.assertRaises(ref.Refused),
            ):
                ref.command_up(up_args(link / "fresh"))
            self.assertFalse((apps / "fresh").exists())

    def test_symlink_refusal_makes_no_docker_call(self):
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            real = base / "real"
            real.mkdir()
            link = base / "escape"
            link.symlink_to(real, target_is_directory=True)
            forbidden = subprocess.CompletedProcess(["docker"], 1, "", "docker called")

            def block_docker(argv, **kwargs):
                if argv and argv[0] == "docker":
                    raise AssertionError("docker was called for a guard-only refusal")
                return forbidden

            with (
                patch_preflight(),
                patch.object(ref, "repository_root", return_value=REPO),
                patch.object(ref, "run", side_effect=block_docker),
                patch.object(ref.subprocess, "run", side_effect=block_docker),
                self.assertRaises(ref.Refused),
            ):
                ref.command_up(up_args(link / "fresh"))
            self.assertFalse((real / "fresh").exists())

    def test_worktree_enumeration_failure_fails_closed(self):
        source = Path("/source-stub")
        failed = subprocess.CompletedProcess(["git"], 128, "", "fatal: bad repository")
        with (
            patch.object(ref, "run", side_effect=lambda argv, **kwargs: failed),
            self.assertRaises(ref.Refused),
        ):
            ref.forbidden_roots(source, REPO)

    def test_source_commit_guard_requires_initial_commit(self):
        with tempfile.TemporaryDirectory() as root:
            source = Path(root) / "source"
            source.mkdir()
            with (
                patch.object(ref, "source_commit", side_effect=["b" * 40]),
                patch.object(ref, "source_is_clean", return_value=None),
                self.assertRaises(ref.Refused),
            ):
                ref.verify_source_unchanged(source, "a" * 40)


if __name__ == "__main__":
    unittest.main()
