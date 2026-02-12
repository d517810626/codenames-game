# 下一步工作 - 完成多人游戏

## 已完成 ✅

1. **后端服务器** (`server.js`)
   - Node.js + Socket.io 服务器
   - 房间管理
   - 实时通信
   - 自动清理

2. **Socket.io 客户端** (`socket-client.js`)
   - 连接管理
   - 事件监听

3. **登录页面** (`index-socket.js`)
   - 完整的房间和队伍管理
   - 实时同步

4. **游戏逻辑基础** (`game-socket.js` - 部分完成)
   - GameState 类
   - 基本游戏逻辑
   - 词语库（部分）

## 待完成 🔨

### 1. 完成 game-socket.js

需要添加以下内容（从 game.js 复制并修改）：

```javascript
// 1. 完整的词语库（已在 game.js 中）
// 复制 wordBank 数组

// 2. 工具函数
function shuffle(array) { ... }
function generateWords() { ... }
function generateColors() { ... }

// 3. 渲染函数
function renderGame() {
    // 从 game.js 复制，但使用 socketClient 同步
}

function initGame() {
    // 初始化游戏
}

function handleCardClick(index) {
    // 处理翻牌
}

// 4. 事件监听
document.getElementById('submitHintBtn')?.addEventListener('click', () => {
    // 提交提示词
});

document.getElementById('endTurnBtn')?.addEventListener('click', () => {
    // 结束回合
});

document.getElementById('restartBtn').addEventListener('click', () => {
    // 重启游戏
});

// 5. 聊天功能
function updateChat() { ... }

// 6. 启动游戏
initGame();
```

### 2. 更新 HTML 文件引用

**index.html:**
```html
<!-- 修改最后的 script 标签 -->
<script src="index-socket.js"></script>
```

**game.html:**
```html
<!-- 修改最后的 script 标签 -->
<script src="game-socket.js"></script>
```

### 3. 测试步骤

```bash
# 1. 安装依赖
npm install

# 2. 启动服务器
npm start

# 3. 打开多个浏览器标签页
# 标签页1: http://localhost:3000
# 标签页2: http://localhost:3000

# 4. 输入相同房间ID测试
```

### 4. 关键修改点

从 `game.js` 到 `game-socket.js` 的主要变化：

1. **数据存储**
   - 旧：`localStorage`
   - 新：`socketClient.updateGameData()`

2. **数据获取**
   - 旧：`localStorage.getItem()`
   - 新：`window.currentGameData`

3. **实时同步**
   - 旧：`window.addEventListener('storage')`
   - 新：`socketClient.on('gameDataUpdate')`

4. **消息发送**
   - 旧：直接更新 localStorage
   - 新：`socketClient.sendMessage()`

## 快速完成方法

### 方案A：复制粘贴（最快）

1. 打开 `game.js`
2. 复制以下部分到 `game-socket.js`：
   - 完整的 wordBank 数组
   - shuffle, generateWords, generateColors 函数
   - renderGame, initGame 函数
   - 所有事件监听器

3. 修改数据同步部分：
   - 将 `localStorage` 改为 `socketClient`
   - 将 `this.saveGameData()` 改为 `socketClient.updateGameData()`

### 方案B：使用现有文件（临时方案）

如果想快速测试，可以暂时使用 localStorage 版本：

```bash
# 不修改 HTML，直接使用原有的 index.js 和 game.js
# 但这样只能在同一浏览器的多个标签页测试
```

## 部署到云端

完成后，部署到 Railway：

```bash
# 1. 推送到 GitHub
git init
git add .
git commit -m "Initial commit"
git push origin main

# 2. 在 Railway 上
# - 连接 GitHub 仓库
# - 自动检测并部署
# - 获得公网 URL
```

## 文件对照表

| 功能 | localStorage 版本 | Socket.io 版本 | 状态 |
|------|------------------|----------------|------|
| 登录页面 | index.js | index-socket.js | ✅ 完成 |
| 游戏页面 | game.js | game-socket.js | 🔨 进行中 |
| 客户端 | - | socket-client.js | ✅ 完成 |
| 服务器 | - | server.js | ✅ 完成 |

## 需要帮助？

如果遇到问题：

1. 检查浏览器控制台错误
2. 检查服务器日志
3. 确认 Socket.io 连接状态
4. 参考 `game.js` 的实现

## 预期效果

完成后，你将拥有：

- ✅ 真正的跨设备多人游戏
- ✅ 实时状态同步
- ✅ 支持手机、平板、电脑
- ✅ 可部署到云端
- ✅ 任何人都能通过URL访问

加油！🚀
