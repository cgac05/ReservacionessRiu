function write(level, context, message) {
  const record = { time: new Date().toISOString(), level, message, ...context };
  const output = level === 'error' ? process.stderr : process.stdout;
  output.write(`${JSON.stringify(record)}\n`);
}

module.exports = {
  info: (context, message) => write('info', context, message),
  error: (context, message) => write('error', context, message)
};
