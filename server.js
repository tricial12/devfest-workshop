const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// 初始化数据库
const db = new sqlite3.Database('./links.db', (err) => {
  if (err) {
    console.error('数据库连接错误:', err.message);
  } else {
    console.log('已连接到SQLite数据库');
    // 创建表
    db.run(`CREATE TABLE IF NOT EXISTS access_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      used_at DATETIME,
      used_by_ip TEXT,
      keyword TEXT,
      is_used INTEGER DEFAULT 0,
      n8n_execution_id TEXT
    )`, (err) => {
      if (err) {
        console.error('创建表错误:', err.message);
      } else {
        console.log('数据库表已就绪');
      }
    });
  }
});

// ============ 配置区域 ============
// 请根据您的n8n设置修改以下配置
// 
// 📖 详细配置指南请查看: 如何获取n8n连接地址.md
//
// 方式1: 使用Webhook（推荐，更简单）
// 步骤：
//   1. 在n8n工作流中添加Webhook节点（替换手动触发节点）
//   2. 配置Webhook节点（POST方法）
//   3. 保存工作流后，n8n会显示webhook URL
//   4. 复制URL到下面
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'https://n8n-kknxavpr.ap-northeast-1.clawcloudrun.com/webhook/8b17c07e-ce29-40f0-bd3c-a0f36fd54b30';

// 方式2: 使用n8n API（需要启用API功能）
// 步骤：
//   1. 在n8n设置中启用API
//   2. 从工作流URL获取工作流ID（例如：HS1MHQoyTgq0ZCEp）
//   3. 构建API URL: http://your-n8n-url:5678/api/v1/workflows/{工作流ID}/execute
//   4. 如果有API认证，获取API密钥
const N8N_API_URL = process.env.N8N_API_URL || 'http://localhost:5678/api/v1/workflows/HS1MHQoyTgq0ZCEp/execute';
const N8N_API_KEY = process.env.N8N_API_KEY || ''; // 如果n8n启用了认证，需要API密钥

// ============ API路由 ============

// 主页
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 验证链接码
app.post('/api/verify-code', (req, res) => {
  const { code } = req.body;
  
  if (!code) {
    return res.status(400).json({ success: false, message: '请输入链接码' });
  }

  db.get('SELECT * FROM access_codes WHERE code = ?', [code], (err, row) => {
    if (err) {
      return res.status(500).json({ success: false, message: '数据库错误' });
    }

    if (!row) {
      return res.status(404).json({ success: false, message: '链接码不存在' });
    }

    if (row.is_used === 1) {
      return res.status(403).json({ 
        success: false, 
        message: '链接码已被使用，无法再次使用',
        used_at: row.used_at,
        keyword: row.keyword
      });
    }

    res.json({ 
      success: true, 
      message: '链接码有效',
      code: row.code,
      created_at: row.created_at
    });
  });
});

// 提交关键词并执行工作流
app.post('/api/submit-keyword', async (req, res) => {
  const { code, keyword } = req.body;
  const clientIp = req.ip || req.connection.remoteAddress;

  console.log('收到提交请求:', { code, keyword: keyword?.substring(0, 20) });

  if (!code || !keyword) {
    return res.status(400).json({ success: false, message: '链接码和关键词都是必填项' });
  }

  if (!keyword.trim()) {
    return res.status(400).json({ success: false, message: '关键词不能为空' });
  }

  // 验证链接码
  db.get('SELECT * FROM access_codes WHERE code = ?', [code], (err, row) => {
    // 立即执行的async函数来正确处理异步错误
    (async () => {
      try {
        if (err) {
          console.error('数据库查询错误:', err);
          if (!res.headersSent) {
            return res.status(500).json({ success: false, message: '数据库错误', error: err.message });
          }
          return;
        }

        if (!row) {
          console.log('链接码不存在:', code);
          if (!res.headersSent) {
            return res.status(404).json({ success: false, message: '链接码不存在' });
          }
          return;
        }

        if (row.is_used === 1) {
          console.log('链接码已被使用:', code);
          if (!res.headersSent) {
            return res.status(403).json({ 
              success: false, 
              message: '链接码已被使用',
              used_at: row.used_at
            });
          }
          return;
        }

        // 开始调用n8n工作流
        console.log('\n=== 开始处理请求 ===');
        console.log('链接码:', code);
        console.log('关键词:', keyword);
        console.log('客户端IP:', clientIp);
        
        // 调用n8n工作流
        // 方式1: 使用webhook
        let executionResponse;
        try {
          console.log('\n--- 调用n8n webhook ---');
          console.log('Webhook URL:', N8N_WEBHOOK_URL);
          console.log('发送数据:', JSON.stringify({ keyword: keyword.trim(), code: code }, null, 2));
          
          executionResponse = await axios.post(N8N_WEBHOOK_URL, {
            keyword: keyword.trim(),
            code: code
          }, {
            timeout: 10000, // 增加超时时间到10秒
            validateStatus: () => true, // 接受所有状态码
            headers: {
              'Content-Type': 'application/json'
            }
          });
          
          console.log('✅ Webhook调用成功');
          console.log('响应状态码:', executionResponse.status);
          console.log('响应头:', JSON.stringify(executionResponse.headers, null, 2));
          console.log('响应数据:', JSON.stringify(executionResponse.data, null, 2));
        } catch (error) {
          console.error('\n❌ Webhook调用失败');
          console.error('错误消息:', error.message);
          console.error('错误代码:', error.code);
          console.error('错误名称:', error.name);
          if (error.response) {
            console.error('HTTP状态码:', error.response.status);
            console.error('HTTP状态文本:', error.response.statusText);
            console.error('响应数据:', JSON.stringify(error.response.data, null, 2));
            console.error('响应头:', JSON.stringify(error.response.headers, null, 2));
          } else if (error.request) {
            console.error('请求已发送但无响应');
            console.error('请求配置:', JSON.stringify(error.config, null, 2));
          }
          console.error('完整错误对象:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
          
          // 如果webhook失败，尝试使用API
          if (N8N_API_URL && N8N_API_URL !== 'http://localhost:5678/api/v1/workflows/HS1MHQoyTgq0ZCEp/execute') {
            console.log('尝试使用API方式调用:', N8N_API_URL);
            try {
              const headers = {
                'Content-Type': 'application/json'
              };
              if (N8N_API_KEY) {
                headers['X-N8N-API-KEY'] = N8N_API_KEY;
              }
              
              executionResponse = await axios.post(N8N_API_URL, {
                data: {
                  keyword: keyword.trim(),
                  code: code
                }
              }, {
                headers,
                timeout: 10000,
                validateStatus: () => true
              });
              
              console.log('API调用成功，状态:', executionResponse.status);
            } catch (apiError) {
              console.error('API调用也失败:', apiError.message);
              throw error; // 抛出原始webhook错误
            }
          } else {
            throw error;
          }
        }

        // 从响应中提取执行ID，n8n可能返回不同的格式
        let executionId = executionResponse.data?.executionId || 
                          executionResponse.data?.id || 
                          executionResponse.data?.execution?.id ||
                          `exec_${Date.now()}`;
        
        // 检查响应状态码
        const isSuccess = executionResponse.status >= 200 && executionResponse.status < 300;
        
        console.log('\n--- 处理响应结果 ---');
        console.log('状态码检查:', executionResponse.status, isSuccess ? '✅ 成功' : '❌ 失败');
        console.log('提取的执行ID:', executionId);
        
        if (!isSuccess) {
          console.error('❌ Webhook返回了非成功状态码');
          throw new Error(`Webhook返回错误状态码: ${executionResponse.status}`);
        }
        
        console.log('✅ 工作流调用成功，准备更新数据库');

        // 标记链接码为已使用
        db.run(
          'UPDATE access_codes SET is_used = 1, used_at = CURRENT_TIMESTAMP, used_by_ip = ?, keyword = ?, n8n_execution_id = ? WHERE code = ?',
          [clientIp, keyword.trim(), executionId, code],
          (updateErr) => {
            if (updateErr) {
              console.error('❌ 更新链接码状态错误:', updateErr);
            } else {
              console.log('✅ 链接码已标记为已使用');
            }
          }
        );

        if (!res.headersSent) {
          console.log('✅ 返回成功响应给客户端');
          res.json({ 
            success: true, 
            message: '工作流已启动，正在处理中...',
            execution_id: executionId,
            keyword: keyword.trim()
          });
        } else {
          console.warn('⚠️  响应已发送，无法再次发送');
        }

      } catch (error) {
        // 详细记录错误信息
        const errorInfo = {
          message: error?.message || String(error),
          code: error?.code,
          name: error?.name,
          stack: error?.stack,
          response: error?.response ? {
            status: error.response.status,
            statusText: error.response.statusText,
            data: error.response.data,
            headers: error.response.headers
          } : null
        };
        
        console.error('调用n8n工作流错误:');
        console.error(JSON.stringify(errorInfo, null, 2));
        
        // 根据错误类型提供更详细的提示
        let errorMessage = '无法启动工作流，请检查n8n配置';
        let errorDetails = {};
        
        if (error?.code === 'ECONNREFUSED') {
          errorMessage = '无法连接到n8n服务器，请检查URL是否正确或n8n是否运行';
          errorDetails = { type: '连接被拒绝', url: N8N_WEBHOOK_URL };
        } else if (error?.code === 'ETIMEDOUT' || error?.code === 'ECONNABORTED' || error?.message?.includes('timeout')) {
          errorMessage = '连接n8n超时，请检查网络连接或增加超时时间';
          errorDetails = { type: '连接超时', timeout: '10秒' };
        } else if (error?.response) {
          const status = error.response.status;
          errorMessage = `n8n返回错误: ${status} ${error.response.statusText || ''}`;
          errorDetails = {
            type: 'HTTP错误',
            status: status,
            statusText: error.response.statusText,
            responseData: error.response.data
          };
        } else if (error?.message) {
          errorMessage = `错误: ${error.message}`;
          errorDetails = { type: error.name || 'Unknown', message: error.message };
        } else {
          errorMessage = `未知错误: ${String(error)}`;
          errorDetails = { type: '未知错误', error: String(error) };
        }
        
        if (!res.headersSent) {
          res.status(500).json({ 
            success: false, 
            message: errorMessage,
            error: error?.message || String(error),
            details: errorDetails
          });
        } else {
          console.error('警告: 响应已发送，无法返回错误信息');
        }
      }
    })().catch((unhandledError) => {
      // 捕获未处理的Promise rejection
      console.error('未处理的Promise rejection:', unhandledError);
      console.error('堆栈:', unhandledError.stack);
      if (!res.headersSent) {
        res.status(500).json({ 
          success: false, 
          message: '未处理的服务器错误',
          error: unhandledError?.message || String(unhandledError)
        });
      }
    });
  });
});

// 生成链接码（管理员功能）
app.post('/api/admin/generate-code', (req, res) => {
  const { count = 1 } = req.body;
  const codes = [];

  const generateCode = () => {
    // 生成8位随机码（字母数字组合）
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 排除容易混淆的字符
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  let generated = 0;
  const total = Math.min(count, 100); // 最多一次生成100个

  const insertCode = () => {
    if (generated >= total) {
      return res.json({ 
        success: true, 
        message: `成功生成 ${total} 个链接码`,
        codes: codes 
      });
    }

    const code = generateCode();
    db.run('INSERT INTO access_codes (code) VALUES (?)', [code], function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint')) {
          // 如果重复，重新生成
          insertCode();
          return;
        }
        return res.status(500).json({ success: false, message: '生成链接码失败', error: err.message });
      }
      
      codes.push(code);
      generated++;
      insertCode();
    });
  };

  insertCode();
});

// 查看链接码列表（管理员功能）
app.get('/api/admin/codes', (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    'SELECT * FROM access_codes ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [limit, offset],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ success: false, message: '查询错误', error: err.message });
      }

      db.get('SELECT COUNT(*) as total FROM access_codes', (err, countRow) => {
        if (err) {
          return res.status(500).json({ success: false, message: '查询错误', error: err.message });
        }

        res.json({
          success: true,
          data: rows,
          total: countRow.total,
          page: parseInt(page),
          limit: parseInt(limit)
        });
      });
    }
  );
});

// 测试webhook连接（诊断功能）
app.get('/api/test-webhook', async (req, res) => {
  console.log('\n=== 开始测试webhook连接 ===');
  console.log('Webhook URL:', N8N_WEBHOOK_URL);
  
  try {
    const testResponse = await axios.post(N8N_WEBHOOK_URL, {
      keyword: 'test_connection',
      code: 'TEST_CONN'
    }, {
      timeout: 15000,
      validateStatus: () => true,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Webhook测试成功');
    console.log('状态码:', testResponse.status);
    console.log('响应数据:', JSON.stringify(testResponse.data));

    res.json({
      success: true,
      message: 'Webhook连接正常',
      status: testResponse.status,
      response: testResponse.data,
      webhook_url: N8N_WEBHOOK_URL
    });
  } catch (error) {
    console.error('❌ Webhook测试失败');
    console.error('错误:', error.message);
    console.error('错误代码:', error.code);
    
    let errorMessage = 'Webhook连接失败';
    let errorDetails = {};

    if (error.code === 'ECONNREFUSED') {
      errorMessage = '无法连接到n8n服务器';
      errorDetails = { type: '连接被拒绝', suggestion: '请检查URL是否正确或n8n是否运行' };
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      errorMessage = '连接超时';
      errorDetails = { type: '超时', suggestion: '请检查网络连接或增加超时时间' };
    } else if (error.response) {
      errorMessage = `HTTP错误: ${error.response.status}`;
      errorDetails = { 
        type: 'HTTP错误', 
        status: error.response.status,
        data: error.response.data 
      };
    } else {
      errorMessage = error.message || '未知错误';
      errorDetails = { type: '未知错误', message: error.message, code: error.code };
    }

    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message,
      details: errorDetails,
      webhook_url: N8N_WEBHOOK_URL
    });
  }
});

// 检查工作流状态
app.get('/api/status/:executionId', (req, res) => {
  const { executionId } = req.params;
  
  // 这里可以添加调用n8n API查询执行状态的逻辑
  // 暂时返回基本信息
  db.get('SELECT * FROM access_codes WHERE n8n_execution_id = ?', [executionId], (err, row) => {
    if (err) {
      return res.status(500).json({ success: false, message: '查询错误' });
    }

    if (!row) {
      return res.status(404).json({ success: false, message: '未找到执行记录' });
    }

    res.json({
      success: true,
      execution_id: executionId,
      keyword: row.keyword,
      used_at: row.used_at,
      status: row.is_used ? 'completed' : 'pending'
    });
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log(`请访问 http://localhost:${PORT} 使用系统`);
  console.log(`\n重要提示:`);
  console.log(`1. 请在 server.js 中配置正确的 n8n webhook URL 或 API URL`);
  console.log(`2. 访问 /api/admin/generate-code 生成链接码`);
});

