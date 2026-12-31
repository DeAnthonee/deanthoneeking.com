import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize(
    "args",
    [
        ["--test", "tests/check-search-basics.test.mjs"],
        ["scripts/check-search-basics.mjs"],
    ],
    ids=["node-tests", "check-script"],
)
def test_node_command_passes(args, capsys):
    run = subprocess.run(["node", *args], cwd=REPO, capture_output=True, text=True, timeout=120)
    with capsys.disabled():
        print(f"\n$ node {' '.join(args)}\n{run.stdout}{run.stderr}exit code: {run.returncode}")
    assert run.returncode == 0
