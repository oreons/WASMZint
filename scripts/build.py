"""Bootstrap the pinned SDK and run the same incremental build on Windows and Linux."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SDK = ROOT / "deps/emsdk"
EMSCRIPTEN = SDK / "upstream/emscripten"
SDK_VERSION = "6.0.13"


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-deps", action="store_true", help="skip Git and SDK setup")
    args = parser.parse_args()
    if sys.version_info < (3, 10):
        sys.exit("Emscripten requires Python 3.10+")
    os.environ["PATH"] = os.pathsep.join([
        str(ROOT / "build/tools/bin"), str(EMSCRIPTEN), os.environ["PATH"]
    ])
    if not shutil.which("ninja"):
        sys.exit("Install Ninja or run: python -m pip install --target build/tools ninja")

    if not args.no_deps:
        run("git", "submodule", "update", "--init", "--depth", "1")
        run(sys.executable, SDK / "emsdk.py", "install", SDK_VERSION)
        # The Windows launcher consumes and removes the generated emsdk_set_env.bat.
        os.environ["EMSDK_QUIET"] = "1"
        launcher = [SDK / "emsdk.bat"] if os.name == "nt" else [sys.executable, SDK / "emsdk.py"]
        run(*launcher, "activate", SDK_VERSION)
    if not (SDK / ".emscripten").exists():
        sys.exit("Run a full build first to install the SDK.")

    os.environ["EMSDK_PYTHON"] = sys.executable
    os.environ["EM_CONFIG"] = str(SDK / ".emscripten")
    if not args.no_deps or not (ROOT / "build/build.ninja").exists():
        run(sys.executable, EMSCRIPTEN / "emcmake.py", "cmake", "-G", "Ninja",
            "-S", ".", "-B", "build", "-DCMAKE_BUILD_TYPE=Release")
    run("cmake", "--build", "build", "--parallel", str(min(8, os.cpu_count() or 1)))
    run(sys.executable, "scripts/constants.py")
    run(sys.executable, "scripts/package.py")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
