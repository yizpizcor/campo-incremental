import { defineConfig, type Plugin } from 'vite';

// `npm run compartir` deja todo el juego (código, estilos y letras) en un solo
// HTML que se abre con doble clic, sin servidor ni internet.
function unSoloArchivo(): Plugin {
  return {
    name: 'un-solo-archivo',
    enforce: 'post',
    generateBundle(_, archivos) {
      const html = archivos['index.html'];
      if (html?.type !== 'asset') this.error('No se generó index.html');
      let pagina = String(html.source);

      for (const [nombre, archivo] of Object.entries(archivos)) {
        if (archivo === html) continue;
        const etiqueta = archivo.type === 'chunk' ? /<script type="module"[^>]*><\/script>/ : /<link rel="stylesheet"[^>]*>/;
        if (!etiqueta.test(pagina)) this.error(`No sé cómo incluir ${nombre}`);
        const contenido =
          archivo.type === 'chunk'
            ? `<script type="module">${archivo.code.replace(/<\/script/gi, '<\\/script')}</script>`
            : // Todo navegador actual lee woff2: se quita la copia en woff.
              `<style>${String(archivo.source).replace(/,\s*url\("?data:font\/woff;[^)]*\)\s*format\(["']?woff["']?\)/g, '')}</style>`;
        pagina = pagina.replace(etiqueta, () => contenido);
        delete archivos[nombre];
      }
      html.source = pagina;
      html.fileName = 'campo-incremental.html';
    },
  };
}

// Rutas relativas: la carpeta dist se puede subir tal cual a itch.io.
export default defineConfig(({ mode }) =>
  mode === 'compartir'
    ? {
        base: './',
        plugins: [unSoloArchivo()],
        build: { outDir: 'compartir', assetsInlineLimit: 1_000_000, modulePreload: false },
      }
    : { base: './' },
);
