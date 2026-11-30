// Make the ADMIN_PASSWORD_HASH value for the website editor.
// usage: node tools/admin-password.mjs "the password"
import { hashPassword } from '../netlify/lib/admin-core.mjs';
const pw = process.argv[2];
if (!pw || pw.length < 8) { console.error('Give a password of 8 or more characters.'); process.exit(1); }
console.log(hashPassword(pw));
