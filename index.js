// 使用 localStorage 模拟多人游戏（实际部署需要 WebSocket 服务器）
// 添加事件监听器来同步不同标签页
class GameRoom {
    constructor() {
        this.roomId = null;
        this.username = null;
        this.currentTeam = null;
        this.isReady = false;
        this.updateInterval = null;
        
        // 监听 storage 事件以实现跨标签页同步
        window.addEventListener('storage', (e) => {
            if (e.key === 'gameRooms') {
                updateUI();
            }
        });
        
        // 使用自定义事件在同一标签页内同步
        window.addEventListener('roomUpdate', () => {
            updateUI();
        });
    }

    generateRoomId() {
        return Math.random().toString(36).substring(2, 8).toUpperCase();
    }

    joinRoom(username, roomId) {
        this.username = username;
        this.roomId = roomId || this.generateRoomId();
        
        const rooms = this.getRooms();
        if (!rooms[this.roomId]) {
            rooms[this.roomId] = {
                players: {},
                redTeam: [],
                blueTeam: [],
                spectators: [],
                gameStarted: false,
                createdAt: Date.now()
            };
        }

        // 检查用户名是否已存在
        if (rooms[this.roomId].players[username]) {
            // 如果用户名已存在，添加随机后缀
            const suffix = Math.floor(Math.random() * 100);
            this.username = `${username}${suffix}`;
        }

        rooms[this.roomId].players[this.username] = {
            username: this.username,
            team: null,
            role: null,
            ready: false,
            joinedAt: Date.now()
        };

        this.saveRooms(rooms);
        this.triggerUpdate();
        return this.roomId;
    }

    getRooms() {
        const rooms = localStorage.getItem('gameRooms');
        return rooms ? JSON.parse(rooms) : {};
    }

    saveRooms(rooms) {
        localStorage.setItem('gameRooms', JSON.stringify(rooms));
        this.triggerUpdate();
    }
    
    triggerUpdate() {
        // 触发自定义事件以在同一标签页内更新
        window.dispatchEvent(new Event('roomUpdate'));
    }

    getCurrentRoom() {
        const rooms = this.getRooms();
        return rooms[this.roomId] || null;
    }

    joinTeam(team) {
        const rooms = this.getRooms();
        const room = rooms[this.roomId];
        
        if (!room) return;

        const player = room.players[this.username];
        
        // 检查观战席是否已满（最多10人）
        if (team === 'spectator' && room.spectators.length >= 10) {
            alert('观战席已满（最多10人）！');
            return;
        }
        
        // 从旧队伍移除
        if (player.team) {
            if (player.team === 'spectator') {
                const index = room.spectators.indexOf(this.username);
                if (index > -1) room.spectators.splice(index, 1);
            } else {
                const oldTeam = player.team === 'red' ? room.redTeam : room.blueTeam;
                const index = oldTeam.indexOf(this.username);
                if (index > -1) oldTeam.splice(index, 1);
                
                // 如果是队长，需要重新分配队长
                if (player.role === 'captain' && oldTeam.length > 0) {
                    const newCaptain = oldTeam[0];
                    room.players[newCaptain].role = 'captain';
                }
            }
        }

        // 加入新队伍
        player.team = team;
        player.ready = false;
        this.isReady = false;
        
        if (team === 'spectator') {
            room.spectators.push(this.username);
            player.role = 'spectator';
        } else {
            const newTeam = team === 'red' ? room.redTeam : room.blueTeam;
            newTeam.push(this.username);

            // 设置队长（第一个加入的人）
            if (newTeam.length === 1) {
                player.role = 'captain';
            } else {
                player.role = 'member';
            }
        }

        this.currentTeam = team;
        this.saveRooms(rooms);
    }

    toggleReady() {
        const rooms = this.getRooms();
        const room = rooms[this.roomId];
        
        if (!room || !room.players[this.username].team) return;

        this.isReady = !this.isReady;
        room.players[this.username].ready = this.isReady;
        this.saveRooms(rooms);
    }

    canStartGame() {
        const room = this.getCurrentRoom();
        if (!room) return false;

        const players = Object.values(room.players);
        
        // 需要至少2名玩家
        if (players.length < 2) return false;
        
        // 两队都要有人
        if (room.redTeam.length === 0 || room.blueTeam.length === 0) return false;

        // 所有在队伍中的玩家都必须准备（观战者不需要准备）
        const teamPlayers = players.filter(p => p.team !== 'spectator');
        return teamPlayers.every(p => p.ready);
    }

    startGame() {
        const rooms = this.getRooms();
        const room = rooms[this.roomId];
        
        if (!this.canStartGame()) {
            alert('需要至少2名玩家且两队都有人才能开始游戏！');
            return;
        }
        
        room.gameStarted = true;
        this.saveRooms(rooms);

        // 保存游戏信息到 sessionStorage
        sessionStorage.setItem('gameInfo', JSON.stringify({
            roomId: this.roomId,
            username: this.username,
            team: this.currentTeam,
            role: room.players[this.username].role
        }));

        window.location.href = 'game.html';
    }

    sendMessage(message) {
        const rooms = this.getRooms();
        const room = rooms[this.roomId];
        
        if (!room.messages) room.messages = [];
        
        room.messages.push({
            sender: this.username,
            message: message,
            timestamp: Date.now()
        });

        this.saveRooms(rooms);
    }

    getMessages() {
        const room = this.getCurrentRoom();
        return room?.messages || [];
    }
}

const gameRoom = new GameRoom();

// UI 更新
function updateUI() {
    const room = gameRoom.getCurrentRoom();
    if (!room) return;

    // 更新红队
    const redTeamDiv = document.getElementById('redTeamPlayers');
    redTeamDiv.innerHTML = '';
    room.redTeam.forEach(username => {
        const player = room.players[username];
        const div = document.createElement('div');
        div.className = 'player-item';
        div.innerHTML = `
            <div>
                <span class="player-name">${player.role === 'captain' ? '🚩 ' : ''}${username}</span>
                <span class="player-role">${player.role === 'captain' ? '队长' : '队员'}</span>
            </div>
            <span class="player-status ${player.ready ? 'status-ready' : 'status-waiting'}">
                ${player.ready ? '✓ 已准备' : '等待中'}
            </span>
        `;
        redTeamDiv.appendChild(div);
    });

    // 更新蓝队
    const blueTeamDiv = document.getElementById('blueTeamPlayers');
    blueTeamDiv.innerHTML = '';
    room.blueTeam.forEach(username => {
        const player = room.players[username];
        const div = document.createElement('div');
        div.className = 'player-item';
        div.innerHTML = `
            <div>
                <span class="player-name">${player.role === 'captain' ? '🚩 ' : ''}${username}</span>
                <span class="player-role">${player.role === 'captain' ? '队长' : '队员'}</span>
            </div>
            <span class="player-status ${player.ready ? 'status-ready' : 'status-waiting'}">
                ${player.ready ? '✓ 已准备' : '等待中'}
            </span>
        `;
        blueTeamDiv.appendChild(div);
    });

    // 更新观战席
    const spectatorDiv = document.getElementById('spectatorPlayers');
    spectatorDiv.innerHTML = '';
    room.spectators.forEach(username => {
        const player = room.players[username];
        const div = document.createElement('div');
        div.className = 'player-item';
        div.innerHTML = `
            <div>
                <span class="player-name">👁️ ${username}</span>
                <span class="player-role">观战</span>
            </div>
        `;
        spectatorDiv.appendChild(div);
    });
    
    // 显示观战席人数
    if (room.spectators.length > 0) {
        const countDiv = document.createElement('div');
        countDiv.style.textAlign = 'center';
        countDiv.style.fontSize = '12px';
        countDiv.style.color = '#666';
        countDiv.style.marginTop = '5px';
        countDiv.textContent = `${room.spectators.length}/10`;
        spectatorDiv.appendChild(countDiv);
    }

    // 更新准备按钮
    const readyBtn = document.getElementById('readyBtn');
    if (gameRoom.currentTeam === 'spectator') {
        readyBtn.disabled = true;
        readyBtn.textContent = '观战中';
        readyBtn.style.opacity = '0.5';
    } else {
        readyBtn.disabled = false;
        readyBtn.style.opacity = '1';
        if (gameRoom.isReady) {
            readyBtn.textContent = '取消准备';
            readyBtn.classList.add('ready');
        } else {
            readyBtn.textContent = '准备';
            readyBtn.classList.remove('ready');
        }
    }

    // 更新开始游戏按钮状态
    const startGameBtn = document.getElementById('startGameBtn');
    if (gameRoom.canStartGame()) {
        startGameBtn.disabled = false;
        startGameBtn.style.opacity = '1';
    } else {
        startGameBtn.disabled = true;
        startGameBtn.style.opacity = '0.5';
    }

    // 更新聊天
    updateChat();
}

function updateChat() {
    const messages = gameRoom.getMessages();
    const chatDiv = document.getElementById('chatMessages');
    
    chatDiv.innerHTML = '';
    messages.forEach(msg => {
        const div = document.createElement('div');
        div.className = 'chat-message';
        const time = new Date(msg.timestamp).toLocaleTimeString('zh-CN', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        div.innerHTML = `
            <span class="sender">${msg.sender}:</span>
            <span class="content">${msg.message}</span>
            <span class="time">${time}</span>
        `;
        chatDiv.appendChild(div);
    });
    
    chatDiv.scrollTop = chatDiv.scrollHeight;
}

// 事件监听
document.getElementById('joinBtn').addEventListener('click', () => {
    const username = document.getElementById('username').value.trim();
    const roomId = document.getElementById('roomId').value.trim();

    if (!username) {
        alert('请输入用户名');
        return;
    }

    const finalRoomId = gameRoom.joinRoom(username, roomId);
    
    document.querySelector('.login-section').style.display = 'none';
    document.querySelector('.room-section').style.display = 'block';
    document.getElementById('currentRoomId').textContent = finalRoomId;

    // 使用事件监听代替定时器
    updateUI();
});

document.getElementById('copyRoomBtn').addEventListener('click', () => {
    const roomId = document.getElementById('currentRoomId').textContent;
    navigator.clipboard.writeText(roomId).then(() => {
        alert('房间ID已复制: ' + roomId);
    });
});

document.querySelectorAll('.btn-join-team').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const team = e.target.dataset.team;
        gameRoom.joinTeam(team);
        updateUI();
    });
});

document.getElementById('readyBtn').addEventListener('click', () => {
    if (!gameRoom.currentTeam) {
        alert('请先加入一个队伍');
        return;
    }
    if (gameRoom.currentTeam === 'spectator') {
        alert('观战者无需准备');
        return;
    }
    gameRoom.toggleReady();
    updateUI();
});

document.getElementById('startGameBtn').addEventListener('click', () => {
    if (!gameRoom.currentTeam) {
        alert('请先加入一个队伍');
        return;
    }
    gameRoom.startGame();
});

document.getElementById('sendChatBtn').addEventListener('click', () => {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (message) {
        gameRoom.sendMessage(message);
        input.value = '';
        updateUI();
    }
});

document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        document.getElementById('sendChatBtn').click();
    }
});

// 清理旧房间（超过1小时）
function cleanOldRooms() {
    const rooms = gameRoom.getRooms();
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    Object.keys(rooms).forEach(roomId => {
        if (now - rooms[roomId].createdAt > oneHour) {
            delete rooms[roomId];
        }
    });

    gameRoom.saveRooms(rooms);
}

cleanOldRooms();
