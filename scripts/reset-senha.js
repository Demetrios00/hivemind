// Redefine a senha de alguém direto no banco, sem entrar no site.
// Serve para emergência, por exemplo quando o único admin esqueceu a própria senha.
//
// Uso (na pasta do projeto, depois de "npm install"):
//   Banco do Render:  DATABASE_URL="<External Database URL>" node scripts/reset-senha.js pessoa@empresa.com
//   Banco local:      node scripts/reset-senha.js pessoa@empresa.com
//   Também virar admin: acrescente --admin no fim.
//
// Sai uma senha temporária; no primeiro acesso a pessoa é obrigada a criar outra.
// Depois de rodar no banco do Render, reinicie o serviço (Manual Deploy → Restart service):
// o site guarda os dados em memória e só lê o banco ao iniciar.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const email = String(process.argv[2] || '').trim().toLowerCase();
const makeAdmin = process.argv.includes('--admin');
if (!email || !email.includes('@')) {
  console.log('Uso: node scripts/reset-senha.js pessoa@empresa.com [--admin]');
  process.exit(1);
}

function tempPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(10), x => A[x % A.length]).join('').replace(/^(.{5})/, '$1-');
}
async function apply(u) {
  const temp = tempPassword();
  u.passHash = await bcrypt.hash(temp, 10);
  u.mustChangePass = true;
  u.passVer = (u.passVer || 0) + 1;
  delete u.resetRequestedAt;
  if (makeAdmin) u.admin = true;
  return temp;
}
function done(u, temp) {
  console.log(`\nSenha redefinida para ${u.name} (${u.email})${makeAdmin ? ' · agora é admin' : ''}`);
  console.log(`Senha temporária: ${temp}\n`);
}

(async () => {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const ssl = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false };
    const pg = new Pool({ connectionString: process.env.DATABASE_URL, ssl });
    const { rows } = await pg.query("SELECT id, data FROM docs WHERE col='users' AND lower(data->>'email')=$1", [email]);
    if (!rows.length) { console.log('Nenhuma conta com esse e-mail.'); await pg.end(); process.exit(1); }
    const u = rows[0].data; const temp = await apply(u);
    await pg.query("UPDATE docs SET data=$1 WHERE col='users' AND id=$2", [u, rows[0].id]);
    await pg.end(); done(u, temp);
    console.log('Agora reinicie o serviço no Render: Manual Deploy → Restart service.');
  } else {
    const file = path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'db.json');
    if (!fs.existsSync(file)) { console.log('Banco local não encontrado em ' + file); process.exit(1); }
    const db = JSON.parse(fs.readFileSync(file, 'utf8'));
    const u = (db.users || []).find(x => String(x.email).toLowerCase() === email);
    if (!u) { console.log('Nenhuma conta com esse e-mail.'); process.exit(1); }
    const temp = await apply(u);
    fs.writeFileSync(file, JSON.stringify(db)); done(u, temp);
    console.log('Reinicie o servidor para ele ler a mudança.');
  }
})().catch(e => { console.error('Erro:', e.message); process.exit(1); });
