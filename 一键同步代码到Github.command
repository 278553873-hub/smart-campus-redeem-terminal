#!/bin/bash
set -euo pipefail

# ==========================================
# 校园智能积分兑换终端：一键提交、同步 GitHub 并部署演示服务器
# ==========================================

cd "$(dirname "$0")"

PUBLISH_HEAD=false
case "${1:-}" in
  --publish-head) PUBLISH_HEAD=true ;;
  '') ;;
  *) printf '用法：%s [--publish-head]\n' "$0" >&2; exit 1 ;;
esac

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log() {
  echo -e "${GREEN}$1${NC}"
}

warn() {
  echo -e "${YELLOW}$1${NC}"
}

fail() {
  echo -e "${RED}$1${NC}"
  if ! $PUBLISH_HEAD && [ -t 0 ]; then read -r -p "按回车键关闭窗口..."; fi
  exit 1
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    fail "[错误] 缺少命令：$1，请先安装或联系技术人员处理。"
  fi
}

with_deploy_auth() {
  if [ -n "${DEPLOY_KEY_FILE:-}" ]; then
    "$@"
    return
  fi
  DEPLOY_PASSWORD="$DEPLOY_PASSWORD" expect -f /dev/stdin "$@" <<'EOF_EXPECT'
set timeout 180
set sent 0
spawn -noecho {*}$argv
expect {
  -re "(?i)password:" {
    if {$sent} { exit 1 }
    send -- "$env(DEPLOY_PASSWORD)\r"
    set sent 1
    exp_continue
  }
  timeout { exit 124 }
  eof
}
catch wait result
exit [lindex $result 3]
EOF_EXPECT
}

run_remote() {
  with_deploy_auth "${SSH_COMMAND[@]}" "$DEPLOY_USER@$DEPLOY_HOST" "$1"
}

upload() {
  local source_path="$1"
  local target_path="$2"
  shift 2
  with_deploy_auth rsync -az --delete --partial "$@" -e "${SSH_COMMAND[*]}" "$source_path" "$DEPLOY_USER@$DEPLOY_HOST:$target_path"
}

log "========================================"
log "  一键提交、同步 GitHub 并部署演示服务器"
log "========================================"

for cmd in git npm node rsync expect ssh curl shasum; do
  require_command "$cmd"
done

if [ ! -f ".deploy.local" ]; then
  sed -n 's/^# \(DEPLOY_.*\)$/\1/p' .env.example > .deploy.local
  chmod 600 .deploy.local
  fail "[错误] 已创建 .deploy.local 模板，请填写旧机密码和新机私钥路径后重试。"
fi

# shellcheck disable=SC1091
source .deploy.local

: "${DEPLOY_HOST:?缺少 DEPLOY_HOST}"
: "${DEPLOY_SSH_PORT:?缺少 DEPLOY_SSH_PORT}"
: "${DEPLOY_USER:?缺少 DEPLOY_USER}"
: "${DEPLOY_PASSWORD:?缺少 DEPLOY_PASSWORD}"
: "${DEPLOY_APP_DIR:?缺少 DEPLOY_APP_DIR}"
: "${DEPLOY_WEB_PORT:?缺少 DEPLOY_WEB_PORT}"
: "${DEPLOY_PUBLIC_URL:?缺少 DEPLOY_PUBLIC_URL}"
: "${DEPLOY_NEXT_HOST:?缺少 DEPLOY_NEXT_HOST}"
: "${DEPLOY_NEXT_SSH_PORT:?缺少 DEPLOY_NEXT_SSH_PORT}"
: "${DEPLOY_NEXT_USER:?缺少 DEPLOY_NEXT_USER}"
: "${DEPLOY_NEXT_KEY_FILE:?缺少 DEPLOY_NEXT_KEY_FILE}"
: "${DEPLOY_NEXT_APP_DIR:?缺少 DEPLOY_NEXT_APP_DIR}"
: "${DEPLOY_NEXT_WEB_PORT:?缺少 DEPLOY_NEXT_WEB_PORT}"
: "${DEPLOY_NEXT_PUBLIC_URL:?缺少 DEPLOY_NEXT_PUBLIC_URL}"
[ -r "$DEPLOY_NEXT_KEY_FILE" ] || fail "[错误] 无法读取新机私钥，请检查 .deploy.local。"

CURRENT_BRANCH="$(git branch --show-current)"
if [ -z "$CURRENT_BRANCH" ]; then
  fail "[错误] 当前不在有效 Git 分支上。"
fi

DEPLOY_TMP_DIR="$(mktemp -d /tmp/campus-deploy.XXXXXXXX)"
trap 'rm -r -- "$DEPLOY_TMP_DIR"' EXIT
install -m 600 "$DEPLOY_NEXT_KEY_FILE" "$DEPLOY_TMP_DIR/identity"

log "[1/4] 构建发布版本..."
if $PUBLISH_HEAD; then
  # 只使用已提交文件，避免带入工作区的其他任务改动和私密配置。
  BUILD_DIR="$DEPLOY_TMP_DIR/build"
  mkdir "$BUILD_DIR"
  git archive HEAD | tar -x -C "$BUILD_DIR"
  (cd "$BUILD_DIR" && npm ci --no-audit --no-fund && GEMINI_API_KEY= npm run build)
else
  warn "[提示] 一键模式会提交当前全部改动，并同步更新两台演示服务器。"
  read -r -p "请输入提交说明（直接回车使用默认说明）：" COMMIT_MESSAGE
  if [ -z "$COMMIT_MESSAGE" ]; then
    COMMIT_MESSAGE="更新演示版本 $(date '+%Y-%m-%d %H:%M')"
  fi
  if [ ! -d node_modules ]; then npm ci; fi
  npm run build
  git add -A
  if ! git diff --cached --quiet; then git commit -m "$COMMIT_MESSAGE"; fi
  BUILD_DIR="$PWD"
fi
find "$BUILD_DIR/dist" -name .DS_Store -delete

log "[2/4] 推送到 GitHub..."
git push origin "$CURRENT_BRANCH"

deploy_target() (
if [ "$1" = new ]; then
  DEPLOY_HOST="$DEPLOY_NEXT_HOST"
  DEPLOY_SSH_PORT="$DEPLOY_NEXT_SSH_PORT"
  DEPLOY_USER="$DEPLOY_NEXT_USER"
  DEPLOY_KEY_FILE="$DEPLOY_TMP_DIR/identity"
  DEPLOY_APP_DIR="$DEPLOY_NEXT_APP_DIR"
  DEPLOY_WEB_PORT="$DEPLOY_NEXT_WEB_PORT"
  DEPLOY_PUBLIC_URL="$DEPLOY_NEXT_PUBLIC_URL"
fi

SSH_COMMAND=(ssh -p "$DEPLOY_SSH_PORT" -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new)
if [ -n "${DEPLOY_KEY_FILE:-}" ]; then
  SSH_COMMAND+=(-i "$DEPLOY_KEY_FILE" -o IdentitiesOnly=yes -o BatchMode=yes -o PreferredAuthentications=publickey)
else
  SSH_COMMAND+=(-o PubkeyAuthentication=no -o PreferredAuthentications=password)
fi

REMOTE_STAGE="$DEPLOY_APP_DIR/.release-${DEPLOY_TMP_DIR##*.}"
REMOTE_DEPLOY_FILE="$REMOTE_STAGE/deploy.sh"
TMP_REMOTE_DEPLOY_FILE="$DEPLOY_TMP_DIR/deploy-$1.sh"
cat > "$TMP_REMOTE_DEPLOY_FILE" <<EOF_REMOTE_DEPLOY
#!/bin/bash
set -euo pipefail
APP_DIR="$DEPLOY_APP_DIR"
WEB_PORT="$DEPLOY_WEB_PORT"
MODE="\${1:-restart}"
STAGE_DIR="$REMOTE_STAGE"
PREVIOUS_DIR="\$APP_DIR/.previous"
mkdir -p "\$APP_DIR/logs"
if [ "\$MODE" = "activate" ] || [ "\$MODE" = "rollback" ]; then
  exec 9>"\$APP_DIR/.deploy.lock"
  flock 9
fi
if [ "\$MODE" = "activate" ]; then
  rm -rf "\$PREVIOUS_DIR"
  mkdir "\$PREVIOUS_DIR"
  for entry in dist server.mjs schoolPcDemoScan.mjs; do
    if [ -e "\$APP_DIR/\$entry" ]; then mv "\$APP_DIR/\$entry" "\$PREVIOUS_DIR/\$entry"; fi
    mv "\$STAGE_DIR/\$entry" "\$APP_DIR/\$entry"
  done
elif [ "\$MODE" = "rollback" ]; then
  # 检查活跃版本，避免回退同一服务器上后来完成的发布。
  ACTIVE_SHA="\$(sha256sum "\$APP_DIR/dist/index.html" | awk '{print \$1}')"
  if [ "\$ACTIVE_SHA" != "\$2" ] || [ ! -f "\$PREVIOUS_DIR/dist/index.html" ]; then exit 1; fi
  for entry in dist server.mjs schoolPcDemoScan.mjs; do
    mv "\$APP_DIR/\$entry" "\$STAGE_DIR/\$entry"
    if [ -e "\$PREVIOUS_DIR/\$entry" ]; then mv "\$PREVIOUS_DIR/\$entry" "\$APP_DIR/\$entry"; fi
  done
fi
cd "\$APP_DIR"
NODE_BIN="\$(command -v node)"
SERVICE_NAME="campus-smart-points-\$WEB_PORT.service"
if [ "\$(id -u)" -eq 0 ]; then
  SYSTEMCTL=(systemctl)
  JOURNALCTL=(journalctl)
  SERVICE_DIR=/etc/systemd/system
  WANTED_BY=multi-user.target
  SERVICE_USER=DynamicUser=yes
else
  loginctl enable-linger "\$(id -un)"
  test "\$(loginctl show-user "\$(id -un)" -p Linger --value)" = yes
  SYSTEMCTL=(systemctl --user)
  JOURNALCTL=(journalctl --user)
  SERVICE_DIR="\$HOME/.config/systemd/user"
  WANTED_BY=default.target
  SERVICE_USER=
fi
mkdir -p "\$SERVICE_DIR"
cat > "\$SERVICE_DIR/\$SERVICE_NAME" <<EOF_SERVICE
[Unit]
Description=Campus Smart Points web service on port \$WEB_PORT
StartLimitIntervalSec=0

[Service]
Type=simple
\$SERVICE_USER
WorkingDirectory=\$APP_DIR
Environment="PORT=\$WEB_PORT" "WEB_ROOT=\$APP_DIR/dist"
ExecStart="\$NODE_BIN" "\$APP_DIR/server.mjs"
Restart=always
RestartSec=3

[Install]
WantedBy=\$WANTED_BY
EOF_SERVICE
"\${SYSTEMCTL[@]}" daemon-reload
"\${SYSTEMCTL[@]}" enable "\$SERVICE_NAME"
# 迁移旧的后台进程前核对命令，避免服务器重启后误杀复用同一编号的进程。
if [ -f app.pid ]; then
  OLD_PID="\$(cat app.pid)"
  if [[ "\$OLD_PID" =~ ^[0-9]+\$ ]]; then
    OLD_COMMAND="\$(ps -p "\$OLD_PID" -o args= 2>/dev/null || true)"
    if [[ "\$OLD_COMMAND" == *"node \$APP_DIR/server.mjs"* ]]; then
      kill "\$OLD_PID"
      sleep 1
    fi
  fi
  rm -f app.pid
fi
"\${SYSTEMCTL[@]}" restart "\$SERVICE_NAME"
for ATTEMPT in {1..10}; do
  if "\${SYSTEMCTL[@]}" is-active --quiet "\$SERVICE_NAME" && curl --noproxy '*' --fail --silent --show-error --max-time 2 "http://127.0.0.1:\$WEB_PORT/" -o /dev/null; then
    exit 0
  fi
  sleep 1
done
"\${JOURNALCTL[@]}" -u "\$SERVICE_NAME" --no-pager -n 20
exit 1
EOF_REMOTE_DEPLOY
TMP_SERVER_FILE="$DEPLOY_TMP_DIR/server-$1.mjs"
cat > "$TMP_SERVER_FILE" <<'EOF_SERVER'
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { createSchoolPcDemoScanHandler } from './schoolPcDemoScan.mjs';

const port = Number(process.env.PORT || 9001);
const root = resolve(process.env.WEB_ROOT || join(process.cwd(), 'dist'));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const cleaned = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
  return resolve(join(root, cleaned));
}

const handleSchoolPcDemoScan = createSchoolPcDemoScanHandler();
const server = http.createServer((req, res) => {
  if (handleSchoolPcDemoScan(req, res)) return;
  try {
    const requested = safePath(req.url || '/');
    let filePath = requested.startsWith(root) ? requested : join(root, 'index.html');
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      filePath = join(root, 'index.html');
    }
    const type = mime[extname(filePath)] || 'application/octet-stream';
    const isEntryPage = filePath.endsWith('index.html') || filePath === join(root, 'demos', 'school-pc-scan-confirm.html');
    const cache = isEntryPage ? 'no-cache' : 'public, max-age=31536000, immutable';
    const stream = createReadStream(filePath);
    stream.on('error', (error) => {
      console.error(`Failed to read static file: ${filePath}`, error);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Server error');
    });
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache });
    stream.pipe(res);
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Server error');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Campus Smart Points app listening on 0.0.0.0:${port}, root=${root}`);
});
EOF_SERVER

log "同步并核验 $DEPLOY_PUBLIC_URL"
if ! run_remote "command -v node >/dev/null && mkdir -p '$REMOTE_STAGE/dist'"; then
  warn "[错误] $DEPLOY_PUBLIC_URL 的远程预检失败，请检查登录和 Node.js 运行环境。"
  exit 1
fi
upload "$TMP_REMOTE_DEPLOY_FILE" "$REMOTE_DEPLOY_FILE"
upload "$BUILD_DIR/dist/" "$REMOTE_STAGE/dist/" "--link-dest=$DEPLOY_APP_DIR/dist"
LOCAL_INDEX_SHA="$(shasum -a 256 "$BUILD_DIR/dist/index.html" | awk '{print $1}')"
run_remote "set -e; REMOTE_INDEX_SHA=\$(sha256sum '$REMOTE_STAGE/dist/index.html' | awk '{print \$1}'); test \"\$REMOTE_INDEX_SHA\" = '$LOCAL_INDEX_SHA'"
upload "$BUILD_DIR/services/schoolPcDemoScan.mjs" "$REMOTE_STAGE/schoolPcDemoScan.mjs"
upload "$TMP_SERVER_FILE" "$REMOTE_STAGE/server.mjs"
if run_remote "bash '$REMOTE_DEPLOY_FILE' activate" &&
  curl --noproxy '*' --fail --silent --show-error --retry 2 --max-time 15 "$DEPLOY_PUBLIC_URL" -o "$DEPLOY_TMP_DIR/public-$1.html" &&
  [ "$(shasum -a 256 "$DEPLOY_TMP_DIR/public-$1.html" | awk '{print $1}')" = "$LOCAL_INDEX_SHA" ]; then
  log "已核对公网版本：$DEPLOY_PUBLIC_URL"
  run_remote "rm '$REMOTE_DEPLOY_FILE' && rmdir '$REMOTE_STAGE'" || warn "[提示] 发布成功，暂存目录可稍后清理。"
else
  warn "[错误] $DEPLOY_PUBLIC_URL 未通过发布验证。"
  if run_remote "bash '$REMOTE_DEPLOY_FILE' rollback '$LOCAL_INDEX_SHA'"; then
    warn "已恢复上一版。"
  fi
  exit 1
fi
)

log "[3/4] 发布旧演示服务器..."
set +e
(set -e; deploy_target old)
OLD_STATUS=$?
log "[4/4] 发布新演示服务器..."
(set -e; deploy_target new)
NEW_STATUS=$?
set -e

if [ "$OLD_STATUS" -ne 0 ] || [ "$NEW_STATUS" -ne 0 ]; then
  fail "[错误] GitHub 已同步。旧站：$( [ "$OLD_STATUS" -eq 0 ] && echo 已验证 || echo 未验证 )；新站：$( [ "$NEW_STATUS" -eq 0 ] && echo 已验证 || echo 未验证 )。"
fi

mkdir -p logs/agent_detail
printf '\n## %s 双站发布\n- 提交：%s\n- 旧站：%s\n- 新站：%s\n' \
  "$(date '+%Y-%m-%d %H:%M:%S')" "$(git rev-parse --short HEAD)" "$DEPLOY_PUBLIC_URL" "$DEPLOY_NEXT_PUBLIC_URL" \
  >> logs/agent_detail/deployment.md
log "已同步 GitHub，两个演示地址均已验证为本次发布版本。"
if ! $PUBLISH_HEAD && [ -t 0 ]; then read -r -p "按回车键关闭窗口..."; fi
