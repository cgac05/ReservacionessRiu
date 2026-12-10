const express = require('express');
const { createApp } = require('./src/app');
const { readEnv } = require('./src/config/env');
const { connectDatabase } = require('./src/config/db');

const config = readEnv();
let connection;

function connect() {
  if (!connection) {
    connection = connectDatabase(config).catch((error) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

const app = createApp(config, undefined, { app: express(), connect });
module.exports = app;
