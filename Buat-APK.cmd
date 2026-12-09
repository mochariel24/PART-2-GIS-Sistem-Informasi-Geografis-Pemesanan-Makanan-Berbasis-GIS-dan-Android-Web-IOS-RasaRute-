@echo off
setlocal
set "PROJECT=%~dp0"
set "JAVA_HOME=%PROJECT%tools\jdk-17"
for %%I in ("%PROJECT%..\android-sdk") do set "ANDROID_HOME=%%~fI"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
for %%I in ("%PROJECT%..") do set "WORKSPACE_ROOT=%%~fI"
set "GRADLE_USER_HOME=%WORKSPACE_ROOT%\.gradle-cache"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo JDK 17 not found. Check the tools folder.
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
echo APK created at:
echo %PROJECT%app\build\outputs\apk\debug\app-debug.apk
pause
