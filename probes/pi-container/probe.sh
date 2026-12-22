: "${TAILNET_IP:?} ${LAN_IP:?} ${TAILNET_NAME:?} ${DEAD_IP:?} ${SSH_HOSTS:?}"
node -v; uname -m
echo "== ping_group_range"; cat /proc/sys/net/ipv4/ping_group_range
echo "== resolv"; head -3 /etc/resolv.conf
(apt-get update -qq && apt-get install -y -qq --no-install-recommends iputils-ping >/dev/null) 2>&1 | tail -2
echo "== ping tailnet ip"; ping -c1 -W2 "$TAILNET_IP" | tail -2
echo "== ping lan ip"; ping -c1 -W2 "$LAN_IP" | tail -2
echo "== ping magicdns name"; ping -c1 -W2 "$TAILNET_NAME" | tail -2
echo "== ping dead host"; ping -c1 -W2 "$DEAD_IP" | tail -2; echo "exit=$?"
echo "== node probe"; node /probe/probe.mjs
