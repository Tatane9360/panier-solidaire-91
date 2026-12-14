// Droit à l'effacement (RGPD) : anonymise un compte, à la demande de la personne.
// Usage : pnpm run anonymize <identifiant du compte>
// Lots, réservations et attestations restent rattachés au compte anonymisé.
import { createDb } from '../src/shared/db.js';

export async function anonymize(db, accountId) {
  await db.withTransaction(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE account
       SET email = 'anonyme-' || id || '@invalide', organization_name = 'Compte anonymisé',
           address = 'Adresse supprimée', password_hash = NULL, status = 'ANONYMIZED'
       WHERE id = $1`,
      [accountId],
    );
    if (rowCount === 0) throw new Error(`Compte ${accountId} introuvable`);
    await client.query('DELETE FROM push_subscription WHERE account_id = $1', [accountId]);
  });
}

if (import.meta.main) {
  const accountId = Number(process.argv[2]);
  if (!Number.isInteger(accountId)) throw new Error('Usage : pnpm run anonymize <identifiant du compte>');
  const db = createDb(process.env.DATABASE_URL);
  await anonymize(db, accountId);
  await db.end();
  console.log(`Compte ${accountId} anonymisé.`);
}
