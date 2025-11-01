# 如何获取 n8n Webhook URL 或 API URL

本指南将详细说明如何获取连接n8n工作流所需的URL。

## 方法一：使用 Webhook URL（推荐，更简单）

### 步骤 1: 在n8n工作流中添加Webhook节点

1. 打开您的n8n实例（通常是 http://localhost:5678 或您的服务器地址）
2. 打开"Instagram leads"工作流
3. 点击工作流编辑器左侧的"+"按钮添加新节点
4. 搜索并选择 **"Webhook"** 节点
5. 将Webhook节点拖到工作流画布上，作为第一个节点
6. 删除或禁用原来的"手动触发"节点（`When clicking 'Execute workflow'`）

### 步骤 2: 配置Webhook节点

1. 点击Webhook节点，在右侧配置面板中设置：
   - **HTTP Method**: 选择 `POST`
   - **Path**: 输入路径，例如 `/instagram-leads`（可以自定义，但要记住）
   - **Response Mode**: 选择 `Respond to Webhook`
   - **Response Code**: `200`
   - **Options** → **Response Data**: 可以设置为 `All Entries` 或 `First Entry`

2. 点击右上角的 **"Save"** 保存工作流

### 步骤 3: 获取Webhook URL

保存后，n8n会自动生成Webhook URL。您可以通过以下方式找到：

#### 方式A: 从节点信息中查看
1. 点击Webhook节点
2. 在节点配置面板的顶部，您会看到一行类似这样的URL：
   ```
   This node will be available at: 
   POST http://localhost:5678/webhook/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   ```
3. **复制这个URL**（从 `http://` 开始到末尾）

#### 方式B: 从节点设置中查看
1. 在Webhook节点上，点击右上角的三点菜单（...）
2. 选择"Copy webhook URL"（如果有这个选项）

#### 方式C: 查看工作流URL
1. 保存工作流后，在浏览器地址栏查看工作流URL
2. 工作流URL格式通常是：`http://your-n8n-url:5678/workflow/HS1MHQoyTgq0ZCEp`
3. Webhook URL格式为：`http://your-n8n-url:5678/webhook/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`
   - 其中 `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` 是webhook的唯一ID

### 步骤 4: 配置到系统中

将获取到的Webhook URL复制到 `server.js` 文件中：

```javascript
const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx';
```

**注意：**
- 如果n8n运行在其他服务器上，将 `localhost` 替换为实际IP或域名
- 如果使用HTTPS，使用 `https://` 协议
- 确保端口号正确（默认是5678）

---

## 方法二：使用 API URL（需要API认证）

### 前提条件

1. **启用n8n API**
   - 在n8n设置中启用API功能
   - 如果启用了认证，需要创建API密钥

2. **获取工作流ID**
   - 工作流ID可以从工作流URL中获取
   - 例如：`http://localhost:5678/workflow/HS1MHQoyTgq0ZCEp`
   - 其中 `HS1MHQoyTgq0ZCEp` 就是工作流ID

### 步骤 1: 获取工作流ID

**方法A: 从工作流URL**
1. 打开工作流
2. 查看浏览器地址栏的URL
3. 工作流ID是URL的最后一部分（斜杠后的字符串）

**方法B: 从工作流设置**
1. 点击工作流右上角的设置图标（齿轮）
2. 查看工作流ID（Workflow ID）

**方法C: 从JSON文件**
您已经有的 `Instagram leads1.json` 文件中，查看：
```json
{
  "id": "HS1MHQoyTgq0ZCEp",
  ...
}
```
`id` 字段的值就是工作流ID。

### 步骤 2: 获取API密钥（如果需要认证）

1. 在n8n中，点击右上角的用户图标
2. 进入"Settings"（设置）
3. 找到"API"部分
4. 创建新的API密钥或查看现有密钥
5. 复制API密钥（类似：`n8n_api_xxxxxxxxxxxxxxxxxxxx`）

### 步骤 3: 构建API URL

API URL格式为：
```
http://your-n8n-url:5678/api/v1/workflows/{WORKFLOW_ID}/execute
```

例如，如果：
- n8n地址是：`http://localhost:5678`
- 工作流ID是：`HS1MHQoyTgq0ZCEp`

那么API URL就是：
```
http://localhost:5678/api/v1/workflows/HS1MHQoyTgq0ZCEp/execute
```

### 步骤 4: 配置到系统中

在 `server.js` 文件中配置：

```javascript
const N8N_API_URL = 'http://localhost:5678/api/v1/workflows/HS1MHQoyTgq0ZCEp/execute';
const N8N_API_KEY = 'your-api-key-here'; // 如果启用了认证
```

---

## 快速检查方法

### 测试Webhook URL

使用curl命令测试（在命令行中）：

```bash
curl -X POST http://localhost:5678/webhook/your-webhook-id \
  -H "Content-Type: application/json" \
  -d '{"keyword":"test","code":"TEST1234"}'
```

如果返回200状态码或看到响应，说明URL正确。

### 测试API URL

```bash
curl -X POST http://localhost:5678/api/v1/workflows/HS1MHQoyTgq0ZCEp/execute \
  -H "Content-Type: application/json" \
  -H "X-N8N-API-KEY: your-api-key" \
  -d '{"data":{"keyword":"test"}}'
```

---

## 常见问题

### Q: 找不到Webhook URL？

A: 
1. 确保工作流已保存（点击了Save按钮）
2. 确保工作流已激活（Active状态）
3. 检查节点是否已正确配置
4. 尝试刷新页面后重新查看节点

### Q: Webhook URL中的ID是什么？

A: 这是n8n自动生成的唯一标识符，每个Webhook节点都有一个唯一的ID。这个ID是n8n自动分配的，不需要手动输入。

### Q: 工作流URL和Webhook URL有什么区别？

A:
- **工作流URL**: `http://localhost:5678/workflow/HS1MHQoyTgq0ZCEp` - 用于访问和编辑工作流
- **Webhook URL**: `http://localhost:5678/webhook/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` - 用于通过HTTP请求触发工作流

### Q: 如果n8n运行在云服务器上怎么办？

A:
- 将 `localhost` 替换为服务器的公网IP或域名
- 例如：`http://123.45.67.89:5678/webhook/...` 或 `https://n8n.yourdomain.com/webhook/...`
- 确保防火墙开放了5678端口（或您使用的端口）

### Q: 如何查看工作流是否已激活？

A:
- 在工作流列表页面，每个工作流旁边会有一个开关
- 确保开关是"开启"状态（通常是绿色）
- 只有激活的工作流才能接收webhook请求

### Q: 我可以有多个Webhook节点吗？

A: 可以，每个Webhook节点都有自己独特的URL。如果您有多个入口，可以为每个入口创建不同的Webhook节点。

---

## 推荐配置示例

### 本地开发环境

```javascript
const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/abc123-def456-ghi789-jkl012-mno345';
```

### 生产环境（云服务器）

```javascript
const N8N_WEBHOOK_URL = 'https://n8n.yourdomain.com/webhook/abc123-def456-ghi789-jkl012-mno345';
```

### 使用环境变量（推荐）

在 `server.js` 中已经支持环境变量：

```javascript
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/default';
```

可以创建 `.env` 文件（需要安装dotenv包）：

```env
N8N_WEBHOOK_URL=http://your-n8n-url:5678/webhook/your-webhook-id
N8N_API_KEY=your-api-key
```

然后在代码开头添加：
```javascript
require('dotenv').config();
```

---

## 下一步

获取URL后，按照以下步骤：

1. ✅ 将URL复制到 `server.js` 的配置区域
2. ✅ 修改n8n工作流以接收关键词（参考 `n8n工作流修改指南.md`）
3. ✅ 测试连接：启动服务器，生成测试链接码，提交关键词
4. ✅ 查看n8n执行日志，确认工作流被正确触发

如果遇到问题，请检查：
- n8n服务器是否运行
- 工作流是否已激活
- URL格式是否正确
- 网络连接是否正常

