// Each public guest visit has one versioned row. Only an accepted revision
// can edit the order, add a photo, or remove a photo.
export function visits(sql) {
  return {
    async read(key) {
      const [row] = await sql`SELECT data, revision FROM guest_visits
        WHERE visit_key=${key} AND expires_at > now()`;
      return row;
    },
    async issue(previous, key, expires, data) {
      await sql`WITH cleanup AS (
          DELETE FROM guest_visits WHERE visit_key=${previous} OR visit_key IN
          (SELECT visit_key FROM guest_visits WHERE expires_at <= now() LIMIT 20)
        )
        INSERT INTO guest_visits (visit_key,expires_at,data)
          VALUES (${key},${new Date(expires).toISOString()}::timestamptz,${data})`;
    },
    async persist(key, revision, state, image, old) {
      const addition = image ? {[image.id]: Buffer.from(image.bytes).toString('base64')} : {};
      const rows = await sql`UPDATE guest_visits SET data=${state}, revision=revision+1,
        photos=(photos - ${old || ""}::text) || ${JSON.stringify(addition)}::jsonb
        WHERE visit_key=${key} AND revision=${revision} AND expires_at > now() RETURNING revision`;
      return rows.length===1;
    },
    async photo(id, key) {
      const [row]=await sql`SELECT photos ->> ${id}::text AS jpeg FROM guest_visits
        WHERE visit_key=${key} AND expires_at > now()`;
      return row?.jpeg ? Buffer.from(row.jpeg,"base64") : null;
    }
  };
}
