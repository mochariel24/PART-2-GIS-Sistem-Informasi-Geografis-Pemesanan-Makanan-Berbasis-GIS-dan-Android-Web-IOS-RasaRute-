@echo off
setlocal
set "PROJECT=%~dp0"
set "JAVA_HOME=%PROJECT%tools\jdk-17"
for %%I in ("%PROJECT%..\android-sdk") do set "ANDROID_HOME=%%~fI"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
for %%I in ("%PROJECT%..") do set "WORKSPACE_ROOT=%%~fI"
set "GRADLE_USER_HOME=%WORKSPACE_ROOT%\.gradle-cache"
set "ANDROID_USER_HOME=%WORKSPACE_ROOT%\.android"
set "ANDROID_AVD_HOME=%ANDROID_USER_HOME%\avd"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"
set "EMULATOR=%ANDROID_HOME%\emulator\emulator.exe"
set "AVDMANAGER=%ANDROID_HOME%\cmdline-tools\latest\bin\avdmanager.bat"
set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo JDK 17 was not found. Check the tools folder.
  pause
  exit /b 1
)
if not exist "%ANDROID_HOME%\platforms\android-35\android.jar" (
  echo Android SDK Platform 35 is missing. Run Siapkan-SDK.cmd first.
  pause
  exit /b 1
)
if not exist "%EMULATOR%" (
  echo Android Emulator is not installed. Run Siapkan-SDK.cmd first.
  pause
  exit /b 1
)
echo Checking emulator hardware acceleration...
"%EMULATOR%" -accel-check
if errorlevel 1 (
  echo Emulator acceleration is not available on this computer.
  echo Enable CPU virtualization in BIOS/UEFI and Windows Hypervisor Platform, then restart Windows.
  echo Or use Jalankan-di-HP.cmd with a USB-connected Android phone.
  pause
  exit /b 1
)
if not exist "%ANDROID_HOME%\system-images\android-35\google_apis\x86_64\package.xml" (
  echo Android 35 x86_64 system image is missing. Run Siapkan-SDK.cmd first.
  pause
  exit /b 1
)
if not exist "%ANDROID_AVD_HOME%" mkdir "%ANDROID_AVD_HOME%"
"%AVDMANAGER%" list avd | findstr /C:"RasaRute_API35" >nul
if errorlevel 1 (
  echo Creating the RasaRute_API35 virtual device...
  call "%AVDMANAGER%" create avd -n RasaRute_API35 -k "system-images;android-35;google_apis;x86_64" -d pixel_2
  if errorlevel 1 (
    echo Could not create the virtual device.
    pause
    exit /b 1
  )
)
echo Building the Android app...
pushd "%PROJECT%"
call gradlew.bat :app:assembleDebug
set "BUILD_RESULT=%ERRORLEVEL%"
popd
if not "%BUILD_RESULT%"=="0" (
  echo Build failed. Read the Gradle error above.
  pause
  exit /b 1
)
echo Starting emulator. First startup can take several minutes.
start "RasaRute Android Emulator" "%EMULATOR%" -avd RasaRute_API35 -accel auto
"%ADB%" wait-for-device
set "WAIT_COUNT=0"
:WAIT_FOR_BOOT
set "BOOT_DONE="
for /f "delims=" %%A in ('"%ADB%" shell getprop sys.boot_completed 2^>nul') do set "BOOT_DONE=%%A"
if "%BOOT_DONE%"=="1" goto BOOTED
set /a WAIT_COUNT+=1
if %WAIT_COUNT% GEQ 90 (
  echo Emulator did not finish booting within 7.5 minutes.
  pause
  exit /b 1
)
timeout /t 5 /nobreak >nul
goto WAIT_FOR_BOOT
:BOOTED
echo Installing RasaRute into the emulator...
"%ADB%" install -r "%PROJECT%app\build\outputs\apk\debug\app-debug.apk"
if errorlevel 1 (
  echo APK installation failed.
  pause
  exit /b 1
)
"%ADB%" shell am start -n id.ardiyanti.foodgis/.MainActivity
pause
