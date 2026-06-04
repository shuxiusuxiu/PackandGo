# 行前清单 · Travel Checklist ✈️

一个会陪你打包行李的小应用 —— 自然语言 + AI 清单 + 旅程进度可视化 + 终点风格化插画。

## 它能做什么

- **AI 一键生成清单**：选目的地、日期、出行目的、画风，应用调用 LLM 生成 7 类（证件 / 电子 / 服饰 / 洗漱 / 药品 / 财物 / 其他）共 25-30 项清单。
- **记忆物品**：你每次都带的东西（钱包、充电宝、耳塞……）保存进「我的旅行记忆」，下次新建行程时自动出现在清单里 —— AI 生成的同名条目会被记忆条目优先覆盖。
- **聊天助手**：用一句话指挥助手 ——「勾选护照、再加一项保湿霜、下次出差默认带耳塞」可以同时触发多个动作。
- **旅程画布**：你勾选物品时，画面从黎明 → 正午 → 黄昏渐变，小人沿虚线山路从起点走到终点，进度条同步动画。
- **目的地揭晓**：完成度达 100%，gpt-image-2 生成的 1024×1024 风格化插画揭晓，相框上写「✨ ALL SET, X 已为你准备好」，可一键「再玩一次」重置勾选状态再走一遍。

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | FastAPI · SQLite（裸 SQL，无 ORM）· httpx · pytest |
| 前端 | React 19 · Vite 8 · TypeScript · Tailwind v4 · Zustand · Framer Motion · React Router |
| LLM | 通过 FAI 代理调用 GPT-4o 系列（chat / chat_json / generate_image） |

## 快速启动

**一键模式（推荐）**

```bash
./start.sh   # 自动装依赖 + 后端 :8000 + 前端 :5173，等就绪后打印访问地址
./stop.sh    # 一键停止两端，释放端口
```

- 重复执行 `./start.sh` 会跳过已运行的服务（幂等）
- PID 写入 `.pids/`，日志写入 `.logs/`（均已 gitignored）

**手动模式**

```bash
# 1. 后端
cd backend
pip install -r requirements.txt
# 可选：环境变量覆盖 LLM_BASE_URL / LLM_API_KEY / MODEL_CHAT / MODEL_IMAGE
# 默认值已写在 app/config.py，开箱即用
uvicorn app.main:app --reload --port 8000

# 2. 前端
cd ../frontend
npm install
npm run dev            # http://localhost:5173
```

## 跑测试

```bash
cd backend && pytest -q
# 38 passed, 2 skipped (skipped 是需要真实 LLM key 的 LIVE_API 测试)
```

## 项目结构

```
backend/
  app/
    api/         # 5 路由文件：trips / items / agent / memory / images
    services/    # 业务逻辑（trip_service / memory_service / nl_agent / image_gen）
    llm/         # llm_client 单一入口（chat / chat_json / generate_image）
    prompts/     # checklist / agent 两组 system prompt
    db/          # sqlite + schema + seed
    models/      # pydantic schemas
  tests/         # 40 个 pytest 用例
  data/          # sqlite 文件 + 生成的图片（gitignored）

frontend/
  src/
    pages/       # HomePage / TripPage / MemoryPage
    components/  # TripWizard / JourneyCanvas / ChecklistGroup / ChatPanel / DestinationReveal …
    store/       # tripStore / agentStore / memoryStore (zustand)
    api/         # 后端 client
    lib/         # 共享类型与常量
```

## 设计要点

- **协议先行**：5 个 protocol 文档定义清楚接口、文件树、共享常量、错误约定，再让 5 个并行子代理实现。
- **记忆 vs AI 去重**：生成清单时，memory items 永远写在前面，AI 同名条目自动被剔除（按小写后比较）。
- **图片异步**：POST `/api/trips/{id}/generate` 立即返回 `image_status=generating`，前端 4s 一次轮询 `/api/trips/{id}` 直到 `ready`。
- **再玩一次**：清空所有 `checked`，但保留物品本身、画作与聊天记录 —— 重走一遍这段「打包仪式」。
- **NL Agent 单轮多动作**：agent 返回结构化 actions（check / uncheck / add / remove / save_to_memory），后端按顺序执行后整张清单回写前端，UI 同步刷新。

## 截图

见 `.screenshots/`：黎明态首页、TripWizard 三步、聊天驱动的勾选、100% 揭晓的水彩巴黎、记忆管理页…
