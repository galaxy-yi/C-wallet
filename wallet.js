// 钱包应用主要JavaScript文件
class CWallet {
    constructor() {
        this.currentWallet = null;
        this.currentNetwork = 'ethereum';
        this.provider = null;
        this.networks = {
            ethereum: {
                name: '以太坊主网',
                rpc: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
                chainId: 1,
                symbol: 'ETH',
                explorer: 'https://etherscan.io'
            },
            polygon: {
                name: 'Polygon',
                rpc: 'https://polygon-rpc.com',
                chainId: 137,
                symbol: 'MATIC',
                explorer: 'https://polygonscan.com'
            },
            bsc: {
                name: 'BSC',
                rpc: 'https://bsc-dataseed.binance.org',
                chainId: 56,
                symbol: 'BNB',
                explorer: 'https://bscscan.com'
            }
        };
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkExistingWallet();
        this.initializeProvider();
    }

    // 初始化Web3提供者
    initializeProvider() {
        try {
            const network = this.networks[this.currentNetwork];
            this.provider = new ethers.providers.JsonRpcProvider(network.rpc);
        } catch (error) {
            console.error('初始化提供者失败:', error);
            this.showMessage('网络连接失败', 'error');
        }
    }

    // 设置事件监听器
    setupEventListeners() {
        // 欢迎页面按钮
        document.getElementById('createWalletBtn')?.addEventListener('click', () => {
            this.showPage('createWalletPage');
        });

        document.getElementById('importWalletBtn')?.addEventListener('click', () => {
            this.showPage('importWalletPage');
        });

        // 创建钱包步骤
        document.getElementById('nextStep1')?.addEventListener('click', () => {
            this.validatePasswordAndNext();
        });

        document.getElementById('nextStep2')?.addEventListener('click', () => {
            this.showStep(3);
        });

        document.getElementById('completeCreate')?.addEventListener('click', () => {
            this.completeWalletCreation();
        });

        // 复制助记词
        document.getElementById('copyMnemonic')?.addEventListener('click', () => {
            this.copyMnemonic();
        });

        // 导入钱包
        document.getElementById('importWalletSubmit')?.addEventListener('click', () => {
            this.importWallet();
        });

        // 导入方法切换
        document.querySelectorAll('.import-method').forEach(method => {
            method.addEventListener('click', () => {
                this.switchImportMethod(method.dataset.method);
            });
        });

        // 网络切换
        document.getElementById('networkSelect')?.addEventListener('change', (e) => {
            this.switchNetwork(e.target.value);
        });

        // Gas选项
        document.querySelectorAll('.gas-option').forEach(option => {
            option.addEventListener('click', () => {
                this.selectGasOption(option);
            });
        });

        // 发送交易
        document.getElementById('sendTransactionBtn')?.addEventListener('click', () => {
            this.sendTransaction();
        });

        // 金额输入监听
        document.getElementById('sendAmount')?.addEventListener('input', () => {
            this.updateAmountUSD();
        });
    }

    // 检查是否已有钱包
    checkExistingWallet() {
        const encryptedWallet = localStorage.getItem('cwallet_data');
        if (encryptedWallet) {
            this.showPasswordPrompt();
        } else {
            this.showPage('welcomePage');
        }
    }

    // 显示密码输入提示
    showPasswordPrompt() {
        const modalBody = `
            <div class="form-group">
                <label>请输入钱包密码</label>
                <input type="password" id="unlockPassword" placeholder="输入密码解锁钱包">
            </div>
            <button onclick="wallet.unlockWallet()" class="btn btn-primary">解锁钱包</button>
        `;
        this.showModal('解锁钱包', modalBody);
    }

    // 解锁钱包
    async unlockWallet() {
        const password = document.getElementById('unlockPassword').value;
        if (!password) {
            this.showMessage('请输入密码', 'error');
            return;
        }

        try {
            this.showLoading(true);
            const encryptedWallet = localStorage.getItem('cwallet_data');
            const wallet = await ethers.Wallet.fromEncryptedJson(encryptedWallet, password);
            this.currentWallet = wallet;
            this.closeModal();
            this.showPage('walletPage');
            this.loadWalletData();
        } catch (error) {
            this.showMessage('密码错误', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 生成助记词
    generateMnemonic() {
        return ethers.utils.entropyToMnemonic(ethers.utils.randomBytes(16));
    }

    // 验证密码并进入下一步
    validatePasswordAndNext() {
        const password = document.getElementById('walletPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!password || password.length < 8) {
            this.showMessage('密码至少需要8位字符', 'error');
            return;
        }

        if (password !== confirmPassword) {
            this.showMessage('两次输入的密码不一致', 'error');
            return;
        }

        this.walletPassword = password;
        this.showStep(2);
        this.displayMnemonic();
    }

    // 显示助记词
    displayMnemonic() {
        this.mnemonic = this.generateMnemonic();
        const words = this.mnemonic.split(' ');
        const mnemonicDisplay = document.getElementById('mnemonicDisplay');
        
        mnemonicDisplay.innerHTML = words.map((word, index) => 
            `<div class="mnemonic-word" data-index="${index + 1}">${word}</div>`
        ).join('');
    }

    // 复制助记词
    copyMnemonic() {
        navigator.clipboard.writeText(this.mnemonic).then(() => {
            this.showMessage('助记词已复制到剪贴板', 'success');
        }).catch(() => {
            this.showMessage('复制失败', 'error');
        });
    }

    // 显示步骤
    showStep(stepNumber) {
        // 更新步骤指示器
        document.querySelectorAll('.step').forEach((step, index) => {
            if (index + 1 <= stepNumber) {
                step.classList.add('active');
            } else {
                step.classList.remove('active');
            }
        });

        // 显示对应步骤内容
        document.querySelectorAll('.step-content').forEach((content, index) => {
            if (index + 1 === stepNumber) {
                content.classList.add('active');
            } else {
                content.classList.remove('active');
            }
        });

        // 如果是第3步，设置验证助记词
        if (stepNumber === 3) {
            this.setupMnemonicVerification();
        }
    }

    // 设置助记词验证
    setupMnemonicVerification() {
        const words = this.mnemonic.split(' ');
        const shuffledWords = [...words].sort(() => Math.random() - 0.5);
        const verifyContainer = document.getElementById('verifyMnemonic');
        const selectedContainer = document.getElementById('selectedWords');
        
        this.selectedWords = [];
        this.targetWords = words;

        verifyContainer.innerHTML = shuffledWords.map(word => 
            `<div class="verify-word" data-word="${word}">${word}</div>`
        ).join('');

        selectedContainer.innerHTML = '';

        // 添加点击事件
        document.querySelectorAll('.verify-word').forEach(wordEl => {
            wordEl.addEventListener('click', () => {
                this.selectVerifyWord(wordEl);
            });
        });
    }

    // 选择验证单词
    selectVerifyWord(wordEl) {
        if (wordEl.classList.contains('disabled')) return;

        const word = wordEl.dataset.word;
        this.selectedWords.push(word);
        wordEl.classList.add('disabled');

        const selectedContainer = document.getElementById('selectedWords');
        const selectedWordEl = document.createElement('div');
        selectedWordEl.className = 'selected-word';
        selectedWordEl.textContent = word;
        selectedWordEl.addEventListener('click', () => {
            this.removeSelectedWord(selectedWordEl, wordEl);
        });
        selectedContainer.appendChild(selectedWordEl);

        this.checkVerification();
    }

    // 移除选中的单词
    removeSelectedWord(selectedWordEl, originalWordEl) {
        const word = selectedWordEl.textContent;
        const index = this.selectedWords.indexOf(word);
        if (index > -1) {
            this.selectedWords.splice(index, 1);
        }
        selectedWordEl.remove();
        originalWordEl.classList.remove('disabled');
        this.checkVerification();
    }

    // 检查验证结果
    checkVerification() {
        const completeBtn = document.getElementById('completeCreate');
        const isCorrect = this.selectedWords.length === this.targetWords.length && 
                         this.selectedWords.every((word, index) => word === this.targetWords[index]);
        
        completeBtn.disabled = !isCorrect;
    }

    // 完成钱包创建
    async completeWalletCreation() {
        try {
            this.showLoading(true);
            
            // 从助记词创建钱包
            const wallet = ethers.Wallet.fromMnemonic(this.mnemonic);
            
            // 加密并保存钱包
            const encryptedWallet = await wallet.encrypt(this.walletPassword);
            localStorage.setItem('cwallet_data', encryptedWallet);
            
            this.currentWallet = wallet;
            this.showPage('walletPage');
            this.loadWalletData();
            this.showMessage('钱包创建成功！', 'success');
        } catch (error) {
            console.error('创建钱包失败:', error);
            this.showMessage('创建钱包失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 切换导入方法
    switchImportMethod(method) {
        document.querySelectorAll('.import-method').forEach(m => {
            m.classList.remove('active');
        });
        document.querySelectorAll('.import-content').forEach(c => {
            c.classList.remove('active');
        });

        document.querySelector(`[data-method="${method}"]`).classList.add('active');
        document.getElementById(`${method}Import`).classList.add('active');
    }

    // 导入钱包
    async importWallet() {
        const password = document.getElementById('importPassword').value;
        if (!password || password.length < 8) {
            this.showMessage('密码至少需要8位字符', 'error');
            return;
        }

        try {
            this.showLoading(true);
            let wallet;

            const activeMethod = document.querySelector('.import-method.active').dataset.method;
            
            if (activeMethod === 'mnemonic') {
                const mnemonic = document.getElementById('importMnemonic').value.trim();
                if (!mnemonic) {
                    this.showMessage('请输入助记词', 'error');
                    return;
                }
                
                const words = mnemonic.split(/\s+/);
                if (words.length !== 12 && words.length !== 24) {
                    this.showMessage('助记词应该是12或24个单词', 'error');
                    return;
                }
                
                wallet = ethers.Wallet.fromMnemonic(mnemonic);
            } else {
                const privateKey = document.getElementById('importPrivateKey').value.trim();
                if (!privateKey) {
                    this.showMessage('请输入私钥', 'error');
                    return;
                }
                
                wallet = new ethers.Wallet(privateKey);
            }

            // 加密并保存钱包
            const encryptedWallet = await wallet.encrypt(password);
            localStorage.setItem('cwallet_data', encryptedWallet);
            
            this.currentWallet = wallet;
            this.showPage('walletPage');
            this.loadWalletData();
            this.showMessage('钱包导入成功！', 'success');
        } catch (error) {
            console.error('导入钱包失败:', error);
            this.showMessage('导入钱包失败，请检查输入信息', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 加载钱包数据
    async loadWalletData() {
        if (!this.currentWallet) return;

        // 显示钱包地址
        const addressElements = document.querySelectorAll('#walletAddress, #receiveAddress');
        addressElements.forEach(el => {
            if (el) {
                el.textContent = this.formatAddress(this.currentWallet.address);
            }
        });

        // 生成二维码
        this.generateQRCode();

        // 加载余额
        this.refreshBalance();

        // 加载代币列表
        this.loadTokens();

        // 加载交易记录
        this.loadTransactions();
    }

    // 格式化地址显示
    formatAddress(address) {
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    // 生成二维码
    generateQRCode() {
        if (!this.currentWallet) return;
        
        const qrContainer = document.getElementById('qrcode');
        if (qrContainer) {
            qrContainer.innerHTML = '';
            QRCode.toCanvas(qrContainer, this.currentWallet.address, {
                width: 200,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            });
        }
    }

    // 刷新余额
    async refreshBalance() {
        if (!this.currentWallet || !this.provider) return;

        try {
            const balance = await this.provider.getBalance(this.currentWallet.address);
            const balanceEth = ethers.utils.formatEther(balance);
            
            const balanceElement = document.getElementById('mainBalance');
            if (balanceElement) {
                balanceElement.textContent = parseFloat(balanceEth).toFixed(4);
            }

            // 获取USD价格（模拟）
            const usdPrice = await this.getTokenPrice(this.networks[this.currentNetwork].symbol);
            const balanceUSD = (parseFloat(balanceEth) * usdPrice).toFixed(2);
            
            const balanceUSDElement = document.getElementById('balanceUSD');
            if (balanceUSDElement) {
                balanceUSDElement.textContent = `$${balanceUSD} USD`;
            }
        } catch (error) {
            console.error('获取余额失败:', error);
        }
    }

    // 获取代币价格（模拟）
    async getTokenPrice(symbol) {
        // 这里应该调用真实的价格API
        const prices = {
            'ETH': 2000,
            'MATIC': 0.8,
            'BNB': 300
        };
        return prices[symbol] || 0;
    }

    // 加载代币列表
    loadTokens() {
        const tokensList = document.getElementById('tokensList');
        if (!tokensList) return;

        // 模拟代币数据
        const tokens = [
            {
                name: 'USD Coin',
                symbol: 'USDC',
                balance: '1000.00',
                value: '$1000.00',
                icon: '💰'
            },
            {
                name: 'Chainlink',
                symbol: 'LINK',
                balance: '50.00',
                value: '$350.00',
                icon: '🔗'
            }
        ];

        tokensList.innerHTML = tokens.map(token => `
            <div class="token-item">
                <div class="token-icon">${token.icon}</div>
                <div class="token-info">
                    <div class="token-name">${token.name}</div>
                    <div class="token-symbol">${token.symbol}</div>
                </div>
                <div class="token-balance">
                    <div>${token.balance}</div>
                    <div class="token-value">${token.value}</div>
                </div>
            </div>
        `).join('');
    }

    // 加载交易记录
    loadTransactions() {
        const transactionsList = document.getElementById('transactionsList');
        if (!transactionsList) return;

        // 模拟交易数据
        const transactions = [
            {
                type: '发送',
                address: '0x1234...5678',
                amount: '-0.1 ETH',
                time: '2小时前',
                icon: '📤'
            },
            {
                type: '接收',
                address: '0x8765...4321',
                amount: '+0.5 ETH',
                time: '1天前',
                icon: '📥'
            }
        ];

        transactionsList.innerHTML = transactions.map(tx => `
            <div class="transaction-item">
                <div class="transaction-icon">${tx.icon}</div>
                <div class="transaction-info">
                    <div class="transaction-type">${tx.type}</div>
                    <div class="transaction-address">${tx.address}</div>
                </div>
                <div class="transaction-amount">
                    <div>${tx.amount}</div>
                    <div class="transaction-time">${tx.time}</div>
                </div>
            </div>
        `).join('');
    }

    // 切换网络
    switchNetwork(network) {
        this.currentNetwork = network;
        this.initializeProvider();
        if (this.currentWallet) {
            this.refreshBalance();
        }
    }

    // 选择Gas选项
    selectGasOption(option) {
        document.querySelectorAll('.gas-option').forEach(opt => {
            opt.classList.remove('active');
        });
        option.classList.add('active');
    }

    // 更新金额USD显示
    async updateAmountUSD() {
        const amount = document.getElementById('sendAmount').value;
        const token = document.getElementById('sendToken').value;
        
        if (amount && token) {
            const price = await this.getTokenPrice(token);
            const usdAmount = (parseFloat(amount) * price).toFixed(2);
            
            const usdElement = document.getElementById('sendAmountUSD');
            if (usdElement) {
                usdElement.textContent = `$${usdAmount} USD`;
            }
        }
    }

    // 发送交易
    async sendTransaction() {
        const toAddress = document.getElementById('sendToAddress').value;
        const amount = document.getElementById('sendAmount').value;
        
        if (!toAddress || !amount) {
            this.showMessage('请填写完整的交易信息', 'error');
            return;
        }

        if (!ethers.utils.isAddress(toAddress)) {
            this.showMessage('接收地址格式不正确', 'error');
            return;
        }

        try {
            this.showLoading(true);
            
            const wallet = this.currentWallet.connect(this.provider);
            const tx = {
                to: toAddress,
                value: ethers.utils.parseEther(amount)
            };

            const transaction = await wallet.sendTransaction(tx);
            
            this.showMessage(`交易已发送！交易哈希: ${transaction.hash}`, 'success');
            this.showPage('walletPage');
            
            // 等待交易确认
            await transaction.wait();
            this.showMessage('交易已确认！', 'success');
            this.refreshBalance();
        } catch (error) {
            console.error('发送交易失败:', error);
            this.showMessage('发送交易失败: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 复制地址
    copyAddress() {
        if (this.currentWallet) {
            navigator.clipboard.writeText(this.currentWallet.address).then(() => {
                this.showMessage('地址已复制', 'success');
            });
        }
    }

    // 复制接收地址
    copyReceiveAddress() {
        this.copyAddress();
    }

    // 显示助记词
    showMnemonic() {
        const modalBody = `
            <div class="form-group">
                <label>请输入密码以显示助记词</label>
                <input type="password" id="showMnemonicPassword" placeholder="输入钱包密码">
            </div>
            <button onclick="wallet.revealMnemonic()" class="btn btn-primary">显示助记词</button>
            <div id="revealedMnemonic" style="display: none; margin-top: 20px;">
                <div class="warning">
                    <i class="fas fa-exclamation-triangle"></i>
                    请妥善保管您的助记词，不要泄露给任何人
                </div>
                <div id="mnemonicWords" class="mnemonic-grid"></div>
            </div>
        `;
        this.showModal('显示助记词', modalBody);
    }

    // 显示助记词内容
    async revealMnemonic() {
        const password = document.getElementById('showMnemonicPassword').value;
        if (!password) {
            this.showMessage('请输入密码', 'error');
            return;
        }

        try {
            const encryptedWallet = localStorage.getItem('cwallet_data');
            const wallet = await ethers.Wallet.fromEncryptedJson(encryptedWallet, password);
            
            // 这里需要从钱包中获取助记词，但ethers.js加密后无法直接获取
            // 在实际应用中，可能需要单独存储加密的助记词
            this.showMessage('助记词显示功能需要额外实现', 'warning');
        } catch (error) {
            this.showMessage('密码错误', 'error');
        }
    }

    // 导出私钥
    exportPrivateKey() {
        const modalBody = `
            <div class="form-group">
                <label>请输入密码以导出私钥</label>
                <input type="password" id="exportPrivateKeyPassword" placeholder="输入钱包密码">
            </div>
            <button onclick="wallet.revealPrivateKey()" class="btn btn-primary">显示私钥</button>
            <div id="revealedPrivateKey" style="display: none; margin-top: 20px;">
                <div class="warning">
                    <i class="fas fa-exclamation-triangle"></i>
                    私钥是您钱包的完全控制权，请妥善保管
                </div>
                <div class="address-display">
                    <span id="privateKeyText"></span>
                    <button class="copy-btn" onclick="wallet.copyPrivateKey()">
                        <i class="fas fa-copy"></i>
                    </button>
                </div>
            </div>
        `;
        this.showModal('导出私钥', modalBody);
    }

    // 显示私钥
    async revealPrivateKey() {
        const password = document.getElementById('exportPrivateKeyPassword').value;
        if (!password) {
            this.showMessage('请输入密码', 'error');
            return;
        }

        try {
            const encryptedWallet = localStorage.getItem('cwallet_data');
            const wallet = await ethers.Wallet.fromEncryptedJson(encryptedWallet, password);
            
            document.getElementById('privateKeyText').textContent = wallet.privateKey;
            document.getElementById('revealedPrivateKey').style.display = 'block';
        } catch (error) {
            this.showMessage('密码错误', 'error');
        }
    }

    // 复制私钥
    copyPrivateKey() {
        const privateKey = document.getElementById('privateKeyText').textContent;
        navigator.clipboard.writeText(privateKey).then(() => {
            this.showMessage('私钥已复制', 'success');
        });
    }

    // 清除钱包数据
    clearWallet() {
        if (confirm('确定要清除钱包数据吗？此操作不可恢复！')) {
            localStorage.removeItem('cwallet_data');
            this.currentWallet = null;
            this.showPage('welcomePage');
            this.showMessage('钱包数据已清除', 'success');
        }
    }

    // 显示页面
    showPage(pageId) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active', 'prev');
        });
        
        const targetPage = document.getElementById(pageId);
        if (targetPage) {
            targetPage.classList.add('active');
        }
    }

    // 显示模态框
    showModal(title, body) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = body;
        document.getElementById('modal').classList.add('active');
    }

    // 关闭模态框
    closeModal() {
        document.getElementById('modal').classList.remove('active');
    }

    // 显示加载状态
    showLoading(show) {
        const loading = document.getElementById('loading');
        if (show) {
            loading.classList.add('active');
        } else {
            loading.classList.remove('active');
        }
    }

    // 显示消息
    showMessage(message, type = 'info') {
        // 创建消息元素
        const messageEl = document.createElement('div');
        messageEl.className = `message ${type}`;
        messageEl.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        
        // 添加到页面
        document.body.appendChild(messageEl);
        
        // 设置样式
        messageEl.style.position = 'fixed';
        messageEl.style.top = '20px';
        messageEl.style.left = '50%';
        messageEl.style.transform = 'translateX(-50%)';
        messageEl.style.zIndex = '9999';
        messageEl.style.maxWidth = '90%';
        
        // 3秒后自动移除
        setTimeout(() => {
            messageEl.remove();
        }, 3000);
    }
}

// 全局函数
function showPage(pageId) {
    wallet.showPage(pageId);
}

function copyAddress() {
    wallet.copyAddress();
}

function copyReceiveAddress() {
    wallet.copyReceiveAddress();
}

function refreshBalance() {
    wallet.refreshBalance();
}

function showMnemonic() {
    wallet.showMnemonic();
}

function exportPrivateKey() {
    wallet.exportPrivateKey();
}

function clearWallet() {
    wallet.clearWallet();
}

function closeModal() {
    wallet.closeModal();
}

// 初始化钱包应用
let wallet;
document.addEventListener('DOMContentLoaded', () => {
    wallet = new CWallet();
});

// 点击模态框外部关闭
document.addEventListener('click', (e) => {
    const modal = document.getElementById('modal');
    if (e.target === modal) {
        wallet.closeModal();
    }
});