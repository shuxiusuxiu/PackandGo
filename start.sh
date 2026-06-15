#!/usr/bin/env bash
# ============================================================================
#  行前清单 · 一键启动
#  - 自动安装缺失依赖
#  - 后端 uvicorn @ :8000   前端 vite @ :5173 (占用则自动用 5174)
#  - PID 写入 .pids/   日志写入 .logs/
#  - 启动完成后打印访问地址
# ============================================================================
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PID_DIR="$ROOT/.pids"
LOG_DIR="$ROOT/.logs"
mkdir -p "$PID_DIR" "$LOG_DIR"

BACKEND_PID_FILE="$PID_DIR/backend.pid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
BACKEND_LOG="$LOG_DIR/backend.log"
FRONTEND_LOG="$LOG_DIR/frontend.log"
FRONTEND_URL_FILE="$PID_DIR/frontend.url"

BACKEND_PORT=8000
BACKEND_HEALTH="http://localhost:${BACKEND_PORT}/docs"
WAIT_BACKEND_TIMEOUT=20
WAIT_FRONTEND_TIMEOUT=30

# ---------- pretty output ----------
if [ -t 1 ]; then
  C_RESET='\033[0m'; C_GREEN='\033[1;32m'; C_RED='\033[1;31m'
  C_BLUE='\033[1;34m'; C_YELLOW='\033[1;33m'; C_DIM='\033[2m'
else
  C_RESET=''; C_GREEN=''; C_RED=''; C_BLUE=''; C_YELLOW=''; C_DIM=''
fi
say()   { printf "${C_BLUE}▸${C_RESET} %s\n" "$*"; }
ok()    { printf "${C_GREEN}✓${C_RESET} %s\n" "$*"; }
warn()  { printf "${C_YELLOW}!${C_RESET} %s\n" "$*"; }
die()   { printf "${C_RED}✗ %s${C_RESET}\n" "$*" >&2; exit 1; }

# ---------- pre-flight ----------
command -v node    >/dev/null || die "未找到 node，请先安装 Node 18+"
command -v npm     >/dev/null || die "未找到 npm，请先安装 Node.js"

# ---------- resolve python ----------
# Prefer the project's venv; fall back to system python3.
VENV_PYTHON="$ROOT/backend/.venv/bin/python3"
if [ -x "$VENV_PYTHON" ]; then
  PYTHON="$VENV_PYTHON"
  PIP="$ROOT/backend/.venv/bin/pip"
else
  PYTHON="$(command -v python3)" || die "未找到 python3，请先安装 Python 3.10+"
  PIP="$PYTHON -m pip"
fi

# ---------- already-running guard ----------
pid_alive() { local p="$1"; [ -n "$p" ] && kill -0 "$p" 2>/dev/null; }

if [ -f "$BACKEND_PID_FILE" ] && pid_alive "$(cat "$BACKEND_PID_FILE" 2>/dev/null)"; then
  warn "后端已在运行 (PID $(cat "$BACKEND_PID_FILE"))，跳过启动"
  BACKEND_ALREADY=1
else
  BACKEND_ALREADY=0
fi
if [ -f "$FRONTEND_PID_FILE" ] && pid_alive "$(cat "$FRONTEND_PID_FILE" 2>/dev/null)"; then
  warn "前端已在运行 (PID $(cat "$FRONTEND_PID_FILE"))，跳过启动"
  FRONTEND_ALREADY=1
else
  FRONTEND_ALREADY=0
fi

# ---------- backend deps ----------
if [ "$BACKEND_ALREADY" = "0" ]; then
  say "检查后端依赖……"
  if ! $PYTHON -c "import fastapi, uvicorn, httpx, pydantic, sqlmodel, dotenv, pytest_asyncio" 2>/dev/null; then
    say "正在安装后端依赖 (pip install -r backend/requirements.txt)"
    $PIP install -q -r backend/requirements.txt \
      >> "$BACKEND_LOG" 2>&1 || die "后端依赖安装失败，详见 $BACKEND_LOG"
    ok "后端依赖就绪"
  else
    ok "后端依赖已具备"
  fi
fi

# ---------- frontend deps ----------
if [ "$FRONTEND_ALREADY" = "0" ]; then
  if [ ! -d "frontend/node_modules" ]; then
    say "正在安装前端依赖 (npm install)"
    (cd frontend && npm install --silent) >> "$FRONTEND_LOG" 2>&1 \
      || die "前端依赖安装失败，详见 $FRONTEND_LOG"
    ok "前端依赖就绪"
  else
    ok "前端依赖已具备"
  fi
fi

# ---------- start backend ----------
if [ "$BACKEND_ALREADY" = "0" ]; then
  say "启动后端 (uvicorn :${BACKEND_PORT})"
  : > "$BACKEND_LOG"
  (
    cd backend
    nohup $PYTHON -m uvicorn app.main:app \
      --host 0.0.0.0 --port "$BACKEND_PORT" \
      >> "$BACKEND_LOG" 2>&1 &
    echo $! > "$BACKEND_PID_FILE"
  )

  # wait for /docs
  for i in $(seq 1 "$WAIT_BACKEND_TIMEOUT"); do
    if curl -s -o /dev/null -w "%{http_code}" "$BACKEND_HEALTH" | grep -qE '^(200|3..)$'; then
      ok "后端就绪 → http://localhost:${BACKEND_PORT}"
      break
    fi
    if ! pid_alive "$(cat "$BACKEND_PID_FILE" 2>/dev/null)"; then
      die "后端进程已退出，最后日志：\n$(tail -20 "$BACKEND_LOG")"
    fi
    sleep 1
    [ "$i" = "$WAIT_BACKEND_TIMEOUT" ] && die "后端 ${WAIT_BACKEND_TIMEOUT}s 内未就绪，详见 $BACKEND_LOG"
  done
fi

# ---------- start frontend ----------
if [ "$FRONTEND_ALREADY" = "0" ]; then
  say "启动前端 (vite dev server)"
  : > "$FRONTEND_LOG"
  (
    cd frontend
    nohup npm run dev -- --host >> "$FRONTEND_LOG" 2>&1 &
    echo $! > "$FRONTEND_PID_FILE"
  )

  # wait for vite "Local:  http://localhost:XXXX/"
  FRONTEND_URL=""
  for i in $(seq 1 "$WAIT_FRONTEND_TIMEOUT"); do
    URL=$(grep -oE 'http://localhost:[0-9]+/?' "$FRONTEND_LOG" | head -1 || true)
    if [ -n "$URL" ]; then
      FRONTEND_URL="$URL"
      printf '%s' "$URL" > "$FRONTEND_URL_FILE"
      ok "前端就绪 → $URL"
      break
    fi
    if ! pid_alive "$(cat "$FRONTEND_PID_FILE" 2>/dev/null)"; then
      die "前端进程已退出，最后日志：\n$(tail -20 "$FRONTEND_LOG")"
    fi
    sleep 1
    [ "$i" = "$WAIT_FRONTEND_TIMEOUT" ] && die "前端 ${WAIT_FRONTEND_TIMEOUT}s 内未就绪，详见 $FRONTEND_LOG"
  done
fi

# ---------- final report ----------
FRONTEND_URL=$(cat "$FRONTEND_URL_FILE" 2>/dev/null || echo "http://localhost:5173")
echo
printf "${C_GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C_RESET}\n"
printf "${C_GREEN} 🎒 行前清单已启动${C_RESET}\n"
printf "${C_GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C_RESET}\n"
printf "  打开浏览器访问: ${C_BLUE}%s${C_RESET}\n" "$FRONTEND_URL"
printf "  API 文档:       ${C_DIM}http://localhost:%s/docs${C_RESET}\n" "$BACKEND_PORT"
printf "  日志:           ${C_DIM}%s${C_RESET}\n" "$LOG_DIR"
printf "  一键停止:       ${C_YELLOW}./stop.sh${C_RESET}\n"
echo
