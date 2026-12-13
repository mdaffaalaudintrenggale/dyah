@echo off
setlocal
cd /d "%~dp0"

rem Pakai Go 1.27 lokal bila tersedia (Laravel Go membutuhkan Go 1.27+).
if exist "%USERPROFILE%\sdk\go1.27.4\go\bin\go.exe" set "PATH=%USERPROFILE%\sdk\go1.27.4\go\bin;%PATH%"

where go >nul 2>nul
if not errorlevel 1 (
  echo Membangun aplikasi Laravel Go...
  go build -o dyah.exe .
  if errorlevel 1 goto :build_error
) else (
  if not exist dyah.exe goto :no_go
)

echo Menjalankan server Laravel Go...
start "" dyah.exe serve
timeout /t 3 >nul
start "" http://127.0.0.1:8000/

echo.
echo Website : http://127.0.0.1:8000/
echo Admin   : http://127.0.0.1:8000/admin
echo Password: admin123
echo.
echo Tutup jendela server untuk menghentikan.
pause
exit /b 0

:no_go
echo Go 1.27+ tidak ditemukan dan dyah.exe belum tersedia.
echo Pasang Go 1.27 atau lebih baru, lalu jalankan lagi.
pause
exit /b 1

:build_error
echo Build gagal. Periksa pesan di atas.
pause
exit /b 1
