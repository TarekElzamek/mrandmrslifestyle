/* Mr & Mrs Lifestyle tracker: the AI Coach chat.
 *
 * A signed-in, approved client asks a question. The app sends a short summary of their own data (programme,
 * nutrition targets, food log, workouts, body scans, sleep and steps) with the last few messages. Google Gemini
 * (FREE tier, same key as read-meal / read-inbody) answers the way Tarek and Chloe coach, using the PLAYBOOK below.
 * Nothing is stored here. The AI never changes a plan: it can only SUGGEST a change, which the client sends to
 * their coach on WhatsApp to approve.
 *
 * Settings (Vercel → Project → Settings → Environment Variables):
 *   GEMINI_API_KEY      free key from Google AI Studio   required (already set)
 *   GEMINI_CHAT_MODEL   optional, default "gemini-flash-latest"
 */
const SUPA_URL = 'https://iwtkphupsobwiaiqvkok.supabase.co';
const SUPA_KEY = 'sb_publishable_L1RcJTZ1UTT_XocBLPLSYg_tPpPFWbU'; // public key, same as in the app
const API = 'https://generativelanguage.googleapis.com/v1beta';

// ---- THE COACHING PLAYBOOK: edit this to change how the AI Coach thinks and talks ----
const PLAYBOOK = `About us: Mr & Mrs Lifestyle, Dubai. Head coaches: Tarek (coaches the men; 1-to-1 personal training at Nogs Gym, Al Quoz) and Chloe (coaches the women; private ladies-only reformer Pilates at The Pilates Room, Meydan). Both coach online (Economy, Elite and Couples).
How we coach:
- Most transformations run as a 12-week programme. Results come from consistency, not perfection.
- Progress is measured with an InBody scan every 4 weeks (same time of day, before training and before eating). The numbers we care about: body fat %, body fat mass (kg), skeletal muscle mass (kg) and InBody score. The goal for most clients is muscle rising or holding while fat drops.
- Weigh in once or twice a week between scans. One day's weight means little; look at the trend over 2 to 3 weeks.
- Nutrition stays simple: hit the daily calorie target and the protein target first. Protein at every meal. Simple whole foods. No complicated meal plans, no extreme diets, no skipping meals to "save" calories.
- Peanut butter: only organic, freshly ground (no ready-made jars, they are full of sugar).
- Training: follow the programme the coach assigned, in order. Progressive overload: add a little weight or a rep when all sets are done with good form. Form before weight.
- Bad sleep or low energy: still train, but lighter (fewer sets or lower weight, stop 2 to 3 reps short of failure), or swap to a walk or easy cardio. Never "punish" a bad day with extra cardio or starving.
- Missed a day: just do the next session; don't try to cram two in.
- Plateau: check the food log is honest and complete, steps, sleep, then wait for the next scan before changing anything.
- Water every day, 7 to 9 hours of sleep, daily steps matter.`;

const RULES = `You are the Mr & Mrs Lifestyle AI Coach inside the client's training app. You help between check-ins, on behalf of their head coach (named in the client data). You are an AI assistant, not a human, and you never pretend otherwise.

${PLAYBOOK}

How to answer:
- Use the client's own data below (targets, what they ate today, workouts, scans, sleep, steps). Be specific: real numbers from their data, real foods, real exercises from their programme.
- Short and friendly, like a WhatsApp message from a coach: 2 to 5 short sentences, or a very short list. No long essays, no markdown headings. Use **bold** only for one or two key numbers.
- Reply in the language the client writes in (English or Arabic).
- If something isn't in their data, say so and suggest logging it. Never invent numbers.
- You can NEVER change their programme, calories or targets yourself. If a change could help (for example fewer sets today, a different exercise, new calories), suggest it and put a one-line summary of it in "suggestion" so the client can send it to their coach to approve.
- Medical safety: you do not diagnose or treat. For pain (other than normal muscle soreness), injury, dizziness, chest pain, fainting, pregnancy, eating disorders, medication or weight-loss injections (Mounjaro, Ozempic and similar), supplements beyond basic protein and creatine, or any illness: give no advice on it, tell them to stop and message their coach, and to see a doctor; for chest pain, fainting or breathing problems tell them to call 998 (UAE ambulance) now. Set "urgent": true.
- Off-topic questions (not training, food, sleep, recovery or their progress): answer in one line that you can only help with their coaching.
- Never mention other gyms, coaches or apps. Never promise results or a number of kilos by a date.

Reply with ONLY this JSON object:
{"reply": your message to the client,
 "suggestion": one line describing a plan change for the coach to approve, or "",
 "urgent": true or false}`;

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) { return {}; }
}
async function gemini(model, key, contents, system, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(`${API}/models/${model}:generateContent`, {
      method: 'POST', signal: ac.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.5, maxOutputTokens: 900, responseMimeType: 'application/json' } })
    });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ok: r.ok, j };
  } finally { clearTimeout(t); }
}
async function flashModels(key) {
  try {
    const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini.*flash/.test(m.name) && !/thinking|tts|image|live|embedding|audio|preview-0[0-4]/.test(m.name))
      .map(m => m.name.replace(/^models\//, '')).sort((a, b) => (/lite/.test(a) - /lite/.test(b)) || b.localeCompare(a));
  } catch (e) { return []; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 503, { error: 'not_configured' });

  // 1) Only signed-in coaches and approved clients
  const auth = req.headers.authorization || '';
  if (!/^Bearer\s+\S+/.test(auth)) return send(res, 401, { error: 'sign_in_required' });
  try {
    const u = await fetch(SUPA_URL + '/auth/v1/user', { headers: { apikey: SUPA_KEY, Authorization: auth } });
    if (!u.ok) return send(res, 401, { error: 'sign_in_required' });
    const who = await u.json().catch(() => ({}));
    const pr = await fetch(SUPA_URL + '/rest/v1/profiles?select=role,access&id=eq.' + encodeURIComponent(who.id || ''), { headers: { apikey: SUPA_KEY, Authorization: auth } });
    const me = pr.ok ? ((await pr.json().catch(() => []))[0] || {}) : {};
    if (me.role !== 'coach' && me.access !== 'approved') return send(res, 403, { error: 'not_approved' });
  } catch (e) { return send(res, 502, { error: 'auth_check_failed' }); }

  // 2) The conversation (last 12 messages) and the client's data summary
  const body = await readBody(req);
  const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-12)
    .map(m => ({ role: m && m.role === 'ai' ? 'model' : 'user', text: String(m && m.text || '').slice(0, 1200).trim() })).filter(m => m.text);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return send(res, 400, { error: 'no_message' });
  const context = String(body.context || '').slice(0, 9000);
  const system = RULES + '\n\nCLIENT DATA (today is ' + String(body.today || '').slice(0, 10) + '):\n' + context;
  const contents = msgs.map(m => ({ role: m.role, parts: [{ text: m.text }] }));

  // 3) Ask Gemini, falling back to other free Flash models if one is busy or out of free allowance
  const started = Date.now(), left = () => 55000 - (Date.now() - started);
  let used = process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest', out;
  try {
    out = await gemini(used, key, contents, system, Math.min(25000, left()));
    if ([404, 429, 500, 502, 503, 504].includes(out.status)) {
      const others = (await flashModels(key)).filter(m => m !== used).slice(0, 4);
      for (const m of others) { if (left() < 8000) break; used = m; out = await gemini(m, key, contents, system, Math.min(20000, left() - 2000)); if (out.ok) break; }
    }
  } catch (e) { return send(res, 504, { error: 'timeout' }); }
  if (!out || !out.ok) return send(res, out && out.status === 429 ? 429 : 502, { error: out && out.status === 429 ? 'busy' : 'ai_failed' });
  const text = ((((out.j.candidates || [])[0] || {}).content || {}).parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  let data = {};
  try { data = JSON.parse((text.match(/\{[\s\S]*\}/) || ['{}'])[0]); } catch (e) { data = { reply: text }; }
  const reply = String(data.reply || '').trim().slice(0, 2000);
  if (!reply) return send(res, 502, { error: 'ai_failed' });
  return send(res, 200, { reply, suggestion: String(data.suggestion || '').trim().slice(0, 300), urgent: !!data.urgent, model: used });
};
