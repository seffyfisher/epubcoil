export const json = (body, status = 200) => Response.json(body, { status });
export function requireThat(condition, status = 400) {
  if (!condition) throw new Response(null, { status });
}
export function limited(storage, key, max) {
  const minute = Math.floor(Date.now() / 60000);
  storage.sql.exec(
    "CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, minute INTEGER, count INTEGER)",
  );
  storage.sql.exec("DELETE FROM limits WHERE minute < ?", minute);
  const { count } = storage.sql
    .exec(
      "INSERT INTO limits VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count",
      key,
      minute,
    )
    .one();
  requireThat(count <= max, 429);
}
