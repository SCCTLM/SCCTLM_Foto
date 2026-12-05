; Per-user installer: no admin rights. Build: iscc /DAppVersion=X.Y.Z /DSourceDir=<dist\ext> setup.iss
#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef SourceDir
  #define SourceDir "..\..\dist\ext"
#endif

[Setup]
AppId={{4E7A9C12-8B3D-4F61-A2E5-9C0D1B4F7E28}
AppName=SCCTLM_Foto
AppVersion={#AppVersion}
AppPublisher=SCCTLM
SetupIconFile=logo.ico
DefaultDirName={userappdata}\Adobe\CEP\extensions\vn.scctlm.foto
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputBaseFilename=SCCTLM-Foto-Setup
OutputDir=..\..\dist
Compression=lzma2
SolidCompression=yes
UninstallDisplayName=SCCTLM_Foto (Photoshop panel)
LicenseFile=..\..\LICENSE

[InstallDelete]
; Replace the whole extension on reinstall, including any app.prev left by an update.
Type: filesandordirs; Name: "{app}\app"
Type: filesandordirs; Name: "{app}\app.prev"
Type: filesandordirs; Name: "{app}\app.staging"
; Clean up legacy user-level installs so Photoshop does not show duplicate panels.
Type: filesandordirs; Name: "{userappdata}\Adobe\CEP\extensions\SCCTLM_Foto"
Type: filesandordirs; Name: "{userappdata}\Adobe\CEP\extensions\DR7"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Registry]
; Let Photoshop load unsigned CEP panels. Left in place on uninstall: other panels may rely on them.
Root: HKCU; Subkey: "Software\Adobe\CSXS.9";  ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.10"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.11"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.12"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.13"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.14"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.15"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"

[Messages]
FinishedLabel=Installed. Restart Photoshop, then open Window > Extensions > SCCTLM_Foto.

[Code]
procedure AddIfExists(const Candidate: string; var FoundPaths: string);
begin
  if DirExists(Candidate) then
  begin
    if FoundPaths <> '' then
      FoundPaths := FoundPaths + #13#10 + Candidate
    else
      FoundPaths := Candidate;
  end;
end;

procedure CheckDuplicateSystemInstall;
var
  Cf32, Cf64, FoundPaths, Msg: string;
begin
  FoundPaths := '';
  Cf32 := ExpandConstant('{commoncf32}\Adobe\CEP\extensions');
  AddIfExists(Cf32 + '\vn.scctlm.foto', FoundPaths);
  AddIfExists(Cf32 + '\SCCTLM_Foto', FoundPaths);
  AddIfExists(Cf32 + '\DR7', FoundPaths);

  if IsWin64 then
  begin
    Cf64 := ExpandConstant('{commoncf64}\Adobe\CEP\extensions');
    if CompareText(Cf64, Cf32) <> 0 then
    begin
      AddIfExists(Cf64 + '\vn.scctlm.foto', FoundPaths);
      AddIfExists(Cf64 + '\SCCTLM_Foto', FoundPaths);
      AddIfExists(Cf64 + '\DR7', FoundPaths);
    end;
  end;

  if FoundPaths <> '' then
  begin
    Msg :=
      'Cảnh báo: Phát hiện bản cài đặt SCCTLM_Foto trùng lặp trong thư mục hệ thống:' + #13#10 +
      FoundPaths + #13#10#13#10 +
      'Việc tồn tại 2 bản cài đặt cùng lúc (Common Files và AppData) có thể gây xung đột hoặc treo Adobe Photoshop (CEP).' + #13#10 +
      'Vui lòng đóng hoàn toàn Photoshop và xóa thư mục hệ thống ở trên (cần quyền Administrator) trước khi mở lại Photoshop.';
    SuppressibleMsgBox(Msg, mbError, MB_OK, IDOK);
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    CheckDuplicateSystemInstall;
end;
