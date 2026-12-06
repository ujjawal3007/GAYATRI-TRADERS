const path = require('node:path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '.env') });
mongoose.set('autoIndex', false);
const User = require('./model/user.model');

async function ensureSparseUniqueIndex(field) {
  const indexes = await User.collection.indexes();
  const existing = indexes.find((index) =>
    Object.keys(index.key).length === 1 && index.key[field] === 1
  );
  if (existing && (!existing.unique || !existing.sparse)) {
    await User.collection.dropIndex(existing.name);
  }
  await User.collection.createIndex({ [field]: 1 }, { unique: true, sparse: true });
}

async function migrateAuthIndexes() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI must be configured.');
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const collections = await mongoose.connection.db
      .listCollections({ name: User.collection.collectionName })
      .toArray();
    if (!collections.length) await User.createCollection();
    await ensureSparseUniqueIndex('email');
    await ensureSparseUniqueIndex('phone');
    console.log('Auth contact indexes are ready.');
  } finally {
    await mongoose.disconnect();
  }
}

migrateAuthIndexes().catch((error) => {
  console.error('Could not migrate auth indexes:', error.message);
  process.exitCode = 1;
});
