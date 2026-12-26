#!/usr/bin/env bash
# Instala o app no celular virtual, abre e tira fotos da tela (pasta telas/).
# Também imprime as fotos em base64 no log (para ver sem baixar os artefatos).
set -u
APK=$(ls "$1"/*.apk | head -1)
mkdir -p telas
adb install -r "$APK"
# Espera a internet do celular virtual.
for i in $(seq 1 30); do adb shell ping -c1 -W2 postador.site >/dev/null 2>&1 && break; sleep 2; done

foto() {
  sleep "${2:-8}"
  adb exec-out screencap -p > "telas/$1.png"
  echo "TELA $1: $(adb shell dumpsys window | grep -m1 mCurrentFocus)"
}

# 1. Abrir o app (sem sessão: tela de login).
adb shell am start -n site.postador.app/.MainActivity
foto 1-abertura 15
# 2. "Continuar com Google": deve abrir o navegador do celular (Custom Tab), não dentro do app.
toque() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null
  B=$(adb shell cat /sdcard/ui.xml | grep -o "text=\"$1\"[^>]*bounds=\"[^\"]*\"" | grep -o 'bounds="[^"]*"' | head -1 | grep -o '[0-9]\+')
  set -- $B
  [ -n "${4:-}" ] && adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
}
toque "Continuar com Google" || true
# Se o texto não aparecer na árvore de acessibilidade, toca na posição do botão (75% da altura).
read W H < <(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1 | tr 'x' ' ')
adb shell input tap $(( W / 2 )) $(( H * 755 / 1000 ))
foto 2a-google 10
adb shell input keyevent KEYCODE_BACK
sleep 3
# 2b. Página de preços: no app vira a tela "Seu plano" (sem sessão: login).
adb shell am start -a android.intent.action.VIEW -d "postador://abrir?path=/precos" site.postador.app
foto 2b-volta-so-para-o-painel 10
# 3. Voltar pelo navegador com um caminho do painel.
adb shell am start -a android.intent.action.VIEW -d "postador://abrir?path=/entrar" site.postador.app
foto 3-volta-do-navegador 8
# 4. Compartilhar uma foto da galeria para o app (sem sessão: pede login).
adb shell screencap -p /sdcard/Download/teste.png
adb shell am start -a android.intent.action.SEND -t image/png --eu android.intent.extra.STREAM file:///sdcard/Download/teste.png -n site.postador.app/.MainActivity
foto 4-compartilhar 10

adb logcat -d | grep -iE "postador|capacitor|chromium" | tail -80
for f in telas/*.png; do
  # A foto em base64 no log: dá para ver sem baixar os artefatos.
  echo "BASE64-INICIO $f"; base64 -w0 "$f"; echo; echo "BASE64-FIM"
done
exit 0
