// C-Wallet 弹出界面脚本
class CWalletPopup {
    constructor() {
        this.currentPage = 'welcomePage';
        this.wallet = null;
        this.provider = null;
        this.currentNetwork = 'ethereum';
        this.assets = [];
        this.activities = [];
        
        this.init();
    }

    async init() {
        // 先设置基础UI和事件监听器，提升响应速度
        this.setupEventListeners();
        this.setupNetworkSelector();
        this.updateUI();
        
        // 异步加载钱包状态，避免阻塞UI
        this.loadWalletState().catch(error => {
            console.error('加载钱包状态失败:', error);
            this.showPage('welcomePage');
        });
    }

    // 加载钱包状态
    async loadWalletState() {
        try {
            const result = await chrome.storage.local.get(['wallet', 'isUnlocked', 'currentNetwork']);
            
            if (result.wallet && result.isUnlocked) {
                this.wallet = result.wallet;
                this.currentNetwork = result.currentNetwork || 'ethereum';
                this.showPage('walletPage');
                
                // 异步加载钱包数据，不阻塞页面显示
                this.loadWalletData().catch(error => {
                    console.error('加载钱包数据失败:', error);
                });
            } else {
                this.showPage('welcomePage');
            }
        } catch (error) {
            console.error('加载钱包状态失败:', error);
            this.showPage('welcomePage');
        }
    }

    // 设置事件监听器
    setupEventListeners() {
        // 欢迎页面按钮
        document.getElementById('createWalletBtn')?.addEventListener('click', () => this.createWallet());
        document.getElementById('importWalletBtn')?.addEventListener('click', () => this.importWallet());

        // 导航按钮
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const page = e.currentTarget.dataset.page;
                this.showPage(page);
            });
        });

        // 返回按钮
        document.querySelectorAll('.back-btn').forEach(btn => {
            btn.addEventListener('click', () => this.showPage('walletPage'));
        });

        // 操作按钮
        document.getElementById('sendBtn')?.addEventListener('click', () => this.showPage('sendPage'));
        document.getElementById('receiveBtn')?.addEventListener('click', () => this.showPage('receivePage'));
        document.getElementById('swapBtn')?.addEventListener('click', () => this.showSwapModal());

        // 复制地址按钮
        document.getElementById('copyAddressBtn')?.addEventListener('click', () => this.copyAddress());
        document.getElementById('copyReceiveBtn')?.addEventListener('click', () => this.copyAddress());

        // 发送表单
        document.getElementById('maxBtn')?.addEventListener('click', () => this.setMaxAmount());
        document.getElementById('confirmSendBtn')?.addEventListener('click', () => this.confirmSend());

        // Gas选项
        document.querySelectorAll('.gas-option').forEach(option => {
            option.addEventListener('click', (e) => this.selectGasOption(e.currentTarget));
        });

        // 设置页面
        document.getElementById('showSeedBtn')?.addEventListener('click', () => this.showSeedPhrase());
        document.getElementById('exportPrivateKeyBtn')?.addEventListener('click', () => this.exportPrivateKey());
        document.getElementById('changePasswordBtn')?.addEventListener('click', () => this.changePassword());
        document.getElementById('lockWalletBtn')?.addEventListener('click', () => this.lockWallet());

        // 模态框
        document.getElementById('modalClose')?.addEventListener('click', () => this.closeModal());
        document.getElementById('modal')?.addEventListener('click', (e) => {
            if (e.target.id === 'modal') this.closeModal();
        });

        // 网络选择器
        document.getElementById('networkSelect')?.addEventListener('change', (e) => {
            this.switchNetwork(e.target.value);
        });

        // 添加代币按钮
        document.getElementById('addTokenBtn')?.addEventListener('click', () => this.showAddTokenModal());
    }

    // 设置网络选择器
    setupNetworkSelector() {
        const networkSelect = document.getElementById('networkSelect');
        if (networkSelect) {
            networkSelect.value = this.currentNetwork;
        }
    }

    // 显示页面
    showPage(pageId) {
        // 隐藏所有页面
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active', 'prev');
        });

        // 显示目标页面
        const targetPage = document.getElementById(pageId);
        if (targetPage) {
            targetPage.classList.add('active');
        }

        // 更新导航状态
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.page === pageId) {
                item.classList.add('active');
            }
        });

        // 显示/隐藏底部导航
        const bottomNav = document.getElementById('bottomNav');
        const showNav = ['walletPage', 'settingsPage'].includes(pageId);
        if (bottomNav) {
            bottomNav.style.display = showNav ? 'flex' : 'none';
        }

        this.currentPage = pageId;

        // 页面特定的初始化
        if (pageId === 'receivePage') {
            this.generateQRCode();
        } else if (pageId === 'sendPage') {
            this.initSendPage();
        }
    }

    // 创建钱包
    async createWallet() {
        try {
            this.showLoading('创建钱包中...');
            
            // 显示创建钱包模态框
            this.showModal('创建钱包', `
                <div class="create-wallet-form">
                    <div class="form-group">
                        <label>设置密码</label>
                        <input type="password" id="walletPassword" placeholder="输入密码" class="form-input">
                    </div>
                    <div class="form-group">
                        <label>确认密码</label>
                        <input type="password" id="confirmPassword" placeholder="确认密码" class="form-input">
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="agreeTerms">
                            我已阅读并同意服务条款
                        </label>
                    </div>
                    <button id="createWalletConfirm" class="btn btn-primary btn-full">创建钱包</button>
                </div>
            `);

            document.getElementById('createWalletConfirm').addEventListener('click', async () => {
                const password = document.getElementById('walletPassword').value;
                const confirmPassword = document.getElementById('confirmPassword').value;
                const agreeTerms = document.getElementById('agreeTerms').checked;

                if (!password || password.length < 8) {
                    this.showNotification('密码至少需要8位字符', 'error');
                    return;
                }

                if (password !== confirmPassword) {
                    this.showNotification('两次输入的密码不一致', 'error');
                    return;
                }

                if (!agreeTerms) {
                    this.showNotification('请同意服务条款', 'error');
                    return;
                }

                await this.generateWallet(password);
            });

        } catch (error) {
            console.error('创建钱包失败:', error);
            this.showNotification('创建钱包失败', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // 生成钱包
    async generateWallet(password) {
        try {
            // 向后台脚本发送创建钱包请求
            const response = await chrome.runtime.sendMessage({
                action: 'createWallet',
                password: password
            });

            if (response.success) {
                this.wallet = response.wallet;
                this.closeModal();
                
                // 显示助记词
                this.showSeedPhraseModal(response.mnemonic);
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            console.error('生成钱包失败:', error);
            this.showNotification('生成钱包失败', 'error');
        }
    }

    // 显示助记词模态框
    showSeedPhraseModal(mnemonic) {
        const words = mnemonic.split(' ');
        const wordsHtml = words.map((word, index) => 
            `<div class="seed-word"><span class="word-number">${index + 1}</span><span class="word-text">${word}</span></div>`
        ).join('');

        this.showModal('备份助记词', `
            <div class="seed-phrase-modal">
                <div class="warning-box">
                    <i class="icon-warning"></i>
                    <p>请安全保存您的助记词，这是恢复钱包的唯一方式</p>
                </div>
                <div class="seed-words">
                    ${wordsHtml}
                </div>
                <div class="seed-actions">
                    <button id="copySeedBtn" class="btn btn-secondary">复制助记词</button>
                    <button id="confirmSeedBtn" class="btn btn-primary">我已安全保存</button>
                </div>
            </div>
        `);

        document.getElementById('copySeedBtn').addEventListener('click', () => {
            navigator.clipboard.writeText(mnemonic);
            this.showNotification('助记词已复制', 'success');
        });

        document.getElementById('confirmSeedBtn').addEventListener('click', () => {
            this.closeModal();
            this.showPage('walletPage');
            this.loadWalletData();
        });
    }

    // 导入钱包
    async importWallet() {
        this.showModal('导入钱包', `
            <div class="import-wallet-form">
                <div class="form-group">
                    <label>助记词</label>
                    <textarea id="importMnemonic" placeholder="输入12个助记词，用空格分隔" rows="3" class="form-textarea"></textarea>
                </div>
                <div class="form-group">
                    <label>设置密码</label>
                    <input type="password" id="importPassword" placeholder="输入密码" class="form-input">
                </div>
                <div class="form-group">
                    <label>确认密码</label>
                    <input type="password" id="importConfirmPassword" placeholder="确认密码" class="form-input">
                </div>
                <button id="importWalletConfirm" class="btn btn-primary btn-full">导入钱包</button>
            </div>
        `);

        document.getElementById('importWalletConfirm').addEventListener('click', async () => {
            const mnemonic = document.getElementById('importMnemonic').value.trim();
            const password = document.getElementById('importPassword').value;
            const confirmPassword = document.getElementById('importConfirmPassword').value;

            if (!mnemonic || mnemonic.split(' ').length !== 12) {
                this.showNotification('请输入正确的12个助记词', 'error');
                return;
            }

            if (!password || password.length < 8) {
                this.showNotification('密码至少需要8位字符', 'error');
                return;
            }

            if (password !== confirmPassword) {
                this.showNotification('两次输入的密码不一致', 'error');
                return;
            }

            try {
                this.showLoading('导入钱包中...');
                
                const response = await chrome.runtime.sendMessage({
                    action: 'importWallet',
                    mnemonic: mnemonic,
                    password: password
                });

                if (response.success) {
                    this.wallet = response.wallet;
                    this.closeModal();
                    this.showPage('walletPage');
                    await this.loadWalletData();
                    this.showNotification('钱包导入成功', 'success');
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('导入钱包失败:', error);
                this.showNotification('导入钱包失败', 'error');
            } finally {
                this.hideLoading();
            }
        });
    }

    // 加载钱包数据
    async loadWalletData() {
        if (!this.wallet) return;

        try {
            // 更新地址显示
            const addressElements = document.querySelectorAll('#accountAddress, #receiveAddress');
            addressElements.forEach(el => {
                if (el) el.textContent = this.formatAddress(this.wallet.address);
            });

            // 显示加载状态
            this.showLoading('加载钱包数据中...');

            // 并行加载数据以提升性能
            const loadPromises = [
                this.loadBalance(),
                this.loadAssets(),
                this.loadActivities()
            ];
            
            // 使用Promise.allSettled避免单个请求失败影响整体加载
            await Promise.allSettled(loadPromises);
            
            // 隐藏加载状态
            this.hideLoading();

        } catch (error) {
            console.error('加载钱包数据失败:', error);
            this.hideLoading();
        }
    }

    // 加载余额
    async loadBalance() {
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'getBalance',
                address: this.wallet.address,
                network: this.currentNetwork
            });

            if (response.success) {
                const balance = parseFloat(response.balance).toFixed(4);
                const balanceUSD = (parseFloat(response.balance) * (response.price || 0)).toFixed(2);
                
                document.getElementById('mainBalance').textContent = balance;
                document.getElementById('balanceUSD').textContent = `$${balanceUSD} USD`;
                
                // 更新货币符号
                const currencyMap = {
                    'ethereum': 'ETH',
                    'goerli': 'ETH',
                    'polygon': 'MATIC',
                    'bsc': 'BNB'
                };
                document.getElementById('balanceCurrency').textContent = currencyMap[this.currentNetwork] || 'ETH';
            }
        } catch (error) {
            console.error('加载余额失败:', error);
        }
    }

    // 加载资产
    async loadAssets() {
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'getAssets',
                address: this.wallet.address,
                network: this.currentNetwork
            });

            if (response.success) {
                this.assets = response.assets;
                this.renderAssets();
            }
        } catch (error) {
            console.error('加载资产失败:', error);
        }
    }

    // 渲染资产列表
    renderAssets() {
        const assetsList = document.getElementById('assetsList');
        if (!assetsList) return;

        if (this.assets.length === 0) {
            assetsList.innerHTML = '<div class="empty-state">暂无资产</div>';
            return;
        }

        assetsList.innerHTML = this.assets.map(asset => `
            <div class="asset-item" data-symbol="${asset.symbol}">
                <div class="asset-icon">
                    <img src="${asset.icon || 'icons/default-token.png'}" alt="${asset.symbol}">
                </div>
                <div class="asset-info">
                    <div class="asset-name">${asset.name}</div>
                    <div class="asset-symbol">${asset.symbol}</div>
                </div>
                <div class="asset-balance">
                    <div class="asset-amount">${asset.balance}</div>
                    <div class="asset-value">$${asset.value || '0.00'}</div>
                </div>
            </div>
        `).join('');
    }

    // 加载活动记录
    async loadActivities() {
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'getActivities',
                address: this.wallet.address,
                network: this.currentNetwork
            });

            if (response.success) {
                this.activities = response.activities;
                this.renderActivities();
            }
        } catch (error) {
            console.error('加载活动记录失败:', error);
        }
    }

    // 渲染活动记录
    renderActivities() {
        const activityList = document.getElementById('activityList');
        if (!activityList) return;

        if (this.activities.length === 0) {
            activityList.innerHTML = '<div class="empty-state">暂无活动记录</div>';
            return;
        }

        activityList.innerHTML = this.activities.slice(0, 5).map(activity => `
            <div class="activity-item">
                <div class="activity-icon">
                    <i class="icon-${activity.type}"></i>
                </div>
                <div class="activity-info">
                    <div class="activity-title">${activity.title}</div>
                    <div class="activity-time">${this.formatTime(activity.timestamp)}</div>
                </div>
                <div class="activity-amount ${activity.type}">
                    ${activity.type === 'send' ? '-' : '+'}${activity.amount} ${activity.symbol}
                </div>
            </div>
        `).join('');
    }

    // 切换网络
    async switchNetwork(network) {
        try {
            this.showLoading('切换网络中...');
            
            const response = await chrome.runtime.sendMessage({
                action: 'switchNetwork',
                network: network
            });

            if (response.success) {
                this.currentNetwork = network;
                await this.loadWalletData();
                this.showNotification('网络切换成功', 'success');
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            console.error('切换网络失败:', error);
            this.showNotification('切换网络失败', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // 复制地址
    async copyAddress() {
        if (!this.wallet) return;
        
        try {
            await navigator.clipboard.writeText(this.wallet.address);
            this.showNotification('地址已复制', 'success');
        } catch (error) {
            console.error('复制失败:', error);
            this.showNotification('复制失败', 'error');
        }
    }

    // 生成二维码
    generateQRCode() {
        if (!this.wallet) return;
        
        const qrContainer = document.getElementById('qrCode');
        if (!qrContainer) return;

        // 清空容器
        qrContainer.innerHTML = '';
        
        // 创建二维码
        try {
            const qr = qrcode(0, 'M');
            qr.addData(this.wallet.address);
            qr.make();
            qrContainer.innerHTML = qr.createImgTag(4);
        } catch (error) {
            console.error('生成二维码失败:', error);
            qrContainer.innerHTML = '<div class="qr-error">二维码生成失败</div>';
        }
    }

    // 初始化发送页面
    initSendPage() {
        // 更新资产选择器
        const sendAsset = document.getElementById('sendAsset');
        if (sendAsset && this.assets.length > 0) {
            sendAsset.innerHTML = this.assets.map(asset => 
                `<option value="${asset.symbol}">${asset.symbol} (${asset.balance})</option>`
            ).join('');
        }

        // 重置表单
        document.getElementById('sendAmount').value = '';
        document.getElementById('sendToAddress').value = '';
        document.getElementById('sendAmountUSD').textContent = '$0.00 USD';
    }

    // 设置最大金额
    setMaxAmount() {
        const sendAsset = document.getElementById('sendAsset');
        const sendAmount = document.getElementById('sendAmount');
        
        if (!sendAsset || !sendAmount) return;
        
        const selectedSymbol = sendAsset.value;
        const asset = this.assets.find(a => a.symbol === selectedSymbol);
        
        if (asset) {
            sendAmount.value = asset.balance;
            this.updateSendAmountUSD();
        }
    }

    // 更新发送金额USD显示
    updateSendAmountUSD() {
        const sendAsset = document.getElementById('sendAsset');
        const sendAmount = document.getElementById('sendAmount');
        const sendAmountUSD = document.getElementById('sendAmountUSD');
        
        if (!sendAsset || !sendAmount || !sendAmountUSD) return;
        
        const amount = parseFloat(sendAmount.value) || 0;
        const selectedSymbol = sendAsset.value;
        const asset = this.assets.find(a => a.symbol === selectedSymbol);
        
        if (asset && asset.price) {
            const usdValue = (amount * asset.price).toFixed(2);
            sendAmountUSD.textContent = `$${usdValue} USD`;
        } else {
            sendAmountUSD.textContent = '$0.00 USD';
        }
    }

    // 选择Gas选项
    selectGasOption(option) {
        document.querySelectorAll('.gas-option').forEach(opt => opt.classList.remove('active'));
        option.classList.add('active');
    }

    // 确认发送
    async confirmSend() {
        const sendAsset = document.getElementById('sendAsset').value;
        const sendAmount = document.getElementById('sendAmount').value;
        const sendToAddress = document.getElementById('sendToAddress').value;
        
        if (!sendAmount || !sendToAddress) {
            this.showNotification('请填写完整信息', 'error');
            return;
        }

        if (!this.isValidAddress(sendToAddress)) {
            this.showNotification('接收地址格式不正确', 'error');
            return;
        }

        try {
            this.showLoading('发送交易中...');
            
            const response = await chrome.runtime.sendMessage({
                action: 'sendTransaction',
                from: this.wallet.address,
                to: sendToAddress,
                amount: sendAmount,
                asset: sendAsset,
                network: this.currentNetwork
            });

            if (response.success) {
                this.showNotification('交易发送成功', 'success');
                this.showPage('walletPage');
                await this.loadWalletData();
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            console.error('发送交易失败:', error);
            this.showNotification('发送交易失败', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // 显示助记词
    async showSeedPhrase() {
        // 首先验证密码
        this.showModal('验证密码', `
            <div class="password-verify-form">
                <p>请输入密码以查看助记词</p>
                <div class="form-group">
                    <input type="password" id="verifyPassword" placeholder="输入密码" class="form-input">
                </div>
                <button id="verifyPasswordBtn" class="btn btn-primary btn-full">确认</button>
            </div>
        `);

        document.getElementById('verifyPasswordBtn').addEventListener('click', async () => {
            const password = document.getElementById('verifyPassword').value;
            
            try {
                const response = await chrome.runtime.sendMessage({
                    action: 'getSeedPhrase',
                    password: password
                });

                if (response.success) {
                    this.closeModal();
                    this.showSeedPhraseModal(response.mnemonic);
                } else {
                    this.showNotification('密码错误', 'error');
                }
            } catch (error) {
                this.showNotification('验证失败', 'error');
            }
        });
    }

    // 导出私钥
    async exportPrivateKey() {
        this.showModal('验证密码', `
            <div class="password-verify-form">
                <p>请输入密码以导出私钥</p>
                <div class="form-group">
                    <input type="password" id="verifyPasswordPK" placeholder="输入密码" class="form-input">
                </div>
                <button id="verifyPasswordPKBtn" class="btn btn-primary btn-full">确认</button>
            </div>
        `);

        document.getElementById('verifyPasswordPKBtn').addEventListener('click', async () => {
            const password = document.getElementById('verifyPasswordPK').value;
            
            try {
                const response = await chrome.runtime.sendMessage({
                    action: 'getPrivateKey',
                    password: password
                });

                if (response.success) {
                    this.showModal('私钥', `
                        <div class="private-key-modal">
                            <div class="warning-box">
                                <i class="icon-warning"></i>
                                <p>请妥善保管您的私钥，不要泄露给任何人</p>
                            </div>
                            <div class="private-key-display">
                                <textarea readonly class="private-key-text">${response.privateKey}</textarea>
                            </div>
                            <button id="copyPrivateKeyBtn" class="btn btn-secondary btn-full">复制私钥</button>
                        </div>
                    `);

                    document.getElementById('copyPrivateKeyBtn').addEventListener('click', () => {
                        navigator.clipboard.writeText(response.privateKey);
                        this.showNotification('私钥已复制', 'success');
                    });
                } else {
                    this.showNotification('密码错误', 'error');
                }
            } catch (error) {
                this.showNotification('导出失败', 'error');
            }
        });
    }

    // 更改密码
    changePassword() {
        this.showModal('更改密码', `
            <div class="change-password-form">
                <div class="form-group">
                    <label>当前密码</label>
                    <input type="password" id="currentPassword" placeholder="输入当前密码" class="form-input">
                </div>
                <div class="form-group">
                    <label>新密码</label>
                    <input type="password" id="newPassword" placeholder="输入新密码" class="form-input">
                </div>
                <div class="form-group">
                    <label>确认新密码</label>
                    <input type="password" id="confirmNewPassword" placeholder="确认新密码" class="form-input">
                </div>
                <button id="changePasswordBtn" class="btn btn-primary btn-full">更改密码</button>
            </div>
        `);

        document.getElementById('changePasswordBtn').addEventListener('click', async () => {
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmNewPassword = document.getElementById('confirmNewPassword').value;

            if (!currentPassword || !newPassword) {
                this.showNotification('请填写完整信息', 'error');
                return;
            }

            if (newPassword.length < 8) {
                this.showNotification('新密码至少需要8位字符', 'error');
                return;
            }

            if (newPassword !== confirmNewPassword) {
                this.showNotification('两次输入的新密码不一致', 'error');
                return;
            }

            try {
                const response = await chrome.runtime.sendMessage({
                    action: 'changePassword',
                    currentPassword: currentPassword,
                    newPassword: newPassword
                });

                if (response.success) {
                    this.closeModal();
                    this.showNotification('密码更改成功', 'success');
                } else {
                    this.showNotification('当前密码错误', 'error');
                }
            } catch (error) {
                this.showNotification('更改密码失败', 'error');
            }
        });
    }

    // 锁定钱包
    async lockWallet() {
        try {
            await chrome.runtime.sendMessage({ action: 'lockWallet' });
            this.wallet = null;
            this.showPage('welcomePage');
            this.showNotification('钱包已锁定', 'success');
        } catch (error) {
            console.error('锁定钱包失败:', error);
        }
    }

    // 显示添加代币模态框
    showAddTokenModal() {
        this.showModal('添加代币', `
            <div class="add-token-form">
                <div class="form-group">
                    <label>代币合约地址</label>
                    <input type="text" id="tokenAddress" placeholder="输入代币合约地址" class="form-input">
                </div>
                <div class="form-group">
                    <label>代币符号</label>
                    <input type="text" id="tokenSymbol" placeholder="例如: USDT" class="form-input">
                </div>
                <div class="form-group">
                    <label>小数位数</label>
                    <input type="number" id="tokenDecimals" placeholder="例如: 18" class="form-input">
                </div>
                <button id="addTokenBtn" class="btn btn-primary btn-full">添加代币</button>
            </div>
        `);

        document.getElementById('addTokenBtn').addEventListener('click', async () => {
            const address = document.getElementById('tokenAddress').value;
            const symbol = document.getElementById('tokenSymbol').value;
            const decimals = document.getElementById('tokenDecimals').value;

            if (!address || !symbol || !decimals) {
                this.showNotification('请填写完整信息', 'error');
                return;
            }

            try {
                const response = await chrome.runtime.sendMessage({
                    action: 'addToken',
                    address: address,
                    symbol: symbol,
                    decimals: parseInt(decimals),
                    network: this.currentNetwork
                });

                if (response.success) {
                    this.closeModal();
                    await this.loadAssets();
                    this.showNotification('代币添加成功', 'success');
                } else {
                    this.showNotification('添加代币失败', 'error');
                }
            } catch (error) {
                this.showNotification('添加代币失败', 'error');
            }
        });
    }

    // 显示交换模态框
    showSwapModal() {
        this.showNotification('交换功能即将推出', 'warning');
    }

    // 工具函数
    formatAddress(address) {
        if (!address) return '';
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return '刚刚';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
        return `${Math.floor(diff / 86400000)}天前`;
    }

    isValidAddress(address) {
        return /^0x[a-fA-F0-9]{40}$/.test(address);
    }

    // UI辅助函数
    showModal(title, content) {
        const modal = document.getElementById('modal');
        const modalTitle = document.getElementById('modalTitle');
        const modalBody = document.getElementById('modalBody');
        
        if (modal && modalTitle && modalBody) {
            modalTitle.textContent = title;
            modalBody.innerHTML = content;
            modal.classList.add('active');
        }
    }

    closeModal() {
        const modal = document.getElementById('modal');
        if (modal) {
            modal.classList.remove('active');
        }
    }

    showLoading(message = '加载中...') {
        const loading = document.getElementById('loading');
        if (loading) {
            loading.querySelector('p').textContent = message;
            loading.classList.add('active');
        }
    }

    hideLoading() {
        const loading = document.getElementById('loading');
        if (loading) {
            loading.classList.remove('active');
        }
    }

    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        if (!notification) return;

        const iconMap = {
            success: '✓',
            error: '✗',
            warning: '⚠',
            info: 'ℹ'
        };

        notification.className = `notification ${type}`;
        notification.querySelector('.notification-icon').textContent = iconMap[type] || iconMap.info;
        notification.querySelector('.notification-text').textContent = message;
        notification.classList.add('show');

        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }

    // 更新UI
    updateUI() {
        // 根据钱包状态更新UI
        if (this.wallet) {
            this.loadWalletData();
        }
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new CWalletPopup();
});

// 监听来自后台脚本的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'walletLocked') {
        window.location.reload();
    }
});