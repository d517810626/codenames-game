// 游戏状态管理 - Socket.io 版本
class GameState {
    constructor() {
        this.gameInfo = JSON.parse(sessionStorage.getItem('gameInfo') || '{}');
        if (!this.gameInfo.roomId) {
            window.location.href = 'index.html';
            return;
        }
        
        this.roomId = this.gameInfo.roomId;
        this.username = this.gameInfo.username;
        this.team = this.gameInfo.team;
        this.role = this.gameInfo.role;
        
        // 设置 Socket.io 事件监听
        socketClient.on('gameDataUpdate', (gameData) => {
            console.log('收到游戏数据更新:', gameData);
            console.log('当前提示词:', gameData.currentHint);
            console.log('剩余猜词次数:', gameData.guessesLeft);
            
            window.currentGameData = gameData;
            // 保存到 sessionStorage
            sessionStorage.setItem('gameData', JSON.stringify(gameData));
            
            // 更新时间戳和数据
            if (gameData.timestamp !== lastTimestamp) {
                console.log('时间戳变化，更新数据');
                lastTimestamp = gameData.timestamp;
                currentWords = gameData.words;
                currentColors = gameData.colors;
                majorTeam = gameData.majorTeam;
            }
            
            console.log('调用 renderGame');
            renderGame();
        });
        
        socketClient.on('newMessage', ({ message, isGameChat }) => {
            if (isGameChat) {
                updateChat();
            }
        });
        
        // 重新加入房间以接收游戏数据
        console.log('重新加入房间:', this.roomId);
        socketClient.socket.emit('rejoinGame', { 
            username: this.username, 
            roomId: this.roomId 
        });
    }

    getGameData() {
        // 从服务器获取游戏数据
        if (window.currentGameData) {
            return window.currentGameData;
        }
        
        // 尝试从 sessionStorage 获取服务器发送的游戏数据
        const savedGameData = sessionStorage.getItem('gameData');
        if (savedGameData) {
            window.currentGameData = JSON.parse(savedGameData);
            return window.currentGameData;
        }
        
        // 如果没有游戏数据，返回 null（等待服务器发送）
        return null;
    }

    initGameData() {
        // 不再在客户端生成游戏数据
        // 游戏数据应该由服务器生成并通过 gameStarted 事件发送
        console.warn('客户端不应该调用 initGameData，游戏数据应由服务器生成');
        return this.getGameData();
    }

    saveGameData(gameData) {
        window.currentGameData = gameData;
        socketClient.updateGameData(gameData);
    }

    submitHint(word, count) {
        const gameData = this.getGameData();
        if (!gameData || gameData.currentTurn !== this.team || this.role !== 'captain') {
            return { error: '不是你的回合或你不是队长' };
        }
        
        const violation = this.checkHintViolation(word, gameData.words);
        if (violation) {
            gameData.pendingChallenge = {
                word: word,
                team: this.team
            };
            this.saveGameData(gameData);
            return { violation: true, word: word };
        }
        
        gameData.currentHint = { word, count, team: this.team };
        gameData.guessesLeft = parseInt(count) + 1;
        gameData.hintHistory.push({
            word,
            count,
            team: this.team,
            timestamp: Date.now()
        });
        
        this.saveGameData(gameData);
        return { violation: false };
    }

    checkHintViolation(hint, words) {
        const hintChars = hint.split('');
        for (const word of words) {
            for (const char of hintChars) {
                if (word.includes(char)) {
                    return true;
                }
            }
        }
        return false;
    }

    revealCard(index) {
        const gameData = this.getGameData();
        if (!gameData || gameData.revealed[index] || gameData.winner) return false;
        
        if (gameData.guessesLeft <= 0) {
            return false;
        }
        
        gameData.revealed[index] = true;
        const color = gameData.colors[index];
        
        if (color === 'red') gameData.redScore++;
        if (color === 'blue') gameData.blueScore++;
        
        gameData.guessesLeft--;

        
        if (color === 'black') {
            gameData.winner = this.team === 'red' ? 'blue' : 'red';
            gameData.currentTurn = null;
            this.saveGameData(gameData);
            return true;
        }
        
        const redTotal = gameData.colors.filter(c => c === 'red').length;
        const blueTotal = gameData.colors.filter(c => c === 'blue').length;
        
        if (gameData.redScore === redTotal) {
            gameData.winner = 'red';
            gameData.currentTurn = null;
            this.saveGameData(gameData);
            return true;
        } else if (gameData.blueScore === blueTotal) {
            gameData.winner = 'blue';
            gameData.currentTurn = null;
            this.saveGameData(gameData);
            return true;
        }
        
        if (color === this.team) {
            if (gameData.guessesLeft <= 0) {
                this.endTurn();
            }
        } else {
            this.endTurn();
        }
        
        this.saveGameData(gameData);
        return true;
    }

    endTurn() {
        const gameData = this.getGameData();
        if (!gameData || gameData.winner) return;
        
        gameData.currentTurn = gameData.currentTurn === 'red' ? 'blue' : 'red';
        gameData.currentHint = null;
        gameData.guessesLeft = 0;
        
        this.saveGameData(gameData);
    }

    restartGame() {
        // 通知服务器重新开始游戏
        socketClient.socket.emit('restartGame');
    }


    handleChallenge(cardIndex) {
        const gameData = this.getGameData();
        if (!gameData || !gameData.pendingChallenge) return;
        
        gameData.revealed[cardIndex] = true;
        const color = gameData.colors[cardIndex];
        
        if (color === this.team) {
            if (color === 'red') gameData.redScore++;
            if (color === 'blue') gameData.blueScore++;
        }
        
        delete gameData.pendingChallenge;
        this.endTurn();
        this.saveGameData(gameData);
    }

    sendMessage(message) {
        socketClient.sendMessage(message, true);
    }

    getMessages() {
        return window.gameMessages || [];
    }
}

// 词库已移至 wordBank.js 文件，通过 <script> 标签引入

let currentWords = [];
let currentColors = [];
let majorTeam = '';

function shuffle(array) {
    const newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
}

// 颜色名称转十六进制
function getColorHex(colorName) {
    const colorMap = {
        'red': 'rgba(231, 76, 60, 0.85)',
        'blue': 'rgba(52, 152, 219, 0.85)',
        'yellow': 'rgba(241, 196, 15, 0.85)',
        'black': 'rgba(44, 62, 80, 0.85)'
    };
    return colorMap[colorName] || 'rgba(200, 200, 200, 0.85)';
}

// 记录最后点击的牌索引
let lastClickedCardIndex = null;

function generateWords() {
    const shuffled = shuffle(wordBank);
    return shuffled.slice(0, 25);
}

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


const gameState = new GameState();
let lastTimestamp = null;

function initGame() {
    const gameData = gameState.getGameData();
    if (!gameData) {
        console.log('等待服务器发送游戏数据...');
        // 显示加载提示
        const wordGrid = document.getElementById('wordGrid');
        if (wordGrid) {
            wordGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #666;">正在加载游戏数据...</div>';
        }
        // 1秒后重试
        setTimeout(initGame, 1000);
        return;
    }
    
    if (lastTimestamp !== gameData.timestamp) {
        lastTimestamp = gameData.timestamp;
        currentWords = gameData.words;
        currentColors = gameData.colors;
        majorTeam = gameData.majorTeam;
    }
    
    const roleText = gameState.role === 'captain' ? '队长' : 
                     gameState.role === 'member' ? '队员' : '观战';
    const teamText = gameState.team === 'red' ? '红队' : 
                     gameState.team === 'blue' ? '蓝队' : '观战';
    
    document.getElementById('playerInfo').textContent = 
        `${gameState.username} | ${teamText} | ${roleText}`;
    
    if (gameState.role === 'captain') {
        document.getElementById('captainControls').style.display = 'block';
    } else if (gameState.role === 'member') {
        document.getElementById('memberControls').style.display = 'block';
    }
    
    renderGame();
}

function renderGame() {
    console.log('renderGame 被调用');
    const gameData = gameState.getGameData();
    if (!gameData) {
        console.log('renderGame: 游戏数据未加载');
        return;
    }
    
    console.log('renderGame: gameData =', gameData);
    console.log('renderGame: currentHint =', gameData.currentHint);
    console.log('renderGame: guessesLeft =', gameData.guessesLeft);
    console.log('renderGame: currentTurn =', gameData.currentTurn);
    console.log('renderGame: 玩家角色 =', gameState.role);
    console.log('renderGame: 玩家队伍 =', gameState.team);
    
    // 总是从 gameData 获取最新的词语和颜色
    currentWords = gameData.words;
    currentColors = gameData.colors;
    majorTeam = gameData.majorTeam;
    lastTimestamp = gameData.timestamp;
    
    console.log('renderGame: 使用的词语牌:', currentWords);
    console.log('renderGame: 使用的颜色牌:', currentColors);
    
    const wordGrid = document.getElementById('wordGrid');
    wordGrid.innerHTML = '';
    
    currentWords.forEach((word, index) => {
        const card = document.createElement('div');
        card.className = 'word-card';
        card.dataset.index = index;
        card.dataset.word = word;
        
        if (gameData.revealed[index]) {
            const color = currentColors[index];
            card.textContent = word;
            card.className = `word-card color-${color} revealed`;
            
            // 如果是最后点击的牌，添加高亮效果
            if (index === lastClickedCardIndex) {
                card.style.boxShadow = '0 0 20px 5px rgba(255, 215, 0, 0.8)';
                card.style.transform = 'scale(1.05)';
                card.style.border = '4px solid gold';
            }
        } else {
            card.textContent = word;
            
            // 队长界面：在词语牌下显示85%透明度的颜色
            if (gameState.role === 'captain') {
                const color = currentColors[index];
                card.style.background = `linear-gradient(to bottom, #f0f0f0 0%, #f0f0f0 70%, ${getColorHex(color)} 70%, ${getColorHex(color)} 100%)`;
                card.style.backgroundBlend = 'multiply';
                // 或者使用更明显的底部边框
                card.style.borderBottom = `8px solid ${getColorHex(color)}`;
                card.style.opacity = '0.95';
            }
            
            if (gameState.role === 'member' && 
                gameData.currentTurn === gameState.team && 
                gameData.currentHint &&
                gameData.guessesLeft > 0 &&
                !gameData.winner) {
                card.addEventListener('click', () => handleCardClick(index));
            } else {
                card.classList.add('disabled');
            }
        }
        
        wordGrid.appendChild(card);
    });
    
    // 队长和队员都不显示颜色牌区域
    const colorGrid = document.getElementById('colorGrid');
    colorGrid.innerHTML = '';
    colorGrid.style.display = 'none';

    
    const turnInfo = document.getElementById('turnInfo');
    
    if (gameData.winner) {
        const winnerName = gameData.winner === 'red' ? '红队' : '蓝队';
        const loserName = gameData.winner === 'red' ? '蓝队' : '红队';
        
        const lastRevealed = gameData.revealed.lastIndexOf(true);
        if (lastRevealed >= 0 && gameData.colors[lastRevealed] === 'black') {
            turnInfo.textContent = `💀 ${loserName}翻到黑色！${winnerName}获胜！`;
        } else {
            turnInfo.textContent = `🎉 ${winnerName}获胜！`;
        }
        turnInfo.style.backgroundColor = gameData.winner === 'red' ? '#e74c3c' : '#3498db';
    } else {
        turnInfo.textContent = `当前回合: ${gameData.currentTurn === 'red' ? '红队' : '蓝队'}`;
        turnInfo.style.backgroundColor = gameData.currentTurn === 'red' ? 'rgba(231, 76, 60, 0.3)' : 'rgba(52, 152, 219, 0.3)';
    }
    
    document.getElementById('teamInfo').textContent = 
        `(${majorTeam === 'red' ? '红队' : '蓝队'}先手 - 9张) 红:${gameData.redScore} 蓝:${gameData.blueScore}`;
    
    const hintDisplay = document.getElementById('currentHintDisplay');
    if (gameData.currentHint) {
        hintDisplay.className = 'current-hint-display';
        hintDisplay.textContent = `${gameData.currentHint.word} - ${gameData.currentHint.count}个`;
    } else {
        hintDisplay.className = 'current-hint-display empty';
        hintDisplay.textContent = '等待队长提示...';
    }
    
    const operatorDiv = document.getElementById('currentOperator');
    if (gameData.winner) {
        operatorDiv.style.display = 'none';
    } else {
        operatorDiv.style.display = 'block';
        const currentTeamName = gameData.currentTurn === 'red' ? '红队' : '蓝队';
        
        if (!gameData.currentHint) {
            operatorDiv.textContent = `⏳ 等待 ${currentTeamName}队长 提交提示词`;
            operatorDiv.style.backgroundColor = '#fff3cd';
            operatorDiv.style.borderColor = '#ffc107';
            operatorDiv.style.color = '#856404';
        } else if (gameData.guessesLeft <= 0) {
            operatorDiv.textContent = `⏸️ ${currentTeamName} 猜词次数已用完，请结束回合`;
            operatorDiv.style.backgroundColor = '#f8d7da';
            operatorDiv.style.borderColor = '#f5c6cb';
            operatorDiv.style.color = '#721c24';
        } else {
            operatorDiv.textContent = `🎯 ${currentTeamName}队员 猜词中 (剩余${gameData.guessesLeft}次)`;
            operatorDiv.style.backgroundColor = gameData.currentTurn === 'red' ? '#ffe5e5' : '#e5f2ff';
            operatorDiv.style.borderColor = gameData.currentTurn === 'red' ? '#e74c3c' : '#3498db';
            operatorDiv.style.color = gameData.currentTurn === 'red' ? '#c0392b' : '#2980b9';
        }
    }
    
    if (gameState.role === 'member') {
        const currentHintSpan = document.getElementById('currentHint');
        if (gameData.currentHint && gameData.currentTurn === gameState.team) {
            currentHintSpan.textContent = `${gameData.currentHint.word} - ${gameData.currentHint.count}个 (剩余${gameData.guessesLeft}次)`;
        } else {
            currentHintSpan.textContent = '等待队长提示...';
        }
    }
    
    updateHintHistory(gameData.hintHistory);
    updateChat();
    
    if (gameData.pendingChallenge && gameData.pendingChallenge.team !== gameState.team && gameState.role === 'captain') {
        showChallengeModal(gameData);
    }
}

function handleCardClick(index) {
    const gameData = gameState.getGameData();
    const color = gameData.colors[index];
    
    // 记录最后点击的牌索引
    lastClickedCardIndex = index;
    
    const success = gameState.revealCard(index);
    
    if (success) {
        renderGame();
        
        setTimeout(() => {
            const updatedGameData = gameState.getGameData();
            
            if (updatedGameData.winner) {
                if (color === 'black') {
                    alert(`💀 翻到黑色！${gameState.team === 'red' ? '蓝队' : '红队'}获胜！`);
                } else {
                    alert(`🎉 ${updatedGameData.winner === 'red' ? '红队' : '蓝队'}获胜！`);
                }
            } else if (color !== gameState.team && color !== 'black') {
                const colorName = color === 'red' ? '红色' : color === 'blue' ? '蓝色' : '黄色';
                const nextTeam = updatedGameData.currentTurn === 'red' ? '红队' : '蓝队';
                alert(`翻到${colorName}！回合已自动切换到${nextTeam}队长。`);
            } else if (color === gameState.team && updatedGameData.guessesLeft <= 0) {
                const nextTeam = updatedGameData.currentTurn === 'red' ? '红队' : '蓝队';
                alert(`翻到己方颜色，但猜词次数已用完！回合已自动切换到${nextTeam}队长。`);
            }
        }, 100);
    }
}


function updateHintHistory(history) {
    const listDiv = document.getElementById('hintHistoryList');
    listDiv.innerHTML = '';
    
    history.slice().reverse().forEach(hint => {
        const div = document.createElement('div');
        div.className = `hint-item ${hint.team}`;
        div.innerHTML = `
            <span class="hint-team">${hint.team === 'red' ? '红队' : '蓝队'}:</span>
            <span class="hint-content">${hint.word} - ${hint.count}个</span>
        `;
        listDiv.appendChild(div);
    });
}

function updateChat() {
    const messages = gameState.getMessages();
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

function showChallengeModal(gameData) {
    const modal = document.getElementById('challengeModal');
    const violationWord = document.getElementById('violationWord');
    const cardsDiv = document.getElementById('challengeCards');
    
    violationWord.textContent = gameData.pendingChallenge.word;
    cardsDiv.innerHTML = '';
    
    currentColors.forEach((color, index) => {
        if (color === gameState.team && !gameData.revealed[index]) {
            const card = document.createElement('div');
            card.className = `challenge-card color-${color}`;
            card.textContent = currentWords[index];
            card.addEventListener('click', () => {
                gameState.handleChallenge(index);
                modal.style.display = 'none';
                renderGame();
            });
            cardsDiv.appendChild(card);
        }
    });
    
    modal.style.display = 'flex';
}

// 监听来自服务器的消息更新
socketClient.on('newMessage', ({ message, isGameChat }) => {
    if (isGameChat) {
        if (!window.gameMessages) window.gameMessages = [];
        window.gameMessages.push(message);
        updateChat();
    }
});

// 监听游戏数据更新
socketClient.on('gameDataUpdate', (gameData) => {
    window.currentGameData = gameData;
    renderGame();
});

// 事件监听
document.getElementById('submitHintBtn')?.addEventListener('click', () => {
    const gameData = gameState.getGameData();
    
    if (gameData.winner) {
        alert('游戏已结束，请点击重新开始按钮开始新游戏！');
        return;
    }
    
    if (gameData.currentTurn !== gameState.team) {
        alert('现在不是你的队伍回合！');
        return;
    }
    
    if (gameData.currentHint) {
        alert('已经提交过提示词了，等待队员猜词！');
        return;
    }
    
    const word = document.getElementById('hintWord').value.trim();
    const count = document.getElementById('hintCount').value;
    
    if (!word || !count) {
        alert('请输入提示词和数量');
        return;
    }
    
    const result = gameState.submitHint(word, count);
    
    if (result.error) {
        alert(result.error);
        return;
    }
    
    if (result.violation) {
        alert(`提示词"${result.word}"与词语牌中的字重复！对方队长可以选择翻开一张牌。`);
    }
    
    document.getElementById('hintWord').value = '';
    document.getElementById('hintCount').value = '1';
    renderGame();
});

document.getElementById('endTurnBtn')?.addEventListener('click', () => {
    const gameData = gameState.getGameData();
    
    if (gameData.winner) {
        alert('游戏已结束！');
        return;
    }
    
    if (gameData.currentTurn !== gameState.team) {
        alert('现在不是你的队伍回合！');
        return;
    }
    
    if (!gameData.currentHint) {
        alert('还没有提示词，无法结束回合！');
        return;
    }
    
    gameState.endTurn();
    renderGame();
});

document.getElementById('restartBtn').addEventListener('click', () => {
    if (confirm('确定要重新开始游戏吗？所有玩家都将看到新的游戏。')) {
        gameState.restartGame();
    }
});

document.getElementById('sendChatBtn').addEventListener('click', () => {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (message) {
        gameState.sendMessage(message);
        input.value = '';
    }
});

document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        document.getElementById('sendChatBtn').click();
    }
});

// 启动游戏
initGame();
