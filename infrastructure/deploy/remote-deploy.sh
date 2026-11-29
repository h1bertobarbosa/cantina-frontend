#!/usr/bin/env bash
#
# Executado na VPS pela esteira do frontend (GitHub Actions). Instalado em
# /opt/cantina/bin/deploy-frontend (root:root, 700). O CI entra como o usuario
# `deploy` com uma chave exclusiva do frontend:
#   /home/deploy/.ssh/authorized_keys (pertence ao root):
#     restrict,command="sudo -n /opt/cantina/bin/deploy-frontend \"$SSH_ORIGINAL_COMMAND\"" ssh-ed25519 AAAA...
#   /etc/sudoers.d/cantina-deploy-frontend:
#     deploy ALL=(root) NOPASSWD: /opt/cantina/bin/deploy-frontend
#
# O pacote no ghcr.io precisa ser publico.
#
# Uso (pelo CI): ssh deploy@vps "v1.2.3"
# Alteracoes neste arquivo NAO sao aplicadas pela esteira: reinstale na VPS.

set -Eeuo pipefail
umask 077

VERSION="${SSH_ORIGINAL_COMMAND:-${1:-}}"
if [[ ! "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "ERRO: versao invalida (esperado vX.Y.Z)." >&2
  exit 1
fi

IMAGE="ghcr.io/h1bertobarbosa/cantina-frontend:$VERSION"
SERVICE="cantina-web_frontend"
UPDATE_TIMEOUT=180

exec 9>/run/lock/cantina-deploy-frontend.lock
flock -n 9 || { echo "ERRO: outro deploy em andamento." >&2; exit 1; }

echo "==> Baixando imagem $VERSION"
docker pull -q "$IMAGE"
DIGEST="$(docker image inspect "$IMAGE" --format '{{index .RepoDigests 0}}')"

echo "==> Atualizando $SERVICE"
docker service update --detach=false --with-registry-auth \
  --image "$DIGEST" "$SERVICE"

# `service update` pode retornar 0 mesmo quando o Swarm faz rollback, e retorna
# antes do fim do periodo de monitoramento (estado ainda `updating`).
update_state() {
  docker service inspect "$SERVICE" \
    --format '{{if .UpdateStatus}}{{.UpdateStatus.State}}{{end}}'
}
UPDATE_STATE="$(update_state)"
for ((elapsed = 0; elapsed < UPDATE_TIMEOUT; elapsed += 3)); do
  [[ "$UPDATE_STATE" == updating || "$UPDATE_STATE" == rollback_started ]] || break
  sleep 3
  UPDATE_STATE="$(update_state)"
done
RUNNING_IMAGE="$(docker service inspect "$SERVICE" \
  --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}')"

if [[ "$RUNNING_IMAGE" != *"${DIGEST##*@}" ]] ||
  [[ -n "$UPDATE_STATE" && "$UPDATE_STATE" != "completed" ]]; then
  echo "ERRO: deploy nao aplicado (estado: $UPDATE_STATE, imagem: $RUNNING_IMAGE)." >&2
  docker service ps "$SERVICE" --no-trunc | head -n 10 >&2
  exit 1
fi

echo "==> Deploy $VERSION concluido."
