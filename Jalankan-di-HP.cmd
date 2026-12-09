@echo off
setlocal
set "PROJECT=%~dp0"
set "JAVA_HOME=%PROJECT%tools\jdk-17"
for %%I in ("%PROJECT%..\android-sdk") do set "ANDROID_HOME=%%~fI"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
for %%I in ("%PROJECT%..") do set "WORKSPACE_ROOT=%%~fI"
set "GRADLE_USER_HOME=%WORKSPACE_ROOT%\.gradle-cache"
set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo JDK 17 was not found. Check the tools folder.
  pause
  exit /b 1
)
if not exist "%ADB%" (
  echo Android platform-tools are missing. Run Siapkan-SDK.cmd first.
  pause
  exit /b 1
)
if not exist "%ANDROID_HOME%\platforms\android-35\android.jar" (
  echo Android SDK Platform 35 is missing. Run Siapkan-SDK.cmd first.
  pause
  exit /b 1
)
pushd "%PROJECT%"
call gradlew.bat :app:assembleDebug
set "BUILD_RESULT=%ERRORLEVEL%"
popd
if not "%BUILD_RESULT%"=="0" (
  echo Build failed. Read the Gradle error above.
  pause
  exit /b 1
)
echo Connect an Android phone with USB debugging enabled and approve its prompt.
"%ADB%" devices
"%ADB%" install -r "%PROJECT%app\build\outputs\apk\debug\app-debug.apk"
if errorlevel 1 (
  echo Install failed. Check that adb lists your phone as device, not unauthorized.
  pause
  exit /b 1
)
"%ADB%" shell am start -n id.ardiyanti.foodgis/.MainActivity
pause
