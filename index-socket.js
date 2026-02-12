// 使用 Socket.io 实现真正的多人游戏
class GameRoom {
    constructor() {
        this.roomId = null;
        this.username = null;
        this.currentTeam = null;
        this.isReady = false;
        this.currentRoom = null;
        
        // 设置 Socket.io 事件监听
        socketClient.on('joinSuccess', ({ username, roomId }) => {
            this.username = username;
            this.roomId = roomId;
        });
        
        socketClient.on('roomUpdate', (room) => {
            this.currentRoom = room;
            updateUI();
        });
        
        socketClient.on('gameStarted', (room) => {
            // 保存游戏信息和游戏数据
            const player = room.players[this.username];
            sessionStorage.setItem('gameInfo', JSON.stringify({
                roomId: this.roomId,
                username: this.username,
                team: player.team,
                role: player.role
            }));
            
            // 保存服务器生成的游戏数据
            if (room.gameData) {
                sessionStorage.setItem('gameData', JSON.stringify(room.gameData));
            }
            
            window.location.href = 'game.html';
        });
    }

    generateRoomId() {
        return Math.random().toString(36).substring(2, 8).toUpperCase();
    }

    joinRoom(username, roomId) {
        const finalRoomId = roomId || this.generateRoomId();
        socketClient.joinRoom(username, finalRoomId);
        return finalRoomId;
    }

    getCurrentRoom() {
        return this.currentRoom;
    }

    joinTeam(team) {
        this.currentTeam = team;
        socketClient.joinTeam(team);
    }

    toggleReady() {
        this.isReady = !this.isReady;
        socketClient.toggleReady();
    }

    canStartGame() {
        const room = this.getCurrentRoom();
        if (!room) return false;

        const players = Object.values(room.players);
        
        if (players.length < 2) return false;
        if (room.redTeam.length === 0 || room.blueTeam.length === 0) return false;

        const teamPlayers = players.filter(p => p.team !== 'spectator');
        return teamPlayers.every(p => p.ready);
    }

    startGame() {
        if (!this.canStartGame()) {
            alert('需要至少2名玩家且两队都有人，所有队员都准备后才能开始游戏！');
            return;
        }
        
        socketClient.startGame();
    }

    sendMessage(message) {
        socketClient.sendMessage(message, false);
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
    
    if (room.spectators.length > 0) {
        const countDiv = document.createElement('div');
        countDiv.style.textAlign = 'center';
        countDiv.style.fontSize = '12px';
        countDiv.style.color = '#666';
        countDiv.style.marginTop = '5px';
        countDiv.textContent = `${room.spectators.length}/10`;
        spectatorDiv.appendChild(countDiv);
    }
    
    // 显示未选择队伍的玩家
    const unassignedPlayers = Object.values(room.players).filter(p => !p.team);
    if (unassignedPlayers.length > 0) {
        const unassignedDiv = document.createElement('div');
        unassignedDiv.style.marginTop = '20px';
        unassignedDiv.style.padding = '10px';
        unassignedDiv.style.backgroundColor = '#fff3cd';
        unassignedDiv.style.borderRadius = '5px';
        unassignedDiv.innerHTML = '<strong>⚠️ 未选择队伍：</strong><br>';
        unassignedPlayers.forEach(player => {
            const span = document.createElement('span');
            span.style.display = 'inline-block';
            span.style.margin = '5px';
            span.style.padding = '3px 8px';
            span.style.backgroundColor = '#ffc107';
            span.style.borderRadius = '3px';
            span.textContent = player.username;
            unassignedDiv.appendChild(span);
        });
        spectatorDiv.appendChild(unassignedDiv);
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

// 监听新消息
socketClient.on('newMessage', ({ message, isGameChat }) => {
    if (!isGameChat) {
        updateChat();
    }
});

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
    }
});

document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        document.getElementById('sendChatBtn').click();
    }
});
