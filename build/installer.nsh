!ifndef BUILD_UNINSTALLER
  !include nsDialogs.nsh

  Var DialogOptions
  Var CheckboxDesktop
  Var CheckboxStartMenu
  Var OptDesktop
  Var OptStartMenu

  !macro customInit
    StrCpy $OptDesktop ${BST_CHECKED}
    StrCpy $OptStartMenu ${BST_CHECKED}
  !macroend

  !macro customWelcomePage
    !insertmacro skipPageIfUpdated
    !insertmacro MUI_PAGE_WELCOME
  !macroend

  !macro customPageAfterChangeDir
    Page custom OptionsPageCreate OptionsPageLeave

    Function OptionsPageCreate
      ${if} ${isUpdated}
        Abort
      ${endif}

      !insertmacro MUI_HEADER_TEXT "Opciones de instalacion" "Elige los accesos directos que deseas crear para Sanctuary Codex."

      nsDialogs::Create 1018
      Pop $DialogOptions
      ${If} $DialogOptions == error
        Abort
      ${EndIf}

      ${NSD_CreateLabel} 0 8u 100% 24u "Selecciona las opciones adicionales para completar la instalacion de Sanctuary Codex:"
      Pop $0

      ${NSD_CreateCheckbox} 10u 40u 90% 14u "Crear acceso directo en el Escritorio"
      Pop $CheckboxDesktop
      ${NSD_SetState} $CheckboxDesktop $OptDesktop

      ${NSD_CreateCheckbox} 10u 62u 90% 14u "Crear acceso directo en el Menu Inicio"
      Pop $CheckboxStartMenu
      ${NSD_SetState} $CheckboxStartMenu $OptStartMenu

      nsDialogs::Show
    FunctionEnd

    Function OptionsPageLeave
      ${NSD_GetState} $CheckboxDesktop $OptDesktop
      ${NSD_GetState} $CheckboxStartMenu $OptStartMenu
    FunctionEnd
  !macroend

  !macro customInstall
    ${IfNot} ${Silent}
      ${IfNot} ${isUpdated}
        ${If} $OptDesktop != ${BST_CHECKED}
          Delete "$newDesktopLink"
        ${Else}
          Delete "$newDesktopLink"
          CreateShortCut "$newDesktopLink" "$appExe" "" "$INSTDIR\resources\icon.ico" 0
        ${EndIf}
        ${If} $OptStartMenu != ${BST_CHECKED}
          Delete "$newStartMenuLink"
          StrCpy $launchLink "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
        ${Else}
          Delete "$newStartMenuLink"
          CreateShortCut "$newStartMenuLink" "$appExe" "" "$INSTDIR\resources\icon.ico" 0
        ${EndIf}
      ${EndIf}
    ${EndIf}

    # On silent auto-updates, also refresh existing shortcuts to point to the latest official icon
    ${If} ${isUpdated}
    ${OrIf} ${Silent}
      ${If} ${FileExists} "$newDesktopLink"
        Delete "$newDesktopLink"
        CreateShortCut "$newDesktopLink" "$appExe" "" "$INSTDIR\resources\icon.ico" 0
      ${EndIf}
      ${If} ${FileExists} "$newStartMenuLink"
        Delete "$newStartMenuLink"
        CreateShortCut "$newStartMenuLink" "$appExe" "" "$INSTDIR\resources\icon.ico" 0
      ${EndIf}
    ${EndIf}

    # Force Windows Explorer & Taskbar to immediately refresh cached shortcut icons
    System::Call 'shell32.dll::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  !macroend
!endif
