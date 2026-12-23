// Donne le rôle administrateur à un compte existant.
// Usage : npm run promote-admin -- adresse@exemple.com
require('dotenv/config');
const mongoose = require('mongoose');
const User = require('../models/User');

(async () => {
  const email = process.argv[2];
  if (!email) throw new Error('Indiquez une adresse e-mail.');

  await mongoose.connect(process.env.MONGO_URI);
  try {
    const user = await User.findOneAndUpdate({ email }, { role: 'admin' });
    if (!user) throw new Error(`Aucun compte pour ${email}.`);
    console.log(`${email} est maintenant administrateur.`);
  } finally {
    await mongoose.disconnect();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
