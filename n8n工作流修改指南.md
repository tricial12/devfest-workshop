# n8n工作流修改指南

为了让网页系统能够调用您的n8n工作流，您需要对现有工作流进行一些修改。

## 方案一：使用Webhook触发器（推荐）

### 步骤1: 添加Webhook节点

1. 打开您的Instagram Leads工作流
2. 删除或禁用原来的"手动触发"节点（`When clicking 'Execute workflow'`）
3. 添加一个新的"Webhook"节点作为第一个节点
4. 配置Webhook节点：
   - **HTTP Method**: POST
   - **Path**: `/instagram-leads`（可以自定义）
   - **Response Mode**: Respond to Webhook
   - **Response Code**: 200
5. 保存工作流，n8n会自动生成webhook URL，类似：
   ```
   http://your-n8n-instance:5678/webhook/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   ```
6. 复制这个URL到 `server.js` 的 `N8N_WEBHOOK_URL` 配置中

### 步骤2: 修改工作流以接收关键词

您的工作流目前从Google Sheets读取hashtag。我们需要修改它，让它能从webhook接收关键词。

#### 方法A: 直接使用webhook数据（简单）

在工作流的"生成 Hashtag 配置"节点中，修改代码为：

```javascript
// 从webhook接收关键词，如果没有则使用默认值
const hashtag = $json.keyword || $json.hashtag || $json.A || 'brow';

console.log('=== 阶段1: 爬取 Hashtag 帖子 ===');
console.log('Hashtag:', hashtag);

return {
  hashtag: hashtag,
  directUrls: [
    `https://www.instagram.com/explore/tags/${hashtag}/`
  ],
  resultsLimit: 50
};
```

#### 方法B: 先写入Google Sheets，然后继续原有流程

如果需要保持原有流程不变，可以：

1. 在webhook节点后添加一个"Google Sheets"节点
2. 配置为"Append"操作，将接收到的关键词写入原来的Sheet
3. 然后继续原有的流程

示例配置：

```
节点1: Webhook (接收关键词)
  ↓
节点2: Google Sheets Append (将关键词写入Sheet)
  ↓
节点3: Get list of Hashtags (读取Sheet，包含刚写入的关键词)
  ↓
... 继续原有流程
```

## 方案二：使用n8n API

### 步骤1: 启用n8n API

1. 在n8n设置中启用API
2. 创建API密钥（如果需要认证）
3. 获取工作流ID（从工作流URL或设置中可以看到，例如：`HS1MHQoyTgq0ZCEp`）

### 步骤2: 配置API调用

在 `server.js` 中配置：

```javascript
const N8N_API_URL = 'http://your-n8n-instance:5678/api/v1/workflows/HS1MHQoyTgq0ZCEp/execute';
const N8N_API_KEY = 'your-api-key'; // 如果需要
```

### 步骤3: 修改工作流

工作流需要能够接收API传递的数据，方法同上。

## 数据格式

网页系统会发送以下JSON格式的数据：

```json
{
  "keyword": "beauty",
  "code": "ABC12345"
}
```

在工作流中，您可以通过以下方式访问：
- `$json.keyword` - 关键词
- `$json.code` - 链接码（可选，用于记录）

## 测试步骤

1. 修改工作流并保存
2. 确保工作流已激活（Active状态）
3. 启动网页服务器：`npm start`
4. 生成一个测试链接码：`node admin.js generate 1`
5. 访问 http://localhost:3000
6. 输入链接码和关键词测试

## 常见问题

### Q: Webhook节点没有收到数据？

A: 
- 检查工作流是否已激活
- 检查webhook URL是否正确
- 查看n8n执行日志

### Q: 如何同时支持从Sheet和Webhook接收关键词？

A: 可以在代码中判断数据来源：

```javascript
// 优先使用webhook的关键词，否则从Sheet读取
const hashtag = $json.keyword || $input.item.json.hashtag || $input.item.json.A || 'brow';
```

### Q: 需要返回结果给网页吗？

A: 可以，在webhook节点配置"Response Mode"为"Last Node"，这样工作流的最后一个节点输出会返回给网页系统。

## 注意事项

1. **安全性**: 生产环境中建议：
   - 为webhook添加认证
   - 使用HTTPS
   - 限制请求来源

2. **错误处理**: 建议在工作流中添加错误处理节点，捕获异常并记录

3. **超时设置**: 工作流执行可能需要较长时间，确保超时设置足够长

4. **结果通知**: 如果需要通知用户结果已生成，可以考虑：
   - 返回执行ID，用户可通过API查询状态
   - 集成邮件/短信通知
   - 使用WebSocket实时推送

