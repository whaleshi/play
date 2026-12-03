# 像素横版冒险原型

本分支维护横版游戏。首页为加入游戏入口，`/play` 提供账号登录与双人对战。用户页面仅有首页和 `/play` 对战页。

## 运行

```sh
pnpm install
pnpm dev
```

打开 http://localhost:3018/ 进入游戏首页。同一局域网的设备可通过 `http://本机局域网IP:3018/` 访问；开发启动时自动将本机私网 IPv4 地址加入登录和 WebSocket 的来源白名单，服务监听 `0.0.0.0:3018`。IP 改变后重启 `pnpm dev`。设计室和单人测试路由仅保存在开发者本机，已排除 Git 跟踪和 Docker 构建上下文；正式构建访问时返回 404。对战复用的角色、技能和特效模块继续随项目发布。

当前内容：弓箭手、法师、枪手、武器大师、跃迁工程师骨架造型与动作预览；左右移动、跑步、二段跳；弓箭手射箭、枪手手枪单发与火箭炮技能与双侧假人；普通、火、冰、爆炸四种箭矢及命中反馈。奥术法师已接入魔法飞弹普攻和光束、飞弹群、闪现、法力爆发、落星五项技能。

操作：Tab 循环切换角色；A/D 左右，Shift 跑步，空格跳跃/二段跳，J 射箭/手枪单发/长剑斜斩，弓箭手 1–4 换箭，枪手 K 火箭炮、L 加特林扫射、U 追踪导弹，技能结束自动换回手枪。

## 开发目录

- `app/`：首页、兼容路由、布局与基础样式。
- `components/character-studio/`：角色、骨架、动作、场地、箭矢与特效。具体设计参见该目录 README。
- `__tests__/`：角色骨架、移动和命中行为测试。
- `components/character-studio/avatar/LICENSE`、`pixelfx/LICENSE` 与 `pixelfx/NOTICE.md`：第三方素材与代码授权。

## 验证

```sh
pnpm lint
pnpm typecheck
pnpm typecheck:tests
pnpm test
pnpm build
```

正式对战依赖 PostgreSQL 与长期运行的 Node.js WebSocket 服务。

工程师：J 脉冲腕炮、K EMP、L 激光栅栏、U 固定力场、I 牵引光束、O 蓝色跃迁；不接入 R/H 技能，跃迁无紫色传送底座。

开发者本机可继续使用设计室和单人测试场景。这两个页面不随 GitHub 仓库发布，不作为用户游戏入口。

## 账号、存档与双人对战

技术栈：Next.js 16 / React + Node.js / ws + PostgreSQL 16+。生产中 `server/index.ts` 统一承载 Next HTTP 页面和 `/arena` WebSocket，浏览器同源连接，生产 HTTPS 下自动使用 WSS。不能将实时房间部署到仅支持短时函数的平台；当前使用单实例进程承载房间。

开发模式由 `scripts/dev.mjs` 启动原生 Next 开发服务器和独立对战进程（默认 3019，仅监听本机），通过 Next rewrite 把 `/arena` 代理到对战服务，保留完整热更新；生产不使用这条开发代理。改后端代码需重启 `pnpm dev`。

本地先安装 PostgreSQL 16+，确保 `initdb`、`pg_ctl` 在 PATH。`pnpm dev` 会在项目 `.data/postgres` 创建独立数据库，仅监听 `127.0.0.1:55439`，自动生成本地随机密码。该目录已忽略，不能提交。若端口被占用，在首次初始化前设置自己的 `DATABASE_URL`；不会连接或修改其他项目数据库。设置 `DATABASE_URL` 时直接使用指定数据库，并自动执行 `db/migrations/001_initial.sql`。指定数据库必须为本项目专用。

页面流程：首页 → 加入游戏 → 注册/登录 → 创建或加入 6 位房间码 → 双方准备 → 同步随机场景与加载过渡 → 双方加载完成 → 3 秒倒计时 → 战斗 → 再次准备。房间只允许两席，同一账号不能占双方席位。对战断线后暂停，30 秒内在同账号同标签页恢复；主动离开或超时判负。浏览器页面刷新会自动恢复房间。服务端重启会清空进行中的房间，账号与资产保留。

密码通过随机盐和 scrypt 存储；数据库仅保存会话令牌哈希。登录使用 HttpOnly / SameSite=Lax Cookie，最长 30 天。退出会撤销该登录令牌。玩家资产来自 `user_roles` / `user_skills`；新账号注册事务只授予 **archer + shot + normal**。设计室展示全部内容，实际房间拒绝未拥有的职业和技能。当前未加入抽奖与付费系统，也没有客户端解锁接口。

`lib/api.ts` 统一处理浏览器业务请求；`lib/duel/protocol.ts` 定义两端协议；`lib/duel/skills.ts` 定义对战时序、范围、伤害与冷却；`lib/server/duel-engine.ts` 是权威模拟，60 Hz 更新、20 Hz 广播。客户端只发送按键意图，不上传坐标、血量、命中或资产。渲染位于 `components/play/`，复用设计室角色骨架、特效与技能图标。两人使用服务器每局统一选择的随机 weather / transitions，连续两局分别避开上一局选项。客户端预加载天气与过渡，首次绘制即遮盖场景；过渡结束发送当前局 `scene-ready`，双方都确认后才推进倒计时。设计室的导航标记不依赖仅在 HTTPS 可用的 `crypto.randomUUID`，局域网 HTTP 也能进入。

角色设计室的技能目录是展示数据，对战数值以 `lib/duel/skills.ts` 为准。后续新增角色/技能：添加骨架/动作与展示目录、补充对战技能配置和服务器施放逻辑、增加渲染事件支持，再由服务端资产发放事务写入归属表。不要把“浏览器按钮可点”当作已拥有；WebSocket 在连接时读取数据库资产并校验施放。解锁后重连以重新读取资产。将来加入抽奖时，抽取与扣款必须同一数据库事务执行。

生命值归零和中途离开会写入 `matches`，以本局唯一 ID 防止重复结算。初始每人 240 HP。双人对战中的技能命中、伤害、冷却均以服务器计算为准；单机设计室不写入战绩。

可额外运行 `pnpm exec tsx scripts/verify-accounts.ts` 验证真实 PostgreSQL 注册、密码哈希、跨会话存档、初始资产和战绩幂等。脚本仅创建并删除随机命名的隔离测试 schema，不修改现有玩家表。

## 部署

1. 将 `.env.example` 复制到本地 `.env`，替换数据库占位密码、连接与来源域名；真实环境文件不能提交。
2. 自建 Node 服务：配置环境变量后执行 `pnpm install --frozen-lockfile`、`pnpm build`、`pnpm start`。生产必须设置 `NODE_ENV=production` 与 `DATABASE_URL`。
3. Docker：设置 `POSTGRES_PASSWORD`（建议仅使用字母数字，避免 URL 保留字符），执行 `docker compose up --build -d`。PostgreSQL 数据持久化到 `player-data` 卷，不对公网暴露数据库端口。
4. 配置 HTTPS 反向代理，可参考 `deploy/nginx.conf.example` 的 WebSocket Upgrade 与超时设置；示例仅提供 HTTP 代理，域名与证书由部署环境配置。启用 HTTPS 后设置 `COOKIE_SECURE=true`，并设置 `ALLOWED_ORIGIN=https://你的域名`。
5. 健康检查 `/healthz`；备份 PostgreSQL 数据。不要使用 Next standalone 构建替代当前自定义服务启动入口。

当前房间状态保存在单进程内存；不要直接启动多个无路由协调的副本。扩容需加入房间路由/粘性连接、共享会话撤销与限流、房间状态迁移或专用战斗进程。当前账号功能不含找回密码、邮箱验证或运营发奖界面，正式公开运营前需按产品需求补充。

### 对战特效与实际命中

对战复用设计室的 `createMageCast`、`createEngineerCast`、`createSwordEffect`、枪口、火箭、迫击炮与身体状态渲染；不能用矩形或通用火花替代原库飞弹、烟雾或爆炸。`components/play/combat-projectiles.ts` 将服务器投射物位置传给原生 PixelFX 的运动接口，保留完整拖尾和粒子。命中事件包含 `projectileId`，确认命中才打开原生爆发；被拦截、擦过或飞出屏幕时仅结束飞行。客户端粒子回调不修改生命值或控制状态。

远程在施放时朝屏幕内对手瞄准；EMP、栅栏、牵引、落星使用服务器广播的 `centerX`，不再退回固定 150 像素空地。置地技能锁定落点，目标移出范围或离开作用高度即可躲开，特效不能跟着施法者移动。牵引真实命中后才使对手浮空。近战按实际距离和高度命中，空挥不播放受击效果。法力爆发和落星服务器使用原生 PixelFX `onBurst` / `onLand` 时序与几何，法力爆发对同一目标只结算一次。光束跟随实时施法者与目标；传送隐藏本体并显示该职业自己的消散/重构。狂怒地面特效只在开始时出现一次，身体光效跟随角色。

新增技能时同时验证：示例与对战的原生渲染一致、命中/擦过/范围外/空中目标/被格挡、施放后移动不拖走固定区域，以及服务器命中位置与特效落点一致。渲染样本测试在 `__tests__/combat-projectiles.test.ts`，各职业实际命中测试在 `__tests__/duel-skills.test.ts`。

对战默认以弓箭手进入，无需提前选角色。在房间内或对战中按 Tab 循环切换已拥有角色，也可点击左下角角色按钮；服务器校验角色所有权。施法中切换会等待当前动作结束，保留血量、位置、负面状态和技能冷却，已释放的弹体与地面技能继续生效。
