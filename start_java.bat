@echo off
cd /d "%~dp0java"
echo Mengompilasi service Java SIPARKIR...
javac SiparkirService.java
if errorlevel 1 (pause & exit /b 1)
java SiparkirService
pause
