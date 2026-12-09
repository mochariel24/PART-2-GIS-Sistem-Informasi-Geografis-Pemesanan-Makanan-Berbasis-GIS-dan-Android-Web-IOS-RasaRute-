@echo off
setlocal
set "PROJECT=%~dp0"
set "JAVA_HOME=%PROJECT%tools\jdk-17"
for %%I in ("%PROJECT%..\android-sdk") do set "ANDROID_HOME=%%~fI"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
set "SDKMANAGER=%ANDROID_HOME%\cmdline-tools\latest\bin\sdkmanager.bat"
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo JDK 17 was not found in "%JAVA_HOME%".
  pause
  exit /b 1
)
if not exist "%SDKMANAGER%" (
  echo Android Command-line Tools were not found in "%SDKMANAGER%".
  pause
  exit /b 1
)
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"
echo The Android SDK license screen will appear next.
echo Read each license and type y only if you agree.
call "%SDKMANAGER%" --sdk_root="%ANDROID_HOME%" --licenses
if errorlevel 1 (
  echo License step was cancelled or failed. No SDK packages were installed.
  pause
  exit /b 1
)
echo Installing API 35, platform tools, build tools, and Android Emulator...
call "%SDKMANAGER%" --sdk_root="%ANDROID_HOME%" --install "platform-tools" "platforms;android-35" "build-tools;35.0.0" "emulator" "system-images;android-35;google_apis;x86_64"
if errorlevel 1 (
  echo SDK package installation failed. Check internet access and license choices.
  pause
  exit /b 1
)
echo SDK packages installed.
pause
