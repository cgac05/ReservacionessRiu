const { MongoClient } = require('mongodb');

let client;
let database;

async function connectDatabase({ mongoUri, dbName }) {
  if (database) return database;
  client = new MongoClient(mongoUri);
  await client.connect();
  database = client.db(dbName);
  return database;
}

async function closeDatabase() {
  if (!client) return;
  await client.close();
  client = undefined;
  database = undefined;
}

module.exports = { connectDatabase, closeDatabase };
