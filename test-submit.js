/**
 * 测试提交关键词功能
 * 使用方法: node test-submit.js
 */

const axios = require('axios');

const SERVER_URL = 'http://localhost:3000';
const TEST_CODE = '8Y4TMGVK';
const TEST_KEYWORD = 'cnc router';

async function testSubmit() {
  console.log('正在测试提交功能...\n');
  console.log('服务器地址:', SERVER_URL);
  console.log('链接码:', TEST_CODE);
  console.log('关键词:', TEST_KEYWORD);
  console.log('\n' + '='.repeat(60) + '\n');

  try {
    // 1. 先验证链接码
    console.log('步骤1: 验证链接码...');
    const verifyResponse = await axios.post(`${SERVER_URL}/api/verify-code`, {
      code: TEST_CODE
    }, {
      timeout: 5000,
      validateStatus: () => true
    });

    console.log('验证响应:', verifyResponse.status, verifyResponse.data);
    
    if (!verifyResponse.data.success) {
      console.log('❌ 链接码验证失败:', verifyResponse.data.message);
      return;
    }

    console.log('✅ 链接码验证通过\n');

    // 2. 提交关键词
    console.log('步骤2: 提交关键词...');
    const submitResponse = await axios.post(`${SERVER_URL}/api/submit-keyword`, {
      code: TEST_CODE,
      keyword: TEST_KEYWORD
    }, {
      timeout: 15000,
      validateStatus: () => true
    });

    console.log('提交响应状态:', submitResponse.status);
    console.log('提交响应数据:', JSON.stringify(submitResponse.data, null, 2));

    if (submitResponse.data.success) {
      console.log('\n✅ 提交成功！');
      console.log('执行ID:', submitResponse.data.execution_id);
      console.log('关键词:', submitResponse.data.keyword);
    } else {
      console.log('\n❌ 提交失败！');
      console.log('错误信息:', submitResponse.data.message);
      if (submitResponse.data.error) {
        console.log('详细错误:', submitResponse.data.error);
      }
      if (submitResponse.data.details) {
        console.log('详细信息:', submitResponse.data.details);
      }
    }

  } catch (error) {
    console.log('\n❌ 测试失败！\n');
    
    if (error.code === 'ECONNREFUSED') {
      console.log('错误: 无法连接到服务器');
      console.log('请确保服务器正在运行: npm start');
    } else if (error.response) {
      console.log('HTTP错误:', error.response.status);
      console.log('响应数据:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.log('错误:', error.message);
      console.error(error);
    }
  }
}

testSubmit();

