; Package the unpacked Windows build with makensis. Supply APPDIR, APPICON and OUTPUT.
Unicode true
RequestExecutionLevel user
Name "GodownMS"
OutFile "${OUTPUT}"
Icon "${APPICON}"
UninstallIcon "${APPICON}"
InstallDir "$LOCALAPPDATA\Programs\GodownMS"
ShowInstDetails show
SetCompressor zlib
!include "MUI2.nsh"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "GodownMS"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "${APPDIR}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\GodownMS.lnk" "$INSTDIR\GodownMS.exe" "" "$INSTDIR\GodownMS.ico"
  CreateShortcut "$DESKTOP\GodownMS.lnk" "$INSTDIR\GodownMS.exe" "" "$INSTDIR\GodownMS.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GodownMS" "DisplayName" "GodownMS"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GodownMS" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GodownMS" "Publisher" "sid-4724"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GodownMS" "DisplayIcon" "$INSTDIR\GodownMS.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GodownMS" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\GodownMS.lnk"
  Delete "$DESKTOP\GodownMS.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GodownMS"
  ; This include lists only the files shipped by this installer.
  !include "${UNINSTALL_FILES}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
