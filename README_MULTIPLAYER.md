# 🎮 真正的跨设备多人游戏

## 快速开始

### 1. 安装 Node.js
如果还没有安装 Node.js，请访问 [nodejs.org](https://nodejs.org/) 下载安装。

### 2. 安装依赖
```bash
npm install
```

### 3. 启动服务器
```bash
npm start
```

### 4. 开始游戏
- 在浏览器中打开：`http://localhost:3000`
- 在其他设备上打开：`http://你的电脑IP:3000`

## 🌟 新功能

### 真正的多人在线
- ✅ 跨设备实时同步
- ✅ 支持手机、平板、电脑同时游玩
- ✅ 实时聊天功能
- ✅ 自动重连机制
- ✅ 房间自动清理

### 游戏特性
- 👥 最多支持无限玩家
- 🎭 观战席位（最多10人）
- 🔄 实时状态同步
- 💬 房间内聊天
- 🎯 游戏内聊天

## 📱 如何在其他设备上游玩

### 查找你的电脑IP地址

**Windows:**
```bash
ipconfig
```
查找 "IPv4 地址"

**Mac/Linux:**
```bash
ifconfig
```
或
```bash
ip addr show
```

### 连接到游戏

1. 确保所有设备在同一WiFi网络
2. 在其他设备浏览器中输入：`http://你的IP:3000`
3. 输入相同的房间ID即可加入同一房间

## 🚀 部署到云端

### 推荐平台

1. **Railway** (最简单)
   - 访问 [railway.app](https://railway.app)
   - 连接 GitHub 仓库
   - 自动部署

2. **Render** (免费)
   - 访问 [render.com](https://render.com)
   - 创建新的 Web Service
   - 连接仓库并部署

3. **Heroku**
   - 需要信用卡验证
   - 支持免费套餐

### 部署后使用

部署成功后，你会获得一个公网URL，例如：
- `https://your-app.railway.app`
- `https://your-app.onrender.com`

任何人都可以通过这个URL访问游戏！

## 🔧 技术栈

- **后端**: Node.js + Express + Socket.io
- **前端**: 原生 JavaScript + HTML + CSS
- **实时通信**: WebSocket (Socket.io)

## 📝 开发说明

### 文件结构
```
├── server.js              # 后端服务器
├── socket-client.js       # Socket.io 客户端
├── index-socket.js        # 登录页面逻辑
├── game-socket.js         # 游戏页面逻辑（待创建）
├── index.html             # 登录页面
├── game.html              # 游戏页面
└── package.json           # 项目配置
```

### 切换到 Socket.io 版本

修改 `index.html` 和 `game.html`，将：
```html
<script src="index.js"></script>
```
改为：
```html
<script src="index-socket.js"></script>
```

### 本地开发

```bash
# 开发模式（自动重启）
npm run dev

# 生产模式
npm start
```

## 🐛 故障排查

### 无法连接
1. 检查服务器是否启动
2. 检查防火墙设置
3. 确保设备在同一网络

### 数据不同步
1. 刷新页面
2. 检查网络连接
3. 查看浏览器控制台错误

### 房间找不到
1. 确认房间ID正确
2. 房间可能已过期（1小时自动清理）
3. 创建新房间

## 💡 提示

- 房间ID区分大小写
- 建议使用短的房间ID便于分享
- 观战者可以看到完整游戏过程
- 断线重连会保持游戏状态

## 🎯 下一步

1. 完成 `game-socket.js` 的实现
2. 添加游戏历史记录
3. 添加房间密码功能
4. 优化移动端体验
5. 添加音效和动画

## 📞 支持

如有问题，请查看：
- `DEPLOYMENT.md` - 详细部署指南
- `GAME_RULES.md` - 游戏规则说明
- GitHub Issues - 报告问题

祝游戏愉快！🎉
