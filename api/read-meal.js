/* Mr & Mrs Lifestyle tracker: estimate the calories in a meal from a photo or a voice note.
 *
 * Voice notes (kind "voice_food" / "voice_cardio"): the client records a short message ("200 g grilled chicken,
 * 100 g rice") or types it, and the same free Gemini model listens to it and returns the same JSON as a photo,
 * plus "heard" (what it understood) so the client can check it. Audio arrives as a small 16 kHz WAV.
 *
 * Uses Google Gemini on its FREE tier (same key as read-inbody). A signed-in client takes a photo of their meal;
 * we ask Gemini to list each food with an estimated weight and its calories and macros, and return that list so
 * the app can show it for the client to check and edit before adding it to their food log. Nothing is stored here.
 *
 * Settings (Vercel → Project → Settings → Environment Variables):
 *   GEMINI_API_KEY   free key from Google AI Studio   required
 *   GEMINI_MODEL     optional, default "gemini-flash-lite-latest"
 */
const SUPA_URL = 'https://iwtkphupsobwiaiqvkok.supabase.co';
const SUPA_KEY = 'sb_publishable_L1RcJTZ1UTT_XocBLPLSYg_tPpPFWbU'; // public key, same as in the app
const API = 'https://generativelanguage.googleapis.com/v1beta';

const PROMPT = `Look at this photo of a meal or drink. It was taken in Dubai, so expect Arabic, Emirati, Indian, Asian and international dishes and typical UAE restaurant or home portions.
List every separate food or drink you can see, with your best estimate of the weight in grams (or ml for drinks) shown in the photo, and its calories and macros for that amount. Count visible sauces, oil, dressings and bread. If something is partly hidden, make a sensible estimate.
Reply with ONLY this JSON object:
{"is_food": true or false,
 "items": [{"name": short English name, "grams": number, "kcal": number, "protein": grams, "carbs": grams, "fat": grams}],
 "note": one short sentence about anything uncertain (for example hidden oil or sauce), or ""}
Eggs: for any egg dish (fried, boiled, poached, scrambled, omelette, frittata) also count the eggs. Add "count": the number of eggs, and "egg_type": "whole" if yolks are used or "white" if it looks like egg whites only. Name it by how it was cooked: a flat egg folded or rolled with no separate runny yolk is an omelette, an egg with a visible separate yolk is fried, small soft curds are scrambled. Keep grams and kcal for the whole egg dish including any oil or butter.
Protein shakes: for a whey or protein shake (often in a shaker bottle), add "scoops": your best guess of the scoops of powder (usually 1), and "mixed_with": "milk" only if you can clearly see it is milky, otherwise "water".
Numbers only, no units. If the photo does not show food or drink, return {"is_food": false, "items": []}.`;

// A photo of a cardio machine's end-of-workout screen (treadmill, bike, cross trainer, rower, stairs).
const CARDIO_PROMPT = `This is a photo of a gym cardio machine screen (treadmill, bike, cross trainer, rower, stair climber, ski erg) or a watch/app summary after a cardio workout.
Read the WORKOUT TOTALS (not live speed, incline or level). Reply with ONLY this JSON object:
{"is_cardio": true or false,
 "machine": one of "treadmill", "bike", "cross trainer", "rower", "stairs", "other",
 "minutes": total duration in minutes as a decimal number (for example 24:46 is 24.77, 1:05:30 is 65.5),
 "km": total distance in kilometres (convert miles x 1.609 and metres / 1000), or null if not shown,
 "kcal": total calories, or null if not shown,
 "avg_hr": average heart rate, or null if not shown or 0}
Numbers only, no units. If the photo does not show a cardio workout summary, return {"is_cardio": false}.`;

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

// What a client says in a voice note (or types) about a meal.
const VOICE_FOOD_PROMPT = `This is a voice message (or a typed note) from a fitness client in Dubai saying what they ate or drank. They may speak English, Arabic or a mix of both, with any accent.
First write down what they said, in the language they spoke. Then list every food or drink they mention, with its calories and macros.
Amounts: use exactly the amount they say (grams, kg, ml, pieces, slices, cups, spoons, scoops, a plate, a handful). Convert it to grams (or ml for drinks). If they give no amount, use a typical UAE portion and say so in "note".
Unless they say raw, dry or uncooked, treat weights as the food as eaten: "100 g rice" is cooked rice, "200 g chicken breast" is cooked chicken breast (grilled if they don't say how it was cooked).
Only count cooking oil, butter or sauce if they mention it. Use standard nutrition values (USDA style).
Reply with ONLY this JSON object:
{"heard": what they said, word for word,
 "is_food": true or false,
 "items": [{"name": short English name including how it was cooked, "grams": number, "kcal": number, "protein": grams, "carbs": grams, "fat": grams}],
 "note": one short sentence about anything you had to guess (for example no amount given), or ""}
Eggs: for eggs also add "count": the number of eggs, and "egg_type": "white" if they say egg whites, otherwise "whole".
Protein shakes: for a whey or protein shake add "scoops" (1 if not said) and "mixed_with": "milk" if they say milk, otherwise "water".
Numbers only, no units. If they don't talk about food or drink, return {"heard": what they said, "is_food": false, "items": []}.`;

// What a client says in a voice note (or types) about a cardio session.
const VOICE_CARDIO_PROMPT = `This is a voice message (or a typed note) from a fitness client in Dubai about a cardio session they did. They may speak English, Arabic or a mix of both, with any accent.
Write down what they said, in the language they spoke, and pick out the workout totals. Reply with ONLY this JSON object:
{"heard": what they said, word for word,
 "is_cardio": true or false,
 "machine": one of "treadmill", "incline walk", "bike", "cross trainer", "rower", "stairs", "assault bike", "ski erg", "outdoor run", "walk", "other",
 "minutes": total time in minutes (convert hours, for example 1 hour 10 minutes is 70), or null if not said,
 "km": distance in kilometres (convert miles x 1.609 and metres / 1000), or null if not said,
 "kcal": calories burned ONLY if they say a number, otherwise null (never estimate it),
 "avg_hr": average heart rate if they say it, otherwise null}
Elliptical or cross trainer is "cross trainer", stair master or stepper is "stairs", spin or cycling machine is "bike", running outside is "outdoor run".
Numbers only, no units. If they don't describe a cardio session, return {"heard": what they said, "is_cardio": false}.`;

// One voice note (or typed note) from the home page: food, cardio, or both.
const VOICE_ANY_PROMPT = `This is a voice message (or a typed note) from a fitness client in Dubai. They are telling their tracker app what they ate or drank, and/or a cardio session they did. They may speak English, Arabic or a mix of both, with any accent.
First write down what they said, in the language they spoke. Then pick out:
1) every food or drink they mention, with calories and macros. Amounts: use exactly the amount they say and convert it to grams (or ml for drinks). If they give no amount, use a typical UAE portion and say so in "note". Unless they say raw, dry or uncooked, weights are the food as eaten (cooked). Only count oil, butter or sauce if they mention it. Use standard nutrition values (USDA style). For eggs use about 72 kcal per whole egg and 17 kcal per egg white. For a whey protein shake use 120 kcal per scoop plus any milk they mention.
2) a cardio session if they describe one: machine, minutes, km, and calories ONLY if they say a number (never estimate it).
Reply with ONLY this JSON object:
{"heard": what they said, word for word,
 "foods": [{"name": short English name including how it was cooked, "grams": number, "kcal": number, "protein": grams, "carbs": grams, "fat": grams}],
 "cardio": null, or {"machine": one of "treadmill", "incline walk", "bike", "cross trainer", "rower", "stairs", "assault bike", "ski erg", "outdoor run", "walk", "other", "minutes": number or null, "km": number or null, "kcal": number or null, "avg_hr": number or null},
 "note": one short sentence about anything you had to guess, or ""}
Elliptical is "cross trainer", stair master is "stairs", spin or cycling is "bike", running outside is "outdoor run". Convert hours to minutes and miles to km.
Numbers only, no units. Leave "foods" empty if they don't mention food, and "cardio" null if they don't describe cardio.`;

// One photo from the home page: work out whether it is a meal, a cardio summary or a body scan sheet.
// Meals and cardio are read here in the same call; a body scan is read by /api/read-inbody afterwards.
const PHOTO_ANY_PROMPT = `A fitness client in Dubai has attached this photo to their tracker app. Decide what it shows:
"food": a meal, snack or drink (any cuisine; expect Arabic, Emirati, Indian, Asian and international dishes and typical UAE portions).
"cardio": a gym cardio machine's screen (treadmill, bike, cross trainer, rower, stair climber, ski erg) or a watch/app summary of a cardio workout.
"scan": a body composition analyser result sheet or app screen (InBody, Tanita, Evolt, Medi-Ana or similar).
"other": anything else.
Reply with ONLY this JSON object:
{"type": "food", "cardio", "scan" or "other",
 "items": for food only, [{"name": short English name, "grams": your best estimate of the weight shown (ml for drinks), "kcal": number, "protein": grams, "carbs": grams, "fat": grams}], count visible sauces, oil, dressings and bread, otherwise [],
 "cardio": for cardio only, {"machine": one of "treadmill", "bike", "cross trainer", "rower", "stairs", "other", "minutes": total duration as a decimal (24:46 is 24.77), "km": total distance in km or null, "kcal": total calories or null, "avg_hr": average heart rate or null}, read the WORKOUT TOTALS not live speed or level; otherwise null,
 "note": one short sentence about anything uncertain, or ""}
Numbers only, no units. For a scan, just return {"type": "scan"} (the numbers are read separately).`;

// One call to Gemini with "thinking" switched off (reading numbers off a sheet doesn't need it) and a time limit.
// img is the base64 photo or voice note (mime says which); with no img, only the prompt is sent (typed words).
async function gemini(model, key, img, ms, prompt, mime) {
  const thinking = /gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : /gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : null;
  const call = (cfg) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    return fetch(`${API}/models/${model}:generateContent`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: (img ? [{ inline_data: { mime_type: mime || 'image/jpeg', data: img } }] : []).concat([{ text: prompt || PROMPT }]) }],
        generationConfig: Object.assign({ temperature: 0, responseMimeType: 'application/json', maxOutputTokens: 1200 }, cfg ? { thinkingConfig: cfg } : {})
      })
    }).finally(() => clearTimeout(t));
  };
  try {
    let r = await call(thinking);
    if (r.status === 400 && thinking) r = await call(null); // model doesn't accept that thinking setting
    let j = {}; try { j = await r.json(); } catch (e) {}
    return { status: r.status, ok: r.ok, j };
  } catch (e) {
    // too slow: report it like a busy model so the next one is tried
    return { status: e.name === 'AbortError' ? 504 : 502, ok: false, j: { error: { message: e.name === 'AbortError' ? 'took too long' : String(e.message || e) } } };
  }
}

// Free "flash" models available to this key that can read images, best first.
async function flashModels(key) {
  try {
    const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
    if (!r.ok) return [];
    const j = await r.json();
    const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini.*flash/.test(m.name) && !/thinking|tts|image|live|embedding|audio|preview-0[0-4]/.test(m.name));
    // Lite models first: they have by far the biggest free daily allowance (hundreds a day vs about 20).
    ok.sort((a, b) => (/lite/.test(b.name) - /lite/.test(a.name)) || b.name.localeCompare(a.name));
    return ok.map(m => m.name.replace(/^models\//, ''));
  } catch (e) { return []; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 503, { error: 'not_configured' });

  // 1) Only signed-in tracker users can use this
  const auth = req.headers.authorization || '';
  if (!/^Bearer\s+\S+/.test(auth)) return send(res, 401, { error: 'sign_in_required' });
  try {
    const u = await fetch(SUPA_URL + '/auth/v1/user', { headers: { apikey: SUPA_KEY, Authorization: auth } });
    if (!u.ok) return send(res, 401, { error: 'sign_in_required' });
    // Only coaches and clients a coach has approved
    const who = await u.json().catch(() => ({}));
    const pr = await fetch(SUPA_URL + '/rest/v1/profiles?select=role,access&id=eq.' + encodeURIComponent(who.id || ''), { headers: { apikey: SUPA_KEY, Authorization: auth } });
    const me = pr.ok ? ((await pr.json().catch(() => []))[0] || {}) : {};
    if (me.role !== 'coach' && me.access !== 'approved') return send(res, 403, { error: 'not_approved' });
  } catch (e) { return send(res, 502, { error: 'auth_check_failed' }); }

  // 2) The photo, or the voice note (a short WAV) or typed words
  const body = await readBody(req);
  const voice = body.kind === 'voice_food' || body.kind === 'voice_cardio' || body.kind === 'voice_any';
  let img, mime = 'image/jpeg', typed = '';
  if (voice) {
    typed = String(body.text || '').trim().slice(0, 600);
    img = typed ? '' : String(body.audio || '').replace(/^data:audio\/[\w.+-]+;base64,/, '');
    mime = 'audio/wav';
    if (!typed && (!img || img.length < 2000)) return send(res, 400, { error: 'no_audio' });
    if (img && img.length > 4000000) return send(res, 413, { error: 'audio_too_long' });
  } else {
    img = String(body.image || '').replace(/^data:image\/\w+;base64,/, '');
    if (!img || img.length < 1000) return send(res, 400, { error: 'no_image' });
    if (img.length > 4000000) return send(res, 413, { error: 'image_too_large' });
  }

  // 3) Ask Gemini to read the sheet
  let text = '', detail = '', used = '';
  const started = Date.now(), left = () => 55000 - (Date.now() - started);
  try {
    const first = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
    const tried = [first];
    let prompt = body.kind === 'photo_any' ? PHOTO_ANY_PROMPT : body.kind === 'cardio' ? CARDIO_PROMPT : body.kind === 'voice_cardio' ? VOICE_CARDIO_PROMPT : body.kind === 'voice_food' ? VOICE_FOOD_PROMPT : body.kind === 'voice_any' ? VOICE_ANY_PROMPT : PROMPT;
    if (typed) prompt += '\n\nThe client typed this instead of recording it: "' + typed.replace(/"/g, "'") + '"';
    let { status, ok, j } = await gemini(first, key, img, Math.min(20000, left()), prompt, mime); used = first;
    // Busy or slow for a moment: try the same model once more before switching
    if ([500, 502, 503, 504].includes(status) && left() > 30000) {
      await new Promise(ok => setTimeout(ok, 1500));
      ({ status, ok, j } = await gemini(first, key, img, Math.min(20000, left()), prompt, mime));
    }
    const r = () => ({ status, ok });
    // Model retired (404), no free allowance (429), busy (500/503) or too slow (504): try other free Flash models,
    // the main Flash model first.
    if ([404, 429, 500, 502, 503, 504].includes(status)) {
      const all = await flashModels(key);
      const lite = all.filter(m => /^gemini-flash-latest$/.test(m));
      const others = lite.concat(all.filter(m => !lite.includes(m))).filter(m => !tried.includes(m)).slice(0, 5);
      for (const m of others) {
        if (left() < 6000) break;
        detail = (j && j.error && j.error.message || '').slice(0, 300);
        tried.push(m); ({ status, ok, j } = await gemini(m, key, img, Math.min(20000, left() - 2000), prompt, mime)); used = m;
        if (ok) break;
      }
    }
    const rr = r();
    if (!rr.ok) {
      detail = (j && j.error && j.error.message || detail || '').slice(0, 300);
      console.error('gemini error', rr.status, tried.join(','), detail);
      return send(res, rr.status === 429 ? 429 : 502, { error: rr.status === 429 ? 'busy' : 'ai_failed', tried, detail });
    }
    text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  } catch (e) { console.error(e); return send(res, 504, { error: e.name === 'AbortError' ? 'timeout' : 'ai_failed', model: used }); }

  // 4) Clean up the answer: sensible items only
  let data;
  try { data = JSON.parse((text.match(/\{[\s\S]*\}/) || ['{}'])[0]); } catch (e) { data = {}; }
  const n = (v, max) => { v = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return typeof v === 'number' && isFinite(v) && v >= 0 && v <= max ? v : null; };
  const heard = voice ? (typed || String(data.heard || '')).replace(/\s+/g, ' ').trim().slice(0, 400) : undefined;
  const cleanCardio = (d) => {
    const c = { is_cardio: true, machine: String(d.machine || '').slice(0, 20), minutes: n(d.minutes, 300), km: n(d.km, 100), kcal: n(d.kcal, 3000), avg_hr: n(d.avg_hr, 230) };
    if (c.minutes != null) c.minutes = Math.round(c.minutes * 10) / 10;
    if (c.km != null) c.km = Math.round(c.km * 100) / 100;
    if (c.kcal != null) c.kcal = Math.round(c.kcal);
    c.avg_hr = c.avg_hr ? Math.round(c.avg_hr) : null;
    return c.minutes == null && c.kcal == null && c.km == null ? null : c;
  };
  const cleanItems = (arr) => (Array.isArray(arr) ? arr : []).slice(0, 12).map(it => {
    const o = { name: String(it && it.name || '').slice(0, 60).trim(), grams: n(it && it.grams, 3000), kcal: n(it && it.kcal, 4000), protein: n(it && it.protein, 300), carbs: n(it && it.carbs, 600), fat: n(it && it.fat, 300) };
    if (o.grams != null) o.grams = Math.round(o.grams);
    if (o.kcal != null) o.kcal = Math.round(o.kcal);
    ['protein', 'carbs', 'fat'].forEach(k => { if (o[k] != null) o[k] = Math.round(o[k] * 10) / 10; });
    return o;
  }).filter(o => o.name && o.kcal != null);
  if (body.kind === 'photo_any') {
    const type = ['food', 'cardio', 'scan'].includes(data.type) ? data.type : 'other';
    const items = type === 'food' ? cleanItems(data.items) : [], cardio = type === 'cardio' && data.cardio && typeof data.cardio === 'object' ? cleanCardio(data.cardio) : null;
    return send(res, 200, { type, items, cardio, note: String(data.note || '').slice(0, 200), model: used, secs: Math.round((Date.now() - started) / 1000) });
  }
  if (body.kind === 'voice_any') {
    const items = cleanItems(data.foods), cardio = data.cardio && typeof data.cardio === 'object' ? cleanCardio(data.cardio) : null;
    return send(res, 200, { heard, items, cardio, note: String(data.note || '').slice(0, 200), model: used, secs: Math.round((Date.now() - started) / 1000) });
  }
  if (body.kind === 'cardio' || body.kind === 'voice_cardio') {
    const c = { is_cardio: !!data.is_cardio, machine: String(data.machine || '').slice(0, 20), minutes: n(data.minutes, 300), km: n(data.km, 100), kcal: n(data.kcal, 3000), avg_hr: n(data.avg_hr, 230), model: used, heard };
    if (c.minutes != null) c.minutes = Math.round(c.minutes * 10) / 10;
    if (c.km != null) c.km = Math.round(c.km * 100) / 100;
    if (c.kcal != null) c.kcal = Math.round(c.kcal);
    c.avg_hr = c.avg_hr ? Math.round(c.avg_hr) : null;
    if (c.minutes == null && c.kcal == null && c.km == null) c.is_cardio = false;
    return send(res, 200, c);
  }
  if (!data.is_food) return send(res, 200, { is_food: false, model: used, heard });
  const items = (Array.isArray(data.items) ? data.items : []).slice(0, 12).map(it => {
    const o = { name: String(it && it.name || '').slice(0, 60).trim(), grams: n(it.grams, 3000), kcal: n(it.kcal, 4000), protein: n(it.protein, 300), carbs: n(it.carbs, 600), fat: n(it.fat, 300) };
    if (o.grams != null) o.grams = Math.round(o.grams);
    const sc = n(it.scoops, 4); if (sc != null && sc >= 0.5) { o.scoops = Math.max(1, Math.round(sc)); o.mixed_with = it.mixed_with === 'milk' ? 'milk' : 'water'; }
    const c = n(it.count, 12); if (c != null && c >= 1) { o.count = Math.round(c); o.egg_type = it.egg_type === 'white' ? 'white' : 'whole'; }
    if (o.kcal != null) o.kcal = Math.round(o.kcal);
    ['protein', 'carbs', 'fat'].forEach(k => { if (o[k] != null) o[k] = Math.round(o[k] * 10) / 10; });
    return o;
  }).filter(o => o.name && o.kcal != null);
  return send(res, 200, { is_food: true, items, note: String(data.note || '').slice(0, 200), model: used, heard, secs: Math.round((Date.now() - started) / 1000) });
};
