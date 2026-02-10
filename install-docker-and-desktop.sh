#!/bin/bash
# Installiert Docker Engine und Docker Desktop auf Ubuntu 24.04
# Ausführen: sudo bash install-docker-and-desktop.sh

set -e

echo "=== 1/5 Alte Docker-Installationen entfernen ==="
apt-get remove -y docker.io docker-compose docker-compose-v2 docker-doc podman-docker 2>/dev/null || true
snap remove docker --purge 2>/dev/null || true

echo "=== 2/5 Docker APT-Repository einrichten ==="
apt-get update -qq
apt-get install -y ca-certificates curl gnome-terminal
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo ${UBUNTU_CODENAME:-$VERSION_CODENAME})
Components: stable
Signed-By: /etc/apt/keyrings/docker.asc" | tee /etc/apt/sources.list.d/docker.sources > /dev/null
apt-get update -qq

echo "=== 3/5 Docker Engine installieren ==="
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable docker
systemctl start docker || true

echo "=== 4/5 Docker Desktop herunterladen und installieren ==="
DOWNLOAD_URL="https://desktop.docker.com/linux/main/amd64/docker-desktop-amd64.deb"
DEB="/tmp/docker-desktop-amd64.deb"
curl -fsSL "$DOWNLOAD_URL" -o "$DEB"
apt-get install -y "$DEB"
rm -f "$DEB"

echo "=== 5/5 Benutzer zur docker-Gruppe hinzufügen ==="
REAL_USER="${SUDO_USER:-$USER}"
if [ -n "$REAL_USER" ] && [ "$REAL_USER" != "root" ]; then
  usermod -aG docker "$REAL_USER"
  echo "Benutzer $REAL_USER wurde zur Gruppe 'docker' hinzugefügt."
  echo "Abmelden/Anmelden oder 'newgrp docker' nötig, damit docker ohne sudo funktioniert."
fi

echo ""
echo "=== Installation abgeschlossen ==="
echo "  Docker Engine:  systemctl status docker"
echo "  Docker Desktop: Im Menü 'Docker Desktop' starten oder:"
echo "                  systemctl --user start docker-desktop"
echo "  Test:           docker run hello-world"
