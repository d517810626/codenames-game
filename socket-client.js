// Socket.io 客户端连接
class SocketClient {
    constructor() {
        // 连接到服务器（开发环境使用 localhost，生产环境使用实际域名）
        const serverUrl = window.location.hostname === 'localhost' 
            ? 'http://localhost:3000' 
            : window.location.origin;
        
        this.socket = io(serverUrl);
        this.roomId = null;
        this.username = null;
        this.callbacks = {};
        
        this.setupListeners();
    }
    
    setupListeners() {
        this.socket.on('connect', () => {
            console.log('已连接到服务器');
        });
        
        this.socket.on('disconnect', () => {
            console.log('与服务器断开连接');
        });
        
        this.socket.on('joinSuccess', ({ username, roomId }) => {
            this.username = username;
            this.roomId = roomId;
            if (this.callbacks.joinSuccess) {
                this.callbacks.joinSuccess({ username, roomId });
            }
        });
        
        this.socket.on('roomUpdate', (room) => {
            if (this.callbacks.roomUpdate) {
                this.callbacks.roomUpdate(room);
            }
        });
        
        this.socket.on('gameStarted', (room) => {
            if (this.callbacks.gameStarted) {
                this.callbacks.gameStarted(room);
            }
        });
        
        this.socket.on('gameDataUpdate', (gameData) => {
            console.log('[SocketClient] 收到 gameDataUpdate 事件');
            console.log('[SocketClient] gameData:', gameData);
            if (this.callbacks.gameDataUpdate) {
                console.log('[SocketClient] 调用 gameDataUpdate 回调');
                this.callbacks.gameDataUpdate(gameData);
            } else {
                console.warn('[SocketClient] gameDataUpdate 回调未设置！');
            }
        });
        
        this.socket.on('newMessage', ({ message, isGameChat }) => {
            if (this.callbacks.newMessage) {
                this.callbacks.newMessage({ message, isGameChat });
            }
        });
        
        this.socket.on('error', ({ message }) => {
            alert(message);
        });
    }
    
    on(event, callback) {
        this.callbacks[event] = callback;
    }
    
    joinRoom(username, roomId) {
        this.socket.emit('joinRoom', { username, roomId });
    }
    
    joinTeam(team) {
        this.socket.emit('joinTeam', { team });
    }
    
    toggleReady() {
        this.socket.emit('toggleReady');
    }
    
    startGame() {
        this.socket.emit('startGame');
    }
    
    updateGameData(gameData) {
        this.socket.emit('updateGameData', gameData);
    }
    
    sendMessage(message, isGameChat = false) {
        this.socket.emit('sendMessage', { message, isGameChat });
    }
}

// 全局 socket 客户端实例
const socketClient = new SocketClient();
