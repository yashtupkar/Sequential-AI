require('dotenv/config');
const prisma = require('../src/db/db-connection');

async function test() {
  console.log("Keys on prisma:", Object.keys(prisma).filter(k => !k.startsWith('_')));
  console.log("taskEvidence exists:", !!prisma.taskEvidence);
  await prisma.$disconnect();
  process.exit(0);
}

test();
