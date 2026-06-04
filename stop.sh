#!/usr/bin/env bash
# ============================================================================
#  行前清单 · 一键退出
#  - 优先按 PID 文件干净退出
#  - 兜底用 pkill 清残留 (uvicorn app.main / vite dev)
# ============================================================================
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PID_DIR="$ROOT/.pids"
BACKEND_PID_FILE="$PID_DIR/backend.pid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
FRONTEND_URL_FILE="$PID_DIR/frontend.url"

if [ -t 1 ]; then
  C_RESET='\033[0m'; C_GREEN='\033[1;32m'; C_RED='\033[1;31m'
  C_BLUE='\033[1;34m'; C_YELLOW='\033[1;33m'; C_DIM='\033[2m'
else
  C_RESET=''; C_GREEN=''; C_RED=''; C_BLUE=''; C_YELLOW=''; C_DIM=''
fi
say()  { printf "${C_BLUE}▸${C_RESET} %s\n" "$*"; }
ok()   { printf "${C_GREEN}✓${C_RESET} %s\n" "$*"; }
warn() { printf "${C_YELLOW}!${C_RESET} %s\n" "$*"; }

kill_tree() {
  local pid="$1"
  [ -z "$pid" ] && return
  kill -0 "$pid" 2>/dev/null || return
  # kill children first (uvicorn workers, vite spawn) then the parent
  pkill -TERM -P "$pid" 2>/dev/null || true
  kill -TERM "$pid" 2>/dev/null || true
  # wait up to 5s for graceful exit
  for _ in 1 2 3 4 5; do
    kill -0 "$pid" 2>/dev/null || return 0
    sleep 1
  done
  # still alive — force
  pkill -KILL -P "$pid" 2>/dev/null || true
  kill -KILL "$pid" 2>/dev/null || true
}

stop_one() {
  local label="$1" pidfile="$2"
  if [ -f "$pidfile" ]; then
    local pid
    pid=$(cat "$pidfile" 2>/dev/null || true)
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      say "正在停止 ${label} (PID $pid)"
      kill_tree "$pid"
      ok  "${label} 已停止"
    else
      warn "${label} PID 文件存在但进程不在 (PID $pid)"
    fi
    rm -f "$pidfile"
  else
    warn "${label} 没有 PID 文件（可能未通过 start.sh 启动）"
  fi
}

stop_one "前端 (vite)"    "$FRONTEND_PID_FILE"
stop_one "后端 (uvicorn)" "$BACKEND_PID_FILE"
rm -f "$FRONTEND_URL_FILE"

# ---------- residue sweep based on port occupation ----------
# (Using ports as the source of truth avoids false-positives where the
# stop.sh subshell itself matches `pgrep -f vite`.)
PORT_BACK=$(lsof -ti:8000 2>/dev/null | tr '\n' ' ' || true)
PORT_FRONT=$(lsof -ti:5173,5174 2>/dev/null | tr '\n' ' ' || true)

if [ -n "${PORT_BACK// /}" ] || [ -n "${PORT_FRONT// /}" ]; then
  warn "检测到端口仍被占用，清理残留进程……"
  for pid in $PORT_BACK $PORT_FRONT; do
    [ "$pid" = "$$" ] && continue
    kill -TERM "$pid" 2>/dev/null || true
  done
  sleep 2
  PORT_BACK=$(lsof -ti:8000 2>/dev/null | tr '\n' ' ' || true)
  PORT_FRONT=$(lsof -ti:5173,5174 2>/dev/null | tr '\n' ' ' || true)
  for pid in $PORT_BACK $PORT_FRONT; do
    [ "$pid" = "$$" ] && continue
    kill -KILL "$pid" 2>/dev/null || true
  done
fi

# final port sanity check
PORT_BACK=$(lsof -ti:8000 2>/dev/null || true)
PORT_FRONT=$(lsof -ti:5173,5174 2>/dev/null || true)
if [ -n "$PORT_BACK" ] || [ -n "$PORT_FRONT" ]; then
  warn "8000 / 5173 / 5174 仍被占用，可手动: kill -9 $PORT_BACK $PORT_FRONT"
else
  ok "端口 8000 / 5173 / 5174 已释放"
fi

echo
printf "${C_GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C_RESET}\n"
printf "${C_GREEN} 👋 行前清单已全部停止${C_RESET}\n"
printf "${C_GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C_RESET}\n"
printf "  再次启动: ${C_BLUE}./start.sh${C_RESET}\n"
printf "  历史日志: ${C_DIM}.logs/${C_RESET}\n"
echo
