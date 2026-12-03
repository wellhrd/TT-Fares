const { createClient } = require('@supabase/supabase-js');

module.exports = async function health(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');

  try {
    // Reuse the existing public credentials, but read them only inside the server handler.
    const url = process.env.REACT_APP_SUPABASE_URL;
    const key = process.env.REACT_APP_SUPABASE_ANON_KEY;
    if (!url || !key || key.startsWith('sb_secret_')) throw new Error('Unavailable');
    // Refuse a mistakenly configured service-role JWT, even in the anon-key variable.
    if (!key.startsWith('sb_publishable_')) {
      const payload = key.split('.')[1];
      if (!payload || JSON.parse(Buffer.from(payload, 'base64url').toString()).role !== 'anon') {
        throw new Error('Unavailable');
      }
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          // Publishable keys are opaque, not bearer JWTs.
          if (key.startsWith('sb_publishable_')) headers.delete('Authorization');
          headers.set('apikey', key);
          return fetch(input, { ...init, headers, signal: AbortSignal.timeout(5000) });
        },
      },
    });
    const { error } = await supabase.from('fares').select('*').limit(1);
    if (error) throw new Error('Unavailable');

    return res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    return res.status(503).json({ status: 'error', database: 'unavailable' });
  }
};
