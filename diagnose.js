/**
 * 完整诊断工具 - 检查所有可能的问题
 */

const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();

const SERVER_URL = 'http://localhost:3000';
const N8N_WEBHOOK_URL = 'https://n8n-kknxavpr.ap-northeast-1.clawcloudrun.com/webhook/8b17c07e-ce29-40f0-bd3c-a0f36fd54b30';
const TEST_CODE = '7FMRMLJV';
const TEST_KEYWORD = 'cnc router';

async function diagnose() {
  console.log('='.repeat(60));
  console.log('🔍 Instagram Leads 系统诊断工具');
  console.log('='.repeat(60));
  console.log('');

  // 1. 检查服务器是否运行
  console.log('1️⃣  检查服务器连接...');
  try {
    const healthCheck = await axios.get(SERVER_URL, { timeout: 3000 });
    console.log('   ✅ 服务器正在运行');
  } catch (error) {
    console.log('   ❌ 服务器未运行或无法连接');
    console.log('   💡 请运行: npm start');
    return;
  }

  // 2. 检查数据库中的链接码
  console.log('\n2️⃣  检查链接码...');
  const db = new sqlite3.Database('./links.db');
  
  return new Promise((resolve) => {
    db.get('SELECT * FROM access_codes WHERE code = ?', [TEST_CODE], async (err, row) => {
      if (err) {
        console.log('   ❌ 数据库查询错误:', err.message);
        db.close();
        return;
      }
      
      if (!row) {
        console.log(`   ⚠️  链接码 ${TEST_CODE} 不存在`);
        console.log('   💡 请先生成链接码: node admin.js generate 1');
        db.close();
        return;
      } else {
        console.log(`   ✅ 链接码 ${TEST_CODE} 存在`);
        console.log(`   📝 状态: ${row.is_used ? '❌ 已使用' : '✅ 可用'}`);
        if (row.is_used) {
          console.log(`   📅 使用时间: ${row.used_at}`);
          console.log(`   🔑 使用关键词: ${row.keyword}`);
          console.log('   ⚠️  链接码已被使用，将无法再次使用');
          db.close();
          return;
        }
      }
      
      // 3. 测试webhook直接连接
      console.log('\n3️⃣  测试n8n webhook直接连接...');
      await testWebhook(db);
    });
  });
}

async function testWebhook(db) {
  try {
    console.log(`   🔗 Webhook URL: ${N8N_WEBHOOK_URL}`);
    const response = await axios.post(N8N_WEBHOOK_URL, {
      keyword: TEST_KEYWORD,
      code: TEST_CODE
    }, {
      timeout: 15000,
      validateStatus: () => true,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log(`   ✅ Webhook连接成功`);
    console.log(`   📊 状态码: ${response.status}`);
    console.log(`   📦 响应: ${JSON.stringify(response.data)}`);

    // 4. 测试通过API提交
    console.log('\n4️⃣  测试通过服务器API提交...');
    await testServerAPI(db);

  } catch (error) {
    console.log('   ❌ Webhook连接失败');
    console.log('   📝 错误:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.log('   💡 无法连接到n8n服务器');
    } else if (error.code === 'ETIMEDOUT') {
      console.log('   💡 连接超时，请检查网络');
    }
    db.close();
  }
}

async function testServerAPI(db) {
  try {
    // 先验证链接码
    console.log('   🔐 验证链接码...');
    const verifyResponse = await axios.post(`${SERVER_URL}/api/verify-code`, {
      code: TEST_CODE
    }, { timeout: 5000, validateStatus: () => true });

    if (verifyResponse.data.success) {
      console.log('   ✅ 链接码验证通过');
    } else {
      console.log('   ❌ 链接码验证失败:', verifyResponse.data.message);
      db.close();
      return;
    }

    // 提交关键词
    console.log('   📤 提交关键词...');
    const submitResponse = await axios.post(`${SERVER_URL}/api/submit-keyword`, {
      code: TEST_CODE,
      keyword: TEST_KEYWORD
    }, {
      timeout: 20000,
      validateStatus: () => true
    });

    console.log(`   📊 响应状态码: ${submitResponse.status}`);
    console.log(`   📦 响应数据:`, JSON.stringify(submitResponse.data, null, 2));

    if (submitResponse.data.success) {
      console.log('\n   ✅✅✅ 提交成功！');
      console.log(`   🎯 执行ID: ${submitResponse.data.execution_id}`);
      console.log(`   🔑 关键词: ${submitResponse.data.keyword}`);
    } else {
      console.log('\n   ❌❌❌ 提交失败！');
      console.log(`   📝 错误信息: ${submitResponse.data.message}`);
      if (submitResponse.data.error) {
        console.log(`   🔍 详细错误: ${submitResponse.data.error}`);
      }
      if (submitResponse.data.details) {
        console.log(`   📋 错误详情:`, JSON.stringify(submitResponse.data.details, null, 2));
      }
    }

  } catch (error) {
    console.log('   ❌ API测试失败');
    console.log('   📝 错误:', error.message);
    if (error.response) {
      console.log('   📦 响应:', JSON.stringify(error.response.data, null, 2));
    }
  } finally {
    db.close();
  }
}

diagnose();



