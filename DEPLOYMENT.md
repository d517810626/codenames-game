# 部署指南 - 真正的跨设备多人游戏

## 本地开发测试

### 1. 安装依赖

```bash
npm install
```

### 2. 启动服务器

```bash
npm start
```

或使用开发模式（自动重启）：

```bash
npm run dev
```

### 3. 访问游戏

打开浏览器访问：`http://localhost:3000`

### 4. 测试多人游戏

- 在不同设备上打开 `http://你的电脑IP:3000`
- 或在同一设备的不同浏览器/标签页中打开
- 输入相同的房间ID即可进入同一房间

## 文件说明

### 后端文件
- `server.js` - Node.js + Socket.io 服务器
- `package.json` - 项目配置和依赖

### 客户端文件（Socket.io 版本）
- `socket-client.js` - Socket.io 客户端封装
- `index-socket.js` - 登录页面逻辑（Socket.io版）
- `game-socket.js` - 游戏页面逻辑（Socket.io版）

### 原客户端文件（localStorage 版本）
- `index.js` - 登录页面逻辑（localStorage版）
- `game.js` - 游戏页面逻辑（localStorage版）

## 切换到 Socket.io 版本

### 方法1：修改 HTML 引用

在 `index.html` 中：
```html
<!-- 替换 -->
<script src="index.js"></script>
<!-- 为 -->
<script src="index-socket.js"></script>
```

在 `game.html` 中：
```html
<!-- 替换 -->
<script src="game.js"></script>
<!-- 为 -->
<script src="game-socket.js"></script>
```

### 方法2：重命名文件

```bash
# 备份原文件
mv index.js index-local.js
mv game.js game-local.js

# 使用 Socket.io 版本
mv index-socket.js index.js
mv game-socket.js game.js
```

## 云端部署

### Heroku 部署

1. 创建 `Procfile` 文件：
```
web: node server.js
```

2. 部署命令：
```bash
heroku create your-app-name
git push heroku main
```

### Railway 部署

1. 连接 GitHub 仓库
2. Railway 会自动检测 Node.js 项目
3. 自动部署

### Render 部署

1. 连接 GitHub 仓库
2. 选择 Node.js 环境
3. 构建命令：`npm install`
4. 启动命令：`npm start`

### Vercel 部署（需要配置）

Vercel 主要用于静态网站，部署 Socket.io 需要额外配置。推荐使用 Heroku、Railway 或 Render。

## 环境变量

在生产环境中，可以设置以下环境变量：

- `PORT` - 服务器端口（默认3000）
- `NODE_ENV` - 环境（development/production）

## 注意事项

1. **防火墙设置**
   - 确保服务器端口（默认3000）对外开放
   - 如果使用云服务，检查安全组设置

2. **CORS 配置**
   - 当前配置允许所有来源（`origin: "*"`）
   - 生产环境建议限制为特定域名

3. **房间清理**
   - 服务器每5分钟检查一次
   - 超过1小时的房间会被自动清理

4. **连接断开处理**
   - 玩家断开连接会自动从房间移除
   - 如果是队长断开，会自动重新分配队长

## 性能优化建议

1. **使用 Redis 存储房间数据**
   - 支持多服务器实例
   - 数据持久化

2. **添加房间密码**
   - 防止陌生人加入私人房间

3. **添加重连机制**
   - 网络波动时自动重连
   - 保持游戏状态

4. **添加游戏回放**
   - 记录游戏历史
   - 支持复盘分析

## 故障排查

### 无法连接服务器
- 检查服务器是否启动
- 检查端口是否被占用
- 检查防火墙设置

### 房间数据不同步
- 检查 Socket.io 连接状态
- 查看浏览器控制台错误
- 检查服务器日志

### 游戏卡顿
- 检查网络延迟
- 减少不必要的数据传输
- 优化渲染逻辑
