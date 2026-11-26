require('dotenv').config()
const mysql = require('mysql2/promise')

const examplesByScene = {
  '校园': [
    '/uploads/venues/yueciyuan/examples/classroom-example-1.png',
    '/uploads/venues/yueciyuan/examples/classroom-example-2.png',
    '/uploads/venues/yueciyuan/examples/classroom-example-3.png'
  ],
  '红色欧式': [
    '/uploads/venues/yueciyuan/examples/red-european-example-1.png',
    '/uploads/venues/yueciyuan/examples/red-european-example-2.png',
    '/uploads/venues/yueciyuan/examples/red-european-example-3.png',
    '/uploads/venues/yueciyuan/examples/red-european-example-4.png',
    '/uploads/venues/yueciyuan/examples/red-european-example-5.png'
  ],
  '赛博棚': [
    '/uploads/venues/cyber-studio/examples/cos-example-1.jpg',
    '/uploads/venues/cyber-studio/examples/cos-example-2.jpg',
    '/uploads/venues/cyber-studio/examples/cos-example-3.png',
    '/uploads/venues/cyber-studio/examples/cos-example-4.png'
  ]
}

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  })

  try {
    const [columns] = await connection.query('SHOW COLUMNS FROM venue_scenes')
    if (!columns.some(item => item.Field === 'example_images')) {
      await connection.query('ALTER TABLE venue_scenes ADD COLUMN example_images TEXT NULL AFTER image_url')
      console.log('added: venue_scenes.example_images')
    }

    for (const [name, images] of Object.entries(examplesByScene)) {
      await connection.query(
        'UPDATE venue_scenes SET example_images = ? WHERE name = ?',
        [JSON.stringify(images), name]
      )
      console.log(`seeded examples: ${name} (${images.length})`)
    }
  } finally {
    await connection.end()
  }
}

main().catch(error => {
  console.error(error.message)
  process.exit(1)
})
