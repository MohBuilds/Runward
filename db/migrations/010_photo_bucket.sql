-- Photos move to a private storage bucket: the row keeps the object's key.
-- `image` stays for photos saved before, and for running without a bucket.
alter table avatars add column object_key text;
alter table avatars alter column image drop not null;
alter table avatars add constraint avatars_has_photo check (image is not null or object_key is not null);
