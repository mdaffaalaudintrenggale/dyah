export default {
  // Dipanggil oleh Cron Trigger Cloudflare.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(pingSupabase(env));
  },

  // Bisa dibuka manual untuk mengetes Worker.
  async fetch(request, env) {
    const result = await pingSupabase(env);
    return new Response(JSON.stringify(result, null, 2), {
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  },
};

async function pingSupabase(env) {
  const started = Date.now();
  const url = `${env.SUPABASE_URL}/rest/v1/site_content?select=id&limit=1`;

  const response = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      "Cache-Control": "no-store",
    },
    cf: { cacheTtl: 0 },
  });

  return {
    ok: response.ok,
    status: response.status,
    ms: Date.now() - started,
    at: new Date().toISOString(),
  };
}
