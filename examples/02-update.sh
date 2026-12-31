ssh root@203.0.113.50
apt update && apt full-upgrade -y
[ -f /run/reboot-required ] && reboot
