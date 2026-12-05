"""Runs the JavaScript tests of the Code-node snippets (tests/snippets.test.mjs) with Node.js."""

import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is not installed")
def test_code_node_snippets():
    result = subprocess.run(
        ["node", "--test", "tests/snippets.test.mjs"], cwd=ROOT, capture_output=True, text=True, timeout=60
    )
    assert result.returncode == 0, result.stdout + result.stderr
