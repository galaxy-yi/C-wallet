// 钱包配置文件
const WalletConfig = {
    // 网络配置
    networks: {
        ethereum: {
            name: '以太坊主网',
            rpc: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY', // 请替换为您的Infura密钥
            chainId: 1,
            symbol: 'ETH',
            decimals: 18,
            explorer: 'https://etherscan.io',
            explorerApi: 'https://api.etherscan.io/api'
        },
        goerli: {
            name: '以太坊测试网 (Goerli)',
            rpc: 'https://goerli.infura.io/v3/YOUR_INFURA_KEY',
            chainId: 5,
            symbol: 'ETH',
            decimals: 18,
            explorer: 'https://goerli.etherscan.io',
            explorerApi: 'https://api-goerli.etherscan.io/api'
        },
        polygon: {
            name: 'Polygon 主网',
            rpc: 'https://polygon-rpc.com',
            chainId: 137,
            symbol: 'MATIC',
            decimals: 18,
            explorer: 'https://polygonscan.com',
            explorerApi: 'https://api.polygonscan.com/api'
        },
        mumbai: {
            name: 'Polygon 测试网 (Mumbai)',
            rpc: 'https://rpc-mumbai.maticvigil.com',
            chainId: 80001,
            symbol: 'MATIC',
            decimals: 18,
            explorer: 'https://mumbai.polygonscan.com',
            explorerApi: 'https://api-testnet.polygonscan.com/api'
        },
        bsc: {
            name: 'BSC 主网',
            rpc: 'https://bsc-dataseed.binance.org',
            chainId: 56,
            symbol: 'BNB',
            decimals: 18,
            explorer: 'https://bscscan.com',
            explorerApi: 'https://api.bscscan.com/api'
        },
        bscTestnet: {
            name: 'BSC 测试网',
            rpc: 'https://data-seed-prebsc-1-s1.binance.org:8545',
            chainId: 97,
            symbol: 'BNB',
            decimals: 18,
            explorer: 'https://testnet.bscscan.com',
            explorerApi: 'https://api-testnet.bscscan.com/api'
        }
    },

    // 默认网络
    defaultNetwork: 'goerli', // 建议使用测试网进行开发

    // API配置
    apis: {
        // CoinGecko API用于获取代币价格
        coingecko: 'https://api.coingecko.com/api/v3',
        
        // Infura配置
        infura: {
            projectId: 'YOUR_INFURA_PROJECT_ID', // 请替换为您的Infura项目ID
            projectSecret: 'YOUR_INFURA_PROJECT_SECRET' // 可选
        },
        
        // Alchemy配置（备选）
        alchemy: {
            apiKey: 'YOUR_ALCHEMY_API_KEY' // 请替换为您的Alchemy API密钥
        }
    },

    // 常用代币配置
    tokens: {
        ethereum: [
            {
                name: 'USD Coin',
                symbol: 'USDC',
                address: '0xA0b86a33E6441b8435b662303c0f0c0F24b4c28a',
                decimals: 6,
                icon: '💰'
            },
            {
                name: 'Tether USD',
                symbol: 'USDT',
                address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
                decimals: 6,
                icon: '💵'
            },
            {
                name: 'Chainlink',
                symbol: 'LINK',
                address: '0x514910771AF9Ca656af840dff83E8264EcF986CA',
                decimals: 18,
                icon: '🔗'
            }
        ],
        polygon: [
            {
                name: 'USD Coin',
                symbol: 'USDC',
                address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
                decimals: 6,
                icon: '💰'
            },
            {
                name: 'Wrapped Ether',
                symbol: 'WETH',
                address: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619',
                decimals: 18,
                icon: '🔷'
            }
        ],
        bsc: [
            {
                name: 'Binance USD',
                symbol: 'BUSD',
                address: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
                decimals: 18,
                icon: '💰'
            },
            {
                name: 'PancakeSwap Token',
                symbol: 'CAKE',
                address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82',
                decimals: 18,
                icon: '🥞'
            }
        ]
    },

    // Gas配置
    gas: {
        // Gas价格级别（以Gwei为单位）
        levels: {
            slow: {
                name: '慢速',
                time: '~5分钟',
                multiplier: 1.0
            },
            standard: {
                name: '标准',
                time: '~2分钟',
                multiplier: 1.2
            },
            fast: {
                name: '快速',
                time: '~30秒',
                multiplier: 1.5
            }
        },
        
        // 默认Gas限制
        defaultGasLimit: {
            transfer: 21000,
            tokenTransfer: 65000,
            contractInteraction: 200000
        }
    },

    // 应用配置
    app: {
        name: 'C-Wallet',
        version: '1.0.0',
        
        // 本地存储键名
        storageKeys: {
            wallet: 'cwallet_data',
            settings: 'cwallet_settings',
            transactions: 'cwallet_transactions'
        },
        
        // 安全配置
        security: {
            minPasswordLength: 8,
            sessionTimeout: 30 * 60 * 1000, // 30分钟
            maxLoginAttempts: 5
        },
        
        // UI配置
        ui: {
            theme: 'light', // 'light' | 'dark' | 'auto'
            language: 'zh-CN',
            currency: 'USD'
        }
    },

    // 开发配置
    development: {
        // 是否启用调试模式
        debug: true,
        
        // 是否使用测试网络
        useTestnet: true,
        
        // 模拟数据
        mockData: {
            enabled: false,
            balance: '1.5',
            transactions: []
        }
    }
};

// 导出配置
if (typeof module !== 'undefined' && module.exports) {
    module.exports = WalletConfig;
} else {
    window.WalletConfig = WalletConfig;
}