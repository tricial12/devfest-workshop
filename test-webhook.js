/**
 * 测试n8n webhook连接的脚本
 * 使用方法: node test-webhook.js
 */

const axios = require('axios');

const N8N_WEBHOOK_URL = 'https://n8n-kknxavpr.ap-northeast-1.clawcloudrun.com/webhook/8b17c07e-ce29-40f0-bd3c-a0f36fd54b30';

async function testWebhook() {
  console.log('正在测试n8n webhook连接...\n');
  console.log('Webhook URL:', N8N_WEBHOOK_URL);
  console.log('发送测试数据:', { keyword: 'test', code: 'TEST1234' });
  console.log('\n' + '='.repeat(60) + '\n');

  try {
    const response = await axios.post(N8N_WEBHOOK_URL, {
      keyword: 'test',
      code: 'TEST1234'
    }, {
      timeout: 15000,
      validateStatus: () => true,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ 连接成功！');
    console.log('状态码:', response.status);
    console.log('响应头:', JSON.stringify(response.headers, null, 2));
    console.log('响应数据:', JSON.stringify(response.data, null, 2));

    if (response.status === 200 || response.status === 201) {
      console.log('\n✅ Webhook正常工作，工作流应该已触发');
    } else {
      console.log('\n⚠️  收到响应但状态码不是200/201，请检查工作流配置');
    }

  } catch (error) {
    console.log('❌ 连接失败！\n');
    
    if (error.code === 'ECONNREFUSED') {
      console.log('错误类型: 连接被拒绝');
      console.log('可能原因:');
      console.log('  1. n8n服务器未运行');
      console.log('  2. URL地址不正确');
      console.log('  3. 防火墙阻止连接');
    } else if (error.code === 'ETIMEDOUT' || error.message.includes('timeout')) {
      console.log('错误类型: 连接超时');
      console.log('可能原因:');
      console.log('  1. 网络连接问题');
      console.log('  2. n8n服务器响应慢');
      console.log('  3. 超时时间设置太短');
    } else if (error.response) {
      console.log('错误类型: HTTP错误');
      console.log('状态码:', error.response.status);
      console.log('状态文本:', error.response.statusText);
      console.log('响应数据:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.log('错误消息:', error.message);
      console.log('错误代码:', error.code);
    }

    console.log('\n完整错误信息:');
    console.error(error);
  }
}

testWebhook();

