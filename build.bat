@echo off
setlocal
python -c "import sys; sys.exit(sys.version_info < (3, 10))" 2>nul
if errorlevel 1 (
    py -3 "%~dp0scripts\build.py" %*
) else (
    python "%~dp0scripts\build.py" %*
)
exit /b %errorlevel%
