/**
 * 链接码管理工具
 * 使用方法: node admin.js [命令] [参数]
 * 
 * 命令:
 *   generate [数量]  - 生成指定数量的链接码（默认1个）
 *   list            - 列出所有链接码
 *   stats           - 显示统计信息
 */

const sqlite3 = require('sqlite3').verbose();
const readline = require('readline');

const db = new sqlite3.Database('./links.db', (err) => {
  if (err) {
    console.error('数据库连接错误:', err.message);
    process.exit(1);
  }
});

const command = process.argv[2];
const arg = process.argv[3];

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function generateCodes(count) {
  const num = parseInt(count) || 1;
  const codes = [];
  let generated = 0;

  const insertCode = () => {
    if (generated >= num) {
      console.log(`\n✅ 成功生成 ${codes.length} 个链接码:\n`);
      codes.forEach((code, index) => {
        console.log(`${index + 1}. ${code}`);
      });
      console.log('\n请将这些链接码提供给客户使用。');
      db.close();
      return;
    }

    const code = generateCode();
    db.run('INSERT INTO access_codes (code) VALUES (?)', [code], function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint')) {
          insertCode();
          return;
        }
        console.error('生成链接码失败:', err.message);
        db.close();
        return;
      }
      
      codes.push(code);
      generated++;
      insertCode();
    });
  };

  insertCode();
}

function listCodes() {
  db.all('SELECT * FROM access_codes ORDER BY created_at DESC', (err, rows) => {
    if (err) {
      console.error('查询错误:', err.message);
      db.close();
      return;
    }

    if (rows.length === 0) {
      console.log('暂无链接码记录。');
      db.close();
      return;
    }

    console.log(`\n📋 链接码列表 (共 ${rows.length} 条):\n`);
    console.log('状态 | 链接码      | 创建时间            | 使用时间            | 关键词');
    console.log('-'.repeat(80));

    rows.forEach(row => {
      const status = row.is_used ? '❌已用' : '✅可用';
      const usedAt = row.used_at ? new Date(row.used_at).toLocaleString('zh-CN') : '-';
      const keyword = row.keyword || '-';
      const createdAt = new Date(row.created_at).toLocaleString('zh-CN');
      
      console.log(`${status.padEnd(6)} | ${row.code.padEnd(10)} | ${createdAt.padEnd(20)} | ${usedAt.padEnd(20)} | ${keyword}`);
    });

    db.close();
  });
}

function showStats() {
  db.all(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN is_used = 0 THEN 1 ELSE 0 END) as available,
      SUM(CASE WHEN is_used = 1 THEN 1 ELSE 0 END) as used
    FROM access_codes
  `, (err, rows) => {
    if (err) {
      console.error('查询错误:', err.message);
      db.close();
      return;
    }

    const stats = rows[0];
    console.log('\n📊 统计信息:\n');
    console.log(`总链接码数: ${stats.total}`);
    console.log(`可用数量:   ${stats.available} ✅`);
    console.log(`已用数量:   ${stats.used} ❌`);
    console.log(`使用率:     ${((stats.used / stats.total) * 100).toFixed(1)}%`);

    db.close();
  });
}

// 执行命令
switch (command) {
  case 'generate':
    generateCodes(arg || 1);
    break;
  
  case 'list':
    listCodes();
    break;
  
  case 'stats':
    showStats();
    break;
  
  default:
    console.log(`
📱 Instagram Leads - 链接码管理工具

使用方法:
  node admin.js generate [数量]  - 生成链接码（例如: node admin.js generate 5）
  node admin.js list            - 列出所有链接码
  node admin.js stats           - 显示统计信息

示例:
  node admin.js generate 10     - 生成10个链接码
  node admin.js list            - 查看所有链接码
    `);
    db.close();
    break;
}

