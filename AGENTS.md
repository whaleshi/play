# 开发约定

- 修改 Next.js 代码前，阅读已安装版本的 `node_modules/next/dist/docs/` 中的相关说明。
- `app/**/page.tsx` 只组合页面和处理路由级服务端数据。
- 页面专属组件放在 `components/<page>/`；复用到至少两处再放入 `components/shared/` 或 `components/ui/`。
- 默认使用 Server Component，需要交互时再使用 Client Component。
- UI 业务请求通过 `lib/api.ts`，不要在组件中散落 fetch。
- 局部状态优先；只有跨组件共享状态才进入 `stores/`。
- 普通样式使用 Tailwind；服务端代码放在 `lib/server/`，不要从客户端导入。
- 真实密钥只保存在本地环境或部署平台；仓库仅提交 `.env.example` 占位符。
- 不要直接迁移品牌、业务模型、合约地址、部署目标或真实环境数据。
- 交付前运行 `pnpm lint`、`pnpm typecheck`、`pnpm typecheck:tests`、`pnpm test` 与 `pnpm build`。
