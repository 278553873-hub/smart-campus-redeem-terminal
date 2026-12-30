# 校园智能积分兑换终端

这是校园智能积分兑换终端的前端项目，包含 PC 端、移动端和演示大屏等页面。

## 本地运行

1. 安装依赖：

   ```bash
   npm install
   ```

2. 配置本地环境变量：

   ```bash
   cp .env.example .env.local
   ```

   按需填写 `GEMINI_API_KEY` 等本地配置。

3. 启动开发环境：

   ```bash
   npm run dev
   ```

## 构建检查

```bash
npm run build
```

## 提交服务器说明

本项目里，“提交服务器”不是只推送 GitHub，而是指把当前版本构建后部署到演示服务器：

- 演示地址 `http://47.108.175.46:9001/`，服务器使用远程登录私钥。
- 旧演示地址 `http://8.137.11.220:9001/` 已于 2026-12-29 弃用，不再部署或验证。
- 服务器配置文件：`.deploy.local`
- 双击 `一键同步代码到Github和新服务器.command` 可同步 GitHub 和演示服务器。

脚本会完成这些动作：

1. 构建生产版本。
2. 如有代码改动，创建本地 Git 提交（会执行 `git add -A` 提交全部改动）。
3. 推送当前分支到 GitHub。
4. 将 `dist/` 构建产物同步到演示服务器。
5. 使用 systemd（系统服务管理器）重启演示服务，并配置开机自启和异常退出自动恢复。
6. 请求演示地址，校验返回的网页入口与本次构建一致，未通过时自动恢复上一版。

工作区有其他任务的改动时，先只提交本次需要发布的文件，再执行 `./一键同步代码到Github和新服务器.command --publish-head`。该命令从当前提交构建，推送 GitHub，并发布到演示地址，不会提交工作区里的其他改动。

### 网站服务维护

演示服务器由 `campus-smart-points-9001.service` 系统服务管理网站，须预装 Node.js，使用独立运行账号。服务在开机后启动，异常退出后约 3 秒重启。

登录演示服务器后，可用以下命令检查、重启和查看日志：

```bash
systemctl status campus-smart-points-9001.service
systemctl restart campus-smart-points-9001.service
journalctl -u campus-smart-points-9001.service -n 50 --no-pager
```

## 注意事项

- `.deploy.local` 包含演示服务器的连接配置和私钥路径，只保存在本机。
- `logs/agent_detail/` 是本地沟通与操作日志目录，已被忽略，不要提交。
- 修改配置时需要同步检查 `.env.example` 和本地环境文件，避免配置说明缺失。
