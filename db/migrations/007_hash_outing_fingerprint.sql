-- GPS entries kept the outing's last raw reading (to recognise a repeated save), which can lie outside every place.
-- Keep only its SHA-256, matching what the server now writes, so a retry is still recognised.
update entries set original = encode(sha256(convert_to(original, 'UTF8')), 'hex') where verified and original like '[%';
