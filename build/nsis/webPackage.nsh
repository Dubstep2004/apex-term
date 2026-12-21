!macro downloadApplicationFiles
  Var /GLOBAL packageUrl
  Var /GLOBAL packageArch

  StrCpy $packageUrl "${APP_PACKAGE_URL}"
  StrCpy $packageArch "${APP_PACKAGE_URL}"

  !ifdef APP_PACKAGE_URL_IS_INCOMPLETE
    !ifdef APP_64_NAME
      !ifdef APP_32_NAME
	    	!ifdef APP_ARM64_NAME
	  		  ${if} ${IsNativeARM64}
	          StrCpy $packageUrl "$packageUrl/${APP_ARM64_NAME}"
	        ${elseif} ${IsNativeAMD64}
	          StrCpy $packageUrl "$packageUrl/${APP_64_NAME}"
	        ${else}
	          StrCpy $packageUrl "$packageUrl/${APP_32_NAME}"
	        ${endif}
		    !else
	        ${if} ${IsNativeAMD64}
	          StrCpy $packageUrl "$packageUrl/${APP_64_NAME}"
	        ${else}
	          StrCpy $packageUrl "$packageUrl/${APP_32_NAME}"
	        ${endif}
	     	!endif
      !else
        StrCpy $packageUrl "$packageUrl/${APP_64_NAME}"
      !endif
    !else
      StrCpy $packageUrl "$packageUrl/${APP_32_NAME}"
    !endif
  !endif

  ${if} ${IsNativeARM64}
    StrCpy $packageArch "ARM64"
  ${elseif} ${IsNativeAMD64}
    StrCpy $packageArch "64"
  ${else}
    StrCpy $packageArch "32"
  ${endif}

  download:
  DetailPrint "Скачивание APEX Term с GitHub…"
  inetc::get /CAPTION "Скачивание APEX Term" /USERAGENT "APEX-Term-Web-Setup (Mozilla)" /HEADER "X-Arch: $packageArch" /RESUME "Связь прервалась. Продолжить загрузку с места обрыва?" /CANCELTEXT "Отмена" /TRANSLATE "Скачивание %s" "Подключение к GitHub…" "сек" "мин" "ч" "" "Скачано %d КБ (%d%%) из %d КБ  ·  скорость %d.%01d КБ/с" "  ·  осталось %d %s%s" "$packageUrl" "$PLUGINSDIR\package.7z" /END
  Pop $0

  ${if} $0 == "Cancelled"
    Quit
  ${endif}

  ${if} $0 != "OK"
    # ещё раз без прокси
    inetc::get /NOPROXY /CAPTION "Скачивание APEX Term" /USERAGENT "APEX-Term-Web-Setup (Mozilla)" /HEADER "X-Arch: $packageArch" /RESUME "Связь прервалась. Продолжить загрузку с места обрыва?" /CANCELTEXT "Отмена" /TRANSLATE "Скачивание %s" "Подключение к GitHub…" "сек" "мин" "ч" "" "Скачано %d КБ (%d%%) из %d КБ  ·  скорость %d.%01d КБ/с" "  ·  осталось %d %s%s" "$packageUrl" "$PLUGINSDIR\package.7z" /END
    Pop $0
  ${endif}

  ${if} $0 == "Cancelled"
    Quit
  ${elseif} $0 != "OK"
    Messagebox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Не удалось скачать APEX Term с GitHub.$\r$\n$\r$\nПричина: $0$\r$\nАдрес: $packageUrl$\r$\n$\r$\nПроверьте интернет и нажмите «Повтор». Или скачайте полный установщик APEX-Term-Setup со страницы релизов — ему интернет не нужен." IDRETRY download
    Quit
  ${endif}

  DetailPrint "Загрузка завершена, устанавливаю…"
  StrCpy $packageFile "$PLUGINSDIR\package.7z"
!macroend
