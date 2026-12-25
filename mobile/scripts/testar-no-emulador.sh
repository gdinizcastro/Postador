#!/usr/bin/env bash
# Instala o app no celular virtual, abre e tira fotos da tela (pasta telas/).
# Também imprime as fotos em base64 no log (para ver sem baixar os artefatos).
set -u
APK=$(ls "$1"/*.apk | head -1)
mkdir -p telas
adb install -r "$APK"

foto() {
  sleep "${2:-8}"
  adb exec-out screencap -p > "telas/$1.png"
  echo "TELA $1: $(adb shell dumpsys window | grep -m1 mCurrentFocus)"
}

# 1. Abrir o app (sem sessão: tela de login).
adb shell am start -n site.postador.app/.MainActivity
foto 1-abertura 15
# 2. "Continuar com Google": deve abrir o navegador do celular (Custom Tab), não dentro do app.
adb shell am start -a android.intent.action.VIEW -d "postador://abrir?path=/precos" site.postador.app
foto 2-precos-bloqueado 10
# 3. Voltar pelo navegador com um caminho do painel.
adb shell am start -a android.intent.action.VIEW -d "postador://abrir?path=/entrar" site.postador.app
foto 3-volta-do-navegador 8
# 4. Compartilhar uma foto da galeria para o app (sem sessão: pede login).
adb shell screencap -p /sdcard/Download/teste.png
adb shell am start -a android.intent.action.SEND -t image/png --eu android.intent.extra.STREAM file:///sdcard/Download/teste.png -n site.postador.app/.MainActivity
foto 4-compartilhar 10

adb logcat -d | grep -iE "postador|capacitor|chromium" | tail -80
for f in telas/*.png; do
  # Foto pequena (JPEG) no log: dá para ver sem baixar os artefatos.
  python3 - "$f" <<'PY' || true
import sys, base64, subprocess
data = subprocess.run(["convert", sys.argv[1], "-resize", "360x", "-quality", "60", "jpg:-"], capture_output=True).stdout
print("BASE64-INICIO", sys.argv[1]); print(base64.b64encode(data).decode()); print("BASE64-FIM")
PY
done
exit 0
