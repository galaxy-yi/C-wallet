// C-Wallet 后台服务脚本
class CWalletBackground {
    constructor() {
        this.wallet = null;
        this.isUnlocked = false;
        this.currentNetwork = 'ethereum';
        this.networks = {
            ethereum: {
                name: '以太坊主网',
                rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
                chainId: 1,
                symbol: 'ETH',
                explorer: 'https://etherscan.io'
            },
            goerli: {
                name: 'Goerli测试网',
                rpcUrl: 'https://goerli.infura.io/v3/YOUR_INFURA_KEY',
                chainId: 5,
                symbol: 'ETH',
                explorer: 'https://goerli.etherscan.io'
            },
            polygon: {
                name: 'Polygon主网',
                rpcUrl: 'https://polygon-rpc.com',
                chainId: 137,
                symbol: 'MATIC',
                explorer: 'https://polygonscan.com'
            },
            bsc: {
                name: 'BSC主网',
                rpcUrl: 'https://bsc-dataseed1.binance.org',
                chainId: 56,
                symbol: 'BNB',
                explorer: 'https://bscscan.com'
            }
        };
        
        this.init();
    }

    async init() {
        // 监听扩展安装
        chrome.runtime.onInstalled.addListener(() => {
            console.log('C-Wallet 扩展已安装');
        });

        // 监听消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // 保持消息通道开放
        });

        // 监听标签页更新
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url) {
                this.injectContentScript(tabId, tab.url);
            }
        });

        // 加载保存的状态
        await this.loadState();
    }

    // 处理消息
    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'createWallet':
                    sendResponse(await this.createWallet(message.password));
                    break;
                case 'importWallet':
                    sendResponse(await this.importWallet(message.mnemonic, message.password));
                    break;
                case 'unlockWallet':
                    sendResponse(await this.unlockWallet(message.password));
                    break;
                case 'lockWallet':
                    sendResponse(await this.lockWallet());
                    break;
                case 'getBalance':
                    sendResponse(await this.getBalance(message.address, message.network));
                    break;
                case 'getAssets':
                    sendResponse(await this.getAssets(message.address, message.network));
                    break;
                case 'getActivities':
                    sendResponse(await this.getActivities(message.address, message.network));
                    break;
                case 'sendTransaction':
                    sendResponse(await this.sendTransaction(message));
                    break;
                case 'switchNetwork':
                    sendResponse(await this.switchNetwork(message.network));
                    break;
                case 'getSeedPhrase':
                    sendResponse(await this.getSeedPhrase(message.password));
                    break;
                case 'getPrivateKey':
                    sendResponse(await this.getPrivateKey(message.password));
                    break;
                case 'changePassword':
                    sendResponse(await this.changePassword(message.currentPassword, message.newPassword));
                    break;
                case 'addToken':
                    sendResponse(await this.addToken(message));
                    break;
                case 'signMessage':
                    sendResponse(await this.signMessage(message.message, message.address));
                    break;
                case 'signTransaction':
                    sendResponse(await this.signTransaction(message.transaction));
                    break;
                case 'getAccounts':
                    sendResponse(await this.getAccounts());
                    break;
                case 'requestPermissions':
                    sendResponse(await this.requestPermissions(message.origin));
                    break;
                default:
                    sendResponse({ success: false, error: '未知操作' });
            }
        } catch (error) {
            console.error('处理消息失败:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    // 创建钱包
    async createWallet(password) {
        try {
            // 生成助记词
            const mnemonic = this.generateMnemonic();
            
            // 从助记词创建钱包
            const wallet = this.createWalletFromMnemonic(mnemonic);
            
            // 加密并保存
            const encryptedWallet = await this.encryptWallet(wallet, mnemonic, password);
            await this.saveWallet(encryptedWallet);
            
            this.wallet = wallet;
            this.isUnlocked = true;
            
            await this.saveState();
            
            return {
                success: true,
                wallet: {
                    address: wallet.address
                },
                mnemonic: mnemonic
            };
        } catch (error) {
            console.error('创建钱包失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 导入钱包
    async importWallet(mnemonic, password) {
        try {
            // 验证助记词
            if (!this.validateMnemonic(mnemonic)) {
                throw new Error('无效的助记词');
            }
            
            // 从助记词创建钱包
            const wallet = this.createWalletFromMnemonic(mnemonic);
            
            // 加密并保存
            const encryptedWallet = await this.encryptWallet(wallet, mnemonic, password);
            await this.saveWallet(encryptedWallet);
            
            this.wallet = wallet;
            this.isUnlocked = true;
            
            await this.saveState();
            
            return {
                success: true,
                wallet: {
                    address: wallet.address
                }
            };
        } catch (error) {
            console.error('导入钱包失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 解锁钱包
    async unlockWallet(password) {
        try {
            const encryptedWallet = await this.getStoredWallet();
            if (!encryptedWallet) {
                throw new Error('未找到钱包');
            }
            
            const decryptedData = await this.decryptWallet(encryptedWallet, password);
            this.wallet = decryptedData.wallet;
            this.isUnlocked = true;
            
            await this.saveState();
            
            return {
                success: true,
                wallet: {
                    address: this.wallet.address
                }
            };
        } catch (error) {
            console.error('解锁钱包失败:', error);
            return { success: false, error: '密码错误或钱包数据损坏' };
        }
    }

    // 锁定钱包
    async lockWallet() {
        try {
            this.wallet = null;
            this.isUnlocked = false;
            
            await this.saveState();
            
            // 通知所有标签页钱包已锁定
            chrome.tabs.query({}, (tabs) => {
                tabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, { action: 'walletLocked' }).catch(() => {});
                });
            });
            
            return { success: true };
        } catch (error) {
            console.error('锁定钱包失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 获取余额
    async getBalance(address, network = this.currentNetwork) {
        try {
            const networkConfig = this.networks[network];
            if (!networkConfig) {
                throw new Error('不支持的网络');
            }
            
            // 这里应该调用实际的区块链API
            // 为了演示，返回模拟数据
            const balance = await this.fetchBalance(address, networkConfig);
            const price = await this.fetchTokenPrice(networkConfig.symbol);
            
            return {
                success: true,
                balance: balance,
                price: price
            };
        } catch (error) {
            console.error('获取余额失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 获取资产列表
    async getAssets(address, network = this.currentNetwork) {
        try {
            const networkConfig = this.networks[network];
            if (!networkConfig) {
                throw new Error('不支持的网络');
            }
            
            // 获取主币余额
            const mainBalance = await this.fetchBalance(address, networkConfig);
            const mainPrice = await this.fetchTokenPrice(networkConfig.symbol);
            
            const assets = [
                {
                    symbol: networkConfig.symbol,
                    name: networkConfig.symbol,
                    balance: mainBalance,
                    price: mainPrice,
                    value: (parseFloat(mainBalance) * mainPrice).toFixed(2),
                    icon: `icons/${networkConfig.symbol.toLowerCase()}.png`
                }
            ];
            
            // 获取用户添加的代币
            const customTokens = await this.getCustomTokens(network);
            for (const token of customTokens) {
                const tokenBalance = await this.fetchTokenBalance(address, token.address, networkConfig);
                const tokenPrice = await this.fetchTokenPrice(token.symbol);
                
                assets.push({
                    symbol: token.symbol,
                    name: token.symbol,
                    balance: tokenBalance,
                    price: tokenPrice,
                    value: (parseFloat(tokenBalance) * tokenPrice).toFixed(2),
                    icon: token.icon || 'icons/default-token.png'
                });
            }
            
            return {
                success: true,
                assets: assets
            };
        } catch (error) {
            console.error('获取资产失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 获取活动记录
    async getActivities(address, network = this.currentNetwork) {
        try {
            const networkConfig = this.networks[network];
            if (!networkConfig) {
                throw new Error('不支持的网络');
            }
            
            // 这里应该调用区块链浏览器API获取交易记录
            // 为了演示，返回模拟数据
            const activities = await this.fetchTransactionHistory(address, networkConfig);
            
            return {
                success: true,
                activities: activities
            };
        } catch (error) {
            console.error('获取活动记录失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 发送交易
    async sendTransaction(params) {
        try {
            if (!this.isUnlocked || !this.wallet) {
                throw new Error('钱包未解锁');
            }
            
            const networkConfig = this.networks[params.network];
            if (!networkConfig) {
                throw new Error('不支持的网络');
            }
            
            // 构建交易
            const transaction = {
                to: params.to,
                value: this.parseEther(params.amount),
                gasLimit: '21000',
                gasPrice: await this.getGasPrice(networkConfig)
            };
            
            // 签名交易
            const signedTx = await this.signTransactionWithWallet(transaction, this.wallet);
            
            // 广播交易
            const txHash = await this.broadcastTransaction(signedTx, networkConfig);
            
            // 保存交易记录
            await this.saveTransaction({
                hash: txHash,
                from: params.from,
                to: params.to,
                amount: params.amount,
                asset: params.asset,
                network: params.network,
                timestamp: Date.now(),
                status: 'pending'
            });
            
            return {
                success: true,
                txHash: txHash
            };
        } catch (error) {
            console.error('发送交易失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 切换网络
    async switchNetwork(network) {
        try {
            if (!this.networks[network]) {
                throw new Error('不支持的网络');
            }
            
            this.currentNetwork = network;
            await this.saveState();
            
            return { success: true };
        } catch (error) {
            console.error('切换网络失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 获取助记词
    async getSeedPhrase(password) {
        try {
            if (!this.isUnlocked) {
                throw new Error('钱包未解锁');
            }
            
            const encryptedWallet = await this.getStoredWallet();
            if (!encryptedWallet) {
                throw new Error('未找到钱包');
            }
            
            const decryptedData = await this.decryptWallet(encryptedWallet, password);
            
            return {
                success: true,
                mnemonic: decryptedData.mnemonic
            };
        } catch (error) {
            console.error('获取助记词失败:', error);
            return { success: false, error: '密码错误' };
        }
    }

    // 获取私钥
    async getPrivateKey(password) {
        try {
            if (!this.isUnlocked) {
                throw new Error('钱包未解锁');
            }
            
            const encryptedWallet = await this.getStoredWallet();
            if (!encryptedWallet) {
                throw new Error('未找到钱包');
            }
            
            const decryptedData = await this.decryptWallet(encryptedWallet, password);
            
            return {
                success: true,
                privateKey: decryptedData.wallet.privateKey
            };
        } catch (error) {
            console.error('获取私钥失败:', error);
            return { success: false, error: '密码错误' };
        }
    }

    // 更改密码
    async changePassword(currentPassword, newPassword) {
        try {
            if (!this.isUnlocked) {
                throw new Error('钱包未解锁');
            }
            
            const encryptedWallet = await this.getStoredWallet();
            if (!encryptedWallet) {
                throw new Error('未找到钱包');
            }
            
            // 验证当前密码
            const decryptedData = await this.decryptWallet(encryptedWallet, currentPassword);
            
            // 用新密码重新加密
            const newEncryptedWallet = await this.encryptWallet(
                decryptedData.wallet,
                decryptedData.mnemonic,
                newPassword
            );
            
            await this.saveWallet(newEncryptedWallet);
            
            return { success: true };
        } catch (error) {
            console.error('更改密码失败:', error);
            return { success: false, error: '当前密码错误' };
        }
    }

    // 添加代币
    async addToken(params) {
        try {
            const tokens = await this.getCustomTokens(params.network);
            
            // 检查是否已存在
            if (tokens.find(t => t.address.toLowerCase() === params.address.toLowerCase())) {
                throw new Error('代币已存在');
            }
            
            tokens.push({
                address: params.address,
                symbol: params.symbol,
                decimals: params.decimals,
                network: params.network
            });
            
            await this.saveCustomTokens(params.network, tokens);
            
            return { success: true };
        } catch (error) {
            console.error('添加代币失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 签名消息
    async signMessage(message, address) {
        try {
            if (!this.isUnlocked || !this.wallet) {
                throw new Error('钱包未解锁');
            }
            
            if (this.wallet.address.toLowerCase() !== address.toLowerCase()) {
                throw new Error('地址不匹配');
            }
            
            const signature = await this.signMessageWithWallet(message, this.wallet);
            
            return {
                success: true,
                signature: signature
            };
        } catch (error) {
            console.error('签名消息失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 签名交易
    async signTransaction(transaction) {
        try {
            if (!this.isUnlocked || !this.wallet) {
                throw new Error('钱包未解锁');
            }
            
            const signedTx = await this.signTransactionWithWallet(transaction, this.wallet);
            
            return {
                success: true,
                signedTransaction: signedTx
            };
        } catch (error) {
            console.error('签名交易失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 获取账户
    async getAccounts() {
        try {
            if (!this.isUnlocked || !this.wallet) {
                return { success: true, accounts: [] };
            }
            
            return {
                success: true,
                accounts: [this.wallet.address]
            };
        } catch (error) {
            console.error('获取账户失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 请求权限
    async requestPermissions(origin) {
        try {
            // 这里应该显示权限请求对话框
            // 为了演示，直接返回成功
            const permissions = await this.getStoredPermissions();
            
            if (!permissions[origin]) {
                permissions[origin] = {
                    accounts: this.isUnlocked && this.wallet ? [this.wallet.address] : [],
                    timestamp: Date.now()
                };
                
                await this.savePermissions(permissions);
            }
            
            return {
                success: true,
                accounts: permissions[origin].accounts
            };
        } catch (error) {
            console.error('请求权限失败:', error);
            return { success: false, error: error.message };
        }
    }

    // 注入内容脚本
    async injectContentScript(tabId, url) {
        try {
            // 只在HTTPS网站注入
            if (!url.startsWith('https://')) return;
            
            await chrome.scripting.executeScript({
                target: { tabId: tabId },
                files: ['content.js']
            });
        } catch (error) {
            // 忽略注入失败的错误
        }
    }

    // 加密钱包
    async encryptWallet(wallet, mnemonic, password) {
        const data = JSON.stringify({ wallet, mnemonic });
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(data);
        const passwordBuffer = encoder.encode(password);
        
        // 生成密钥
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            passwordBuffer,
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );
        
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const key = await crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt']
        );
        
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            dataBuffer
        );
        
        return {
            encrypted: Array.from(new Uint8Array(encrypted)),
            salt: Array.from(salt),
            iv: Array.from(iv)
        };
    }

    // 解密钱包
    async decryptWallet(encryptedWallet, password) {
        const encoder = new TextEncoder();
        const passwordBuffer = encoder.encode(password);
        
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            passwordBuffer,
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );
        
        const key = await crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: new Uint8Array(encryptedWallet.salt),
                iterations: 100000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );
        
        const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: new Uint8Array(encryptedWallet.iv) },
            key,
            new Uint8Array(encryptedWallet.encrypted)
        );
        
        const decoder = new TextDecoder();
        const decryptedData = decoder.decode(decrypted);
        
        return JSON.parse(decryptedData);
    }

    // 生成助记词
    generateMnemonic() {
        // 这里应该使用真正的BIP39库
        // 为了演示，返回固定的助记词
        const words = [
            'abandon', 'ability', 'able', 'about', 'above', 'absent',
            'absorb', 'abstract', 'absurd', 'abuse', 'access', 'accident'
        ];
        return words.join(' ');
    }

    // 验证助记词
    validateMnemonic(mnemonic) {
        const words = mnemonic.trim().split(/\s+/);
        return words.length === 12;
    }

    // 从助记词创建钱包
    createWalletFromMnemonic(mnemonic) {
        // 这里应该使用真正的以太坊库
        // 为了演示，返回模拟的钱包
        return {
            address: '0x' + Array(40).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join(''),
            privateKey: '0x' + Array(64).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join(''),
            publicKey: '0x' + Array(128).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')
        };
    }

    // 存储相关方法
    async saveWallet(encryptedWallet) {
        await chrome.storage.local.set({ encryptedWallet });
    }

    async getStoredWallet() {
        const result = await chrome.storage.local.get('encryptedWallet');
        return result.encryptedWallet;
    }

    async saveState() {
        await chrome.storage.local.set({
            isUnlocked: this.isUnlocked,
            currentNetwork: this.currentNetwork,
            wallet: this.wallet ? { address: this.wallet.address } : null
        });
    }

    async loadState() {
        const result = await chrome.storage.local.get(['isUnlocked', 'currentNetwork', 'wallet']);
        this.isUnlocked = result.isUnlocked || false;
        this.currentNetwork = result.currentNetwork || 'ethereum';
        this.wallet = result.wallet || null;
    }

    async getCustomTokens(network) {
        const result = await chrome.storage.local.get(`customTokens_${network}`);
        return result[`customTokens_${network}`] || [];
    }

    async saveCustomTokens(network, tokens) {
        await chrome.storage.local.set({ [`customTokens_${network}`]: tokens });
    }

    async getStoredPermissions() {
        const result = await chrome.storage.local.get('permissions');
        return result.permissions || {};
    }

    async savePermissions(permissions) {
        await chrome.storage.local.set({ permissions });
    }

    async saveTransaction(transaction) {
        const result = await chrome.storage.local.get('transactions');
        const transactions = result.transactions || [];
        transactions.unshift(transaction);
        
        // 只保留最近100条记录
        if (transactions.length > 100) {
            transactions.splice(100);
        }
        
        await chrome.storage.local.set({ transactions });
    }

    // 区块链交互方法（模拟）
    async fetchBalance(address, networkConfig) {
        // 模拟网络延迟，实际使用时应调用真实的RPC接口
        await new Promise(resolve => setTimeout(resolve, 100));
        return (Math.random() * 10).toFixed(4);
    }

    async fetchTokenBalance(address, tokenAddress, networkConfig) {
        // 模拟网络延迟，实际使用时应调用ERC20合约的balanceOf方法
        await new Promise(resolve => setTimeout(resolve, 150));
        return (Math.random() * 1000).toFixed(2);
    }

    async fetchTokenPrice(symbol) {
        // 使用缓存机制提升价格查询性能
        if (!this.priceCache) {
            this.priceCache = {};
            this.priceCacheTime = {};
        }
        
        const now = Date.now();
        const cacheKey = symbol;
        const cacheExpiry = 60000; // 1分钟缓存
        
        if (this.priceCache[cacheKey] && (now - this.priceCacheTime[cacheKey]) < cacheExpiry) {
            return this.priceCache[cacheKey];
        }
        
        // 模拟价格API调用
        const prices = {
            'ETH': 2000 + (Math.random() - 0.5) * 100,
            'MATIC': 0.8 + (Math.random() - 0.5) * 0.1,
            'BNB': 300 + (Math.random() - 0.5) * 20,
            'USDT': 1
        };
        
        const price = prices[symbol] || 0;
        this.priceCache[cacheKey] = price;
        this.priceCacheTime[cacheKey] = now;
        
        return price;
    }

    async fetchTransactionHistory(address, networkConfig) {
        // 这里应该调用区块链浏览器API
        return [
            {
                type: 'send',
                title: '发送 ETH',
                amount: '0.1',
                symbol: 'ETH',
                timestamp: Date.now() - 3600000
            },
            {
                type: 'receive',
                title: '接收 ETH',
                amount: '0.5',
                symbol: 'ETH',
                timestamp: Date.now() - 7200000
            }
        ];
    }

    async getGasPrice(networkConfig) {
        // 这里应该调用真实的gas price API
        return '20000000000'; // 20 Gwei
    }

    async signMessageWithWallet(message, wallet) {
        // 这里应该使用真实的签名方法
        return '0x' + Array(130).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('');
    }

    async signTransactionWithWallet(transaction, wallet) {
        // 这里应该使用真实的交易签名方法
        return '0x' + Array(200).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('');
    }

    async broadcastTransaction(signedTx, networkConfig) {
        // 这里应该广播到真实的网络
        return '0x' + Array(64).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('');
    }

    parseEther(amount) {
        // 这里应该使用真实的单位转换
        return (parseFloat(amount) * Math.pow(10, 18)).toString();
    }
}

// 初始化后台服务
new CWalletBackground();