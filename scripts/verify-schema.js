const { Error: { ValidationError } } = require('mongoose');
const Cliente = require('../src/models/cliente.model');

async function main() {
  const cliente = new Cliente({ nombre: 'Prueba', email: 'correo-inválido' });
  try {
    await cliente.validate();
  } catch (error) {
    if (!(error instanceof ValidationError) || !error.errors.apellido || !error.errors.email) throw error;
    console.log(error.toString());
    return;
  }
  throw new Error('Mongoose aceptó un cliente sin apellido y con correo inválido');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
