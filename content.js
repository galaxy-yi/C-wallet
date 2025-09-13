// C-Wallet 内容脚本 - 注入到网页中与DApp交互
(function() {
    'use strict';

    // 防止重复注入
    if (window.cwalletInjected) {
        return;
    }
    window.cwalletInjected = true;

    class CWalletProvider {
        constructor() {
            this.isConnected = false;
            this.selectedAddress = null;
            this.chainId = null;
            this.networkVersion = null;
            this.accounts = [];
            this.eventListeners = new Map();
            
            this.init();
        }

        async init() {
            // 监听来自后台脚本的消息
            window.addEventListener('message', (event) => {
                if (event.source !== window || !event.data.type) return;
                
                if (event.data.type === 'CWALLET_RESPONSE') {
                    this.handleResponse(event.data);
                }
            });

            // 检查钱包状态
            await this.checkWalletStatus();
        }

        // 检查钱包状态
        async checkWalletStatus() {
            try {
                const response = await this.sendMessage({ action: 'getAccounts' });
                if (response.success && response.accounts.length > 0) {
                    this.accounts = response.accounts;
                    this.selectedAddress = response.accounts[0];
                    this.isConnected = true;
                    this.emit('accountsChanged', this.accounts);
                }
            } catch (error) {
                console.error('检查钱包状态失败:', error);
            }
        }

        // 发送消息到后台脚本
        async sendMessage(message) {
            return new Promise((resolve, reject) => {
                const messageId = Date.now() + Math.random();
                
                // 监听响应
                const responseHandler = (event) => {
                    if (event.data.type === 'CWALLET_RESPONSE' && event.data.messageId === messageId) {
                        window.removeEventListener('message', responseHandler);
                        if (event.data.error) {
                            reject(new Error(event.data.error));
                        } else {
                            resolve(event.data.result);
                        }
                    }
                };
                
                window.addEventListener('message', responseHandler);
                
                // 发送消息
                window.postMessage({
                    type: 'CWALLET_REQUEST',
                    messageId: messageId,
                    data: message
                }, '*');
                
                // 超时处理
                setTimeout(() => {
                    window.removeEventListener('message', responseHandler);
                    reject(new Error('请求超时'));
                }, 30000);
            });
        }

        // 处理响应
        handleResponse(data) {
            // 处理事件通知
            if (data.event) {
                this.emit(data.event, data.data);
            }
        }

        // 事件监听器
        on(event, listener) {
            if (!this.eventListeners.has(event)) {
                this.eventListeners.set(event, []);
            }
            this.eventListeners.get(event).push(listener);
        }

        removeListener(event, listener) {
            if (this.eventListeners.has(event)) {
                const listeners = this.eventListeners.get(event);
                const index = listeners.indexOf(listener);
                if (index > -1) {
                    listeners.splice(index, 1);
                }
            }
        }

        emit(event, data) {
            if (this.eventListeners.has(event)) {
                this.eventListeners.get(event).forEach(listener => {
                    try {
                        listener(data);
                    } catch (error) {
                        console.error('事件监听器执行失败:', error);
                    }
                });
            }
        }

        // Web3 Provider 方法
        async request(args) {
            const { method, params = [] } = args;
            
            switch (method) {
                case 'eth_requestAccounts':
                    return await this.requestAccounts();
                    
                case 'eth_accounts':
                    return this.accounts;
                    
                case 'eth_chainId':
                    return this.chainId;
                    
                case 'net_version':
                    return this.networkVersion;
                    
                case 'eth_getBalance':
                    return await this.getBalance(params[0], params[1]);
                    
                case 'eth_sendTransaction':
                    return await this.sendTransaction(params[0]);
                    
                case 'eth_signTransaction':
                    return await this.signTransaction(params[0]);
                    
                case 'personal_sign':
                    return await this.personalSign(params[0], params[1]);
                    
                case 'eth_sign':
                    return await this.ethSign(params[1], params[0]);
                    
                case 'eth_signTypedData':
                case 'eth_signTypedData_v3':
                case 'eth_signTypedData_v4':
                    return await this.signTypedData(params[1], params[0]);
                    
                case 'wallet_switchEthereumChain':
                    return await this.switchChain(params[0]);
                    
                case 'wallet_addEthereumChain':
                    return await this.addChain(params[0]);
                    
                case 'wallet_watchAsset':
                    return await this.watchAsset(params[0]);
                    
                default:
                    throw new Error(`不支持的方法: ${method}`);
            }
        }

        // 请求账户访问
        async requestAccounts() {
            try {
                const response = await this.sendMessage({
                    action: 'requestPermissions',
                    origin: window.location.origin
                });
                
                if (response.success) {
                    this.accounts = response.accounts;
                    this.selectedAddress = response.accounts[0];
                    this.isConnected = true;
                    this.emit('accountsChanged', this.accounts);
                    return this.accounts;
                } else {
                    throw new Error(response.error || '用户拒绝连接');
                }
            } catch (error) {
                console.error('请求账户失败:', error);
                throw error;
            }
        }

        // 获取余额
        async getBalance(address, blockTag = 'latest') {
            try {
                const response = await this.sendMessage({
                    action: 'getBalance',
                    address: address
                });
                
                if (response.success) {
                    // 转换为Wei
                    return '0x' + (parseFloat(response.balance) * Math.pow(10, 18)).toString(16);
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('获取余额失败:', error);
                throw error;
            }
        }

        // 发送交易
        async sendTransaction(transaction) {
            try {
                // 显示交易确认对话框
                const confirmed = await this.showTransactionConfirmation(transaction);
                if (!confirmed) {
                    throw new Error('用户取消交易');
                }
                
                const response = await this.sendMessage({
                    action: 'sendTransaction',
                    from: transaction.from,
                    to: transaction.to,
                    value: transaction.value,
                    data: transaction.data,
                    gas: transaction.gas,
                    gasPrice: transaction.gasPrice
                });
                
                if (response.success) {
                    return response.txHash;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('发送交易失败:', error);
                throw error;
            }
        }

        // 签名交易
        async signTransaction(transaction) {
            try {
                const response = await this.sendMessage({
                    action: 'signTransaction',
                    transaction: transaction
                });
                
                if (response.success) {
                    return response.signedTransaction;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('签名交易失败:', error);
                throw error;
            }
        }

        // 个人签名
        async personalSign(message, address) {
            try {
                // 显示签名确认对话框
                const confirmed = await this.showSignConfirmation(message, 'personal_sign');
                if (!confirmed) {
                    throw new Error('用户取消签名');
                }
                
                const response = await this.sendMessage({
                    action: 'signMessage',
                    message: message,
                    address: address
                });
                
                if (response.success) {
                    return response.signature;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('个人签名失败:', error);
                throw error;
            }
        }

        // ETH签名
        async ethSign(address, message) {
            return await this.personalSign(message, address);
        }

        // 类型化数据签名
        async signTypedData(address, typedData) {
            try {
                // 显示签名确认对话框
                const confirmed = await this.showSignConfirmation(typedData, 'typed_data');
                if (!confirmed) {
                    throw new Error('用户取消签名');
                }
                
                const response = await this.sendMessage({
                    action: 'signTypedData',
                    address: address,
                    typedData: typedData
                });
                
                if (response.success) {
                    return response.signature;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('类型化数据签名失败:', error);
                throw error;
            }
        }

        // 切换链
        async switchChain(chainParams) {
            try {
                const response = await this.sendMessage({
                    action: 'switchNetwork',
                    chainId: chainParams.chainId
                });
                
                if (response.success) {
                    this.chainId = chainParams.chainId;
                    this.emit('chainChanged', this.chainId);
                    return null;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('切换链失败:', error);
                throw error;
            }
        }

        // 添加链
        async addChain(chainParams) {
            try {
                const response = await this.sendMessage({
                    action: 'addNetwork',
                    chainParams: chainParams
                });
                
                if (response.success) {
                    return null;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('添加链失败:', error);
                throw error;
            }
        }

        // 监视资产
        async watchAsset(assetParams) {
            try {
                const response = await this.sendMessage({
                    action: 'addToken',
                    address: assetParams.options.address,
                    symbol: assetParams.options.symbol,
                    decimals: assetParams.options.decimals,
                    image: assetParams.options.image
                });
                
                if (response.success) {
                    return true;
                } else {
                    throw new Error(response.error);
                }
            } catch (error) {
                console.error('监视资产失败:', error);
                throw error;
            }
        }

        // 显示交易确认对话框
        async showTransactionConfirmation(transaction) {
            return new Promise((resolve) => {
                // 创建确认对话框
                const modal = this.createConfirmationModal('确认交易', `
                    <div class="transaction-details">
                        <div class="detail-row">
                            <span class="label">接收地址:</span>
                            <span class="value">${transaction.to}</span>
                        </div>
                        <div class="detail-row">
                            <span class="label">金额:</span>
                            <span class="value">${this.formatValue(transaction.value)} ETH</span>
                        </div>
                        <div class="detail-row">
                            <span class="label">Gas费用:</span>
                            <span class="value">${this.formatGasFee(transaction.gas, transaction.gasPrice)}</span>
                        </div>
                    </div>
                `, resolve);
                
                document.body.appendChild(modal);
            });
        }

        // 显示签名确认对话框
        async showSignConfirmation(data, type) {
            return new Promise((resolve) => {
                let content = '';
                
                if (type === 'personal_sign') {
                    content = `
                        <div class="sign-details">
                            <div class="detail-row">
                                <span class="label">消息:</span>
                                <div class="message-content">${this.escapeHtml(data)}</div>
                            </div>
                        </div>
                    `;
                } else if (type === 'typed_data') {
                    content = `
                        <div class="sign-details">
                            <div class="detail-row">
                                <span class="label">类型化数据:</span>
                                <pre class="typed-data-content">${JSON.stringify(data, null, 2)}</pre>
                            </div>
                        </div>
                    `;
                }
                
                const modal = this.createConfirmationModal('确认签名', content, resolve);
                document.body.appendChild(modal);
            });
        }

        // 创建确认对话框
        createConfirmationModal(title, content, callback) {
            const modal = document.createElement('div');
            modal.className = 'cwallet-modal';
            modal.innerHTML = `
                <div class="cwallet-modal-overlay">
                    <div class="cwallet-modal-content">
                        <div class="cwallet-modal-header">
                            <h3>${title}</h3>
                            <button class="cwallet-modal-close">×</button>
                        </div>
                        <div class="cwallet-modal-body">
                            ${content}
                        </div>
                        <div class="cwallet-modal-footer">
                            <button class="cwallet-btn cwallet-btn-cancel">取消</button>
                            <button class="cwallet-btn cwallet-btn-confirm">确认</button>
                        </div>
                    </div>
                </div>
            `;
            
            // 添加样式
            if (!document.getElementById('cwallet-modal-styles')) {
                const styles = document.createElement('style');
                styles.id = 'cwallet-modal-styles';
                styles.textContent = this.getModalStyles();
                document.head.appendChild(styles);
            }
            
            // 事件监听
            const closeModal = (confirmed) => {
                modal.remove();
                callback(confirmed);
            };
            
            modal.querySelector('.cwallet-modal-close').onclick = () => closeModal(false);
            modal.querySelector('.cwallet-btn-cancel').onclick = () => closeModal(false);
            modal.querySelector('.cwallet-btn-confirm').onclick = () => closeModal(true);
            modal.querySelector('.cwallet-modal-overlay').onclick = (e) => {
                if (e.target === e.currentTarget) closeModal(false);
            };
            
            return modal;
        }

        // 获取模态框样式
        getModalStyles() {
            return `
                .cwallet-modal {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    z-index: 999999;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                }
                
                .cwallet-modal-overlay {
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0, 0, 0, 0.5);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                
                .cwallet-modal-content {
                    background: white;
                    border-radius: 12px;
                    width: 90%;
                    max-width: 400px;
                    max-height: 80%;
                    overflow: hidden;
                    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
                }
                
                .cwallet-modal-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 20px;
                    border-bottom: 1px solid #e2e8f0;
                }
                
                .cwallet-modal-header h3 {
                    margin: 0;
                    font-size: 18px;
                    font-weight: 600;
                    color: #1a202c;
                }
                
                .cwallet-modal-close {
                    background: none;
                    border: none;
                    font-size: 24px;
                    cursor: pointer;
                    padding: 4px;
                    color: #718096;
                }
                
                .cwallet-modal-body {
                    padding: 20px;
                    max-height: 300px;
                    overflow-y: auto;
                }
                
                .cwallet-modal-footer {
                    display: flex;
                    gap: 12px;
                    padding: 20px;
                    border-top: 1px solid #e2e8f0;
                }
                
                .cwallet-btn {
                    flex: 1;
                    padding: 12px 24px;
                    border: none;
                    border-radius: 8px;
                    font-size: 16px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }
                
                .cwallet-btn-cancel {
                    background: #f7fafc;
                    color: #4a5568;
                    border: 1px solid #e2e8f0;
                }
                
                .cwallet-btn-cancel:hover {
                    background: #edf2f7;
                }
                
                .cwallet-btn-confirm {
                    background: linear-gradient(135deg, #F6851B 0%, #E2761B 100%);
                    color: white;
                }
                
                .cwallet-btn-confirm:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
                }
                
                .transaction-details,
                .sign-details {
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }
                
                .detail-row {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 12px;
                }
                
                .detail-row .label {
                    font-weight: 500;
                    color: #4a5568;
                    min-width: 80px;
                }
                
                .detail-row .value {
                    font-family: 'Courier New', monospace;
                    font-size: 14px;
                    color: #1a202c;
                    word-break: break-all;
                    text-align: right;
                }
                
                .message-content {
                    background: #f7fafc;
                    padding: 12px;
                    border-radius: 6px;
                    font-family: 'Courier New', monospace;
                    font-size: 14px;
                    word-break: break-all;
                    max-height: 150px;
                    overflow-y: auto;
                }
                
                .typed-data-content {
                    background: #f7fafc;
                    padding: 12px;
                    border-radius: 6px;
                    font-size: 12px;
                    max-height: 200px;
                    overflow-y: auto;
                    margin: 0;
                }
            `;
        }

        // 工具函数
        formatValue(value) {
            if (!value) return '0';
            const wei = parseInt(value, 16);
            return (wei / Math.pow(10, 18)).toFixed(6);
        }

        formatGasFee(gas, gasPrice) {
            if (!gas || !gasPrice) return '未知';
            const gasLimit = parseInt(gas, 16);
            const price = parseInt(gasPrice, 16);
            const fee = (gasLimit * price) / Math.pow(10, 18);
            return `${fee.toFixed(6)} ETH`;
        }

        escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }
    }

    // 创建提供者实例
    const cwalletProvider = new CWalletProvider();

    // 注入到window对象
    Object.defineProperty(window, 'ethereum', {
        value: cwalletProvider,
        writable: false,
        configurable: false
    });

    // 兼容性
    window.web3 = {
        currentProvider: cwalletProvider,
        eth: {
            defaultAccount: cwalletProvider.selectedAddress
        }
    };

    // 监听后台脚本消息
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.action === 'walletLocked') {
            cwalletProvider.accounts = [];
            cwalletProvider.selectedAddress = null;
            cwalletProvider.isConnected = false;
            cwalletProvider.emit('accountsChanged', []);
        }
    });

    // 转发消息到后台脚本
    window.addEventListener('message', async (event) => {
        if (event.source !== window || event.data.type !== 'CWALLET_REQUEST') {
            return;
        }
        
        try {
            const response = await chrome.runtime.sendMessage(event.data.data);
            window.postMessage({
                type: 'CWALLET_RESPONSE',
                messageId: event.data.messageId,
                result: response
            }, '*');
        } catch (error) {
            window.postMessage({
                type: 'CWALLET_RESPONSE',
                messageId: event.data.messageId,
                error: error.message
            }, '*');
        }
    });

    // 通知页面钱包已准备就绪
    window.dispatchEvent(new Event('ethereum#initialized'));
    
    console.log('C-Wallet 已注入到页面');
})();