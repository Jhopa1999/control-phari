// Reenvía puertos TCP locales hacia otro host. Se usa dentro del contenedor de
// Playwright para que `localhost:3100` y `localhost:3101` lleguen a la web y la
// API del entorno aislado que corren en la máquina anfitriona.
// Uso: node proxy-tcp.mjs <host-destino> <puerto> [<puerto> ...]
import net from 'node:net';

const [host, ...puertos] = process.argv.slice(2);
if (!host || puertos.length === 0) {
  console.error('Uso: node proxy-tcp.mjs <host-destino> <puerto> [<puerto> ...]');
  process.exit(2);
}
for (const puerto of puertos.map(Number)) {
  net
    .createServer((entrada) => {
      const salida = net.connect(puerto, host);
      entrada.pipe(salida).pipe(entrada);
      const cerrar = () => {
        entrada.destroy();
        salida.destroy();
      };
      entrada.on('error', cerrar);
      salida.on('error', cerrar);
    })
    .listen(puerto, '127.0.0.1', () => console.log(`127.0.0.1:${puerto} -> ${host}:${puerto}`));
}
