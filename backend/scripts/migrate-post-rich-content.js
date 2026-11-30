require('dotenv').config()
const mysql = require('mysql2/promise')

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  })

  try {
    const [rows] = await connection.query('SHOW COLUMNS FROM posts')
    const columns = new Set(rows.map((item) => item.Field))
    const additions = [
      ['content_blocks', 'ADD COLUMN content_blocks JSON NULL AFTER content'],
      ['source_name', 'ADD COLUMN source_name VARCHAR(128) NULL AFTER content_blocks'],
      ['source_url', 'ADD COLUMN source_url VARCHAR(1024) NULL AFTER source_name']
    ]
    for (const [name, sql] of additions) {
      if (columns.has(name)) continue
      await connection.query(`ALTER TABLE posts ${sql}`)
      console.log(`added: posts.${name}`)
    }
    console.log('post rich content migration complete')
  } finally {
    await connection.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
