const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const wordBank = require('./wordBank');  // 导入词库

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 静态文件服务
app.use(express.static(__dirname));

// 游戏房间数据存储
const rooms = {};

// 工具函数：洗牌算法
function shuffle(array) {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
}

// 生成随机词语
function generateWords() {
    const shuffled = shuffle(wordBank);
    return shuffled.slice(0, 25);
}

// 生成颜色牌
function generateColors() {
    const redFirst = Math.random() < 0.5;
    const colors = [
        'black',
        ...Array(7).fill('yellow'),
        ...Array(redFirst ? 9 : 8).fill('red'),
        ...Array(redFirst ? 8 : 9).fill('blue')
    ];
    return shuffle(colors);
}

// 清理超过1小时的房间
setInterval(() => {
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;
    
    Object.keys(rooms).forEach(roomId => {
        if (now - rooms[roomId].createdAt > oneHour) {
            delete rooms[roomId];
            console.log(`清理房间: ${roomId}`);
        }
    });
}, 5 * 60 * 1000); // 每5分钟检查一次

io.on('connection', (socket) => {
    console.log('新用户连接:', socket.id);
    
    // 加入房间
    socket.on('joinRoom', ({ username, roomId }) => {
        // 创建或获取房间
        if (!rooms[roomId]) {
            rooms[roomId] = {
                players: {},
                redTeam: [],
                blueTeam: [],
                spectators: [],
                gameStarted: false,
                createdAt: Date.now(),
                messages: [],
                gameMessages: []
            };
        }
        
        const room = rooms[roomId];
        
        // 检查用户名是否已存在
        let finalUsername = username;
        if (room.players[username]) {
            const suffix = Math.floor(Math.random() * 100);
            finalUsername = `${username}${suffix}`;
        }
        
        // 添加玩家
        room.players[finalUsername] = {
            username: finalUsername,
            socketId: socket.id,
            team: null,
            role: null,
            ready: false,
            joinedAt: Date.now()
        };
        
        socket.join(roomId);
        socket.roomId = roomId;
        socket.username = finalUsername;
        
        // 通知房间内所有人
        io.to(roomId).emit('roomUpdate', room);
        
        socket.emit('joinSuccess', { username: finalUsername, roomId });
        
        console.log(`${finalUsername} 加入房间 ${roomId}`);
    });
    
    // 加入队伍
    socket.on('joinTeam', ({ team }) => {
        const roomId = socket.roomId;
        const username = socket.username;
        
        if (!roomId || !rooms[roomId]) return;
        
        const room = rooms[roomId];
        const player = room.players[username];
        
        if (!player) return;
        
        // 检查观战席是否已满
        if (team === 'spectator' && room.spectators.length >= 10) {
            socket.emit('error', { message: '观战席已满（最多10人）！' });
            return;
        }
        
        // 从旧队伍移除
        if (player.team) {
            if (player.team === 'spectator') {
                const index = room.spectators.indexOf(username);
                if (index > -1) room.spectators.splice(index, 1);
            } else {
                const oldTeam = player.team === 'red' ? room.redTeam : room.blueTeam;
                const index = oldTeam.indexOf(username);
                if (index > -1) oldTeam.splice(index, 1);
                
                // 重新分配队长
                if (player.role === 'captain' && oldTeam.length > 0) {
                    room.players[oldTeam[0]].role = 'captain';
                }
            }
        }
        
        // 加入新队伍
        player.team = team;
        player.ready = false;
        
        if (team === 'spectator') {
            room.spectators.push(username);
            player.role = 'spectator';
        } else {
            const newTeam = team === 'red' ? room.redTeam : room.blueTeam;
            newTeam.push(username);
            
            if (newTeam.length === 1) {
                player.role = 'captain';
            } else {
                player.role = 'member';
            }
        }
        
        io.to(roomId).emit('roomUpdate', room);
    });
    
    // 准备
    socket.on('toggleReady', () => {
        const roomId = socket.roomId;
        const username = socket.username;
        
        if (!roomId || !rooms[roomId]) return;
        
        const room = rooms[roomId];
        const player = room.players[username];
        
        if (!player || !player.team || player.team === 'spectator') return;
        
        player.ready = !player.ready;
        
        io.to(roomId).emit('roomUpdate', room);
    });
    
    // 开始游戏
    socket.on('startGame', () => {
        const roomId = socket.roomId;
        
        if (!roomId || !rooms[roomId]) return;
        
        const room = rooms[roomId];
        
        room.gameStarted = true;
        
        // 生成游戏数据（所有玩家共享）
        if (!room.gameData) {
            const words = generateWords();
            const colors = generateColors();
            const redCount = colors.filter(c => c === 'red').length;
            const majorTeam = redCount === 9 ? 'red' : 'blue';
            
            room.gameData = {
                words: words,
                colors: colors,
                majorTeam: majorTeam,
                revealed: Array(25).fill(false),
                currentTurn: majorTeam,
                currentHint: null,
                hintHistory: [],
                guessesLeft: 0,
                redScore: 0,
                blueScore: 0,
                winner: null,
                timestamp: Date.now()
            };
        }
        
        // 先发送 gameStarted 事件（包含游戏数据）
        io.to(roomId).emit('gameStarted', room);
        
        // 立即广播游戏数据给所有客户端
        io.to(roomId).emit('gameDataUpdate', room.gameData);
    });
    
    // 重新加入游戏（用于页面刷新或重新进入游戏页面）
    socket.on('rejoinGame', ({ username, roomId }) => {
        if (!roomId || !rooms[roomId]) {
            socket.emit('error', { message: '房间不存在' });
            return;
        }
        
        const room = rooms[roomId];
        
        // 更新玩家的 socket ID 并清除断开连接标记
        if (room.players[username]) {
            room.players[username].socketId = socket.id;
            room.players[username].disconnected = false;
            delete room.players[username].disconnectTime;
        }
        
        socket.join(roomId);
        socket.roomId = roomId;
        socket.username = username;
        
        console.log(`${username} 重新加入游戏房间 ${roomId}`);
        
        // 发送当前游戏数据
        if (room.gameData) {
            socket.emit('gameDataUpdate', room.gameData);
        }
        
        // 发送房间更新
        socket.emit('roomUpdate', room);
    });
    
    // 游戏数据更新
    socket.on('updateGameData', (gameData) => {
        const roomId = socket.roomId;
        
        if (!roomId || !rooms[roomId]) return;
        
        rooms[roomId].gameData = gameData;
        
        console.log(`房间 ${roomId} 游戏数据更新，广播给所有玩家`);
        console.log('更新的数据:', {
            timestamp: gameData.timestamp,
            currentHint: gameData.currentHint,
            guessesLeft: gameData.guessesLeft,
            wordsCount: gameData.words?.length,
            colorsCount: gameData.colors?.length
        });
        
        // 广播给房间内所有人（包括发送者）
        io.to(roomId).emit('gameDataUpdate', gameData);
    });
    
    // 重新开始游戏
    socket.on('restartGame', () => {
        const roomId = socket.roomId;
        
        if (!roomId || !rooms[roomId]) return;
        
        const room = rooms[roomId];
        
        console.log(`房间 ${roomId} 重新开始游戏`);
        
        // 生成新的游戏数据
        const words = generateWords();
        const colors = generateColors();
        const redCount = colors.filter(c => c === 'red').length;
        const majorTeam = redCount === 9 ? 'red' : 'blue';
        
        room.gameData = {
            words: words,
            colors: colors,
            majorTeam: majorTeam,
            revealed: Array(25).fill(false),
            currentTurn: majorTeam,
            currentHint: null,
            hintHistory: [],
            guessesLeft: 0,
            redScore: 0,
            blueScore: 0,
            winner: null,
            timestamp: Date.now()
        };
        
        console.log('新游戏数据:', {
            timestamp: room.gameData.timestamp,
            majorTeam: room.gameData.majorTeam,
            wordsCount: room.gameData.words.length,
            colorsCount: room.gameData.colors.length,
            firstWord: room.gameData.words[0],
            redCount: room.gameData.colors.filter(c => c === 'red').length,
            blueCount: room.gameData.colors.filter(c => c === 'blue').length
        });
        
        console.log(`广播新游戏数据给房间 ${roomId} 的所有玩家`);
        
        // 广播新的游戏数据给所有玩家
        io.to(roomId).emit('gameDataUpdate', room.gameData);
    });
    
    // 发送消息
    socket.on('sendMessage', ({ message, isGameChat }) => {
        const roomId = socket.roomId;
        const username = socket.username;
        
        if (!roomId || !rooms[roomId]) return;
        
        const room = rooms[roomId];
        const msg = {
            sender: username,
            message: message,
            timestamp: Date.now()
        };
        
        if (isGameChat) {
            room.gameMessages.push(msg);
        } else {
            room.messages.push(msg);
        }
        
        io.to(roomId).emit('newMessage', { message: msg, isGameChat });
    });
    
    // 断开连接
    socket.on('disconnect', () => {
        console.log('用户断开连接:', socket.id);
        
        const roomId = socket.roomId;
        const username = socket.username;
        
        if (roomId && rooms[roomId] && username) {
            const room = rooms[roomId];
            const player = room.players[username];
            
            if (player) {
                // 标记为断开连接，但不立即删除（给30秒时间重新连接）
                player.disconnected = true;
                player.disconnectTime = Date.now();
                
                console.log(`${username} 断开连接，等待重新连接...`);
                
                // 30秒后如果还没重新连接，才删除
                setTimeout(() => {
                    if (rooms[roomId] && room.players[username] && room.players[username].disconnected) {
                        console.log(`${username} 超时未重新连接，从房间移除`);
                        
                        // 从队伍中移除
                        if (player.team === 'spectator') {
                            const index = room.spectators.indexOf(username);
                            if (index > -1) room.spectators.splice(index, 1);
                        } else if (player.team) {
                            const team = player.team === 'red' ? room.redTeam : room.blueTeam;
                            const index = team.indexOf(username);
                            if (index > -1) team.splice(index, 1);
                            
                            // 重新分配队长
                            if (player.role === 'captain' && team.length > 0) {
                                room.players[team[0]].role = 'captain';
                            }
                        }
                        
                        delete room.players[username];
                        
                        // 如果房间空了，删除房间
                        if (Object.keys(room.players).length === 0) {
                            delete rooms[roomId];
                            console.log(`删除空房间: ${roomId}`);
                        } else {
                            io.to(roomId).emit('roomUpdate', room);
                        }
                    }
                }, 30000); // 30秒超时
            }
        }
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});
