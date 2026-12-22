-- Le nom et l'adresse du commerce sont figés à l'émission : anonymiser le compte ne change pas l'attestation.
ALTER TABLE donation_certificate ADD COLUMN store_name text, ADD COLUMN store_address text;

UPDATE donation_certificate
SET store_name = account.organization_name, store_address = account.address
FROM account WHERE account.id = donation_certificate.store_id;

ALTER TABLE donation_certificate
  ALTER COLUMN store_name SET NOT NULL,
  ALTER COLUMN store_address SET NOT NULL;
