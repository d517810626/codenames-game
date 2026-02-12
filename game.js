// 游戏状态管理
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
        this.updateInterval = null;
        
        // 监听 storage 事件以实现跨标签页同步
        window.addEventListener('storage', (e) => {
            if (e.key === 'gameRooms') {
                renderGame();
            }
        });
        
        // 使用自定义事件在同一标签页内同步
        window.addEventListener('roomUpdate', () => {
            renderGame();
        });
    }
    
    triggerUpdate() {
        // 触发自定义事件以在同一标签页内更新
        window.dispatchEvent(new Event('roomUpdate'));
    }

    getGameData() {
        const rooms = JSON.parse(localStorage.getItem('gameRooms') || '{}');
        const room = rooms[this.roomId];
        
        if (!room) return null;
        
        if (!room.gameData) {
            // 初始化游戏数据
            room.gameData = {
                words: generateWords(),
                colors: generateColors(),
                majorTeam: null,
                revealed: Array(25).fill(false),
                currentTurn: null,
                currentHint: null,
                hintHistory: [],
                guessesLeft: 0,
                redScore: 0,
                blueScore: 0,
                winner: null
            };
            
            // 设置先手队伍
            const redCount = room.gameData.colors.filter(c => c === 'red').length;
            room.gameData.majorTeam = redCount === 9 ? 'red' : 'blue';
            room.gameData.currentTurn = room.gameData.majorTeam;
            
            localStorage.setItem('gameRooms', JSON.stringify(rooms));
            this.triggerUpdate();
        }
        
        return room.gameData;
    }

    saveGameData(gameData) {
        const rooms = JSON.parse(localStorage.getItem('gameRooms') || '{}');
        if (rooms[this.roomId]) {
            rooms[this.roomId].gameData = gameData;
            localStorage.setItem('gameRooms', JSON.stringify(rooms));
            this.triggerUpdate();
        }
    }

    submitHint(word, count) {
        const gameData = this.getGameData();
        if (!gameData || gameData.currentTurn !== this.team || this.role !== 'captain') {
            return { error: '不是你的回合或你不是队长' };
        }
        
        // 检查提示词是否与词语牌重复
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
        
        // 检查是否还有猜词次数
        if (gameData.guessesLeft <= 0) {
            return false;
        }
        
        gameData.revealed[index] = true;
        const color = gameData.colors[index];
        
        // 更新分数
        if (color === 'red') gameData.redScore++;
        if (color === 'blue') gameData.blueScore++;
        
        // 先减少猜词次数
        gameData.guessesLeft--;
        
        // 检查胜利条件
        if (color === 'black') {
            // 翻到黑色，当前队伍失败，对方获胜
            gameData.winner = this.team === 'red' ? 'blue' : 'red';
            gameData.currentTurn = null; // 游戏结束，清除当前回合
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
        
        // 判断是否继续猜词
        if (color === this.team) {
            // 翻到己方颜色
            if (gameData.guessesLeft <= 0) {
                // 次数用完，结束回合
                this.endTurn();
            }
            // 否则可以继续猜
        } else {
            // 翻到非己方颜色（黄色或对方颜色），立即结束回合
            // 红队翻到蓝色或黄色 → 结束回合
            // 蓝队翻到红色或黄色 → 结束回合
            this.endTurn();
        }
        
        this.saveGameData(gameData);
        return true;
    }

    endTurn() {
        const gameData = this.getGameData();
        if (!gameData || gameData.winner) return; // 游戏结束后不再切换回合
        
        // 切换到对方队伍
        gameData.currentTurn = gameData.currentTurn === 'red' ? 'blue' : 'red';
        // 清除当前提示词，等待新队长提交提示
        gameData.currentHint = null;
        // 重置猜词次数
        gameData.guessesLeft = 0;
        
        this.saveGameData(gameData);
    }

    restartGame() {
        const rooms = JSON.parse(localStorage.getItem('gameRooms') || '{}');
        const room = rooms[this.roomId];
        
        if (!room) return;
        
        // 生成新的词语和颜色（使用时间戳作为种子确保同步）
        const timestamp = Date.now();
        
        // 重置游戏数据
        room.gameData = {
            words: generateWords(),
            colors: generateColors(),
            majorTeam: null,
            revealed: Array(25).fill(false),
            currentTurn: null,
            currentHint: null,
            hintHistory: [],
            guessesLeft: 0,
            redScore: 0,
            blueScore: 0,
            winner: null,
            timestamp: timestamp // 添加时间戳标记
        };
        
        // 设置先手队伍
        const redCount = room.gameData.colors.filter(c => c === 'red').length;
        room.gameData.majorTeam = redCount === 9 ? 'red' : 'blue';
        room.gameData.currentTurn = room.gameData.majorTeam;
        
        localStorage.setItem('gameRooms', JSON.stringify(rooms));
        this.triggerUpdate();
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
        const rooms = JSON.parse(localStorage.getItem('gameRooms') || '{}');
        const room = rooms[this.roomId];
        
        if (!room.gameMessages) room.gameMessages = [];
        
        room.gameMessages.push({
            sender: this.username,
            message: message,
            timestamp: Date.now()
        });
        
        localStorage.setItem('gameRooms', JSON.stringify(rooms));
        this.triggerUpdate();
    }

    getMessages() {
        const rooms = JSON.parse(localStorage.getItem('gameRooms') || '{}');
        const room = rooms[this.roomId];
        return room?.gameMessages || [];
    }
}

// 词语库 - 1到3个字的随机词语
const wordBank = [
    // 自然类
    '天', '地', '人', '山', '水', '火', '风', '云', '雨', '雪',
    '日', '月', '星', '光', '影', '树', '花', '草', '石', '土',
    '冰', '霜', '雾', '露', '泉', '湖', '海', '江', '河', '溪',
    '岛', '岸', '滩', '波', '浪', '潮', '雷', '电', '虹', '霞',
    
    // 动物类
    '鸟', '鱼', '猫', '狗', '马', '牛', '羊', '猪', '鸡', '鸭',
    '虎', '狮', '豹', '熊', '狼', '狐', '鹿', '象', '猴', '兔',
    '龙', '凤', '鹤', '鹰', '燕', '鸽', '鹅', '蛇', '龟', '蛙',
    '虫', '蝶', '蜂', '蚁', '蜘蛛', '蜻蜓', '萤火虫', '螃蟹', '海豚', '鲸鱼',
    
    // 时间类
    '春天', '夏天', '秋天', '冬天', '早晨', '中午', '下午', '傍晚', '夜晚', '深夜',
    '昨天', '今天', '明天', '过去', '现在', '未来', '瞬间', '永远', '时光', '岁月',
    
    // 天体类
    '太阳', '月亮', '星星', '行星', '彗星', '流星', '银河', '宇宙', '天空', '云朵',
    
    // 地理类
    '高山', '森林', '草原', '沙漠', '平原', '盆地', '峡谷', '瀑布', '洞穴', '火山',
    '城市', '乡村', '街道', '广场', '桥梁', '隧道', '港口', '机场', '车站', '码头',
    
    // 建筑类
    '学校', '医院', '公园', '商店', '餐厅', '酒店', '银行', '邮局', '图书馆', '博物馆',
    '房子', '楼房', '别墅', '宫殿', '寺庙', '教堂', '塔楼', '城堡', '长城', '金字塔',
    
    // 娱乐类
    '电影', '音乐', '书籍', '画画', '跳舞', '唱歌', '表演', '游戏', '玩具', '魔术',
    '戏剧', '相声', '杂技', '马戏', '演唱会', '音乐会', '展览', '派对', '庆典', '节日',
    
    // 运动类
    '足球', '篮球', '排球', '网球', '乒乓球', '羽毛球', '棒球', '高尔夫', '游泳', '跑步',
    '骑车', '爬山', '钓鱼', '下棋', '滑雪', '滑冰', '跳绳', '武术', '瑜伽', '健身',
    
    // 水果类
    '苹果', '香蕉', '橙子', '葡萄', '西瓜', '草莓', '樱桃', '桃子', '梨子', '柠檬',
    '芒果', '菠萝', '荔枝', '龙眼', '柚子', '石榴', '猕猴桃', '火龙果', '榴莲', '椰子',
    
    // 蔬菜类
    '白菜', '萝卜', '土豆', '番茄', '黄瓜', '茄子', '辣椒', '南瓜', '冬瓜', '丝瓜',
    '豆角', '玉米', '芹菜', '菠菜', '生菜', '蘑菇', '洋葱', '大蒜', '生姜', '莲藕',
    
    // 食物类
    '米饭', '面条', '饺子', '包子', '馒头', '面包', '蛋糕', '糖果', '饼干', '巧克力',
    '牛奶', '豆浆', '果汁', '茶水', '咖啡', '冰淇淋', '汉堡', '披萨', '寿司', '火锅',
    
    // 情感类
    '快乐', '幸福', '温暖', '友谊', '希望', '梦想', '勇气', '智慧', '爱心', '信任',
    '悲伤', '孤独', '思念', '感动', '激动', '紧张', '害怕', '惊讶', '好奇', '骄傲',
    
    // 品质类
    '美丽', '可爱', '聪明', '善良', '诚实', '勤奋', '坚强', '自由', '勇敢', '谦虚',
    '耐心', '细心', '热情', '冷静', '乐观', '积极', '认真', '负责', '公平', '正义',
    
    // 电器类
    '电脑', '手机', '电视', '冰箱', '空调', '洗衣机', '微波炉', '电风扇', '吸尘器', '电饭煲',
    '烤箱', '热水器', '加湿器', '净化器', '音响', '相机', '投影仪', '打印机', '路由器', '充电器',
    
    // 交通类
    '汽车', '飞机', '火车', '轮船', '自行车', '摩托车', '公交车', '地铁', '出租车', '卡车',
    '帆船', '游艇', '热气球', '直升机', '火箭', '潜水艇', '缆车', '电梯', '扶梯', '滑板',
    
    // 家具类
    '桌子', '椅子', '床铺', '沙发', '柜子', '书架', '衣柜', '梳妆台', '茶几', '餐桌',
    '窗帘', '地毯', '台灯', '吊灯', '镜子', '钟表', '花瓶', '相框', '靠垫', '被子',
    
    // 服饰类
    '衣服', '裤子', '裙子', '外套', '毛衣', '衬衫', '鞋子', '袜子', '帽子', '围巾',
    '手套', '眼镜', '手表', '项链', '耳环', '戒指', '手镯', '皮带', '领带', '背包',
    
    // 颜色类
    '红色', '蓝色', '黄色', '绿色', '黑色', '白色', '紫色', '粉色', '橙色', '灰色',
    '棕色', '金色', '银色', '青色', '深蓝', '浅绿', '深红', '淡黄', '米色', '墨绿',
    
    // 文具类
    '笔', '纸', '书', '本子', '橡皮', '尺子', '剪刀', '胶水', '铅笔', '钢笔',
    '毛笔', '颜料', '画笔', '画板', '书包', '文件夹', '订书机', '计算器', '地球仪', '放大镜',
    
    // 乐器类
    '钢琴', '吉他', '小提琴', '笛子', '古筝', '二胡', '琵琶', '鼓', '萨克斯', '口琴',
    
    // 职业类
    '医生', '老师', '警察', '消防员', '厨师', '司机', '画家', '作家', '歌手', '演员',
    '科学家', '工程师', '律师', '记者', '摄影师', '设计师', '程序员', '农民', '工人', '商人',
    
    // 植物类
    '松树', '柳树', '竹子', '梅花', '兰花', '菊花', '荷花', '牡丹', '玫瑰', '百合',
    '向日葵', '郁金香', '仙人掌', '芦荟', '薰衣草', '茉莉', '桂花', '樱花', '桃花', '杏花',
    
    // 天气类
    '晴天', '阴天', '多云', '下雨', '下雪', '刮风', '打雷', '冰雹', '台风', '龙卷风',
    
    // 抽象类
    '真理', '知识', '文化', '艺术', '科学', '历史', '传统', '创新', '和平', '战争',
    '法律', '道德', '宗教', '哲学', '经济', '政治', '社会', '教育', '医疗', '环境',
    
    // 恶趣味类
    '放屁', '打嗝', '抠鼻子', '挖耳朵', '秃头', '脚臭', '口臭', '狐臭', '打呼噜', '磨牙',
    '流口水', '掉头发', '长痘痘', '黑眼圈', '双下巴', '啤酒肚', '大象腿', '麒麟臂', '拖鞋', '内裤',
    '鼻屎', '耳屎', '眼屎', '脚气', '汗臭', '体味', '油头', '大饼脸', '塌鼻子', '厚嘴唇',
    '罗圈腿', '驼背', '斗鸡眼', '龅牙', '地包天', '络腮胡', '腋毛', '鼻毛', '胸毛', '腿毛',
    '打喷嚏', '流鼻涕', '咳痰', '剪指甲', '抠脚', '挠痒痒', '放屁虫', '臭袜子', '脏衣服', '烂牙',
    '掏耳朵', '擤鼻涕', '吐口水', '抓头皮', '咬指甲', '啃脚趾', '舔手指', '吸鼻子', '清嗓子', '打哈欠'
];

let currentWords = [];
let currentColors = [];
let majorTeam = '';

// 随机打乱数组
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
    // 随机决定红队还是蓝队多一个
    const redFirst = Math.random() < 0.5;
    
    const colors = [
        'black', // 1个黑色
        ...Array(7).fill('yellow'), // 7个黄色
        ...Array(redFirst ? 9 : 8).fill('red'), // 8或9个红色
        ...Array(redFirst ? 8 : 9).fill('blue') // 9或8个蓝色
    ];
    
    majorTeam = redFirst ? '红队' : '蓝队';
    return shuffle(colors);
}

// 渲染词语牌
function renderWordGrid() {
    const wordGrid = document.getElementById('wordGrid');
    wordGrid.innerHTML = '';
    
    currentWords.forEach((word, index) => {
        const card = document.createElement('div');
        card.className = 'word-card';
        card.textContent = word;
        card.dataset.index = index;
        card.dataset.word = word;
        card.dataset.revealed = 'false';
        
        // 添加点击事件
        card.addEventListener('click', () => toggleCard(card, index));
        
        wordGrid.appendChild(card);
    });
}

// 切换卡片状态
function toggleCard(card, index) {
    const isRevealed = card.dataset.revealed === 'true';
    
    if (isRevealed) {
        // 显示词语
        card.textContent = card.dataset.word;
        card.className = 'word-card';
        card.dataset.revealed = 'false';
    } else {
        // 显示颜色和词语
        const color = currentColors[index];
        card.textContent = card.dataset.word;
        card.className = `word-card color-${color} revealed`;
        card.dataset.revealed = 'true';
    }
}

// 渲染颜色牌
function renderColorGrid() {
    const colorGrid = document.getElementById('colorGrid');
    const teamInfo = document.getElementById('teamInfo');
    colorGrid.innerHTML = '';
    
    teamInfo.textContent = `(${majorTeam}先手 - 9张)`;
    
    currentColors.forEach((color, index) => {
        const card = document.createElement('div');
        card.className = `color-card color-${color}`;
        card.dataset.index = index;
        colorGrid.appendChild(card);
    });
}

// 开始新游戏
function startNewGame() {
    currentWords = generateWords();
    currentColors = generateColors();
    renderWordGrid();
    renderColorGrid();
}

// 页面加载时自动开始游戏
startNewGame();

// 初始化游戏
const gameState = new GameState();
let lastTimestamp = null;

function initGame() {
    const gameData = gameState.getGameData();
    if (!gameData) return;
    
    // 检查是否是新游戏（时间戳变化）
    if (lastTimestamp !== gameData.timestamp) {
        lastTimestamp = gameData.timestamp;
        currentWords = gameData.words;
        currentColors = gameData.colors;
        majorTeam = gameData.majorTeam;
    }
    
    // 显示玩家信息
    const roleText = gameState.role === 'captain' ? '队长' : 
                     gameState.role === 'member' ? '队员' : '观战';
    const teamText = gameState.team === 'red' ? '红队' : 
                     gameState.team === 'blue' ? '蓝队' : '观战';
    
    document.getElementById('playerInfo').textContent = 
        `${gameState.username} | ${teamText} | ${roleText}`;
    
    // 显示控制面板
    if (gameState.role === 'captain') {
        document.getElementById('captainControls').style.display = 'block';
    } else if (gameState.role === 'member') {
        document.getElementById('memberControls').style.display = 'block';
    }
    // 观战者不显示任何控制面板
    
    renderGame();
}

function renderGame() {
    const gameData = gameState.getGameData();
    if (!gameData) return;
    
    // 检查是否需要重新加载游戏数据
    if (lastTimestamp !== gameData.timestamp) {
        initGame();
        return;
    }
    
    // 渲染词语牌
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
        } else {
            card.textContent = word;
            
            // 只有当前回合的队员可以点击，且游戏未结束，且还有猜词次数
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
    
    // 渲染颜色牌（只有队长能看到）
    const colorGrid = document.getElementById('colorGrid');
    colorGrid.innerHTML = '';
    
    if (gameState.role === 'captain') {
        // 队长视角：显示真实颜色
        currentColors.forEach((color, index) => {
            const card = document.createElement('div');
            card.className = `color-card color-${color}`;
            if (gameData.revealed[index]) {
                card.style.opacity = '0.3';
            }
            colorGrid.appendChild(card);
        });
    } else {
        // 队员和观战者视角：看不到颜色牌
        for (let i = 0; i < 25; i++) {
            const card = document.createElement('div');
            card.className = 'color-card';
            card.style.backgroundColor = '#ccc';
            card.textContent = '?';
            if (gameData.revealed[i]) {
                card.style.opacity = '0.3';
            }
            colorGrid.appendChild(card);
        }
    }
    
    // 更新回合信息
    const turnInfo = document.getElementById('turnInfo');
    const restartBtn = document.getElementById('restartBtn');
    
    if (gameData.winner) {
        const winnerName = gameData.winner === 'red' ? '红队' : '蓝队';
        const loserName = gameData.winner === 'red' ? '蓝队' : '红队';
        
        // 检查是否是因为翻到黑色而失败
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
    
    // 更新队伍信息
    document.getElementById('teamInfo').textContent = 
        `(${majorTeam === 'red' ? '红队' : '蓝队'}先手 - 9张) 红:${gameData.redScore} 蓝:${gameData.blueScore}`;
    
    // 更新当前提示词显示（在颜色牌上方）
    const hintDisplay = document.getElementById('currentHintDisplay');
    if (gameData.currentHint) {
        hintDisplay.className = 'current-hint-display';
        hintDisplay.textContent = `${gameData.currentHint.word} - ${gameData.currentHint.count}个`;
    } else {
        hintDisplay.className = 'current-hint-display empty';
        hintDisplay.textContent = '等待队长提示...';
    }
    
    // 显示当前该谁操作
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
    
    // 更新当前提示
    if (gameState.role === 'member') {
        const currentHintSpan = document.getElementById('currentHint');
        if (gameData.currentHint && gameData.currentTurn === gameState.team) {
            currentHintSpan.textContent = `${gameData.currentHint.word} - ${gameData.currentHint.count}个 (剩余${gameData.guessesLeft}次)`;
        } else {
            currentHintSpan.textContent = '等待队长提示...';
        }
    }
    
    // 更新提示历史
    updateHintHistory(gameData.hintHistory);
    
    // 更新聊天
    updateChat();
    
    // 检查挑战
    if (gameData.pendingChallenge && gameData.pendingChallenge.team !== gameState.team && gameState.role === 'captain') {
        showChallengeModal(gameData);
    }
}

function handleCardClick(index) {
    const gameData = gameState.getGameData();
    const color = gameData.colors[index];
    
    // 翻牌
    const success = gameState.revealCard(index);
    
    if (success) {
        // 根据翻牌结果给出提示
        setTimeout(() => {
            const updatedGameData = gameState.getGameData();
            
            if (updatedGameData.winner) {
                // 游戏结束
                if (color === 'black') {
                    alert(`💀 翻到黑色！${gameState.team === 'red' ? '蓝队' : '红队'}获胜！`);
                } else {
                    alert(`🎉 ${updatedGameData.winner === 'red' ? '红队' : '蓝队'}获胜！`);
                }
            } else if (color !== gameState.team && color !== 'black') {
                // 翻到非己方颜色，回合已切换
                const colorName = color === 'red' ? '红色' : color === 'blue' ? '蓝色' : '黄色';
                const nextTeam = updatedGameData.currentTurn === 'red' ? '红队' : '蓝队';
                alert(`翻到${colorName}！回合结束，请点击结束猜词！`);
            } else if (color === gameState.team && updatedGameData.guessesLeft <= 0) {
                // 己方颜色但次数用完，回合已切换
                const nextTeam = updatedGameData.currentTurn === 'red' ? '红队' : '蓝队';
                alert(`翻到己方颜色，但猜词次数已用完！请点击结束猜词！`);
            }
            
            renderGame();
        }, 100);
    }
    
    renderGame();
}

// updateGame 函数不再需要，已被事件监听替代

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
    
    // 显示己方颜色的未翻开的牌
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

// 事件监听
document.getElementById('submitHintBtn')?.addEventListener('click', () => {
    const gameData = gameState.getGameData();
    
    // 检查游戏是否结束
    if (gameData.winner) {
        alert('游戏已结束，请点击重新开始按钮开始新游戏！');
        return;
    }
    
    // 检查是否轮到己方
    if (gameData.currentTurn !== gameState.team) {
        alert('现在不是你的队伍回合！');
        return;
    }
    
    // 检查是否已经有提示词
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
    
    // 检查游戏是否结束
    if (gameData.winner) {
        alert('游戏已结束！');
        return;
    }
    
    // 检查是否轮到己方且有提示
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

document.getElementById('sendChatBtn').addEventListener('click', () => {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (message) {
        gameState.sendMessage(message);
        input.value = '';
        updateChat();
    }
});

document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        document.getElementById('sendChatBtn').click();
    }
});

// 重启游戏按钮
document.getElementById('restartBtn').addEventListener('click', () => {
    if (confirm('确定要重新开始游戏吗？所有玩家都将看到新的游戏。')) {
        gameState.restartGame();
        // 页面会通过事件监听自动更新
    }
});

// 启动游戏
initGame();
