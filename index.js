const express = require('express');
const { createApp } = require('./src/app');
const { readEnv } = require('./src/config/env');
const { connectDatabase } = require('./src/config/db');

const config = readEnv();
const app = createApp(config, { app: express(), connect: () => connectDatabase(config) });
module.exports = app;
