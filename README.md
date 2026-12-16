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

- 旧演示地址 `http://8.137.11.220:9001/`，服务器使用密码登录。
- 新演示地址 `http://47.108.175.46:9001/`，服务器使用远程登录私钥。
- 服务器配置文件：`.deploy.local`
- 双击 `一键同步代码到Github.command` 可同步 GitHub、旧服务器和新服务器。
- 双击 `一键同步代码到Github和新服务器.command` 可同步 GitHub 和新服务器。这个入口可独立运行，旧服务器下线后可以删除双站脚本。

双站脚本会完成这些动作：

1. 构建生产版本。
2. 如有代码改动，创建本地 Git 提交。
3. 推送当前分支到 GitHub。
4. 将同一份 `dist/` 构建产物同步到两台服务器。
5. 使用 systemd（系统服务管理器）重启两台服务器上的演示服务，并配置开机自启和异常退出自动恢复。
6. 分别请求两个演示地址，校验返回的网页入口与本次构建一致。

工作区有其他任务的改动时，先只提交本次需要发布的文件，再执行 `./一键同步代码到Github.command --publish-head`。该命令从当前提交构建，推送 GitHub，并发布到两个演示地址。仅发布新站时，使用 `./一键同步代码到Github和新服务器.command --publish-head`。

### 网站服务维护

两台服务器都由 `campus-smart-points-9001.service` 管理网站，均须预装 Node.js。旧机使用部署用户的服务，新机使用系统服务并分配独立运行账号。两台服务均在开机后启动，异常退出后约 3 秒重启。

登录旧服务器后，可用以下命令检查、重启和查看日志。新服务器使用相同命令，去掉 `--user` 参数。

```bash
systemctl --user status campus-smart-points-9001.service
systemctl --user restart campus-smart-points-9001.service
journalctl --user -u campus-smart-points-9001.service -n 50 --no-pager
```

## 注意事项

- `.deploy.local` 包含两台服务器的连接配置、旧机密码和新机私钥路径，只保存在本机。
- `logs/agent_detail/` 是本地沟通与操作日志目录，已被忽略，不要提交。
- 修改配置时需要同步检查 `.env.example` 和本地环境文件，避免配置说明缺失。
