# C-Wallet 安装和配置指南

## 快速开始

### 1. 下载项目
将项目文件下载到本地目录。

### 2. 配置API密钥

#### 获取Infura API密钥（推荐）
1. 访问 [Infura官网](https://infura.io/)
2. 注册账户并创建新项目
3. 复制项目ID
4. 编辑 `config.js` 文件，替换以下内容：
   ```javascript
   rpc: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY'
   ```
   改为：
   ```javascript
   rpc: 'https://mainnet.infura.io/v3/你的实际密钥'
   ```

#### 或者使用Alchemy（备选）
1. 访问 [Alchemy官网](https://www.alchemy.com/)
2. 注册账户并创建应用
3. 获取API密钥
4. 在 `config.js` 中配置Alchemy设置

### 3. 启动应用

#### 方法一：使用Node.js (推荐)
```bash
# 安装依赖
npm install

# 启动开发服务器
npm start
```

#### 方法二：使用Python
```bash
# Python 3
python -m http.server 8000

# 然后访问 http://localhost:8000
```

#### 方法三：直接打开文件
双击 `index.html` 文件在浏览器中打开（可能有功能限制）

## 详细配置

### 网络配置

在 `config.js` 中可以配置多个区块链网络：

```javascript
networks: {
    ethereum: {
        name: '以太坊主网',
        rpc: 'https://mainnet.infura.io/v3/YOUR_KEY',
        chainId: 1,
        symbol: 'ETH'
    },
    // 添加更多网络...
}
```

### 代币配置

可以为每个网络预配置常用代币：

```javascript
tokens: {
    ethereum: [
        {
            name: 'USD Coin',
            symbol: 'USDC',
            address: '0xA0b86a33E6441b8435b662303c0f0c0F24b4c28a',
            decimals: 6
        }
    ]
}
```

### 安全设置

在 `config.js` 中可以调整安全参数：

```javascript
security: {
    minPasswordLength: 8,        // 最小密码长度
    sessionTimeout: 30 * 60 * 1000,  // 会话超时时间
    maxLoginAttempts: 5          // 最大登录尝试次数
}
```

## 开发模式

### 启用测试网络

建议在开发时使用测试网络：

```javascript
// 在 config.js 中设置
defaultNetwork: 'goerli',  // 使用Goerli测试网

development: {
    debug: true,
    useTestnet: true
}
```

### 获取测试代币

- **Goerli ETH**: [Goerli Faucet](https://goerlifaucet.com/)
- **Mumbai MATIC**: [Polygon Faucet](https://faucet.polygon.technology/)
- **BSC Testnet BNB**: [BSC Testnet Faucet](https://testnet.binance.org/faucet-smart)

## 生产部署

### 1. 安全检查
- [ ] 确保所有API密钥已正确配置
- [ ] 检查网络配置是否使用主网
- [ ] 验证所有代币地址正确
- [ ] 测试所有核心功能

### 2. 性能优化
- 启用HTTPS
- 配置CDN加速
- 压缩静态资源
- 启用浏览器缓存

### 3. 部署选项

#### GitHub Pages
1. 将代码推送到GitHub仓库
2. 在仓库设置中启用GitHub Pages
3. 选择源分支

#### Netlify
1. 连接GitHub仓库到Netlify
2. 配置构建设置
3. 部署应用

#### Vercel
1. 导入GitHub仓库到Vercel
2. 配置项目设置
3. 部署应用

## 故障排除

### 常见问题

#### 1. 无法连接到区块链网络
- 检查API密钥是否正确
- 验证网络配置
- 确认网络连接正常

#### 2. 交易失败
- 检查账户余额是否足够
- 验证Gas费用设置
- 确认接收地址格式正确

#### 3. 页面加载错误
- 确保所有依赖文件已正确加载
- 检查浏览器控制台错误信息
- 验证文件路径正确

#### 4. 钱包无法解锁
- 确认密码输入正确
- 检查本地存储是否被清除
- 尝试使用助记词重新导入

### 调试模式

启用调试模式查看详细日志：

```javascript
// 在 config.js 中设置
development: {
    debug: true
}
```

然后在浏览器控制台查看详细信息。

## 安全建议

1. **永远不要在生产环境中硬编码私钥或助记词**
2. **使用HTTPS协议部署应用**
3. **定期更新依赖库版本**
4. **对用户输入进行验证和清理**
5. **实施适当的错误处理**
6. **提供清晰的安全警告和指导**

## 支持

如果遇到问题，请：

1. 查看本文档的故障排除部分
2. 检查浏览器控制台错误信息
3. 在GitHub仓库提交Issue
4. 参考相关文档和社区资源

---

**注意**: 这是一个演示项目，生产使用前请进行充分的安全审计和测试。