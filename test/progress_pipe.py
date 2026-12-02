#!/usr/bin/env python3
"""Real engine with a full stdout pipe that is never drained (T167).

Every student machine is off (a closed port on the lab address), so the run
needs no lab and still emits one event per check: what is under test is the
pipe, not the grades.
"""

import array
import fcntl
import json
import signal
import subprocess
import tempfile
import termios
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BIN = ROOT / "bin/heimdall"
# Nobody listens here: the lab uses 2201 and 2298 on the same address.
OFF_HOST, OFF_PORT = "127.1.2.3", 1


def project(parent):
    folder = parent / "exam"
    folder.mkdir(parents=True)
    exam = "exam: Prueba de tuberia\nversion: 1\nhosts: [host1]\ngroups:\n  - group: G\n    checks:\n"
    for index in range(20):
        exam += f"      - id: c{index}\n        description: C\n        on: host1\n        cmd: [echo, \"${{student.respuesta}}\"]\n        contains: x\n"
    (folder / "examen.yaml").write_text(exam)
    classroom = "classroom: Prueba de tuberia\nversion: 1\nstudents:\n"
    for index in range(100):
        classroom += (f'  - id: ficticio{index}\n    name: Ficticio {index}\n    respuesta: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"\n'
                      f'    hosts:\n      host1: {{ ip: "{OFF_HOST}", port: {OFF_PORT}, user: alumno }}\n')
    (folder / "aula.yaml").write_text(classroom)
    return folder


def pipe_bytes(pipe):
    pending = array.array("i", [0])
    fcntl.ioctl(pipe.fileno(), termios.FIONREAD, pending, True)
    return pending[0]


def exercise(parent, cancel):
    folder = project(parent)
    # A machine that is off costs about four seconds of retries. The run to
    # cancel goes at the exam's pace, so it is still running at SIGINT; the
    # one that must finish dials all students at once.
    pace = [] if cancel else ["--concurrency=100", "--host-concurrency=100"]
    child = subprocess.Popen(
        [str(BIN), "run", "--events=ndjson", *pace, f"--var={folder / 'var'}", str(folder)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        capacity = fcntl.fcntl(child.stdout.fileno(), fcntl.F_GETPIPE_SZ)
        deadline = time.monotonic() + 30
        while pipe_bytes(child.stdout) < capacity - 4096 and time.monotonic() < deadline:
            if child.poll() is not None:
                raise AssertionError("engine exited before saturating stdout")
            time.sleep(0.005)
        pending = pipe_bytes(child.stdout)
        assert pending >= capacity - 4096, f"stdout pipe did not saturate: {pending}/{capacity}"
        if cancel:
            assert child.poll() is None, "run finished before SIGINT"
            child.send_signal(signal.SIGINT)
        try:
            code = child.wait(timeout=10)
        except subprocess.TimeoutExpired as error:
            raise AssertionError("engine blocked on unread stdout") from error
        assert code == (4 if cancel else 3), f"unexpected exit code: {code}"
        artifacts = list((folder / "var").glob("run-*.json"))
        assert len(artifacts) == 1, f"expected one canonical artifact: {artifacts}"
        result = json.loads(artifacts[0].read_text())
        assert result["status"] == ("CANCELLED" if cancel else "PARTIAL")
        assert len(result["students"]) == 100
        assert result["plan"]["check_count"] == 20
        assert any(w["code"] == "PROGRESS_LOST" for w in result.get("warnings", [])), "lost progress was not recorded"
        if not cancel:
            assert all(check["cause"] == "CONNECT_FAILED"
                       for student in result["students"] for check in student["checks"])
        assert "aviso" in child.stderr.read().decode(), "lost progress was not reported"
        print(f"{'cancel' if cancel else 'normal'}: full pipe, exit {code}, canonical result saved")
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
        child.stdout.close()
        child.stderr.close()


def main():
    with tempfile.TemporaryDirectory(prefix="heimdall-progress-pipe-") as temporary:
        exercise(Path(temporary) / "cancel", True)
        exercise(Path(temporary) / "normal", False)


if __name__ == "__main__":
    main()
