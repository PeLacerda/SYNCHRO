// Chat privado entre dois participantes do mesmo espaço.
const { Router } = require('express');
const db = require('../db');
const { fail, memberRole } = require('../auth');

const r = Router();

// confirma que quem pede e o destinatário participam do espaço
function pair(req) {
  const spaceId = Number(req.params.spaceId);
  const other = Number(req.params.userId);
  memberRole(spaceId, req.user.id);
  if (other === req.user.id) throw fail(400, 'Escolha outra pessoa para conversar.');
  memberRole(spaceId, other);
  return [spaceId, req.user.id, other];
}

// ?after=ID devolve só as novas; sem ele, as 100 mais recentes
r.get('/spaces/:spaceId/messages/:userId', (req, res) => {
  const [spaceId, me, other] = pair(req);
  const after = Number(req.query.after) || 0;
  const rows = db.prepare(`SELECT id, sender_id, body, created_at FROM messages
    WHERE space_id = ? AND ((sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)) AND id > ?
    ORDER BY id ${after ? 'ASC' : 'DESC'} LIMIT 100`).all(spaceId, me, other, other, me, after);
  res.json(after ? rows : rows.reverse());
});

r.post('/spaces/:spaceId/messages/:userId', (req, res) => {
  const [spaceId, me, other] = pair(req);
  const body = String(req.body.body || '').trim();
  if (!body || body.length > 1000) throw fail(400, 'A mensagem deve ter de 1 a 1000 caracteres.');
  const info = db.prepare('INSERT INTO messages (space_id, sender_id, recipient_id, body) VALUES (?, ?, ?, ?)')
    .run(spaceId, me, other, body);
  res.status(201).json({ id: info.lastInsertRowid });
});

module.exports = r;
