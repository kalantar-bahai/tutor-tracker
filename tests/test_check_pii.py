"""bin/check_pii.py: the commit vetting for personal data. Sample values are
assembled at run time so this file passes the check itself."""

import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "bin" / "check_pii.py"

EMAIL = "jane.roe" + "@" + "gmail.com"
PHONES = ["919" + "-867-5309", "(919) " + "867-5309", "+1 919" + " 867 5309", "+44 " + "20 7946 0958"]
UUID = "3f9c2b7a" + "-1d4e-4c8a-9b6f-2e5d7a1c9f04"


def run(*args, cwd, stdin=None):
    return subprocess.run([sys.executable, str(SCRIPT), *args], cwd=cwd, input=stdin, capture_output=True, text=True)


def git(cwd, *args):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


@pytest.fixture
def repo(tmp_path):
    git(tmp_path, "init", "-q", "-b", "main")
    git(tmp_path, "config", "user.name", "T")
    git(tmp_path, "config", "user.email", "t@example.com")
    git(tmp_path, "config", "core.hooksPath", "/dev/null")
    (tmp_path / "a.txt").write_text("one\n")
    git(tmp_path, "add", "a.txt")
    git(tmp_path, "commit", "-q", "-m", "start")
    return tmp_path


def stage(repo, text, name="a.txt"):
    (repo / name).write_text("one\n" + text + "\n")
    git(repo, "add", name)


@pytest.mark.parametrize("value", [EMAIL, *PHONES, UUID, "#srp-client:id=" + UUID])
def test_staged_personal_data_fails_and_is_masked(repo, value):
    stage(repo, f"x = '{value}'")
    r = run("--staged", cwd=repo)
    assert r.returncode == 1
    assert "a.txt:2" in r.stderr
    for secret in (EMAIL, *PHONES, UUID):
        assert secret not in r.stdout + r.stderr


@pytest.mark.parametrize("value", [
    "someone@example.com", "a@b.test", "noreply@anthropic.com", "git@github.com",
    "555-1", "(919) " + "555-0100", "555" + "-867-5309",
    "00000000-0000-0000-0000-000000000000", "11111111-1111-1111-1111-111111111111",
    "aaaaaaaa-aaaa-aaaa-aaaa-000000000001",
    "2026-11-28", "1.2.3.4", "@strawberry.field", "actions/checkout@v4",
    EMAIL + "  # pii-allow",
])
def test_placeholders_and_ordinary_text_pass(repo, value):
    stage(repo, value)
    r = run("--staged", cwd=repo)
    assert r.returncode == 0, r.stderr


def test_removed_and_unchanged_lines_are_not_flagged(repo):
    stage(repo, EMAIL)
    git(repo, "commit", "-q", "-m", "old")
    (repo / "a.txt").write_text("two\n" + EMAIL + "\n")
    git(repo, "add", "a.txt")
    assert run("--staged", cwd=repo).returncode == 0
    git(repo, "commit", "-q", "-m", "edit")
    (repo / "a.txt").write_text("two\n")
    git(repo, "add", "a.txt")
    assert run("--staged", cwd=repo).returncode == 0


def test_commit_message_is_checked_without_its_comments(repo):
    msg = repo / "MSG"
    msg.write_text(f"subject\n\nask {EMAIL}\n")
    r = run("--message", str(msg), cwd=repo)
    assert r.returncode == 1 and EMAIL not in r.stderr
    msg.write_text(f"subject\n# {EMAIL}\n# ------------------------ >8 ------------------------\n{EMAIL}\n")
    assert run("--message", str(msg), cwd=repo).returncode == 0


def test_range_catches_a_value_added_and_later_removed(repo):
    base = git(repo, "rev-parse", "HEAD")
    stage(repo, PHONES[0])
    git(repo, "commit", "-q", "-m", "add")
    (repo / "a.txt").write_text("one\n")
    git(repo, "commit", "-q", "-am", "remove")
    r = run("--range", base, "HEAD", cwd=repo)
    assert r.returncode == 1 and PHONES[0] not in r.stderr


def test_range_checks_commit_messages(repo):
    base = git(repo, "rev-parse", "HEAD")
    stage(repo, "fine")
    git(repo, "commit", "-q", "-m", f"tell {EMAIL}")
    r = run("--range", base, "HEAD", cwd=repo)
    assert r.returncode == 1 and "message" in r.stderr and EMAIL not in r.stderr


def test_clean_range_passes(repo):
    base = git(repo, "rev-parse", "HEAD")
    stage(repo, "fine")
    git(repo, "commit", "-q", "-m", "fine")
    assert run("--range", base, "HEAD", cwd=repo).returncode == 0


def test_a_bad_range_is_an_error_not_a_pass(repo):
    assert run("--range", "nosuchref", "HEAD", cwd=repo).returncode not in (0, 1)
