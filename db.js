// Armazenamento: estado em memória + persistência write-through.
// Com DATABASE_URL usa Postgres (tabelas docs + media); sem ela, grava em ./data (JSON + arquivos).
const fs = require('fs');
const path = require('path');

const COLLECTIONS = ['users', 'posts', 'scraps', 'testimonials', 'communities', 'asks', 'messages', 'truths', 'stories', 'pokes', 'files', 'folders', 'feedback', 'events', 'dailies', 'notices', 'aicache', 'boards'];

class Store {
  constructor() {
    this.cols = {};
    COLLECTIONS.forEach(c => (this.cols[c] = new Map()));
    this.dirty = new Set();   // "col|id"
    this.removed = new Set();
    this.pg = null;
    this.dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
  }

  async init() {
    if (process.env.DATABASE_URL) {
      const { Pool } = require('pg');
      const ssl = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false };
      this.pg = new Pool({ connectionString: process.env.DATABASE_URL, ssl });
      await this.pg.query(`CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data JSONB NOT NULL, PRIMARY KEY (col, id))`);
      await this.pg.query(`CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`);
      const { rows } = await this.pg.query('SELECT col, id, data FROM docs');
      rows.forEach(r => this.cols[r.col] && this.cols[r.col].set(r.id, r.data));
      console.log(`[db] Postgres: ${rows.length} documentos carregados`);
    } else {
      fs.mkdirSync(path.join(this.dataDir, 'media'), { recursive: true });
      const file = path.join(this.dataDir, 'db.json');
      if (fs.existsSync(file)) {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        for (const c of COLLECTIONS) (raw[c] || []).forEach(d => this.cols[c].set(d.id, d));
      }
      console.log(`[db] Arquivo local em ${this.dataDir}`);
    }
    setInterval(() => this.flush().catch(e => console.error('[db] flush', e)), 1000);
  }

  col(name) { return this.cols[name]; }
  get(name, id) { return this.cols[name].get(id); }
  all(name) { return [...this.cols[name].values()]; }
  save(name, doc) { this.cols[name].set(doc.id, doc); this.dirty.add(name + '|' + doc.id); return doc; }
  remove(name, id) { this.cols[name].delete(id); this.dirty.delete(name + '|' + id); this.removed.add(name + '|' + id); }

  async flush() {
    if (!this.dirty.size && !this.removed.size) return;
    const dirty = [...this.dirty]; const removed = [...this.removed];
    this.dirty.clear(); this.removed.clear();
    if (this.pg) {
      for (const k of dirty) {
        const [c, id] = k.split('|'); const d = this.cols[c].get(id); if (!d) continue;
        await this.pg.query('INSERT INTO docs (col,id,data) VALUES ($1,$2,$3) ON CONFLICT (col,id) DO UPDATE SET data=EXCLUDED.data', [c, id, d]);
      }
      for (const k of removed) { const [c, id] = k.split('|'); await this.pg.query('DELETE FROM docs WHERE col=$1 AND id=$2', [c, id]); }
    } else {
      const out = {}; COLLECTIONS.forEach(c => (out[c] = this.all(c)));
      const file = path.join(this.dataDir, 'db.json');
      fs.writeFileSync(file + '.tmp', JSON.stringify(out));
      fs.renameSync(file + '.tmp', file);
    }
  }

  async putMedia(id, mime, buf) {
    if (this.pg) await this.pg.query('INSERT INTO media (id,mime,data) VALUES ($1,$2,$3)', [id, mime, buf]);
    else {
      fs.writeFileSync(path.join(this.dataDir, 'media', id), buf);
      fs.writeFileSync(path.join(this.dataDir, 'media', id + '.mime'), mime);
    }
  }

  async getMedia(id) {
    if (!/^[a-z0-9]+$/i.test(id)) return null;
    if (this.pg) {
      const { rows } = await this.pg.query('SELECT mime, data FROM media WHERE id=$1', [id]);
      return rows[0] ? { mime: rows[0].mime, data: rows[0].data } : null;
    }
    const f = path.join(this.dataDir, 'media', id);
    if (!fs.existsSync(f)) return null;
    return { mime: fs.readFileSync(f + '.mime', 'utf8'), data: fs.readFileSync(f) };
  }
}

module.exports = new Store();
